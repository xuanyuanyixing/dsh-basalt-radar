import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildOffline, buildSnapshot } from '../lib/summary.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = path.join(here, 'fixtures', 'basalt-snapshot-2026-12-19.json');

function richInput() {
    const mb = 1024 * 1024;
    return {
        fetchedAt: 1790000000000,
        health: { status: 'ok', model: 'Example-Model-30B', max_context: 524288, loaded: true, loading: false, percent: null },
        status: {
            loaded: true, loading: false, asleep: false, external_sleep: false, swap: null, model: 'Example-Model-30B',
            models: [{ id: 'Example-Model-30B', status: { value: 'loaded' }, basalt: { slots: 2 }, meta: { n_ctx: 524288 } }],
            concurrency: { running: 2, queued: 0, preempted: 0 },
        },
        metrics: {
            engine: { model: 'Example-Model-30B', max_context: 524288, version: 'Basalt-RTX40-v0.3.12', conversation_cache_mib: 6144, conversation_cache_slots: 6, batch_slots: 2 },
            live: {
                state: 'generating', tok_s: 81.5, prefill_tok_s_mean: null, phase: null,
                slots: { total: 2, active: 2 },
                kv: { used_tokens: 800, capacity_tokens: 6400 },
            },
            totals: { prompt: 1000, reused: 873 },
            best: { decode: { tok_s: 120.4 }, prefill: { tok_s: 11062.4 } },
            requests: [{
                id: 'r_2', slot: 1, finish: 'stop', time: 1790000000, prompt_tokens: 100, reused: 90,
                prompt_ms: 20, decode_tok_s: 38.9, ttft_s: 0.32, output_tokens: 10,
            }],
            history: { tok_s: [40, 38.9], prefill_tok_s_mean: [5000, 5030] },
            conversation: {
                parked: 1, bytes: Math.round(6144 * 0.45) * mb, evictions: 3, refused: 0, restored: 4, restored_ms: 7300,
                disk_files: 22, disk_counted: Math.round(300 * 0.0526 * mb), disk_budget: 300 * mb, disk_bytes: 999,
                disk_written: 24, disk_streamed: 18, disk_streamed_bytes: Math.round(42.6 * 1024 * mb),
                disk_kv_in_files: 3, disk_read_bytes: Math.round(12.3 * 1024 * mb), disk_restored: 4,
                disk_evicted: 3, disk_dropped: 1, disk_refused_budget: 1, disk_refused_volume: 1, disk_refused_queue: 1,
            },
        },
        slots: [
            { id: 0, state: 'decoding', tok_s: 42.6, ctx_used: 106000, n_ctx: 524288, prompt_tokens: 1000, reused: 993, prefill_done: 1000, ttft_s: 0.3, started: 100 },
            { id: 1, state: 'decoding', tok_s: 38.9, ctx_used: 96000, n_ctx: 524288, prompt_tokens: 100, reused: 98, prefill_done: 100, ttft_s: 0.32, started: 101 },
        ],
    };
}

test('parallel generating snapshot maps speeds, slots, KV and cache', () => {
    const s = buildSnapshot(richInput());
    assert.equal(s.ok, true);
    assert.equal(s.state, 'generating');
    assert.equal(s.model, 'Example-Model-30B');
    assert.equal(s.engine.slotsTotal, 2);
    assert.equal(s.speeds.decodeNow, 81.5);
    assert.equal(s.speeds.parallel, true);
    assert.equal(s.speeds.decodeLast, 38.9);
    assert.equal(s.speeds.prefillLast, 500);
    assert.equal(s.speeds.decodeBest, 120.4);
    assert.equal(s.speeds.prefillBest, 11062);
    assert.equal(s.slots.length, 2);
    assert.equal(s.slots[0].state, 'decoding');
    assert.equal(s.slots[0].tok_s, 42.6);
    assert.equal(s.slots[0].prefill_pct, 100);
    assert.equal(s.slots[0].kv_req, 99.3);
    assert.equal(s.slots[1].kv_req, 98);
    assert.equal(s.kv.cumulative, 87.3);
    assert.equal(s.kv.pool, 12.5);
    assert.equal(s.conversation.mem.parked, 1);
    assert.equal(s.conversation.mem.slots, 6);
    assert.equal(s.conversation.mem.cache_mib, 6144);
    assert.equal(s.conversation.mem.pct, 45);
    assert.equal(s.conversation.disk.files, 22);
    assert.equal(s.conversation.disk.budget, 300 * 1024 * 1024);
    assert.equal(s.conversation.disk.pct, 5.3);
    assert.equal(s.conversation.disk.evicted, 3);
    assert.equal(s.conversation.disk.dropped, 1);
    assert.equal(s.conversation.disk.refused, 3);
    assert.equal(s.conversation.disk.restored_ms, 7300);
    assert.equal(s.latestRequest.id, 'r_2');
    assert.equal(s.latestRequest.finish, 'stop');
});

test('reading state carries live prefill and per-slot progress', () => {
    const input = richInput();
    input.metrics.live.state = 'reading';
    input.metrics.live.tok_s = null;
    input.metrics.live.prefill_tok_s_mean = 5030;
    input.slots = [{ id: 0, state: 'prefill', prompt_tokens: 1000, prefill_done: 620, reused: 100, prompt_ms: 200, ctx_used: 120000, n_ctx: 524288 }];
    input.status.models[0].basalt.slots = 1;
    const s = buildSnapshot(input);
    assert.equal(s.state, 'reading');
    assert.equal(s.speeds.prefillNow, 5030);
    assert.equal(s.speeds.decodeNow, null);
    assert.equal(s.slots.length, 1);
    assert.equal(s.slots[0].state, 'prefill');
    assert.equal(s.slots[0].prefill_pct, 62);
    assert.equal(s.engine.slotsTotal, 1);
});

test('idle state keeps cumulative KV and parked context', () => {
    const input = richInput();
    input.metrics.live.state = 'idle';
    input.metrics.live.tok_s = null;
    input.slots = [
        { id: 0, state: 'idle', ctx_used: 108255, n_ctx: 524288, tok_s: 0 },
        { id: 1, state: 'idle', ctx_used: 0, n_ctx: 524288, tok_s: 0 },
    ];
    const s = buildSnapshot(input);
    assert.equal(s.state, 'idle');
    assert.equal(s.speeds.decodeNow, null);
    assert.equal(s.speeds.decodeLast, 38.9);
    assert.equal(s.kv.cumulative, 87.3);
    assert.equal(s.slots[0].ctx_used, 108255);
});

test('loading sub-state reads percent/message from 503 health shape', () => {
    const input = richInput();
    input.health = { status: 'loading', loaded: false, loading: true, progress: 0.47, message: '读权重' };
    input.status = null;
    input.metrics = null;
    input.slots = null;
    const s = buildSnapshot(input);
    assert.equal(s.state, 'unloaded');
    assert.equal(s.offline, null);
    assert.equal(s.unload.mode, 'loading');
    assert.equal(s.unload.percent, 47);
    assert.equal(s.unload.message, '读权重');
    assert.equal(s.slots.length, 0);
});

test('loading percent null stays null rather than fake zero', () => {
    const input = richInput();
    input.health = { status: 'loading', loaded: false, loading: true, percent: null };
    input.status = { load: { percent: null, kind: 'weights' } };
    const s = buildSnapshot(input);
    assert.equal(s.unload.mode, 'loading');
    assert.equal(s.unload.percent, null);
    assert.equal(s.unload.message, '读权重');
});

test('asleep sub-state exposes external_sleep and swap flags', () => {
    const input = richInput();
    input.health = { status: 'ok', loaded: true, loading: false };
    input.status = { loaded: true, asleep: true, external_sleep: true, swap: { from: 'a', to: 'b', phase: 'load' } };
    const s = buildSnapshot(input);
    assert.equal(s.state, 'unloaded');
    assert.equal(s.unload.mode, 'asleep');
    assert.equal(s.unload.external, true);
    assert.equal(s.unload.swap, true);
});

test('health reachable but not loaded is offline noload', () => {
    const input = richInput();
    input.health = { status: 'ok', loaded: false, loading: false, percent: null };
    const s = buildSnapshot(input);
    assert.equal(s.state, 'offline');
    assert.equal(s.offline.mode, 'noload');
    assert.equal(s.unload, null);
    assert.equal(s.slots.length, 0);
});

test('missing health returns offline unreachable', () => {
    const s = buildSnapshot({ health: null });
    assert.equal(s.ok, false);
    assert.equal(s.reachable, false);
    assert.equal(s.state, 'offline');
    assert.equal(s.offline.mode, 'unreachable');
    assert.equal(buildOffline().state, 'offline');
});

test('snapshot handles missing fields as null, never NaN', () => {
    const s = buildSnapshot({ health: { loaded: true, status: 'ok' }, metrics: { engine: {}, live: { state: 'idle' }, conversation: {}, totals: {} }, slots: [] });
    assert.equal(s.state, 'idle');
    assert.equal(s.slots.length, 1);
    assert.equal(s.slots[0].id, 0);
    assert.equal(s.slots[0].tok_s, null);
    assert.equal(s.kv.cumulative, null);
    assert.equal(s.kv.pool, null);
    assert.equal(s.conversation.mem.pct, null);
    assert.equal(s.conversation.disk.pct, null);
    assert.equal(s.conversation.disk.refused, null);
    assert.equal(s.speeds.decodeNow, null);
    assert.ok(s.speeds.decodeLast === null);
    for (const value of Object.values(s.speeds)) {
        if (typeof value === 'number')
            assert.ok(Number.isFinite(value));
    }
});

test('recorded snapshot fixture parses cleanly', () => {
    const raw = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8').replace(/^\uFEFF/, ''));
    const s = buildSnapshot({ health: raw.health, metrics: raw.metrics, status: null, slots: null, fetchedAt: 1 });
    assert.equal(s.state, 'idle');
    assert.equal(s.model, 'Example-Model-30B');
    assert.equal(s.engine.slotsTotal, 2);
    assert.equal(s.conversation.mem.parked, 2);
    assert.equal(s.conversation.mem.slots, 4);
    assert.equal(s.conversation.mem.cache_mib, null);
    assert.equal(s.conversation.mem.pct, null);
    assert.ok(s.kv.cumulative > 80 && s.kv.cumulative < 95);
    assert.equal(s.conversation.disk.files, null);
});

test('live v0.3.17 metrics read cache size and budget from conversation', () => {
    const s = buildSnapshot({
        fetchedAt: 1790000000000,
        health: { status: 'ok', model: 'Example-Model-30B-Q8', max_context: 524288, loaded: false, loading: false },
        status: { loaded: false, loading: false, asleep: false, swap: null, model: 'Example-Model-30B-Q8', models: [{ id: 'Example-Model-30B-Q8', basalt: { slots: 1 } }] },
        metrics: {
            engine: {},
            live: { state: 'unloaded', slots: { total: 1, active: 0 }, kv: { used_tokens: 0, capacity_tokens: null } },
            totals: { prompt: 0, reused: 0 },
            best: {},
            requests: [],
            conversation: { cache_mib: 4096, cache_slots: 6, disk_mib: 307200 },
        },
        slots: [],
    });
    assert.equal(s.state, 'offline');
    assert.equal(s.offline.mode, 'noload');
    assert.equal(s.engine.slotsTotal, 1);
    assert.equal(s.slots.length, 0);
    assert.equal(s.conversation.mem.cache_mib, 4096);
    assert.equal(s.conversation.mem.slots, 6);
    assert.equal(s.conversation.mem.pct, null);
    assert.equal(s.conversation.disk.budget, 300 * 1024 * 1024 * 1024);
    assert.equal(s.conversation.disk.pct, null);
    assert.equal(s.kv.pool, null);
});