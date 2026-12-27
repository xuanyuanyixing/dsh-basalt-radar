import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { apply } from '../index.js';

function listen(handler) {
    return new Promise((resolve) => {
        const server = http.createServer(handler);
        server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    });
}

function mount(config) {
    const routes = new Map();
    const ctx = {
        effect: (fn) => fn(),
        webServer: { register: (route) => { routes.set(route.path, route.handler); return () => {}; } },
    };
    apply(ctx, config);
    return routes;
}

function call(handler, { method = 'GET', url = '/basalt/radar', headers = { host: '127.0.0.1:1234', origin: 'http://127.0.0.1:1234' }, body = undefined } = {}) {
    return new Promise((resolve) => {
        const out = { status: 0, body: null };
        const response = {
            writeHead: (status) => { out.status = status; },
            end: (data) => {
                try { out.body = JSON.parse(String(data)); }
                catch { out.body = String(data); }
                resolve(out);
            },
        };
        const request = {
            method,
            url,
            headers,
            async *[Symbol.asyncIterator]() {
                if (body !== undefined)
                    yield Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
            },
        };
        Promise.resolve(handler(request, response)).catch((error) => resolve({ status: 500, body: { error: String(error) } }));
    });
}

test('host route proxies health/metrics/status/slots and returns normalized snapshot', async () => {
    let phase = 'ok';
    const mock = await listen((req, res) => {
        const auth = req.headers.authorization === 'Bearer test-key';
        const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
        if (req.url === '/health') {
            if (phase === 'loading') return json(503, { status: 'loading', loaded: false, loading: true, progress: 0.47, message: '读权重' });
            if (phase === 'noload') return json(200, { status: 'ok', loaded: false, loading: false });
            return json(200, { status: 'ok', loaded: true, loading: false, model: 'M', max_context: 524288 });
        }
        if (!auth) return json(401, { error: 'unauthorized' });
        if (req.url === '/v1/status') return json(200, { loaded: true, models: [{ id: 'M', basalt: { slots: 2 } }], concurrency: { running: 2 } });
        if (req.url === '/metrics') return json(200, {
            engine: { model: 'M', max_context: 524288, conversation_cache_mib: 4096, conversation_cache_slots: 4 },
            live: { state: 'generating', tok_s: 81.5, slots: { total: 2 }, kv: { used_tokens: 100, capacity_tokens: 800 } },
            totals: { prompt: 1000, reused: 873 },
            best: { decode: { tok_s: 95 }, prefill: { tok_s: 9000 } },
            requests: [{ id: 'r1', slot: 1, finish: 'stop', prompt_tokens: 100, reused: 98, prompt_ms: 20, decode_tok_s: 38.9, ttft_s: 0.3 }],
            conversation: { parked: 1, bytes: 1024 * 1024, disk_files: 3, disk_counted: 1024 * 1024, disk_budget: 100 * 1024 * 1024, disk_evicted: 0, disk_dropped: 0, restored_ms: 341.3 },
        });
        if (req.url === '/slots') return json(200, [
            { id: 0, state: 'decoding', tok_s: 42.6, ctx_used: 1000, n_ctx: 524288, prompt_tokens: 1000, reused: 993 },
            { id: 1, state: 'decoding', tok_s: 38.9, ctx_used: 900, n_ctx: 524288, prompt_tokens: 100, reused: 98 },
        ]);
        return json(404, { error: 'not found' });
    });
    try {
        const routes = mount({ url: `http://127.0.0.1:${mock.port}`, apiKey: 'test-key', apiKeyEnv: '', pollMs: 800 });
        const running = await call(routes.get('/basalt/radar'));
        assert.equal(running.status, 200);
        assert.equal(running.body.state, 'generating');
        assert.equal(running.body.speeds.decodeNow, 81.5);
        assert.equal(running.body.speeds.parallel, true);
        assert.equal(running.body.slots.length, 2);
        assert.equal(running.body.pollMs, 800);
        assert.equal(running.body.serverUrl, `http://127.0.0.1:${mock.port}`);
        assert.equal(running.body.apiKeyEnv, 'BASALT_API_KEY');
        assert.equal(running.body.keySource, 'config');
        assert.equal(running.body.keyHint, '-key');

        phase = 'loading';
        const loading = await call(routes.get('/basalt/radar'));
        assert.equal(loading.body.state, 'unloaded');
        assert.equal(loading.body.unload.mode, 'loading');
        assert.equal(loading.body.unload.percent, 47);
        assert.equal(loading.body.unload.message, '读权重');

        phase = 'noload';
        const noload = await call(routes.get('/basalt/radar'));
        assert.equal(noload.body.state, 'offline');
        assert.equal(noload.body.offline.mode, 'noload');
        assert.equal(noload.body.slots.length, 0);

        const preflight = await call(routes.get('/basalt/radar'), { method: 'OPTIONS' });
        assert.equal(preflight.status, 405);
        const cross = await call(routes.get('/basalt/radar'), { headers: { host: '127.0.0.1:1234', origin: 'http://evil.example' } });
        assert.equal(cross.status, 403);
    }
    finally {
        mock.server.close();
    }
});

test('host route reports unreachable instead of throwing', async () => {
    const closed = await listen(() => {});
    const port = closed.port;
    await new Promise((resolve) => closed.server.close(resolve));
    const routes = mount({ url: `http://127.0.0.1:${port}`, apiKey: '', apiKeyEnv: '', pollMs: 1000 });
    const res = await call(routes.get('/basalt/radar'));
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.state, 'offline');
    assert.equal(res.body.offline.mode, 'unreachable');
    assert.equal(res.body.pollMs, 1000);
    assert.equal(res.body.keySource, 'none');
    assert.equal(res.body.keyHint, null);
    assert.equal(res.body.apiKeyEnv, 'BASALT_API_KEY');
});

test('probe endpoint validates URL, tests reachability and reports metrics auth', async () => {
    const mock = await listen((req, res) => {
        const ok = req.headers.authorization === 'Bearer good-key';
        const status = req.url === '/health' ? 200 : req.url === '/metrics' ? (ok ? 200 : 401) : 404;
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', loaded: true }));
    });
    try {
        const routes = mount({ url: 'http://127.0.0.1:1', apiKey: '', apiKeyEnv: '', pollMs: 1000 });
        const ok = await call(routes.get('/basalt/radar/probe'), { url: `/basalt/radar/probe?url=${encodeURIComponent(`http://127.0.0.1:${mock.port}`)}` });
        assert.equal(ok.body.ok, true);
        assert.ok(typeof ok.body.ms === 'number');
        const bad = await call(routes.get('/basalt/radar/probe'), { url: '/basalt/radar/probe?url=ftp%3A%2F%2Fx' });
        assert.equal(bad.body.ok, false);
        assert.match(bad.body.error, /http/);

        const postGood = await call(routes.get('/basalt/radar/probe'), {
            method: 'POST',
            body: { url: `http://127.0.0.1:${mock.port}`, apiKey: 'good-key' },
        });
        assert.equal(postGood.body.ok, true);
        assert.equal(postGood.body.auth, true);
        assert.equal(postGood.body.warning, undefined);

        const postBadKey = await call(routes.get('/basalt/radar/probe'), {
            method: 'POST',
            body: { url: `http://127.0.0.1:${mock.port}`, apiKey: 'wrong-key' },
        });
        assert.equal(postBadKey.body.ok, true);
        assert.equal(postBadKey.body.auth, false);
        assert.match(postBadKey.body.warning, /认证/);

        const postBadBody = await call(routes.get('/basalt/radar/probe'), { method: 'POST', body: 'not json' });
        assert.equal(postBadBody.body.ok, false);
        assert.match(postBadBody.body.error, /JSON/);
    }
    finally {
        mock.server.close();
    }
});

function engineMock(port, { key = 'key', model = 'M' } = {}) {
    return listen((req, res) => {
        const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
        if (req.url === '/health')
            return json(200, { status: 'ok', loaded: true, loading: false, model });
        const auth = req.headers.authorization === `Bearer ${key}`;
        if (req.url === '/v1/status') {
            if (!auth) return json(401, { error: 'unauthorized' });
            return json(200, { loaded: true, models: [{ id: model, basalt: { slots: 1 } }], concurrency: { running: 0 } });
        }
        if (req.url === '/metrics') {
            if (!auth) return json(401, { error: 'unauthorized' });
            return json(200, {
                engine: { model, max_context: 131072, conversation_cache_mib: 1024, conversation_cache_slots: 2 },
                live: { state: 'idle', tok_s: null, slots: { total: 1 }, kv: { used_tokens: 0, capacity_tokens: 1024 } },
                totals: { prompt: 0, reused: 0 },
                best: { decode: { tok_s: 20 }, prefill: { tok_s: 500 } },
                requests: [],
                conversation: { parked: 0, bytes: 0, disk_files: 0, disk_counted: 0, disk_budget: 10 * 1024 * 1024 },
            });
        }
        if (req.url === '/slots') {
            if (!auth) return json(401, { error: 'unauthorized' });
            return json(200, [{ id: 0, state: 'idle', ctx_used: 0, n_ctx: 131072 }]);
        }
        return json(404, { error: 'not found' });
    });
}

test('multiple targets probe in parallel, choose first alive, and pin by id or name', async () => {
    const alpha = await engineMock(0, { key: 'key-alpha', model: 'Alpha-7B' });
    const beta = await engineMock(0, { key: 'key-beta', model: 'Beta-14B' });
    try {
        const routes = mount({
            targets: [
                { id: 'alpha', name: 'alpha', url: `http://127.0.0.1:${alpha.port}`, apiKey: 'key-alpha', apiKeyEnv: '' },
                { id: 'beta', name: 'beta', url: `http://127.0.0.1:${beta.port}`, apiKey: 'key-beta', apiKeyEnv: '' },
            ],
            url: '',
            apiKey: '',
            apiKeyEnv: '',
            pollMs: 700,
        });

        const auto = await call(routes.get('/basalt/radar'));
        assert.equal(auto.body.ok, true);
        assert.equal(auto.body.targetId, 'alpha');
        assert.equal(auto.body.selectedReason, 'auto');
        assert.equal(auto.body.model, 'Alpha-7B');
        assert.equal(auto.body.targets.length, 2);
        assert.deepEqual(auto.body.targets.map((t) => [t.id, t.alive, t.model]), [
            ['alpha', true, 'Alpha-7B'],
            ['beta', true, 'Beta-14B'],
        ]);
        assert.equal('apiKey' in auto.body.targets[0], false);

        const pinnedBeta = await call(routes.get('/basalt/radar'), { url: '/basalt/radar?target=beta' });
        assert.equal(pinnedBeta.body.ok, true);
        assert.equal(pinnedBeta.body.targetId, 'beta');
        assert.equal(pinnedBeta.body.selectedReason, 'pinned');
        assert.equal(pinnedBeta.body.model, 'Beta-14B');
        assert.equal(pinnedBeta.body.keyHint, 'beta');
        assert.equal(pinnedBeta.body.targets.length, 2);

        // Pinning by display name works as well as by stable id.
        const pinnedByName = await call(routes.get('/basalt/radar'), { url: '/basalt/radar?target=alpha' });
        assert.equal(pinnedByName.body.targetId, 'alpha');
        assert.equal(pinnedByName.body.model, 'Alpha-7B');

        // Unknown target falls back to automatic selection instead of failing.
        const unknown = await call(routes.get('/basalt/radar'), { url: '/basalt/radar?target=nope' });
        assert.equal(unknown.body.ok, true);
        assert.equal(unknown.body.selectedReason, 'auto');
        assert.equal(unknown.body.selected, 'alpha');
    }
    finally {
        alpha.server.close();
        beta.server.close();
    }
});

test('pinned offline target stays selected instead of silently switching to another alive target', async () => {
    const aliveMock = await engineMock(0, { key: 'key-live', model: 'Live-7B' });
    const closed = await listen(() => {});
    const deadPort = closed.port;
    await new Promise((resolve) => closed.server.close(resolve));
    try {
        const routes = mount({
            targets: [
                { id: 'dead', name: 'dead', url: `http://127.0.0.1:${deadPort}`, apiKey: '', apiKeyEnv: '' },
                { id: 'live', name: 'live', url: `http://127.0.0.1:${aliveMock.port}`, apiKey: 'key-live', apiKeyEnv: '' },
            ],
            url: '',
            pollMs: 1000,
        });
        const auto = await call(routes.get('/basalt/radar'));
        assert.equal(auto.body.ok, true);
        assert.equal(auto.body.targetId, 'live');
        assert.deepEqual(auto.body.targets.map((t) => [t.id, t.alive]), [['dead', false], ['live', true]]);

        const pinned = await call(routes.get('/basalt/radar'), { url: '/basalt/radar?target=dead' });
        assert.equal(pinned.body.ok, false);
        assert.equal(pinned.body.state, 'offline');
        assert.equal(pinned.body.offline.mode, 'unreachable');
        assert.equal(pinned.body.targetId, 'dead');
        assert.equal(pinned.body.selectedReason, 'pinned');
        assert.equal(pinned.body.targets.find((t) => t.id === 'live').alive, true);
    }
    finally {
        aliveMock.server.close();
    }
});

test('empty target list is unconfigured once legacy address is cleared', async () => {
    const routes = mount({ targets: [], url: '', apiKey: '', apiKeyEnv: '', pollMs: 1000 });
    const res = await call(routes.get('/basalt/radar'));
    assert.equal(res.body.ok, false);
    assert.equal(res.body.offline.mode, 'unconfigured');
    assert.equal(res.body.targetId, null);
    assert.deepEqual(res.body.targets, []);
});

test('probe reuses saved key only for the matching saved endpoint, and accepts env fallback', async () => {
    const mock = await engineMock(0, { key: 'saved-key', model: 'Saved-7B' });
    try {
        const routes = mount({
            targets: [
                { id: 'svc', name: 'svc', url: `http://127.0.0.1:${mock.port}`, apiKey: 'saved-key', apiKeyEnv: '' },
            ],
            url: '',
            apiKeyEnv: '',
            pollMs: 1000,
        });
        const reused = await call(routes.get('/basalt/radar/probe'), {
            method: 'POST',
            body: { url: `http://127.0.0.1:${mock.port}`, apiKey: '', targetId: 'svc' },
        });
        assert.equal(reused.body.ok, true);
        assert.equal(reused.body.auth, true);

        const byUrl = await call(routes.get('/basalt/radar/probe'), {
            url: `/basalt/radar/probe?url=${encodeURIComponent(`http://127.0.0.1:${mock.port}`)}`,
        });
        assert.equal(byUrl.body.ok, true);
        assert.equal(byUrl.body.auth, true);

        // A draft URL that no longer matches the saved endpoint must not receive
        // the stored key silently.
        const other = await engineMock(0, { key: 'other-key', model: 'Other-7B' });
        try {
            const changed = await call(routes.get('/basalt/radar/probe'), {
                method: 'POST',
                body: { url: `http://127.0.0.1:${other.port}`, apiKey: '', targetId: 'svc' },
            });
            assert.equal(changed.body.ok, true);
            assert.equal(changed.body.auth, false);

            process.env.BASALT_RADAR_PROBE_TEST_KEY = 'other-key';
            const viaEnv = await call(routes.get('/basalt/radar/probe'), {
                method: 'POST',
                body: { url: `http://127.0.0.1:${other.port}`, apiKey: '', apiKeyEnv: 'BASALT_RADAR_PROBE_TEST_KEY' },
            });
            assert.equal(viaEnv.body.ok, true);
            assert.equal(viaEnv.body.auth, true);
        }
        finally {
            delete process.env.BASALT_RADAR_PROBE_TEST_KEY;
            other.server.close();
        }
    }
    finally {
        mock.server.close();
    }
});