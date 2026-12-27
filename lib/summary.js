/**
 * Normalise Basalt's raw monitor endpoints into the small snapshot consumed by
 * the Basalt Radar card.
 *
 * Pure functions: no I/O, no clock, no exceptions on malformed input. Every
 * numeric field is either a finite number or null; missing values stay null so
 * the UI can render `—` instead of inventing a zero.
 */

export function num(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value) {
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function arr(value) {
    return Array.isArray(value) ? value : [];
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function round1(value) {
    return Math.round(value * 10) / 10;
}

/** First finite number in the arguments. */
function firstNum(...values) {
    for (const value of values) {
        const n = num(value);
        if (n !== null)
            return n;
    }
    return null;
}

/** Last non-null number of a numeric history series. */
function lastSeries(values) {
    const list = arr(values);
    for (let i = list.length - 1; i >= 0; i -= 1) {
        const n = num(list[i]);
        if (n !== null)
            return n;
    }
    return null;
}

function rawSlots(slots) {
    if (Array.isArray(slots))
        return slots;
    if (slots && typeof slots === 'object' && Array.isArray(slots.slots))
        return slots.slots;
    return [];
}

function sumRefused(conv) {
    const parts = [num(conv?.disk_refused_budget), num(conv?.disk_refused_volume), num(conv?.disk_refused_queue)].filter((v) => v !== null);
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
}

function requestPrefill(row) {
    const prompt = num(row?.prompt_tokens);
    const reused = num(row?.reused) ?? 0;
    const ms = num(row?.prompt_ms);
    if (prompt === null || ms === null || ms <= 0)
        return null;
    const fresh = prompt - reused;
    if (fresh <= 0)
        return null;
    return fresh / (ms / 1000);
}

function bestFromRequests(requests) {
    let decode = null;
    let prefill = null;
    for (const row of requests) {
        const d = num(row?.decode_tok_s);
        if (d !== null && (decode === null || d > decode))
            decode = d;
        const p = requestPrefill(row);
        if (p !== null && (prefill === null || p > prefill))
            prefill = p;
    }
    return { decode, prefill };
}

function chooseModel(health, status, metrics, models) {
    return str(health?.model)
        ?? str(status?.model)
        ?? str(metrics?.engine?.model)
        ?? str(models.find((m) => m?.status?.value === 'loaded')?.id)
        ?? str(models.find((m) => m?.asleep === true)?.id)
        ?? str(models[0]?.id)
        ?? null;
}

function chooseSlotsTotal(model, models, engine, live) {
    const row = models.find((m) => m?.id === model);
    return firstNum(row?.basalt?.slots, live?.slots?.total, engine?.batch_slots, 1);
}

function normaliseSlots(raw, count, maxContext, requests) {
    const list = raw.slice(0, Math.max(1, count));
    const out = list.map((slot, index) => {
        const id = firstNum(slot?.id, index) ?? index;
        const promptTokens = num(slot?.prompt_tokens);
        const prefillDone = num(slot?.prefill_done);
        const prefillPct = promptTokens !== null && promptTokens > 0 && prefillDone !== null
            ? round1(clamp((prefillDone / promptTokens) * 100, 0, 100))
            : null;
        let kvReq = promptTokens !== null && promptTokens > 0 && num(slot?.reused) !== null
            ? clamp((num(slot.reused) / promptTokens) * 100, 0, 100)
            : null;
        if (kvReq === null) {
            const lastForSlot = requests.find((row) => firstNum(row?.slot) === id);
            const p = num(lastForSlot?.prompt_tokens);
            if (p !== null && p > 0 && num(lastForSlot?.reused) !== null)
                kvReq = clamp((num(lastForSlot.reused) / p) * 100, 0, 100);
        }
        const state = str(slot?.state)
            ?? (slot?.is_processing === true ? 'decoding' : 'idle');
        return {
            id,
            state,
            is_processing: slot?.is_processing === true,
            tok_s: num(slot?.tok_s),
            ctx_used: num(slot?.ctx_used),
            n_ctx: firstNum(slot?.n_ctx, maxContext),
            prompt_tokens: promptTokens,
            prefill_done: prefillDone,
            prefill_pct: prefillPct,
            prompt_ms: num(slot?.prompt_ms),
            reused: num(slot?.reused),
            kv_req: kvReq,
            ttft_s: num(slot?.ttft_s),
            started: num(slot?.started),
            draft_len: num(slot?.draft_len),
        };
    });
    // /slots is normally complete; if it was unavailable but the engine knows it
    // has N slots, still render N honest empty slots rather than a broken card.
    while (out.length < Math.max(1, count)) {
        const id = out.length;
        out.push({
            id,
            state: 'idle',
            is_processing: false,
            tok_s: null,
            ctx_used: null,
            n_ctx: maxContext,
            prompt_tokens: null,
            prefill_done: null,
            prefill_pct: null,
            prompt_ms: null,
            reused: null,
            kv_req: null,
            ttft_s: null,
            started: null,
            draft_len: null,
        });
    }
    return out;
}

/**
 * @param {object} input
 * @param {object|null} input.health   GET /health (also accepted when status is 503 loading)
 * @param {object|null} input.status   GET /v1/status
 * @param {object|null} input.metrics  GET /metrics
 * @param {object|Array|null} input.slots GET /slots
 * @param {number} [input.fetchedAt]   host clock, ms since epoch
 */
export function buildSnapshot({ health, status = null, metrics = null, slots = null, fetchedAt = Date.now() } = {}) {
    const h = health && typeof health === 'object' ? health : null;
    const st = status && typeof status === 'object' ? status : null;
    const m = metrics && typeof metrics === 'object' ? metrics : null;
    const raw = rawSlots(slots);
    const engine = m?.engine ?? {};
    const live = m?.live ?? {};
    const totals = m?.totals ?? {};
    const conv = m?.conversation ?? {};
    const history = m?.history ?? {};
    const requests = arr(m?.requests);
    const models = arr(m?.models).length ? arr(m.models) : arr(st?.models);
    const model = chooseModel(h, st, m, models);
    const activeModel = models.find((row) => row?.id === model);
    const liveState = str(live?.state) ?? str(st?.state);
    const healthLoading = h?.loading === true || h?.status === 'loading';
    const statusLoading = st?.loading === true;
    const healthAsleep = activeModel?.asleep === true || st?.asleep === true || liveState === 'asleep';
    const externalSleep = st?.external_sleep === true;
    const swap = st?.swap ?? h?.swap ?? m?.swap ?? null;
    const swapActive = swap !== null && swap !== undefined && swap !== false;
    const fetched = num(fetchedAt) ?? Date.now();

    if (h === null) {
        return buildOffline({ reason: 'unreachable', fetchedAt: fetched });
    }

    const loadedHealth = h.loaded;
    const loadedStatus = st?.loaded;
    const loading = !healthAsleep && (healthLoading || statusLoading || liveState === 'loading');
    const healthNotLoaded = loadedHealth === false || (loadedHealth === undefined && loadedStatus === false);

    let state = 'idle';
    let offline = null;
    let unload = null;

    if (healthAsleep) {
        state = 'unloaded';
        unload = { mode: 'asleep', percent: null, message: null, external: externalSleep, swap: swapActive };
    }
    else if (loading) {
        state = 'unloaded';
        const load = st?.load ?? live?.load ?? null;
        let percent = firstNum(h?.percent, st?.load?.percent, live?.load?.percent);
        const progress = num(h?.progress);
        if (percent === null && progress !== null)
            percent = clamp(progress * 100, 0, 100);
        if (percent !== null)
            percent = round1(clamp(percent, 0, 100));
        let message = str(h?.message) ?? str(load?.message);
        if (message === null && load?.kind === 'weights')
            message = '读权重';
        else if (message === null && load?.kind === 'wake')
            message = '唤醒';
        unload = { mode: 'loading', percent, message, external: externalSleep, swap: swapActive };
    }
    else if (healthNotLoaded) {
        state = 'offline';
        offline = { mode: 'noload' };
    }
    else if (liveState === 'generating' || liveState === 'reading' || liveState === 'idle') {
        state = liveState;
    }
    else {
        // Loaded, but the engine reported an unexpected state (e.g. starting):
        // infer the working state from per-slot activity, default idle.
        const active = raw.some((s) => s?.state === 'decoding') ? 'generating' : raw.some((s) => s?.state === 'prefill') ? 'reading' : 'idle';
        state = active;
    }

    const slotsTotal = chooseSlotsTotal(model, models, engine, live);
    const maxContext = firstNum(engine.max_context, h.max_context, st?.cache_max_tokens, activeModel?.meta?.n_ctx, activeModel?.context_length, activeModel?.basalt?.context_length);
    const slotsNorm = (offline || state === 'unloaded') ? [] : normaliseSlots(raw, slotsTotal, maxContext, requests);
    const decoding = slotsNorm.filter((slot) => slot.state === 'decoding');
    const parallel = decoding.length >= 2;

    // Speeds
    let decodeNow = null;
    if (state === 'generating') {
        decodeNow = num(live?.tok_s);
        if (decodeNow === null) {
            const vals = decoding.map((slot) => slot.tok_s).filter((v) => v !== null);
            if (vals.length)
                decodeNow = vals.reduce((a, b) => a + b, 0);
        }
    }
    const latestRow = requests[0] ?? null;
    const decodeLast = firstNum(latestRow?.decode_tok_s, lastSeries(history?.tok_s));
    const bestFallback = bestFromRequests(requests);
    const decodeBest = firstNum(m?.best?.decode?.tok_s, bestFallback.decode);
    const prefillBest = firstNum(m?.best?.prefill?.tok_s, bestFallback.prefill);

    let prefillNow = null;
    if (state === 'reading') {
        prefillNow = firstNum(live?.prefill_tok_s_mean, lastSeries(history?.prefill_tok_s_mean));
        if (prefillNow === null) {
            const activeSlot = slotsNorm.find((slot) => slot.state === 'prefill');
            if (activeSlot && activeSlot.prompt_ms !== null && activeSlot.prompt_ms > 0 && activeSlot.prompt_tokens !== null) {
                const fresh = activeSlot.prompt_tokens - (activeSlot.reused ?? 0);
                if (fresh > 0)
                    prefillNow = fresh / (activeSlot.prompt_ms / 1000);
            }
        }
    }
    const prefillLast = firstNum(requestPrefill(latestRow), lastSeries(history?.prefill_tok_s_mean));

    // KV / context
    const totalPrompt = num(totals.prompt);
    const totalReused = num(totals.reused);
    const kvCumulative = totalPrompt !== null && totalPrompt > 0 && totalReused !== null
        ? clamp((totalReused / totalPrompt) * 100, 0, 100)
        : null;
    const usedTokens = num(live?.kv?.used_tokens);
    const capacityTokens = num(live?.kv?.capacity_tokens);
    const kvPool = usedTokens !== null && capacityTokens !== null && capacityTokens > 0
        ? clamp((usedTokens / capacityTokens) * 100, 0, 100)
        : null;

    // Conversation cache (RAM layer + SSD layer + cumulative SSD record)
    const memBytes = num(conv.bytes);
    const memParked = num(conv.parked);
    const cacheSlots = firstNum(engine.conversation_cache_slots, conv.cache_slots);
    const cacheMibRaw = firstNum(engine.conversation_cache_mib, conv.cache_mib);
    const cacheMib = cacheMibRaw !== null && cacheMibRaw > 0 ? cacheMibRaw : null;
    const memPct = memBytes !== null && cacheMib !== null
        ? clamp((memBytes / (cacheMib * 1024 * 1024)) * 100, 0, 100)
        : null;

    const diskBudget = firstNum(conv.disk_budget, conv.disk_mib !== undefined ? num(conv.disk_mib) : null);
    const budgetBytes = diskBudget !== null && num(conv.disk_budget) === null && conv.disk_mib !== undefined
        ? diskBudget * 1024 * 1024
        : diskBudget;
    const diskCounted = num(conv.disk_counted);
    const diskFiles = num(conv.disk_files);
    const diskPct = diskCounted !== null && budgetBytes !== null && budgetBytes > 0
        ? clamp((diskCounted / budgetBytes) * 100, 0, 100)
        : null;
    const restoredMs = num(conv.restored_ms);

    return {
        ok: true,
        reachable: true,
        fetchedAt: fetched,
        state,
        offline,
        unload,
        phase: str(live?.phase),
        model,
        engine: {
            version: str(engine.version) ?? str(engine.engine) ?? str(st?.engine),
            slotsTotal,
            maxContext,
            running: firstNum(st?.concurrency?.running, engine.running, live?.slots?.active),
            queued: firstNum(st?.concurrency?.queued, live?.queued, live?.slots?.queue_depth),
            preempted: firstNum(st?.concurrency?.preempted, engine.preempted),
            elasticCeiling: firstNum(engine.elastic_kv_ceiling, st?.context?.elastic_kv_ceiling),
        },
        speeds: {
            decodeNow: decodeNow === null ? null : round1(decodeNow),
            decodeLast: decodeLast === null ? null : round1(decodeLast),
            prefillNow: prefillNow === null ? null : Math.round(prefillNow),
            prefillLast: prefillLast === null ? null : Math.round(prefillLast),
            decodeBest: decodeBest === null ? null : round1(decodeBest),
            prefillBest: prefillBest === null ? null : Math.round(prefillBest),
            parallel,
        },
        slots: slotsNorm,
        kv: {
            cumulative: kvCumulative === null ? null : round1(kvCumulative),
            pool: kvPool === null ? null : round1(kvPool),
        },
        latestRequest: latestRow ? {
            id: str(latestRow.id),
            finish: str(latestRow.finish),
            time: num(latestRow.time),
            slot: num(latestRow.slot),
            ttft_s: num(latestRow.ttft_s),
            decode_tok_s: num(latestRow.decode_tok_s),
            prompt_tokens: num(latestRow.prompt_tokens),
            reused: num(latestRow.reused),
            prompt_ms: num(latestRow.prompt_ms),
        } : null,
        conversation: {
            mem: {
                parked: memParked,
                slots: cacheSlots,
                bytes: memBytes,
                cache_mib: cacheMib,
                pct: memPct === null ? null : round1(memPct),
                evictions: num(conv.evictions),
                refused: num(conv.refused),
                restored: num(conv.restored),
                restored_ms: restoredMs,
            },
            disk: {
                files: diskFiles,
                counted: diskCounted,
                budget: budgetBytes,
                pct: diskPct === null ? null : round1(diskPct),
                restored_ms: restoredMs,
                written: num(conv.disk_written),
                streamed: num(conv.disk_streamed),
                streamed_bytes: num(conv.disk_streamed_bytes),
                kv_in_files: num(conv.disk_kv_in_files),
                read_bytes: num(conv.disk_read_bytes),
                restored_count: num(conv.disk_restored),
                evicted: num(conv.disk_evicted),
                dropped: num(conv.disk_dropped),
                refused: sumRefused(conv),
            },
        },
        sources: {
            health: true,
            status: st !== null,
            metrics: m !== null,
            slots: raw.length > 0,
        },
    };
}

/** A transport-level absence; the client decides whether to show last-known data. */
export function buildOffline({ reason = 'unreachable', error = null, fetchedAt = Date.now() } = {}) {
    return {
        ok: false,
        reachable: false,
        fetchedAt: num(fetchedAt) ?? Date.now(),
        state: 'offline',
        offline: { mode: reason },
        error: str(error),
        unload: null,
        phase: null,
        model: null,
        engine: { version: null, slotsTotal: 0, maxContext: null, running: null, queued: null, preempted: null, elasticCeiling: null },
        speeds: { decodeNow: null, decodeLast: null, prefillNow: null, prefillLast: null, decodeBest: null, prefillBest: null, parallel: false },
        slots: [],
        kv: { cumulative: null, pool: null },
        latestRequest: null,
        conversation: {
            mem: { parked: null, slots: null, bytes: null, cache_mib: null, pct: null, evictions: null, refused: null, restored: null, restored_ms: null },
            disk: {
                files: null, counted: null, budget: null, pct: null, restored_ms: null,
                written: null, streamed: null, streamed_bytes: null, kv_in_files: null, read_bytes: null,
                restored_count: null, evicted: null, dropped: null, refused: null,
            },
        },
        sources: { health: false, status: false, metrics: false, slots: false },
    };
}