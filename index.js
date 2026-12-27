import z from '@deepseek-ai/schemastery';
import { buildOffline, buildSnapshot } from './lib/summary.js';

export const name = 'dsh-basalt-radar';

const vol = (field) => (typeof field.volatile === 'function' ? field.volatile() : field);

const ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const URL_RE = /^https?:\/\//i;

/**
 * Editable configuration exposed to DSH's plugin settings form. Every field
 * is volatile: a saved change applies to the next poll without a restart.
 *
 * `targets` is the current multi-service format. The old single-service fields
 * (`url/apiKey/apiKeyEnv`) stay in the schema so existing profiles keep working
 * until the settings page is saved once in the new format.
 */
export const Config = z.object({
    targets: vol(z.array(z.object({
        id: z.string().default('').description('稳定标识（保存后用于匹配密钥与切换）'),
        name: z.string().default('').description('显示名称'),
        url: z.string().default('').description('Basalt 服务地址'),
        apiKey: z.string().default('').description('API 密钥（留空则读取 apiKeyEnv 指定的环境变量）'),
        apiKeyEnv: z.string().default('BASALT_API_KEY').description('API 密钥环境变量名'),
    })).default([]).description('要监测的 Basalt 服务列表（不同模型各占端口时逐条添加）')),
    url: vol(z.string().default('http://127.0.0.1:8088').description('旧版单地址配置（兼容保留，新配置留空）')),
    apiKey: vol(z.string().default('').description('旧版 API 密钥（兼容保留）')),
    apiKeyEnv: vol(z.string().default('BASALT_API_KEY').description('旧版密钥环境变量名（兼容保留）')),
    pollMs: vol(z.number().min(500).max(10000).default(1000).description('轮询间隔，毫秒')),
});

/**
 * The host web server is declared, not looked up: the composition creates it
 * after a plugin module is loaded.
 */
export const inject = ['webServer'];

const HEALTH_TIMEOUT_MS = 1500;
const READ_TIMEOUT_MS = 2500;

/** Volatile config fields arrive as references with a get() method; plain values pass through. */
function readConfigField(value) {
    return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value;
}

/**
 * Last non-empty API key per target id. Empty keys written by the form mean
 * "unchanged" (the settings page never echoes a masked key back), so a missing
 * key falls back to the cached one instead of silently wiping it.
 */
const keyCache = new Map();

/** Timestamp of the last successful `/health` per target id, used to pick an offline fallback target. */
const lastSeen = new Map();

function normalizeUrl(raw) {
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (value === '' || !URL_RE.test(value))
        return '';
    return value.replace(/\/+$/, '');
}

function normalizeEnvName(raw) {
    const value = typeof raw === 'string' ? raw.trim() : '';
    return ENV_NAME_RE.test(value) ? value : 'BASALT_API_KEY';
}

function keyFor(rawKey, cacheId, envName) {
    let apiKey = '';
    let keySource = 'none';
    if (typeof rawKey === 'string') {
        const trimmed = rawKey.trim();
        if (trimmed !== '') {
            apiKey = trimmed;
            keyCache.set(cacheId, apiKey);
            keySource = 'config';
        }
        else if (keyCache.get(cacheId)) {
            apiKey = keyCache.get(cacheId);
            keySource = 'config';
        }
    }
    if (apiKey === '') {
        const fromEnv = typeof process !== 'undefined' && process.env ? process.env[envName] : '';
        if (typeof fromEnv === 'string' && fromEnv.trim() !== '') {
            apiKey = fromEnv.trim();
            keySource = 'env';
        }
    }
    // Last 4 characters are enough to tell configured vs not (same idea as
    // dsh-strata-radar); very short keys never expose their whole value.
    const keyHint = apiKey === '' ? null : apiKey.length >= 8 ? apiKey.slice(-4) : '';
    return { apiKey, keySource, keyHint };
}

function slugId(name, index) {
    const base = String(name ?? '').trim().toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return base || `target-${index + 1}`;
}

function readPollMs(config) {
    const rawPoll = readConfigField(config?.pollMs);
    return Number.isFinite(rawPoll) && rawPoll >= 500 && rawPoll <= 10000 ? Math.round(rawPoll) : 1000;
}

/**
 * Resolve the effective target list. Explicit `targets` win even when empty
 * (deleting every target really means "nothing monitored"). Only profiles that
 * predate `targets` fall back to the legacy single address.
 */
function resolveTargets(config) {
    const rawList = readConfigField(config?.targets);
    if (Array.isArray(rawList) && rawList.length > 0) {
        const targets = [];
        for (let index = 0; index < rawList.length; index += 1) {
            const raw = rawList[index];
            const targetName = String(readConfigField(raw?.name) ?? '').trim();
            const url = normalizeUrl(readConfigField(raw?.url));
            if (targetName === '' || url === '')
                continue;
            if (targets.some((target) => target.name === targetName))
                continue;
            const rawId = String(readConfigField(raw?.id) ?? '').trim();
            let id = rawId || slugId(targetName, index);
            if (targets.some((target) => target.id === id))
                id = `${id}-${index + 1}`;
            const envName = normalizeEnvName(readConfigField(raw?.apiKeyEnv));
            const rawKey = readConfigField(raw?.apiKey);
            const legacyKeyRaw = id === 'basalt' ? readConfigField(config?.apiKey) : '';
            // A migrated legacy target saved with a blank key can still lean on the
            // legacy key kept as a backup until the key is carried into targets.
            const effectiveRawKey = typeof rawKey === 'string' && rawKey.trim() === '' && !keyCache.has(id)
                && typeof legacyKeyRaw === 'string' && legacyKeyRaw.trim() !== ''
                ? legacyKeyRaw
                : rawKey;
            const key = keyFor(effectiveRawKey, id, envName);
            targets.push({ id, name: targetName, url, envName, ...key });
        }
        return targets;
    }
    // Explicit empty/absent targets: accept the legacy single-service fields.
    const legacyUrl = normalizeUrl(readConfigField(config?.url));
    if (legacyUrl === '')
        return [];
    const envName = normalizeEnvName(readConfigField(config?.apiKeyEnv));
    // Legacy cache id is URL-scoped, matching the old single-service behaviour
    // and keeping two different legacy profiles from sharing one cached key.
    const key = keyFor(readConfigField(config?.apiKey), `legacy:${legacyUrl}`, envName);
    return [{ id: 'basalt', name: 'basalt', url: legacyUrl, envName, ...key }];
}

/** Read one JSON endpoint; `/health` may answer 503 while loading and still carries a useful JSON body. */
async function readJson(base, path, apiKey, timeoutMs, allowStatuses = []) {
    const response = await fetch(`${base}${path}`, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: apiKey
            ? { accept: 'application/json', authorization: `Bearer ${apiKey}` }
            : { accept: 'application/json' },
    });
    if (!response.ok && !allowStatuses.includes(response.status))
        throw new Error(`${path} answered HTTP ${response.status}`);
    try {
        return await response.json();
    }
    catch {
        throw new Error(`${path} returned invalid JSON`);
    }
}

async function probeHealth(target) {
    try {
        const health = await readJson(target.url, '/health', target.apiKey, HEALTH_TIMEOUT_MS, [503]);
        lastSeen.set(target.id, Date.now());
        return { alive: true, health, error: null };
    }
    catch (error) {
        return { alive: false, health: null, error };
    }
}

function sendJson(response, status, body) {
    response.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
    });
    response.end(JSON.stringify(body));
}

/** Whether the request comes from the page this server served. */
function sameOrigin(request) {
    const origin = request.headers.origin;
    const host = request.headers.host;
    if (origin === undefined)
        return true;
    if (host === undefined)
        return false;
    return origin === `http://${host}` || origin === `https://${host}`;
}

function errText(error) {
    if (!(error instanceof Error))
        return String(error);
    if (error.name === 'TimeoutError' || error.name === 'AbortError')
        return '请求超时';
    return error.message;
}

/** Read a small JSON request body (settings page connection test). */
async function readBody(request, limit = 8192) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > limit)
            throw new Error('请求体过大');
        chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString('utf8');
}

function publicTarget(target, probe) {
    return {
        id: target.id,
        name: target.name,
        url: target.url,
        alive: probe ? probe.alive === true : false,
        keySource: target.keySource,
        keyHint: target.keyHint,
        apiKeyEnv: target.envName,
        model: probe && probe.health && typeof probe.health.model === 'string' ? probe.health.model : null,
    };
}

function targetMeta(target) {
    return target
        ? { id: target.id, name: target.name, url: target.url, apiKeyEnv: target.envName, keySource: target.keySource, keyHint: target.keyHint }
        : null;
}

export function apply(ctx, config) {
    const read = () => ({ pollMs: readPollMs(config), targets: resolveTargets(config) });

    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/basalt/radar',
        handler: async (request, response) => {
            if (request.method !== 'GET' && request.method !== 'HEAD') {
                sendJson(response, 405, { error: 'method not allowed' });
                return;
            }
            if (!sameOrigin(request)) {
                sendJson(response, 403, { error: 'cross-origin request refused' });
                return;
            }
            const settings = read();
            const query = new URLSearchParams((request.url ?? '').split('?')[1] ?? '');
            const wantedRaw = (query.get('target') ?? '').trim();
            const wanted = wantedRaw === '' ? null : settings.targets.find((t) => t.id === wantedRaw || t.name === wantedRaw) ?? null;
            const selectedReason = wanted ? 'pinned' : 'auto';

            if (settings.targets.length === 0) {
                const meta = {
                    pollMs: settings.pollMs,
                    serverUrl: null,
                    apiKeyEnv: null,
                    keyHint: null,
                    keySource: 'none',
                    target: null,
                    targetId: null,
                    targetName: null,
                    selected: null,
                    selectedReason: 'none',
                    targets: [],
                };
                sendJson(response, 200, { ...buildOffline({ reason: 'unconfigured', error: '未配置 Basalt 地址', fetchedAt: Date.now() }), ...meta });
                return;
            }

            // Probe every configured target in parallel; only the chosen target pays
            // for the rich endpoints (/v1/status, /metrics, /slots).
            const probes = await Promise.all(settings.targets.map(async (target) => {
                const probe = await probeHealth(target);
                return { target, ...probe };
            }));
            const probesById = new Map(probes.map((entry) => [entry.target.id, entry]));
            const publicTargets = probes.map((entry) => publicTarget(entry.target, entry));

            let chosen = wanted ? probesById.get(wanted.id) ?? null : null;
            if (!chosen)
                chosen = probes.find((entry) => entry.alive) ?? null;
            if (!chosen) {
                // Nothing answered: keep showing the target seen alive most recently so
                // the offline card still names a concrete endpoint.
                let recent = null;
                for (const [id, at] of lastSeen) {
                    if (!probesById.has(id))
                        continue;
                    if (recent === null || at > recent.at)
                        recent = { id, at };
                }
                chosen = (recent ? probesById.get(recent.id) : null) ?? probes[0];
            }
            const target = chosen.target;
            const meta = {
                pollMs: settings.pollMs,
                serverUrl: target.url,
                apiKeyEnv: target.envName,
                keyHint: target.keyHint,
                keySource: target.keySource,
                target: targetMeta(target),
                targetId: target.id,
                targetName: target.name,
                selected: target.id,
                selectedReason,
                targets: publicTargets,
            };
            if (!chosen.alive) {
                const offline = buildOffline({ reason: 'unreachable', error: errText(chosen.error), fetchedAt: Date.now() });
                sendJson(response, 200, { ...offline, ...meta });
                return;
            }
            // `/health` is unauthenticated; the rich endpoints need the key and may
            // not be reachable while a model is still loading. Read them in parallel
            // and tolerate any individual endpoint failing.
            const [statusR, metricsR, slotsR] = await Promise.allSettled([
                readJson(target.url, '/v1/status', target.apiKey, READ_TIMEOUT_MS),
                readJson(target.url, '/metrics', target.apiKey, READ_TIMEOUT_MS),
                readJson(target.url, '/slots', target.apiKey, READ_TIMEOUT_MS),
            ]);
            const snapshot = buildSnapshot({
                health: chosen.health,
                status: statusR.status === 'fulfilled' ? statusR.value : null,
                metrics: metricsR.status === 'fulfilled' ? metricsR.value : null,
                slots: slotsR.status === 'fulfilled' ? slotsR.value : null,
                fetchedAt: Date.now(),
            });
            sendJson(response, 200, { ...snapshot, ...meta });
        },
    }), 'basalt-radar: /basalt/radar');

    /**
     * Connection test for the settings page: probes a Basalt URL server-side.
     * POST accepts `{ url, apiKey, apiKeyEnv, targetId }` so an unsaved draft
     * can be tried; GET with `?url=` stays for scripts. A blank `apiKey` reuses
     * the saved key only when the target URL still matches the saved target, so
     * pointing a draft at a new host never sends the old host's key silently.
     */
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/basalt/radar/probe',
        handler: async (request, response) => {
            if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
                sendJson(response, 405, { error: 'method not allowed' });
                return;
            }
            if (!sameOrigin(request)) {
                sendJson(response, 403, { error: 'cross-origin request refused' });
                return;
            }
            let rawUrl = '';
            let suppliedKey = '';
            let suppliedEnv = '';
            let suppliedTargetId = '';
            if (request.method === 'POST') {
                let body = null;
                try {
                    body = JSON.parse(await readBody(request));
                }
                catch {
                    sendJson(response, 200, { ok: false, error: '请求体不是有效 JSON' });
                    return;
                }
                rawUrl = typeof body?.url === 'string' ? body.url : '';
                suppliedKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
                suppliedEnv = typeof body?.apiKeyEnv === 'string' ? body.apiKeyEnv.trim() : '';
                suppliedTargetId = typeof body?.targetId === 'string' ? body.targetId.trim() : '';
            }
            else {
                rawUrl = new URLSearchParams((request.url ?? '').split('?')[1] ?? '').get('url') ?? '';
            }
            const target = normalizeUrl(rawUrl);
            if (target === '') {
                sendJson(response, 200, { ok: false, error: '地址需以 http:// 或 https:// 开头' });
                return;
            }
            const settings = read();
            const sameUrlTarget = settings.targets.find((entry) => entry.url === target) ?? null;
            const idTarget = suppliedTargetId === '' ? null : settings.targets.find((entry) => entry.id === suppliedTargetId) ?? null;
            let probeKey = suppliedKey;
            if (probeKey === '' && idTarget && idTarget.url === target)
                probeKey = idTarget.apiKey;
            if (probeKey === '' && sameUrlTarget)
                probeKey = sameUrlTarget.apiKey;
            if (probeKey === '' && ENV_NAME_RE.test(suppliedEnv)) {
                const fromEnv = typeof process !== 'undefined' && process.env ? process.env[suppliedEnv] : '';
                if (typeof fromEnv === 'string')
                    probeKey = fromEnv.trim();
            }
            const started = Date.now();
            try {
                await readJson(target, '/health', probeKey, HEALTH_TIMEOUT_MS, [503]);
            }
            catch (error) {
                sendJson(response, 200, { ok: false, ms: Date.now() - started, error: errText(error) });
                return;
            }
            const ms = Date.now() - started;
            let auth = null;
            let warning = null;
            try {
                const metrics = await fetch(`${target}/metrics`, {
                    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
                    headers: probeKey
                        ? { accept: 'application/json', authorization: `Bearer ${probeKey}` }
                        : { accept: 'application/json' },
                });
                if (metrics.status === 401 || metrics.status === 403) {
                    auth = false;
                    warning = `API 密钥未通过认证（/metrics HTTP ${metrics.status}）`;
                }
                else if (metrics.ok) {
                    auth = true;
                }
            }
            catch { /* metrics is optional here; /health already proved reachability */ }
            sendJson(response, 200, { ok: true, ms, auth, ...(warning ? { warning } : {}) });
        },
    }), 'basalt-radar: /basalt/radar/probe');
}