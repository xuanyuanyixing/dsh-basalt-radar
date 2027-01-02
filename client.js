/**
 * Client half of the Basalt Radar bundle (F integrated layout, 260px).
 *
 * One small pill in the composer dock; hover (or pin with a click) opens the
 * fixed 260px card above it. Decode / Prefill are engine-wide, the focal slot
 * tab shares a box with the per-request KV hit and context readings, and the
 * cache block combines the RAM hot tier, SSD tier and the persistent SSD
 * record. Events are diffed from the same conversation counters, so the record
 * row, slot tabs and footer sign always agree.
 */
window.__ModuleLoader__.load({
    id: 'dsh-basalt-radar',
    factory(require) {
        const React = require('react');
        const h = React.createElement;
        const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React;

        const STYLE_ID = 'dsh-basalt-radar-style';
        const HOVER_OUT_MS = 300;
        const CARD_W = 260;
        const EVENT_MS = 2800;
        const FLASH_MS = 560;

        const CSS = `
.bras-root{position:relative;display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:1.3;white-space:nowrap;font-variant-numeric:tabular-nums;
--bras-bg:light-dark(rgb(255,255,255),rgb(21,21,23));
--bras-surface:light-dark(rgb(255,255,255),rgb(35,35,36));
--bras-pill:light-dark(rgb(255,255,255),rgb(44,44,46));
--bras-surface-2:light-dark(rgb(245,246,247),rgb(53,54,56));
--bras-surface-3:light-dark(rgb(249,250,251),rgb(35,35,36));
--bras-border:light-dark(rgba(0,0,0,.10),rgba(255,255,255,.12));
--bras-border-1:light-dark(rgba(0,0,0,.04),rgba(255,255,255,.06));
--bras-border-3:light-dark(rgba(0,0,0,.12),rgba(255,255,255,.16));
--bras-text:light-dark(rgb(15,17,21),rgb(249,250,251));
--bras-text-2:light-dark(rgb(75,85,99),rgb(207,211,214));
--bras-text-3:light-dark(rgb(97,102,107),rgb(173,178,184));
--bras-text-4:light-dark(rgb(107,114,128),rgb(151,157,166));
--bras-accent:light-dark(rgb(3,105,161),rgb(56,189,248));
--bras-green:light-dark(rgb(34,197,94),rgb(34,197,94));
--bras-amber:light-dark(rgb(245,158,11),rgb(245,158,11));
--bras-amber-text:light-dark(rgb(146,64,14),rgb(245,158,11));
--bras-red:light-dark(rgb(180,35,24),rgb(248,113,113));
--bras-grey-dot:light-dark(rgb(107,114,128),rgb(161,161,170));
--bras-track:light-dark(rgb(228,228,231),rgb(63,63,70));
--bras-red-bg:light-dark(rgba(180,35,24,.10),rgba(248,113,113,.14));
--bras-amber-bg:light-dark(rgba(245,158,11,.14),rgba(245,158,11,.14));
--bras-elev:0 0 0 .5px var(--bras-border-3),0 4px 14px rgba(0,0,0,.10);
font-family:inherit}
.bras-root *,.bras-card *{box-sizing:border-box}
.bras-pill{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border:1px solid var(--bras-border);border-radius:999px;background:var(--bras-pill);color:var(--bras-text);font-size:12px;line-height:1.3;white-space:nowrap;cursor:pointer;user-select:none;transition:border-color 140ms ease-out,background-color 180ms ease-out}
.bras-pill:hover{border-color:var(--bras-border-3)}
.bras-pill:focus-visible{outline:2px solid var(--bras-accent);outline-offset:2px}
.bras-pill.bras-pinned{border-color:var(--bras-accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--bras-accent) 26%,transparent)}
.bras-pill.bras-wait{cursor:default;color:var(--bras-text-3)}
.bras-pill-state{font-weight:600;color:var(--bras-text)}
.bras-pill-main{color:var(--bras-text-2);font-size:12px;font-variant-numeric:tabular-nums}
.bras-dot{display:inline-block;width:7px;height:7px;border-radius:50%;flex:none}
.bras-pill .bras-dot{width:8px;height:8px}
.bras-dot-idle{background:var(--bras-grey-dot)}
.bras-dot-prefill{background:var(--bras-accent)}
.bras-dot-gen{background:var(--bras-green)}
.bras-dot-unload,.bras-dot-offline{background:transparent;border:1.5px solid var(--bras-text-4)}
.bras-dot-fault{background:var(--bras-red)}
.bras-breathe{animation:brasBreathe 2.4s ease-in-out infinite}
@keyframes brasBreathe{0%,100%{opacity:1}50%{opacity:.5}}

.bras-card{position:fixed;z-index:100;width:260px;max-width:calc(100vw - 16px);background:var(--bras-surface);border:1px solid var(--bras-border);border-radius:10px;box-shadow:var(--bras-elev);padding:9px 10px 8px;font-size:10px;line-height:1.45;color:var(--bras-text);font-variant-numeric:tabular-nums;text-align:left;white-space:normal;overflow:hidden;cursor:default;user-select:none;animation:brasIn 140ms ease-out;transition:background-color 180ms ease-out,border-color 180ms ease-out,color 180ms ease-out}
@keyframes brasIn{from{opacity:0;transform:translateY(3px) scale(.985)}to{opacity:1;transform:none}}
.bras-card button{font:inherit;margin:0;padding:0}
.bras-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
.bras-st{display:flex;align-items:center;gap:4px;flex:none;white-space:nowrap;font-size:10px}
.bras-st b{font-weight:650;color:var(--bras-text)}
.bras-st-sub{color:var(--bras-text-3);font-size:9.5px}
.bras-st-sub.bras-fault{color:var(--bras-red);font-weight:600}
.bras-model{font-size:9px;color:var(--bras-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;text-align:right}

.bras-speeds{display:flex;justify-content:space-between;gap:8px;margin:0 0 8px}
.bras-scol{flex:1 1 0;min-width:0}
.bras-scol.bras-right{text-align:right}
.bras-slab{font-size:9px;color:var(--bras-text-3);font-weight:500}
.bras-last-tag{font-size:8px;font-weight:400;color:var(--bras-text-4);margin-left:3px}
.bras-mode-tag{font-size:8px;font-weight:500;color:var(--bras-accent);margin-left:3px}
.bras-snum{font-size:27px;font-weight:700;line-height:1.05;letter-spacing:-.02em;margin-top:1px}
.bras-snum small{font-size:9px;font-weight:500;color:var(--bras-text-3);margin-left:2px;letter-spacing:0}
.bras-val{display:inline-block;animation:brasValIn 160ms ease-out}
@keyframes brasValIn{from{opacity:.35;transform:translateY(1px)}to{opacity:1;transform:none}}
.bras-ssub{font-size:8.5px;color:var(--bras-text-3);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bras-pbar-row{display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:4px}
.bras-pbar{height:4px;border-radius:999px;background:var(--bras-track);overflow:hidden;flex:1;max-width:76px}
.bras-pbar i{display:block;height:100%;border-radius:999px;background:var(--bras-accent)}
.bras-ppct{font-size:9px;font-weight:600;flex:none}

.bras-quiet{font-size:11.5px;font-weight:650;line-height:1.5;letter-spacing:-.005em;margin:0 0 5px;color:var(--bras-text);white-space:normal}
.bras-qtime{color:var(--bras-text-2);font-weight:500}
.bras-dimspeeds{display:flex;justify-content:space-between;font-size:9px;color:var(--bras-text-3);margin:0 0 7px}
.bras-dimspeeds b{color:var(--bras-text-2);font-weight:600;margin-left:3px}
.bras-dimspeeds i{font-style:normal;color:var(--bras-text-4);font-size:8px;margin-left:2px}

.bras-speed-stale .bras-snum,.bras-speed-stale .bras-slab{color:var(--bras-text-3)}

.bras-quietbox{margin:0 0 2px}
.bras-quietbox .bras-quiet{margin-bottom:5px}
.bras-quietbox .bras-pbar-row{justify-content:flex-start;gap:6px}
.bras-unloadbar{height:4px;border-radius:999px;background:var(--bras-track);overflow:hidden;margin-top:5px;flex:1}
.bras-unloadbar i{display:block;height:100%;border-radius:999px;background:var(--bras-text-4);transition:width 300ms cubic-bezier(.25,.8,.25,1)}
.bras-unload-pct{font-size:9px;font-weight:600;color:var(--bras-text-3);min-width:24px;text-align:right}

.bras-focusgroup{margin-top:7px}
.bras-tabrow{display:flex;align-items:flex-end;gap:5px;padding:0 4px;position:relative;z-index:1}
.bras-sl{display:inline-flex;align-items:center;gap:2px;white-space:nowrap}
.bras-tab{appearance:none;border:1px solid transparent;border-bottom:0;border-radius:7px 7px 0 0;padding:3px 5px 2px;margin-bottom:-1px;background:transparent;color:var(--bras-text);font-size:9px;line-height:1.3;cursor:default}
.bras-tab:disabled{opacity:1;color:inherit}
.bras-tab.bras-can-switch{cursor:pointer}
.bras-tab.bras-can-switch:hover{background:color-mix(in srgb,var(--bras-accent) 5%,transparent)}
.bras-tab.bras-on{border-color:color-mix(in srgb,var(--bras-accent) 55%,var(--bras-border));background:color-mix(in srgb,var(--bras-accent) 7%,var(--bras-surface))}
.bras-tab.bras-can-switch.bras-on{cursor:pointer}
.bras-sl-id{font-size:8.5px;color:var(--bras-text-3)}
.bras-tab b{font-size:9px;font-weight:600;color:var(--bras-text);margin:0 1px}
.bras-sl-v{font-size:8.5px;color:var(--bras-text-3)}
.bras-focusgroup.bras-unloaded .bras-tab{border:1px solid var(--bras-border-1);border-bottom:0;background:transparent;color:var(--bras-text-3);margin-bottom:-1px}
.bras-focusgroup.bras-unloaded .bras-tab b{color:var(--bras-text-3);font-weight:600}

.bras-req{border:1px solid color-mix(in srgb,var(--bras-accent) 45%,var(--bras-border));border-radius:2px 8px 8px 8px;padding:5px 7px 6px;background:color-mix(in srgb,var(--bras-accent) 7%,transparent);margin:0}
.bras-focusgroup.bras-right .bras-req{border-radius:8px 2px 8px 8px}
.bras-focusgroup.bras-unloaded .bras-req{border-color:var(--bras-border);background:transparent;border-radius:8px}
.bras-qrow{margin-bottom:3.5px}
.bras-qrow:last-child{margin-bottom:0}
.bras-qt{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:9px;white-space:nowrap}
.bras-ql{color:var(--bras-text-3);font-size:9px}
.bras-qv{color:var(--bras-text-3);font-size:8.5px}
.bras-qv b{font-size:10px;font-weight:650;color:var(--bras-text);margin-right:2px}
.bras-qv i{font-style:normal;color:var(--bras-text-4);margin-right:1px}
.bras-qbar{height:3px;border-radius:999px;background:var(--bras-track);overflow:hidden;margin-top:2px}
.bras-qbar i{display:block;height:100%;border-radius:999px;background:var(--bras-accent);transition:width 300ms cubic-bezier(.25,.8,.25,1)}

.bras-cacheblock{border:1px solid var(--bras-border-1);border-radius:6px;padding:4px 6px 5px;margin:5px 0 5px}
.bras-cbhead{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2px;font-size:8.5px;color:var(--bras-text-4)}
.bras-cbhead b{font-size:9px;font-weight:650;color:var(--bras-text-2);letter-spacing:.02em}
.bras-cbcols{display:grid;grid-template-columns:1fr 1fr}
.bras-tier{min-width:0}
.bras-tier + .bras-tier{border-left:1px solid var(--bras-border-1);padding-left:7px;margin-left:7px}
.bras-tl{font-size:8.5px;color:var(--bras-text-3);white-space:nowrap}
.bras-tlhead{display:flex;justify-content:space-between;align-items:baseline;gap:4px}
.bras-trs{font-size:7.8px;font-weight:500;color:var(--bras-text-3);white-space:nowrap}
.bras-trs b{font-weight:650;color:var(--bras-text-2)}
.bras-tv{font-size:14px;font-weight:700;line-height:1.2;letter-spacing:-.01em;white-space:nowrap}
.bras-tier .bras-tv{font-size:14px}
.bras-tv small{font-size:8.5px;font-weight:500;color:var(--bras-text-3);margin-left:3px;letter-spacing:0}
.bras-tbar{height:3.5px;border-radius:999px;background:var(--bras-track);overflow:hidden;margin:3px 0 2px}
.bras-tier .bras-tbar{margin:3px 0 2px}
.bras-tbar i{display:block;height:100%;border-radius:999px;background:var(--bras-accent);transition:width 300ms cubic-bezier(.25,.8,.25,1)}
.bras-ts{font-size:8.5px;color:var(--bras-text-3);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.bras-ssdrec{border-top:1px solid var(--bras-border-1);margin-top:5px;padding-top:4px;display:grid;grid-template-columns:42px minmax(0,1fr);column-gap:4px;row-gap:1px;font-size:8.5px;line-height:1.5;color:var(--bras-text-3)}
.bras-rtag{color:var(--bras-text-2);font-weight:650;white-space:nowrap;grid-row:span 3;padding-top:0}
.bras-rk{font-size:8px;color:var(--bras-text-4);margin-right:3px;letter-spacing:.02em}
.bras-rline{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bras-ssdrec b{font-weight:650;color:var(--bras-text-2)}
.bras-rsep{color:var(--bras-text-4);padding:0 1px}
.bras-flash-amber{animation:brasFlashAmber 560ms ease-out;border-radius:3px}
.bras-flash-red{animation:brasFlashRed 560ms ease-out;border-radius:3px}
@keyframes brasFlashAmber{0%{background:var(--bras-amber-bg)}100%{background:transparent}}
@keyframes brasFlashRed{0%{background:var(--bras-red-bg)}100%{background:transparent}}

.bras-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:5px;padding-top:4px;border-top:1px solid var(--bras-border-1);font-size:9px;color:var(--bras-text-3);min-height:17px}
.bras-foot-main{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bras-pinhint{flex:none;font-size:8.5px;line-height:1.3;color:var(--bras-text-4);white-space:nowrap}
.bras-pinhint-on{color:var(--bras-accent);font-weight:600}
.bras-card.bras-draggable{cursor:grab;touch-action:none}
.bras-card.bras-dragging{cursor:grabbing}
.bras-card.bras-draggable .bras-tab.bras-can-switch{cursor:pointer}
.bras-ev{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:4px;font-size:8.5px;font-weight:600;line-height:1.5}
.bras-ev-amber{background:var(--bras-amber-bg);color:var(--bras-amber-text)}
.bras-ev-red{background:var(--bras-red-bg);color:var(--bras-red)}

@media (prefers-reduced-motion: reduce){
.bras-card,.bras-val,.bras-breathe,.bras-flash-amber,.bras-flash-red{animation:none}
.bras-pbar i,.bras-unloadbar i,.bras-qbar i,.bras-tbar i,.bras-pill,.bras-card{transition:none}
.bras-settings .bs-dot-following{animation:none}
}

/* Multi-target pill switcher (only rendered when more than one target is configured) */
.bras-target-btn{display:inline-flex;align-items:center;max-width:58px;height:15px;margin-left:1px;padding:0 5px;border:1px solid var(--bras-border);border-radius:5px;background:color-mix(in srgb,var(--bras-text) 5%,transparent);color:var(--bras-text-3);font-size:9.5px;font-weight:500;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;flex:none;user-select:none}
.bras-target-btn:hover{color:var(--bras-text);border-color:var(--bras-border-3)}
.bras-target-btn:focus-visible{outline:2px solid var(--bras-accent);outline-offset:1px}

/* Settings page (plugins.bundle.config) — usability-first monitor services form */
.bras-settings{width:100%;border:1px solid var(--bs-border);border-radius:14px;overflow:clip;position:relative;background:var(--bs-bg);color:var(--bs-text);font-size:12px;line-height:1.5;font-variant-numeric:tabular-nums;font-family:inherit;
--bs-bg:light-dark(#ffffff,#15171a);
--bs-surface-2:light-dark(#f8f8f6,#1a1d21);
--bs-surface-3:light-dark(#f0f0ec,#22262c);
--bs-editor:light-dark(#fbfbf9,#111316);
--bs-input:light-dark(#ffffff,#0f1114);
--bs-seg-on:light-dark(#ffffff,#2a2f37);
--bs-border:light-dark(rgba(15,23,42,.09),rgba(255,255,255,.085));
--bs-border-2:light-dark(rgba(15,23,42,.17),rgba(255,255,255,.16));
--bs-border-3:light-dark(rgba(15,23,42,.28),rgba(255,255,255,.28));
--bs-text:light-dark(#15181e,#f1f3f5);
--bs-text2:light-dark(#5c6574,#a4abb5);
--bs-text3:light-dark(#6a7382,#8a93a0);
--bs-sky:light-dark(#0279b8,#67c7ff);
--bs-sky-soft:light-dark(rgba(2,121,184,.085),rgba(56,189,248,.13));
--bs-sky-border:light-dark(rgba(2,121,184,.30),rgba(56,189,248,.36));
--bs-green:light-dark(#15803d,#4ade80);
--bs-green-soft:light-dark(rgba(21,128,61,.09),rgba(74,222,128,.11));
--bs-green-border:light-dark(rgba(21,128,61,.25),rgba(74,222,128,.30));
--bs-amber:light-dark(#b45309,#fbbf24);
--bs-amber-soft:light-dark(rgba(180,83,9,.09),rgba(251,191,36,.11));
--bs-amber-border:light-dark(rgba(180,83,9,.28),rgba(251,191,36,.32));
--bs-red:light-dark(#be123c,#fb7185);
--bs-red-soft:light-dark(rgba(225,29,72,.08),rgba(251,113,133,.11));
--bs-red-border:light-dark(rgba(190,18,60,.32),rgba(251,113,133,.38));
--bs-primary:light-dark(#15181e,#f1f3f5);
--bs-primary-ink:light-dark(#ffffff,#15171a);
--bs-shadow:light-dark(0 14px 40px rgba(15,23,42,.09),0 22px 64px rgba(0,0,0,.42));
--bs-backdrop:light-dark(rgba(15,23,42,.32),rgba(3,5,8,.62));
--bs-toast-bg:light-dark(#1c1f24,#f1f3f5);
--bs-toast-ink:light-dark(#f4f5f7,#14171c);
--bs-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace}
.bras-settings *,.bras-settings *::before,.bras-settings *::after{box-sizing:border-box}
.bras-settings button,.bras-settings input{font:inherit;margin:0}
.bras-settings button{cursor:pointer}
.bras-settings button:disabled{cursor:not-allowed}
.bras-settings :focus-visible{outline:2px solid var(--bs-sky);outline-offset:2px}

.bs-head{position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:17px 24px 15px;background:color-mix(in srgb,var(--bs-bg) 91%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid var(--bs-border)}
.bs-title{display:flex;align-items:center;gap:11px;min-width:0}
.bs-logo{width:36px;height:36px;border-radius:10px;flex:none;display:grid;place-items:center;color:var(--bs-sky);background:var(--bs-sky-soft);border:1px solid var(--bs-sky-border)}
.bs-eyebrow{font-size:9.5px;font-weight:700;letter-spacing:.15em;color:var(--bs-sky);line-height:1.2}
.bs-head h1{margin:3px 0 0;font-size:18.5px;font-weight:650;letter-spacing:-.01em;line-height:1.2;color:var(--bs-text)}
.bs-head-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.bs-save-state{display:inline-flex;align-items:center;gap:6px;margin-right:4px;font-size:11.5px;color:var(--bs-text3);white-space:nowrap}
.bs-save-state i{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.85;flex:none}
.bs-save-state.ok{color:var(--bs-text3)}
.bs-save-state.dirty,.bs-save-state.warn{color:var(--bs-amber)}
.bs-save-state.busy{color:var(--bs-sky)}
.bs-save-state.err{color:var(--bs-red)}
.bs-save-state.muted{color:var(--bs-text3)}

.bs-btn{height:32px;padding:0 12px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--bs-text2);font-size:12px;font-weight:550;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:background-color .15s,border-color .15s,color .15s,opacity .15s}
.bs-btn:hover:not(:disabled){background:var(--bs-surface-3);color:var(--bs-text)}
.bs-btn:disabled{opacity:.38}
.bs-btn.primary{background:var(--bs-primary);color:var(--bs-primary-ink);border-color:var(--bs-primary);font-weight:650;padding:0 14px}
.bs-btn.primary:hover:not(:disabled){background:var(--bs-primary);color:var(--bs-primary-ink);opacity:.88}
.bs-btn.outline{border-color:var(--bs-border-2);color:var(--bs-text);background:transparent}
.bs-btn.outline:hover:not(:disabled){border-color:var(--bs-sky-border);color:var(--bs-sky);background:var(--bs-sky-soft)}
.bs-btn.sm{height:28px;padding:0 9px;font-size:11.5px;border-radius:6px}
.bs-btn.danger-text{color:var(--bs-text2)}
.bs-btn.danger-text:hover:not(:disabled){color:var(--bs-red);background:var(--bs-red-soft)}
.bs-btn.danger-solid{background:var(--bs-red);border-color:var(--bs-red);color:#fff;font-weight:600}
.bs-btn.danger-solid:hover:not(:disabled){background:var(--bs-red);color:#fff;opacity:.9}

.bs-sub{padding:12px 24px 0;max-width:760px;font-size:12px;line-height:1.65;color:var(--bs-text2)}

.bs-block{padding:20px 24px 0}
.bs-block:last-of-type{padding-bottom:24px}
.bs-block-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.bs-block-title{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;min-width:0}
.bs-block-title h2{margin:0;font-size:13.5px;font-weight:650;letter-spacing:-.005em;color:var(--bs-text)}
.bs-muted{font-size:11.5px;color:var(--bs-text3)}

.bs-service-list{display:flex;flex-direction:column;gap:9px}
.bs-card{border:1px solid var(--bs-border);border-radius:10px;background:var(--bs-surface-2);transition:border-color .18s,background-color .18s,box-shadow .18s}
.bs-card:hover{border-color:var(--bs-border-2)}
.bs-card.active{border-color:var(--bs-sky-border);box-shadow:inset 2px 0 0 var(--bs-sky),0 0 0 3px color-mix(in srgb,var(--bs-sky) 5%,transparent)}
.bs-card.editing:not(.active){border-color:var(--bs-border-2)}
.bs-card-head{display:flex;align-items:center;gap:12px;padding:11px 13px 11px 14px;min-height:58px}
.bs-card-main{flex:1;min-width:0}
.bs-card-title-line{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}
.bs-card-name{font-size:13px;font-weight:600;color:var(--bs-text);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bs-badge-active{display:inline-flex;align-items:center;height:19px;padding:0 7px;border-radius:999px;font-size:10px;font-weight:650;letter-spacing:.01em;color:var(--bs-sky);background:var(--bs-sky-soft);border:1px solid var(--bs-sky-border);white-space:nowrap}
.bs-state{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--bs-text2);white-space:nowrap}
.bs-state .bs-dot{width:6px;height:6px;border-radius:50%;flex:none}
.bs-state.online{color:var(--bs-green)}
.bs-state.online .bs-dot{background:var(--bs-green);box-shadow:0 0 0 3px var(--bs-green-soft)}
.bs-state.offline{color:var(--bs-text2)}
.bs-state.offline .bs-dot{background:var(--bs-text3)}
.bs-state.untested{color:var(--bs-text3)}
.bs-state.untested .bs-dot{border:1px solid var(--bs-text3);background:transparent}
.bs-card-url{margin-top:3px;font-family:var(--bs-mono);font-size:11px;color:var(--bs-text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bs-card-actions{display:flex;align-items:center;gap:3px;flex:none;margin-left:auto}

.bs-editor{border-top:1px solid var(--bs-border);background:var(--bs-editor);border-radius:0 0 9px 9px;padding:14px 14px 13px;animation:bsReveal .16s ease-out}
@keyframes bsReveal{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
.bs-new-note{display:flex;align-items:center;gap:6px;margin-bottom:12px;font-size:11.5px;color:var(--bs-sky)}
.bs-new-note::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--bs-sky);flex:none}
.bs-form-grid{display:flex;flex-wrap:wrap;gap:12px}
.bs-field{min-width:0;flex:1}
.bs-field-name{flex:0 1 250px;min-width:180px}
.bs-field-url{flex:1 1 320px;min-width:220px}
.bs-field.bs-mt{margin-top:12px}
.bs-field-label,.bs-field > label,.bs-field .bs-label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;font-size:11px;font-weight:550;color:var(--bs-text2)}
.bs-input{width:100%;height:34px;padding:0 10px;border-radius:6px;border:1px solid var(--bs-border-2);background:var(--bs-input);color:var(--bs-text);font-size:12.5px;outline:none;transition:border-color .15s,box-shadow .15s}
.bs-input::placeholder{color:var(--bs-text3);opacity:.8}
.bs-input:hover{border-color:var(--bs-border-3)}
.bs-input:focus{border-color:var(--bs-sky);box-shadow:0 0 0 3px var(--bs-sky-soft)}
.bs-input.invalid{border-color:var(--bs-red);box-shadow:0 0 0 3px var(--bs-red-soft)}
.bs-input.bs-mono{font-family:var(--bs-mono);font-size:12px}
.bs-err{margin-top:5px;font-size:11px;color:var(--bs-red);line-height:1.4}
.bs-err:empty{display:none}
.bs-helper{margin:5px 0 0;font-size:11px;line-height:1.55;color:var(--bs-text3)}

.bs-key-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.bs-key-box{flex:1;min-width:170px;height:34px;padding:0 10px;display:flex;align-items:center;gap:7px;border-radius:6px;border:1px dashed var(--bs-border-3);color:var(--bs-text2);font-size:12px;min-width:0}
.bs-key-box svg{flex:none;opacity:.65}
.bs-key-box.bs-empty{color:var(--bs-text3)}
.bs-key-box.bs-clearing{border-style:solid;border-color:var(--bs-amber-border);background:var(--bs-amber-soft);color:var(--bs-amber)}
.bs-key-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bs-key-text code{font-family:var(--bs-mono);font-size:11.5px;letter-spacing:.04em;color:var(--bs-text)}
.bs-key-input-wrap{position:relative;flex:1;min-width:170px}
.bs-key-input-wrap .bs-input{padding-right:48px}
.bs-eye-btn{position:absolute;right:4px;top:4px;height:26px;padding:0 7px;border:0;border-radius:4px;background:transparent;color:var(--bs-text2);font-size:10.5px;font-weight:550}
.bs-eye-btn:hover{background:var(--bs-surface-3);color:var(--bs-text)}
.bs-key-line .bs-btn.sm{height:34px;padding:0 10px;border:1px solid var(--bs-border-2);border-radius:6px;background:var(--bs-surface-2);color:var(--bs-text2)}
.bs-key-line .bs-btn.sm:hover:not(:disabled){border-color:var(--bs-border-3);color:var(--bs-text);background:var(--bs-surface-3)}
.bs-key-line .bs-btn.danger-text{border-color:transparent;background:transparent}
.bs-key-line .bs-btn.danger-text:hover:not(:disabled){color:var(--bs-red);background:var(--bs-red-soft)}

.bs-test-row{margin-top:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:31px}
.bs-test-btn{height:31px;padding:0 11px;border-radius:6px;border:1px solid var(--bs-border-3);background:var(--bs-surface-3);color:var(--bs-text);font-size:11.5px;font-weight:550;display:inline-flex;align-items:center;gap:6px;transition:border-color .15s,color .15s,background-color .15s}
.bs-test-btn:hover:not(:disabled){border-color:var(--bs-sky-border);color:var(--bs-sky);background:var(--bs-sky-soft)}
.bs-test-btn:disabled{opacity:.55}
.bs-test-result{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;line-height:1.45}
.bs-test-result.bs-tr-ok{color:var(--bs-green)}
.bs-test-result.bs-tr-warn{color:var(--bs-amber)}
.bs-test-result.bs-tr-fail{color:var(--bs-red)}
.bs-test-result.bs-tr-testing{color:var(--bs-text3)}
.bs-spinner{width:10px;height:10px;border-radius:50%;flex:none;border:1.5px solid var(--bs-border-2);border-top-color:var(--bs-sky);animation:bsSpin .7s linear infinite}
@keyframes bsSpin{to{transform:rotate(360deg)}}

.bs-adv-toggle{margin-top:11px;padding:4px 0;border:0;background:transparent;display:inline-flex;align-items:center;gap:5px;color:var(--bs-text2);font-size:11.5px;font-weight:550}
.bs-adv-toggle:hover{color:var(--bs-text)}
.bs-adv-toggle .bs-chev{display:inline-flex;transition:transform .16s}
.bs-adv-toggle[aria-expanded="true"] .bs-chev{transform:rotate(90deg)}
.bs-adv-hint{color:var(--bs-text3);font-weight:400;margin-left:2px}
.bs-adv-body{margin-top:8px;max-width:360px;animation:bsReveal .16s ease-out}

.bs-empty-state{border:1px dashed var(--bs-border-2);border-radius:10px;padding:26px 16px;text-align:center;background:var(--bs-surface-2)}
.bs-empty-state p{margin:0 0 12px;font-size:12px;color:var(--bs-text2)}
.bs-empty-sub{display:block;margin-top:4px;font-size:11px;color:var(--bs-text3)}

.bs-poll-card{display:flex;align-items:center;gap:12px 18px;flex-wrap:wrap;padding:13px 14px;border-radius:10px;background:var(--bs-surface-2);border:1px solid var(--bs-border)}
.bs-seg{display:inline-flex;gap:2px;padding:3px;border-radius:8px;border:1px solid var(--bs-border);background:var(--bs-surface-3)}
.bs-seg button{height:27px;min-width:46px;padding:0 11px;border:0;border-radius:5px;background:transparent;color:var(--bs-text2);font-size:11.5px;font-weight:550;transition:background-color .15s,color .15s,box-shadow .15s}
.bs-seg button:hover:not(:disabled){color:var(--bs-text)}
.bs-seg button.on{background:var(--bs-seg-on);color:var(--bs-text);box-shadow:0 1px 2px rgba(0,0,0,.16),0 0 0 1px var(--bs-border)}
.bs-poll-custom{display:inline-flex;align-items:center;gap:8px;font-size:11.5px;color:var(--bs-text3)}
.bs-poll-input{display:inline-flex;align-items:center;height:34px;padding:0 9px;border:1px solid var(--bs-border-2);border-radius:6px;background:var(--bs-input);transition:border-color .15s,box-shadow .15s}
.bs-poll-input:focus-within{border-color:var(--bs-sky);box-shadow:0 0 0 3px var(--bs-sky-soft)}
.bs-poll-input.invalid{border-color:var(--bs-red);box-shadow:0 0 0 3px var(--bs-red-soft)}
.bs-poll-input input{width:58px;border:0;outline:none;background:transparent;color:var(--bs-text);font-family:var(--bs-mono);font-size:12.5px;text-align:right;appearance:textfield;-moz-appearance:textfield}
.bs-poll-input input::-webkit-outer-spin-button,.bs-poll-input input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.bs-poll-input .bs-unit{margin-left:5px;font-size:11px;color:var(--bs-text3)}
.bs-poll-help{flex-basis:100%;margin:0;font-size:11px;line-height:1.55;color:var(--bs-text3)}
.bs-poll-err{flex-basis:100%;margin:-4px 0 0;font-size:11px;color:var(--bs-red)}
.bs-poll-err:empty{display:none}

.bs-note{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--bs-sky-border);border-radius:6px;padding:7px 10px;background:var(--bs-sky-soft);margin:12px 24px 0}
.bs-note.warn{border-color:var(--bs-amber-border);background:var(--bs-amber-soft)}
.bs-note-dot{width:5px;height:5px;border-radius:50%;background:var(--bs-sky);flex:none;margin-top:5px}
.bs-note.warn .bs-note-dot{background:var(--bs-amber)}
.bs-note-text{font-size:11.5px;line-height:1.5;color:var(--bs-text2)}

.bs-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:var(--bs-backdrop);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.bs-dialog{width:min(370px,100%);background:var(--bs-bg);border:1px solid var(--bs-border-2);border-radius:12px;padding:19px 20px 16px;box-shadow:0 30px 80px rgba(0,0,0,.45);animation:bsReveal .16s ease-out}
.bs-dialog h3{margin:0 0 6px;font-size:14px;font-weight:650;color:var(--bs-text)}
.bs-dialog p{margin:0;font-size:12px;line-height:1.65;color:var(--bs-text2)}
.bs-dialog-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:16px}

.bs-toast{position:fixed;left:50%;bottom:24px;z-index:1100;transform:translate(-50%,0);display:inline-flex;align-items:center;gap:12px;max-width:calc(100vw - 28px);padding:9px 14px;border-radius:9px;background:var(--bs-toast-bg);color:var(--bs-toast-ink);font-size:12px;font-weight:500;line-height:1.4;box-shadow:0 14px 34px rgba(0,0,0,.32)}
.bs-toast-action{border:0;background:transparent;padding:2px 0;color:inherit;opacity:.78;font-size:11.5px;font-weight:700;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}
.bs-toast-action:hover{opacity:1}

@media (max-width:700px){
.bs-head{padding:14px 16px 13px}
.bs-sub{padding:11px 16px 0}
.bs-note{margin:11px 16px 0}
.bs-block{padding:18px 16px 0}
.bs-card-head{flex-wrap:wrap;align-items:flex-start}
.bs-card-actions{margin-left:0;width:100%;justify-content:flex-end}
.bs-card-actions .bs-btn.sm{height:30px}
.bs-head-actions{width:100%;justify-content:flex-end}
.bs-save-state{margin-right:auto}
}
@media (prefers-reduced-motion: reduce){
.bs-editor,.bs-adv-body,.bs-dialog{animation:none}
.bs-spinner{animation:none}
}
`;

        // ---------- formatting helpers ----------
        function fmtSpeed(v) {
            if (v === null || v === undefined || !Number.isFinite(v))
                return '—';
            return Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
        }
        function fmtInt(v) {
            if (v === null || v === undefined || !Number.isFinite(v))
                return '—';
            return Math.round(v).toLocaleString('en-US');
        }
        function fmtTokK(v) {
            if (v === null || v === undefined || !Number.isFinite(v))
                return '—';
            const n = Math.max(0, v);
            if (n < 1000)
                return `${Math.round(n)}`;
            const k = Math.round((n / 1000) * 10) / 10;
            return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
        }
        function fmtPct(v) {
            if (v === null || v === undefined || !Number.isFinite(v))
                return '—';
            const rounded = Math.round(v * 10) / 10;
            return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
        }
        function fmtRestore(ms) {
            if (ms === null || ms === undefined || !Number.isFinite(ms))
                return '—';
            const sec = ms / 1000;
            return sec < 1 ? `${sec.toFixed(2)}s` : `${sec.toFixed(1)}s`;
        }
        function fmtGib(bytes) {
            if (bytes === null || bytes === undefined || !Number.isFinite(bytes))
                return '—';
            return (bytes / (1024 * 1024 * 1024)).toFixed(1);
        }
        function fmtTime(ts) {
            if (ts === null || ts === undefined || !Number.isFinite(ts))
                return '—:—';
            try {
                return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' });
            }
            catch {
                return '—:—';
            }
        }
        function clampPct(v) {
            return Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));
        }
        function isNum(v) {
            return v !== null && v !== undefined && Number.isFinite(v);
        }
        function safePct(a, b) {
            if (!isNum(a) || !isNum(b) || b <= 0)
                return null;
            return clampPct((a / b) * 100);
        }

        function phaseLabel(phase) {
            const p = typeof phase === 'string' ? phase.trim().toLowerCase() : '';
            if (!p)
                return '';
            if (p === 'thinking' || p === 'reasoning')
                return '思考中';
            if (p === 'answering' || p === 'generating')
                return '作答中';
            if (p.includes('tool call complete'))
                return '工具调用完成';
            if (p.includes('tool call') || p === 'tools')
                return '调工具';
            return phase.trim().length <= 12 ? phase.trim() : '';
        }

        function slotView(slot) {
            if (!slot)
                return { id: 0, label: '—', value: '—', dot: 'idle' };
            const id = isNum(slot.id) ? slot.id : 0;
            if (slot.state === 'decoding')
                return { id, label: '生成中', value: isNum(slot.tok_s) ? `${fmtSpeed(slot.tok_s)} tok/s` : '—', dot: 'gen' };
            if (slot.state === 'prefill')
                return { id, label: '预填充', value: isNum(slot.prefill_pct) ? fmtPct(slot.prefill_pct) : '—', dot: 'prefill' };
            if (slot.state === 'preempted')
                return { id, label: '抢占暂存', value: '等待恢复', dot: 'idle' };
            if (slot.state === 'idle')
                return { id, label: '空闲', value: isNum(slot.ctx_used) && slot.ctx_used > 0 ? `停泊 ${fmtInt(slot.ctx_used)}` : '—', dot: 'idle' };
            return { id, label: slot.state || '—', value: '—', dot: 'idle' };
        }

        function chooseAutoFocus(slots) {
            if (!Array.isArray(slots) || slots.length === 0)
                return 0;
            const decoding = slots.map((s, i) => ({ s, i })).filter((x) => x.s.state === 'decoding');
            if (decoding.length > 0) {
                let best = decoding[0];
                for (const item of decoding) {
                    if ((item.s.started ?? 0) >= (best.s.started ?? 0))
                        best = item;
                }
                return best.i;
            }
            const prefilling = slots.findIndex((s) => s.state === 'prefill');
            if (prefilling >= 0)
                return prefilling;
            const parked = slots.findIndex((s) => isNum(s.ctx_used) && s.ctx_used > 0);
            return parked >= 0 ? parked : 0;
        }

        function memParts(d) {
            const mem = d.conversation?.mem ?? {};
            const pct = isNum(mem.pct) ? fmtPct(mem.pct) : '—';
            const frac = isNum(mem.parked) && isNum(mem.slots)
                ? `${mem.parked}/${mem.slots} 条`
                : isNum(mem.parked) ? `${mem.parked}/— 条` : '—';
            let gib = '—';
            if (isNum(mem.bytes) && isNum(mem.cache_mib))
                gib = `${fmtGib(mem.bytes)}/${(mem.cache_mib / 1024).toFixed(1)} GiB`;
            else if (isNum(mem.bytes))
                gib = `${fmtGib(mem.bytes)}/— GiB`;
            else if (isNum(mem.cache_mib))
                gib = `—/${(mem.cache_mib / 1024).toFixed(1)} GiB`;
            const width = isNum(mem.pct) ? clampPct(mem.pct) : 0;
            const title = `内存热层：已停泊 ${frac}（普通停泊条数 / 普通停泊上限 cache_slots；空闲槽自持会话另计、共用同一 RAM 预算，也按条计）· 字节水位 ${pct} · ${gib}（bytes / cache_mib）`;
            return { pct, frac, gib, width, title };
        }

        function diskParts(d) {
            const disk = d.conversation?.disk ?? {};
            const pct = isNum(disk.pct) ? fmtPct(disk.pct) : '—';
            const count = isNum(disk.files) ? `${fmtInt(disk.files)} 条` : '— 条';
            let gib = '—';
            if (isNum(disk.counted) && isNum(disk.budget))
                gib = `${fmtGib(disk.counted)} / ${Math.round(disk.budget / (1024 * 1024 * 1024))} GiB`;
            else if (isNum(disk.budget))
                gib = `— / ${Math.round(disk.budget / (1024 * 1024 * 1024))} GiB`;
            else if (isNum(disk.counted))
                gib = `${fmtGib(disk.counted)} / — GiB`;
            const restoreShort = fmtRestore(disk.restored_ms);
            const width = isNum(disk.pct) ? clampPct(disk.pct) : 0;
            const streamGiB = isNum(disk.streamed_bytes) ? fmtGib(disk.streamed_bytes) : '—';
            const readGiB = isNum(disk.read_bytes) ? fmtGib(disk.read_bytes) : '—';
            const title = `SSD 磁盘层：${isNum(disk.files) ? fmtInt(disk.files) : '—'} 条对话（无固定条数上限，按磁盘预算 LRU 逐出）· 已占 ${gib}（预算 ${pct}）· 最近赎回 ${restoreShort} ｜ 情况记录（自启动累计）：直写 ${isNum(disk.streamed) ? disk.streamed : '—'}/${isNum(disk.written) ? disk.written : '—'} 次（${streamGiB} GiB）· 逐出 ${isNum(disk.evicted) ? disk.evicted : '—'} · 丢弃 ${isNum(disk.dropped) ? disk.dropped : '—'} · 拒写 ${isNum(disk.refused) ? disk.refused : '—'} · 赎回 ${isNum(disk.restored_count) ? disk.restored_count : '—'} 次 · 流读 ${isNum(disk.kv_in_files) ? disk.kv_in_files : '—'} · 读回 ${readGiB} GiB`;
            return { pct, count, gib, restoreShort, width, title, streamGiB, readGiB };
        }

        function diskCounter(disk) {
            if (!disk)
                return { evicted: null, dropped: null, refused: null };
            return {
                evicted: isNum(disk.evicted) ? disk.evicted : null,
                dropped: isNum(disk.dropped) ? disk.dropped : null,
                refused: isNum(disk.refused) ? disk.refused : null,
            };
        }

        // ---------- small render helpers ----------
        function Dot({ kind, breathe }) {
            return h('span', { className: `bras-dot bras-dot-${kind || 'idle'}${breathe ? ' bras-breathe' : ''}` });
        }

        function SpeedBlock({ d, view }) {
            if (view.unload) {
                const loading = view.unload.mode === 'loading';
                const hero = loading ? '加载中' : '休眠中（RAM 驻留）';
                const extras = [];
                if (!loading && view.unload.external)
                    extras.push('外部持有');
                if (view.unload.swap)
                    extras.push('换模型中');
                return h('div', { className: 'bras-quietbox' }, [
                    h('div', { key: 'q', className: 'bras-quiet' }, hero),
                    loading ? h('div', { key: 'p', className: 'bras-pbar-row' }, [
                        h('div', { key: 'b', className: 'bras-unloadbar' }, h('i', { style: { width: `${isNum(view.unload.percent) ? clampPct(view.unload.percent) : 0}%` } })),
                        h('span', { key: 't', className: 'bras-unload-pct' }, isNum(view.unload.percent) ? fmtPct(view.unload.percent) : '—'),
                    ]) : null,
                    loading && view.unload.message ? h('div', { key: 'm', className: 'bras-ssub' }, view.unload.message) : null,
                    extras.length ? h('div', { key: 'x', className: 'bras-ssub' }, extras.join(' · ')) : null,
                ]);
            }
            if (view.offlineNoload) {
                return h('div', null, [
                    h('div', { key: 'q', className: 'bras-quiet' }, '模型未加载'),
                    h('div', { key: 'd', className: 'bras-dimspeeds' }, [
                        h('span', { key: 'dc' }, ['Decode', h('b', { key: 'b' }, '—'), h('i', { key: 'u' }, 'tok/s')]),
                        h('span', { key: 'pr' }, ['Prefill', h('b', { key: 'b' }, '—'), h('i', { key: 'u' }, 'tok/s')]),
                    ]),
                ]);
            }
            if (view.offlineUnreach) {
                const quiet = view.hasLast
                    ? `数据陈旧 · 最后更新 ${fmtTime(view.lastAt)}`
                    : (view.mode === 'unconfigured' ? '未配置 Basalt 地址' : '连不上 · 暂无读数');
                const decLast = d.speeds?.decodeLast ?? d.speeds?.decodeNow;
                const preLast = d.speeds?.prefillLast ?? d.speeds?.prefillNow;
                return h('div', null, [
                    h('div', { key: 'q', className: 'bras-quiet' }, quiet),
                    h('div', { key: 'd', className: 'bras-dimspeeds' }, [
                        h('span', { key: 'dc' }, ['Decode', h('b', { key: 'b' }, fmtSpeed(decLast)), h('i', { key: 'u' }, 'tok/s')]),
                        h('span', { key: 'pr' }, ['Prefill', h('b', { key: 'b' }, fmtInt(preLast)), h('i', { key: 'u' }, 'tok/s')]),
                    ]),
                ]);
            }
            if (d.state === 'idle') {
                const quiet = [
                    '一切安静', h('span', { key: 's1', className: 'bras-qtime' }, ' · '),
                    `SSD ${isNum(d.conversation?.disk?.files) ? fmtInt(d.conversation.disk.files) : '—'} 会话`,
                    h('span', { key: 's2', className: 'bras-qtime' }, ' · '),
                    `最近赎回 ${fmtRestore(d.conversation?.disk?.restored_ms)}`,
                    ' ', h('span', { key: 't', className: 'bras-qtime' }, `@${fmtTime(d.fetchedAt)}`),
                ];
                return h('div', null, [
                    h('div', { key: 'q', className: 'bras-quiet' }, quiet),
                    h('div', { key: 'd', className: 'bras-dimspeeds' }, [
                        h('span', { key: 'dc' }, ['Decode', h('b', { key: 'b' }, fmtSpeed(d.speeds?.decodeLast)), h('i', { key: 'u' }, 'tok/s')]),
                        h('span', { key: 'pr' }, ['Prefill', h('b', { key: 'b' }, fmtInt(d.speeds?.prefillLast)), h('i', { key: 'u' }, 'tok/s')]),
                    ]),
                ]);
            }

            const generating = d.state === 'generating';
            const reading = d.state === 'reading';
            const slots = Array.isArray(d.slots) ? d.slots : [];
            const decodingSlots = slots.filter((s) => s.state === 'decoding');
            const parallel = decodingSlots.length >= 2;
            const decNowValue = generating
                ? (isNum(d.speeds?.decodeNow) ? d.speeds.decodeNow : (decodingSlots.length ? decodingSlots.reduce((sum, s) => sum + (isNum(s.tok_s) ? s.tok_s : 0), 0) : null))
                : null;
            const decValue = generating ? decNowValue : d.speeds?.decodeLast;
            const decText = fmtSpeed(decValue);
            const decTag = parallel ? '合计' : null;
            let decSub = '';
            if (parallel) {
                decSub = decodingSlots.map((s) => `slot ${slotView(s).id} ${fmtSpeed(s.tok_s)}`).join(' + ');
            }
            else if (reading) {
                decSub = isNum(d.speeds?.decodeBest) ? `最佳 ${fmtSpeed(d.speeds.decodeBest)}` : '';
            }
            else if (generating) {
                const parts = [];
                const focusSlot = view.focusSlot ?? null;
                const ttft = isNum(focusSlot?.ttft_s) ? focusSlot.ttft_s : d.latestRequest?.ttft_s;
                if (isNum(ttft))
                    parts.push(`首 token ${ttft.toFixed(2)}s`);
                if (isNum(d.speeds?.decodeBest))
                    parts.push(`最佳 ${fmtSpeed(d.speeds.decodeBest)}`);
                decSub = parts.join(' · ');
            }

            const livePrefillRate = reading && view.focusSlot && d.prefillRates
                ? d.prefillRates[view.focusSlot.id] : null;
            const preValue = reading
                ? (isNum(livePrefillRate) ? livePrefillRate : d.speeds?.prefillNow)
                : d.speeds?.prefillLast;
            const preText = fmtInt(preValue);
            const prePct = reading && isNum(view.prefillPct) ? clampPct(view.prefillPct) : null;
            const preSub = !reading && isNum(d.speeds?.prefillBest) ? `最佳 ${fmtInt(d.speeds.prefillBest)}` : '';
            const decLastFlag = !generating;
            const preLastFlag = !reading;

            return h('div', { className: `bras-speeds${view.stale ? ' bras-speed-stale' : ''}` }, [
                h('div', { key: 'dec', className: 'bras-scol' }, [
                    h('div', { key: 'l', className: 'bras-slab' }, [
                        'Decode',
                        decLastFlag ? h('span', { key: 't', className: 'bras-last-tag' }, '上次') : null,
                        decTag ? h('span', { key: 'g', className: 'bras-mode-tag' }, decTag) : null,
                    ]),
                    h('div', { key: 'v', className: 'bras-snum' }, [
                        h('span', { key: decText, className: 'bras-val' }, decText),
                        h('small', { key: 'u' }, 'tok/s'),
                    ]),
                    decSub ? h('div', { key: 's', className: 'bras-ssub' }, decSub) : null,
                ]),
                h('div', { key: 'pre', className: 'bras-scol bras-right' }, [
                    h('div', { key: 'l', className: 'bras-slab' }, [
                        'Prefill',
                        preLastFlag ? h('span', { key: 't', className: 'bras-last-tag' }, '上次') : null,
                    ]),
                    h('div', { key: 'v', className: 'bras-snum' }, [
                        h('span', { key: preText, className: 'bras-val' }, preText),
                        h('small', { key: 'u' }, 'tok/s'),
                    ]),
                    prePct !== null
                        ? h('div', { key: 'p', className: 'bras-pbar-row' }, [
                            h('div', { key: 'b', className: 'bras-pbar' }, h('i', { style: { width: `${prePct}%` } })),
                            h('span', { key: 't', className: 'bras-ppct' }, fmtPct(prePct)),
                        ])
                        : (preSub ? h('div', { key: 's', className: 'bras-ssub' }, preSub) : null),
                ]),
            ]);
        }

        function RequestGroup({ d, view, focusIndex, setFocusOverride }) {
            const unloaded = view.unloadedLike;
            const slots = Array.isArray(d.slots) ? d.slots : [];
            const canSwitch = !unloaded && slots.length === 2 && slots.filter((s) => s.state === 'decoding').length === 2;
            const rowSlots = unloaded ? [] : slots;
            let tabs;
            if (unloaded) {
                tabs = [h('span', { key: 'na', className: 'bras-sl bras-tab bras-on' }, h('b', null, '槽位未就绪'))];
            }
            else {
                tabs = rowSlots.map((slot, index) => {
                    const sv = slotView(slot);
                    const on = index === focusIndex;
                    const cls = `bras-sl bras-tab${on ? ' bras-on' : ''}${canSwitch ? ' bras-can-switch' : ''}`;
                    return h('button', {
                        key: `tab-${sv.id}`,
                        type: 'button',
                        className: cls,
                        disabled: !canSwitch,
                        'aria-pressed': on,
                        title: canSwitch ? '点击切换聚焦槽（框与读数随之移动）' : undefined,
                        onClick: (event) => {
                            event.stopPropagation();
                            if (canSwitch)
                                setFocusOverride(index);
                        },
                    }, [
                        h(Dot, { key: 'd', kind: sv.dot }),
                        h('span', { key: 'i', className: 'bras-sl-id' }, `slot ${sv.id}`),
                        h('b', { key: 'l' }, sv.label),
                        h('span', { key: 'v', className: 'bras-sl-v' }, sv.value),
                    ]);
                });
            }

            const focusSlot = unloaded ? null : (rowSlots[focusIndex] ?? null);
            const cumulative = d.kv?.cumulative;
            const kvReq = focusSlot?.kv_req;
            const activeReq = !unloaded && (d.state === 'generating' || d.state === 'reading') && isNum(kvReq);
            let kvNode;
            if (activeReq && isNum(cumulative)) {
                kvNode = [
                    h('b', { key: 'b1' }, fmtPct(kvReq)), h('i', { key: 'i1' }, '本请求'), ' · ',
                    fmtPct(cumulative), ' ', h('i', { key: 'i2' }, '累计'),
                ];
            }
            else if (isNum(cumulative)) {
                kvNode = [h('b', { key: 'b' }, fmtPct(cumulative)), h('i', { key: 'i' }, '累计')];
            }
            else if (activeReq) {
                kvNode = [h('b', { key: 'b' }, fmtPct(kvReq)), h('i', { key: 'i' }, '本请求')];
            }
            else {
                kvNode = h('b', { key: 'b' }, '—');
            }

            let ctxNode;
            let ctxWidth = 0;
            if (unloaded || !focusSlot) {
                ctxNode = h('b', { key: 'b' }, '—');
            }
            else {
                const pct = safePct(focusSlot.ctx_used, focusSlot.n_ctx ?? d.engine?.maxContext);
                const pool = isNum(d.kv?.pool) ? fmtPct(d.kv.pool) : '—';
                const label = d.state === 'idle' ? '停泊' : '当前';
                const ctxValue = isNum(focusSlot.ctx_used) ? fmtTokK(focusSlot.ctx_used) : null;
                if (pct !== null) {
                    ctxWidth = pct;
                    ctxNode = [
                        h('b', { key: 'b' }, ctxValue ?? '—'), h('i', { key: 'i' }, label),
                        ` · KV 池 ${pool}`,
                    ];
                }
                else {
                    ctxNode = [h('b', { key: 'b' }, ctxValue ?? '—'), ` · KV 池 ${pool}`];
                }
            }

            const focusIsLast = !unloaded && rowSlots.length > 1 && focusIndex === rowSlots.length - 1;
            return h('div', { className: `bras-focusgroup${focusIsLast ? ' bras-right' : ''}${unloaded ? ' bras-unloaded' : ''}` }, [
                h('div', { key: 'tabs', className: 'bras-tabrow' }, tabs),
                h('div', { key: 'req', className: 'bras-req' }, [
                    h('div', { key: 'kv', className: 'bras-qrow' }, h('div', { className: 'bras-qt' }, [
                        h('span', { key: 'l', className: 'bras-ql' }, 'KV 命中率'),
                        h('span', { key: 'v', className: 'bras-qv' }, kvNode),
                    ])),
                    h('div', { key: 'ctx', className: 'bras-qrow' }, [
                        h('div', { key: 't', className: 'bras-qt' }, [
                            h('span', { key: 'l', className: 'bras-ql' }, '上下文占用'),
                            h('span', { key: 'v', className: 'bras-qv' }, ctxNode),
                        ]),
                        h('div', { key: 'b', className: 'bras-qbar' }, h('i', { style: { width: `${clampPct(ctxWidth)}%` } })),
                    ]),
                ]),
            ]);
        }

        function CacheBlock({ d, flash }) {
            const mem = memParts(d);
            const disk = diskParts(d);
            const memSmall = `${mem.frac}`;
            const diskCount = disk.count;
            return h('div', { key: 'cb', className: 'bras-cacheblock' }, [
                h('div', { key: 'h', className: 'bras-cbhead' }, [h('b', { key: 'b' }, '会话缓存'), h('span', { key: 's' }, '热层 → 磁盘层')]),
                h('div', { key: 'c', className: 'bras-cbcols' }, [
                    h('div', { key: 'mem', className: 'bras-tier', title: mem.title }, [
                        h('div', { key: 'l', className: 'bras-tl' }, '内存热层'),
                        h('div', { key: 'v', className: 'bras-tv' }, [fmtPct(d.conversation?.mem?.pct), h('small', { key: 's' }, memSmall)]),
                        h('div', { key: 'b', className: 'bras-tbar' }, h('i', { style: { width: `${mem.width}%` } })),
                        h('div', { key: 't', className: 'bras-ts' }, mem.gib),
                    ]),
                    h('div', { key: 'ssd', className: 'bras-tier', title: disk.title }, [
                        h('div', { key: 'l', className: 'bras-tl bras-tlhead' }, [
                            h('span', { key: 'a' }, 'SSD 磁盘层'),
                            h('span', { key: 'r', className: 'bras-trs' }, ['赎回 ', h('b', { key: 'b' }, disk.restoreShort)]),
                        ]),
                        h('div', { key: 'v', className: 'bras-tv' }, [fmtPct(d.conversation?.disk?.pct), h('small', { key: 's' }, `· ${diskCount}`)]),
                        h('div', { key: 'b', className: 'bras-tbar' }, h('i', { style: { width: `${disk.width}%` } })),
                        h('div', { key: 't', className: 'bras-ts' }, disk.gib),
                    ]),
                ]),
                h('div', { key: 'rec', className: 'bras-ssdrec', title: disk.title }, [
                    h('span', { key: 'tag', className: 'bras-rtag' }, 'SSD 记录'),
                    h('div', { key: 'w', className: 'bras-rline' }, [
                        h('span', { key: 'k', className: 'bras-rk' }, '写入'),
                        '直写 ', h('b', { key: 'b' }, `${isNum(d.conversation?.disk?.streamed) ? d.conversation.disk.streamed : '—'}/${isNum(d.conversation?.disk?.written) ? d.conversation.disk.written : '—'}`),
                        ' 次', h('span', { key: 's', className: 'bras-rsep' }, '·'), `${disk.streamGiB} GiB`,
                    ]),
                    h('div', { key: 'r', className: 'bras-rline' }, [
                        h('span', { key: 'k', className: 'bras-rk' }, '读取'),
                        '流读 ', h('b', { key: 'b1' }, isNum(d.conversation?.disk?.kv_in_files) ? d.conversation.disk.kv_in_files : '—'),
                        ' 次', h('span', { key: 's1', className: 'bras-rsep' }, '·'), `读回 ${disk.readGiB} GiB`,
                        h('span', { key: 's2', className: 'bras-rsep' }, '·'), '赎回 ',
                        h('b', { key: 'b2' }, isNum(d.conversation?.disk?.restored_count) ? d.conversation.disk.restored_count : '—'), ' 次',
                    ]),
                    h('div', {
                        key: `loss-${flash ? flash.n : 'base'}`,
                        className: `bras-rline${flash ? ` bras-flash-${flash.tone}` : ''}`,
                    }, [
                        h('span', { key: 'k', className: 'bras-rk' }, '流失'),
                        '逐出 ', h('b', { key: 'b1' }, isNum(d.conversation?.disk?.evicted) ? d.conversation.disk.evicted : '—'),
                        h('span', { key: 's1', className: 'bras-rsep' }, '·'), '丢弃 ',
                        h('b', { key: 'b2' }, isNum(d.conversation?.disk?.dropped) ? d.conversation.disk.dropped : '—'),
                        h('span', { key: 's2', className: 'bras-rsep' }, '·'), '拒写 ',
                        h('b', { key: 'b3' }, isNum(d.conversation?.disk?.refused) ? d.conversation.disk.refused : '—'),
                    ]),
                ]),
            ]);
        }

        // ---------- main pill + card ----------
        function BasaltPill(props) {
            const sessionId = props?.sessionId ?? null;
            const pinKey = sessionId ? `dsh-basalt-radar.pin.${sessionId}` : 'dsh-basalt-radar.pin';
            const dragKey = 'dsh-basalt-radar.drag';
            const targetKey = 'dsh-basalt-radar.target';
            const pillRef = useRef(null);
            const cardRef = useRef(null);
            const dragRef = useRef(null);
            const hoverTimer = useRef(null);
            const pointerDownRef = useRef(false);
            const pinnedRef = useRef(false);
            const dragStateRef = useRef(null);
            const lastGoodRef = useRef(null);
            const failCountRef = useRef(0);
            const prevEventRef = useRef(null);
            const prefillSamplesRef = useRef({});
            const eventTimerRef = useRef(null);
            const flashTimerRef = useRef(null);
            const flashSeqRef = useRef(0);

            const [payload, setPayload] = useState(null);
            const [targetChoice, setTargetChoice] = useState(() => {
                try { return window.localStorage.getItem(targetKey) || null; }
                catch { return null; }
            });
            const [pinned, setPinned] = useState(() => {
                try { return window.localStorage.getItem(pinKey) === '1'; }
                catch { return false; }
            });
            const [hovered, setHovered] = useState(false);
            const [position, setPosition] = useState(null);
            const [drag, setDrag] = useState(() => {
                try {
                    const raw = window.localStorage.getItem(dragKey);
                    const value = raw === null ? null : JSON.parse(raw);
                    return value && Number.isFinite(value.dx) && Number.isFinite(value.dy) ? { dx: value.dx, dy: value.dy } : null;
                }
                catch { return null; }
            });
            const [dragging, setDragging] = useState(false);
            const [focusOverride, setFocusOverride] = useState(null);
            const [event, setEvent] = useState(null);
            const [flash, setFlash] = useState(null);

            pinnedRef.current = pinned;
            dragStateRef.current = drag;

            // Inject scoped styles once.
            useEffect(() => {
                if (document.getElementById(STYLE_ID))
                    return;
                const style = document.createElement('style');
                style.id = STYLE_ID;
                style.textContent = CSS;
                document.head.appendChild(style);
            }, []);

            // Keep other mounted views (such as the settings page) in sync when
            // the pill switches the monitored target from the same window.
            useEffect(() => {
                const onTargetChange = (event) => {
                    const next = event && typeof event.detail === 'string' ? event.detail : null;
                    setTargetChoice(next);
                };
                window.addEventListener('dsh-basalt-radar:target-change', onTargetChange);
                return () => window.removeEventListener('dsh-basalt-radar:target-change', onTargetChange);
            }, []);

            // Persist pin per session.
            useEffect(() => {
                try {
                    if (pinned)
                        window.localStorage.setItem(pinKey, '1');
                    else
                        window.localStorage.removeItem(pinKey);
                }
                catch { /* storage unavailable */ }
            }, [pinned, pinKey]);

            // Poll the host route. Switching the monitored target resets the poll
            // loop so stale metrics from the previous target can never leak in.
            useEffect(() => {
                lastGoodRef.current = null;
                prevEventRef.current = null;
                prefillSamplesRef.current = {};
                setEvent(null);
                let stopped = false;
                let timer = null;
                const query = targetChoice ? `?target=${encodeURIComponent(targetChoice)}` : '';
                const schedule = (ms) => {
                    if (stopped)
                        return;
                    timer = window.setTimeout(tick, Math.max(50, Math.min(10000, ms || 1000)));
                };
                const annotatePrefillRates = (data) => {
                    if (!data || typeof data !== 'object')
                        return;
                    const now = isNum(data?.fetchedAt) ? data.fetchedAt : Date.now();
                    const rates = {};
                    const next = {};
                    if (data?.state === 'reading' && Array.isArray(data.slots)) {
                        for (const slot of data.slots) {
                            if (!slot || slot.state !== 'prefill' || !isNum(slot.prefill_done))
                                continue;
                            const key = `${data.targetId || ''}|${slot.id}|${slot.started ?? ''}`;
                            const prev = prefillSamplesRef.current[key];
                            if (prev) {
                                const dt = (now - prev.at) / 1000;
                                const delta = slot.prefill_done - prev.done;
                                if (dt >= 0.2 && dt <= 10 && delta > 0)
                                    rates[slot.id] = delta / dt;
                            }
                            next[key] = { at: now, done: slot.prefill_done };
                        }
                    }
                    data.prefillRates = rates;
                    prefillSamplesRef.current = next;
                };
                const tick = async () => {
                    const startedAt = Date.now();
                    try {
                        const response = await fetch(`/basalt/radar${query}`, { cache: 'no-store' });
                        if (!response.ok)
                            throw new Error(`HTTP ${response.status}`);
                        const data = await response.json();
                        if (stopped)
                            return;
                        // A remembered manual target that no longer exists (or was
                        // renamed) falls back to the host's automatic choice once.
                        if (targetChoice && data && data.selectedReason === 'auto' && data.targetId && data.targetId !== targetChoice) {
                            try { window.localStorage.removeItem(targetKey); } catch { /* storage unavailable */ }
                            setTargetChoice(null);
                            return;
                        }
                        failCountRef.current = 0;
                        annotatePrefillRates(data);
                        const wait = (isNum(data?.pollMs) ? data.pollMs : 1000) - (Date.now() - startedAt);
                        if (data && data.reachable) {
                            lastGoodRef.current = data;
                            setPayload(data);
                            schedule(wait);
                        }
                        else {
                            setPayload(data ?? {
                                ok: false, reachable: false, state: 'offline', offline: { mode: 'unreachable' },
                                fetchedAt: Date.now(), error: '空响应',
                            });
                            schedule(wait);
                        }
                    }
                    catch (error) {
                        if (stopped)
                            return;
                        failCountRef.current += 1;
                        if (failCountRef.current >= 2) {
                            setPayload({
                                ok: false, reachable: false, state: 'offline', offline: { mode: 'unreachable' },
                                fetchedAt: Date.now(), error: error instanceof Error ? error.message : String(error),
                            });
                        }
                        schedule(1000 - (Date.now() - startedAt));
                    }
                };
                tick();
                return () => {
                    stopped = true;
                    if (timer !== null)
                        window.clearTimeout(timer);
                };
            }, [targetChoice]);

            // Derive stale overlay for unreachable transport. Only overlay when the
            // last good snapshot belongs to the same target.
            let data = payload;
            if (payload && payload.state === 'offline' && payload.offline?.mode !== 'noload' && lastGoodRef.current
                && (!payload.targetId || !lastGoodRef.current.targetId || payload.targetId === lastGoodRef.current.targetId)) {
                const last = lastGoodRef.current;
                data = {
                    ...last,
                    state: 'offline',
                    offline: { mode: payload.offline?.mode ?? 'unreachable' },
                    targetId: payload.targetId ?? last.targetId ?? null,
                    targetName: payload.targetName ?? last.targetName ?? null,
                    selected: payload.selected ?? last.selected ?? null,
                    stale: true,
                    staleAt: payload.fetchedAt ?? Date.now(),
                    lastAt: last.fetchedAt,
                    error: payload.error ?? null,
                    pollMs: payload.pollMs ?? last.pollMs,
                };
            }

            const slots = Array.isArray(data?.slots) ? data.slots : [];
            // Focus override resets only when the slot configuration (ids/states)
            // or engine state changes; live tok_s updates must not steal the focus.
            const focusKey = `${data?.targetId || ''}|${data?.state || ''}|${slots.map((s) => `${s.id}:${s.state}`).join('|')}`;
            const autoFocus = chooseAutoFocus(slots);
            const focusIndex = focusOverride !== null && focusOverride < slots.length ? focusOverride : autoFocus;
            const autoFocusRef = useRef(`${autoFocus}:${focusKey}`);
            useEffect(() => {
                const signature = `${autoFocus}:${focusKey}`;
                if (autoFocusRef.current !== signature) {
                    autoFocusRef.current = signature;
                    setFocusOverride(null);
                }
            }, [autoFocus, focusKey]);

            // Same-source event diffing (SSD record counters + latest request abort).
            useEffect(() => {
                if (!payload) {
                    prevEventRef.current = null;
                    return;
                }
                const offline = payload.state === 'offline';
                if (offline) {
                    prevEventRef.current = null;
                    return;
                }
                const disk = payload.conversation?.disk;
                const cur = diskCounter(disk);
                const latestId = payload.latestRequest?.id ?? null;
                const latestFinish = payload.latestRequest?.finish ?? null;
                const targetId = payload.targetId ?? null;
                const prev = prevEventRef.current;
                const nextCtr = { ...cur, latestId, targetId };
                if (!prev) {
                    prevEventRef.current = nextCtr;
                    return;
                }
                if (prev.targetId !== targetId) {
                    prevEventRef.current = nextCtr;
                    setEvent(null);
                    return;
                }
                const delta = (a, b) => (isNum(a) && isNum(b) && a >= b ? a - b : 0);
                const dEvict = delta(cur.evicted, prev.evicted);
                const dDrop = delta(cur.dropped, prev.dropped);
                const dRefuse = delta(cur.refused, prev.refused);
                const aborted = latestId !== null && latestId !== prev.latestId
                    && latestFinish !== null && ['cancelled', 'disconnect', 'error'].includes(latestFinish);
                prevEventRef.current = nextCtr;
                let next = null;
                if (aborted) {
                    next = { tone: 'red', text: '请求中止 · 重试 1 次', fault: true, flash: null };
                }
                else if (dDrop > 0) {
                    next = { tone: 'red', text: `丢弃 ${dDrop} 条会话文件`, fault: false, flash: 'red' };
                }
                else if (dRefuse > 0) {
                    next = { tone: 'red', text: `磁盘拒收 ${dRefuse} 项`, fault: false, flash: 'red' };
                }
                else if (dEvict > 0) {
                    next = { tone: 'amber', text: `逐出 ${dEvict} 条会话`, fault: false, flash: 'amber' };
                }
                if (!next)
                    return;
                setEvent(next);
                if (eventTimerRef.current)
                    window.clearTimeout(eventTimerRef.current);
                eventTimerRef.current = window.setTimeout(() => {
                    setEvent(null);
                    eventTimerRef.current = null;
                }, EVENT_MS);
                if (next.flash) {
                    flashSeqRef.current += 1;
                    setFlash({ tone: next.flash, n: flashSeqRef.current });
                    if (flashTimerRef.current)
                        window.clearTimeout(flashTimerRef.current);
                    flashTimerRef.current = window.setTimeout(() => {
                        setFlash(null);
                        flashTimerRef.current = null;
                    }, FLASH_MS);
                }
            }, [payload]);

            // Clean up timers when the dock unmounts.
            useEffect(() => () => {
                if (hoverTimer.current)
                    window.clearTimeout(hoverTimer.current);
                if (eventTimerRef.current)
                    window.clearTimeout(eventTimerRef.current);
                if (flashTimerRef.current)
                    window.clearTimeout(flashTimerRef.current);
            }, []);

            const ready = payload !== null;
            const open = ready && (pinned || hovered);

            const clampDragToViewport = () => {
                const card = cardRef.current;
                if (!card)
                    return;
                setDrag((current) => {
                    if (!current)
                        return current;
                    const rect = card.getBoundingClientRect();
                    let nx = 0;
                    let ny = 0;
                    if (rect.left < 4)
                        nx = 4 - rect.left;
                    else if (rect.right > window.innerWidth - 4)
                        nx = window.innerWidth - 4 - rect.right;
                    if (rect.top < 4)
                        ny = 4 - rect.top;
                    else if (rect.bottom > window.innerHeight - 4)
                        ny = window.innerHeight - 4 - rect.bottom;
                    if (Math.abs(nx) < 0.5 && Math.abs(ny) < 0.5)
                        return current;
                    return { dx: current.dx + nx, dy: current.dy + ny };
                });
            };

            // Keep a dragged card reachable after the DSH window is resized or restored.
            useEffect(() => {
                if (!open || !pinned)
                    return undefined;
                const onResize = () => clampDragToViewport();
                window.addEventListener('resize', onResize);
                return () => window.removeEventListener('resize', onResize);
            }, [open, pinned]);

            useEffect(() => {
                if (open && pinned && position)
                    clampDragToViewport();
            }, [open, pinned, position]);

            // Anchor the card above the pill whenever it opens or the viewport changes.
            // DSH wraps the composer in a transformed/contained ancestor, so a fixed
            // card's `left/top: 0` is not the viewport origin. Measure that origin
            // from the card itself and subtract it from the viewport coordinates.
            useLayoutEffect(() => {
                if (!open || !pillRef.current)
                    return undefined;
                const update = () => {
                    const pill = pillRef.current;
                    const card = cardRef.current;
                    if (!pill || !card)
                        return;
                    const pillRect = pill.getBoundingClientRect();
                    const current = card.getBoundingClientRect();
                    const cssLeft = Number.parseFloat(card.style.left) || 0;
                    const cssTop = Number.parseFloat(card.style.top) || 0;
                    const activeDrag = dragStateRef.current;
                    const originX = current.left - cssLeft - (activeDrag?.dx ?? 0);
                    const originY = current.top - cssTop - (activeDrag?.dy ?? 0);
                    const cardW = current.width || CARD_W;
                    const cardH = current.height || 0;
                    const leftViewport = Math.max(8, Math.min(pillRect.left, window.innerWidth - cardW - 8));
                    const topViewport = Math.max(8, pillRect.top - 8 - cardH);
                    const next = { left: leftViewport - originX, top: topViewport - originY };
                    setPosition((prev) => prev && Math.abs(prev.left - next.left) < 0.25 && Math.abs(prev.top - next.top) < 0.25 ? prev : next);
                };
                update();
                window.addEventListener('resize', update);
                return () => window.removeEventListener('resize', update);
            }, [open]);

            // Escape closes a pinned or hovered card.
            useEffect(() => {
                if (!open)
                    return undefined;
                const onKey = (event) => {
                    if (event.key === 'Escape') {
                        setPinned(false);
                        setHovered(false);
                    }
                };
                window.addEventListener('keydown', onKey);
                return () => window.removeEventListener('keydown', onKey);
            }, [open]);

            const clearHoverTimer = () => {
                if (hoverTimer.current) {
                    window.clearTimeout(hoverTimer.current);
                    hoverTimer.current = null;
                }
            };
            const scheduleClose = () => {
                clearHoverTimer();
                hoverTimer.current = window.setTimeout(() => {
                    if (!pinnedRef.current)
                        setHovered(false);
                }, HOVER_OUT_MS);
            };
            const togglePin = () => {
                pointerDownRef.current = false;
                clearHoverTimer();
                setPinned((was) => {
                    setHovered(false);
                    return !was;
                });
            };

            const isCardControl = (target) => Boolean(target && typeof target.closest === 'function'
                && target.closest('.bras-tab.bras-can-switch, button, a, [data-bras-nodrag]'));

            const startDrag = (event) => {
                if (!pinnedRef.current || event.button !== 0 || isCardControl(event.target))
                    return;
                const card = cardRef.current;
                if (!card)
                    return;
                dragRef.current = {
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                    startDx: drag?.dx ?? 0,
                    startDy: drag?.dy ?? 0,
                    rect: card.getBoundingClientRect(),
                    moved: false,
                    last: drag,
                };
                try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is best-effort */ }
            };

            const moveDrag = (event) => {
                const current = dragRef.current;
                if (!current)
                    return;
                const moveX = event.clientX - current.startX;
                const moveY = event.clientY - current.startY;
                if (!current.moved && Math.abs(moveX) + Math.abs(moveY) <= 4)
                    return;
                current.moved = true;
                setDragging(true);
                const maxLeft = Math.max(4, window.innerWidth - current.rect.width - 4);
                const maxTop = Math.max(4, window.innerHeight - current.rect.height - 4);
                const left = Math.min(Math.max(current.rect.left + moveX, 4), maxLeft);
                const top = Math.min(Math.max(current.rect.top + moveY, 4), maxTop);
                const next = {
                    dx: current.startDx + (left - current.rect.left),
                    dy: current.startDy + (top - current.rect.top),
                };
                if (!current.last || Math.abs(current.last.dx - next.dx) > 0.2 || Math.abs(current.last.dy - next.dy) > 0.2) {
                    current.last = next;
                    setDrag(next);
                }
            };

            const endDrag = (event) => {
                const current = dragRef.current;
                if (!current)
                    return;
                dragRef.current = null;
                setDragging(false);
                try { event.currentTarget.releasePointerCapture(current.pointerId); } catch { /* already released */ }
                if (current.moved && current.last) {
                    try { window.localStorage.setItem(dragKey, JSON.stringify(current.last)); }
                    catch { /* session-only position */ }
                }
            };

            const resetDrag = () => {
                dragRef.current = null;
                setDragging(false);
                setDrag(null);
                try { window.localStorage.removeItem(dragKey); }
                catch { /* storage unavailable */ }
            };

            const onCardDoubleClick = (event) => {
                if (isCardControl(event.target))
                    return;
                resetDrag();
            };

            if (!ready) {
                return h('span', { className: 'bras-root' }, h('span', { key: 'p', className: 'bras-pill bras-wait' }, [
                    h(Dot, { key: 'd', kind: 'offline' }),
                    h('span', { key: 's', className: 'bras-pill-state' }, '读取中'),
                ]));
            }

            const offlineMode = data.offline?.mode ?? null;
            const offlineNoload = offlineMode === 'noload';
            const offlineUnreach = data.state === 'offline' && !offlineNoload;
            const unload = data.unload ?? null;
            const unloadedLike = Boolean(unload) || offlineNoload;
            const hasLast = offlineUnreach && Boolean(lastGoodRef.current) && data.stale === true;
            const stale = hasLast;
            const faultActive = Boolean(event?.fault);

            // Header copy + dot.
            let stateWord = '空闲';
            let stateSub = '';
            let dotKind = 'idle';
            if (offlineUnreach) {
                stateWord = '离线';
                stateSub = offlineMode === 'unconfigured' ? '未配置' : '连不上';
                dotKind = 'offline';
            }
            else if (offlineNoload) {
                stateWord = '离线';
                stateSub = '在但没加载';
                dotKind = 'offline';
            }
            else if (unload) {
                stateWord = '模型卸载';
                dotKind = 'unload';
                if (unload.mode === 'asleep') {
                    stateSub = '休眠中';
                    if (unload.external)
                        stateSub += ' · 外部持有';
                    if (unload.swap)
                        stateSub += ' · 换模型中';
                }
                else {
                    stateSub = unload.swap ? '换模型中' : '';
                }
            }
            else if (data.state === 'generating') {
                stateWord = '生成中';
                dotKind = 'gen';
                const parallel = slots.filter((s) => s.state === 'decoding').length >= 2;
                if (parallel) {
                    const fsv = slotView(slots[focusIndex]);
                    stateSub = `聚焦 slot ${fsv.id}`;
                }
                else {
                    stateSub = phaseLabel(data.phase);
                }
            }
            else if (data.state === 'reading') {
                stateWord = '预填充';
                dotKind = 'prefill';
            }
            else {
                stateWord = '空闲';
                dotKind = 'idle';
            }

            // Focal slot convenience for SpeedBlock.
            const focusSlot = unloadedLike ? null : (slots[focusIndex] ?? null);
            const view = {
                unload,
                offlineNoload,
                offlineUnreach,
                mode: offlineMode,
                hasLast,
                stale,
                lastAt: data.lastAt ?? data.fetchedAt,
                unloadedLike,
                focusSlot,
                prefillPct: focusSlot?.prefill_pct ?? null,
            };

            // Pill copy.
            let pillWord = '空闲';
            let pillMain = '';
            let pillDot = dotKind;
            if (offlineUnreach || offlineNoload) {
                pillWord = '离线';
            }
            else if (unload) {
                if (unload.mode === 'loading') {
                    pillWord = '加载中';
                    if (isNum(unload.percent))
                        pillMain = fmtPct(unload.percent);
                }
                else {
                    pillWord = '休眠';
                }
            }
            else if (data.state === 'idle') {
                pillWord = '空闲';
            }
            else if (data.state === 'reading') {
                pillWord = '预填充';
                if (isNum(view.prefillPct))
                    pillMain = fmtPct(view.prefillPct);
            }
            else {
                pillWord = '生成中';
                pillMain = `${fmtSpeed(data.speeds?.decodeNow)} t/s`;
            }
            const pillActive = !unload && !offlineNoload && !offlineUnreach && data.state !== 'idle';
            if (faultActive)
                pillDot = 'fault';

            // Footer copy.
            let footText;
            if (offlineUnreach) {
                footText = hasLast
                    ? `事件未知 · 最后确认 ${fmtTime(data.lastAt)}`
                    : '事件未知 · 等待连接';
            }
            else {
                footText = `无异常 · 更新于 ${fmtTime(data.fetchedAt)}`;
            }

            const targetList = Array.isArray(data?.targets) ? data.targets : [];
            const activeTargetId = data?.targetId ?? data?.selected ?? targetChoice ?? targetList[0]?.id ?? null;
            const activeTarget = targetList.find((t) => t.id === activeTargetId) ?? null;
            const targetLabel = data?.targetName || activeTarget?.name || (targetList.length === 1 ? activeTargetId : '') || '';
            const cycleTarget = (event) => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                if (targetList.length < 2)
                    return;
                const idx = targetList.findIndex((t) => t.id === activeTargetId);
                const next = targetList[(idx + 1) % targetList.length];
                if (!next)
                    return;
                try { window.localStorage.setItem(targetKey, next.id); }
                catch { /* storage unavailable */ }
                setTargetChoice(next.id);
                window.dispatchEvent(new CustomEvent('dsh-basalt-radar:target-change', { detail: next.id }));
            };
            const targetSwitcher = targetList.length > 1
                ? h('span', {
                    key: 'target',
                    role: 'button',
                    tabIndex: 0,
                    className: 'bras-target-btn',
                    title: `切换监测服务（当前 ${targetLabel}）`,
                    'aria-label': `切换监测服务，当前 ${targetLabel}`,
                    onPointerDown: (event) => { event.stopPropagation(); },
                    onClick: cycleTarget,
                    onKeyDown: (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            cycleTarget(event);
                        }
                    },
                }, targetLabel || '切换')
                : null;
            const targetPhrase = targetList.length > 1 && targetLabel ? `，服务 ${targetLabel}` : '';

            const pill = h('span', {
                key: 'pill',
                ref: pillRef,
                role: 'button',
                tabIndex: 0,
                'aria-label': `Basalt Radar：${pillWord}${pillMain ? ` ${pillMain}` : ''}${targetPhrase}；${pinned ? '已钉住，不会自动消失；点击取消钉住' : '悬停预览，点击钉住'}`,
                title: pinned ? '已钉住 · 点击取消钉住' : '悬停查看 · 点击钉住（钉住后不会自动消失，可拖动）',
                'aria-pressed': pinned,
                className: `bras-pill${pinned ? ' bras-pinned' : ''}`,
                onPointerDown: () => { pointerDownRef.current = true; },
                onPointerUp: () => { window.setTimeout(() => { pointerDownRef.current = false; }, 0); },
                onMouseEnter: () => { clearHoverTimer(); setHovered(true); },
                onMouseLeave: () => { scheduleClose(); },
                onFocus: () => { if (!pointerDownRef.current) { clearHoverTimer(); setHovered(true); } },
                onBlur: () => { if (!pinnedRef.current) scheduleClose(); },
                onClick: (event) => {
                    event.stopPropagation();
                    togglePin();
                },
                onKeyDown: (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        togglePin();
                    }
                },
            }, [
                h(Dot, { key: 'dot', kind: pillDot, breathe: pillActive && !faultActive }),
                h('span', { key: 'state', className: 'bras-pill-state' }, pillWord),
                pillMain ? h('span', { key: 'main', className: 'bras-pill-main' }, pillMain) : null,
                targetSwitcher,
            ]);

            if (!open)
                return h('span', { className: 'bras-root' }, pill);

            const header = h('div', { key: 'head', className: 'bras-head' }, [
                h('div', { key: 'st', className: 'bras-st' }, [
                    h(Dot, { key: 'dot', kind: faultActive ? 'fault' : dotKind }),
                    h('b', { key: 'w' }, stateWord),
                    stateSub ? h('span', { key: 's', className: 'bras-st-sub' }, `· ${stateSub}`) : null,
                    faultActive ? h('span', { key: 'f', className: 'bras-st-sub bras-fault' }, `· 请求中止`) : null,
                ]),
                data.model ? h('div', { key: 'm', className: 'bras-model', title: `${targetPhrase ? targetPhrase.replace(/^，/, '') + ' · ' : ''}${data.model}` }, data.model) : null,
            ]);

            const card = h('div', {
                key: 'card',
                ref: cardRef,
                role: 'group',
                'aria-label': 'Basalt Radar 速览卡',
                title: pinned ? '已钉住，不会自动消失 · 按住卡片拖动 · 双击复位 · Esc 收起' : '悬停预览，移开即收起 · 点击钉住',
                className: `bras-card${pinned ? ' bras-draggable' : ''}${dragging ? ' bras-dragging' : ''}`,
                style: position
                    ? {
                        left: `${position.left}px`,
                        top: `${position.top}px`,
                        ...(drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, animation: 'none' } : {}),
                        ...(dragging ? { animation: 'none' } : {}),
                    }
                    : { left: '0px', top: '0px', visibility: 'hidden', animation: 'none' },
                onMouseEnter: () => { clearHoverTimer(); },
                onMouseLeave: () => { scheduleClose(); },
                onPointerDown: startDrag,
                onPointerMove: moveDrag,
                onPointerUp: endDrag,
                onPointerCancel: endDrag,
                onLostPointerCapture: endDrag,
                onDoubleClick: onCardDoubleClick,
                onClick: (event) => {
                    event.stopPropagation();
                    if (!pinned)
                        setPinned(true);
                },
            }, [
                header,
                h(SpeedBlock, { key: 'speed', d: data, view }),
                h(RequestGroup, { key: 'req', d: data, view, focusIndex, setFocusOverride }),
                h(CacheBlock, { key: 'cache', d: data, flash }),
                h('div', { key: 'foot', className: 'bras-foot' }, [
                    event
                        ? h('span', { key: 'ev', className: `bras-ev bras-ev-${event.tone}` }, event.text)
                        : h('span', { key: 'ft', className: 'bras-foot-main' }, footText),
                    h('span', {
                        key: 'pin',
                        className: `bras-pinhint${pinned ? ' bras-pinhint-on' : ''}`,
                        title: pinned ? '已钉住，不会自动消失 · 拖动移动 · 双击复位 · Esc 收起' : '悬停预览，移开即收起 · 点击钉住后会一直保留',
                    }, pinned ? '已钉住 · 拖动' : '悬停 · 点击钉住'),
                ]),
            ]);

            return h('span', { className: 'bras-root' }, [pill, card]);
        }

// ---------- settings page (plugins.bundle.config) ----------
        const POLL_MIN = 500;
        const POLL_MAX = 10000;
        const POLL_PRESETS = [500, 1000, 2000, 5000];
        const ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

        function normalizeUrl(value) {
            return String(value ?? '').trim().replace(/\/+$/, '');
        }

        function clampPollMs(value) {
            return Math.min(POLL_MAX, Math.max(POLL_MIN, Math.round(Number(value)) || 1000));
        }

        function formatPollSec(value) {
            const number = Number(value);
            if (!Number.isFinite(number))
                return '—';
            return `${Math.round(number / 100) / 10}s`;
        }

        function radarMarkSvg(key) {
            return h('svg', { key, viewBox: '0 0 22 22', 'aria-hidden': 'true' }, [
                h('circle', { key: 'c1', cx: 11, cy: 11, r: 9.5, fill: 'none', stroke: 'var(--bs-border-3)', strokeWidth: 1 }),
                h('circle', { key: 'c2', cx: 11, cy: 11, r: 5.2, fill: 'none', stroke: 'var(--bs-border-2)', strokeWidth: 0.8 }),
                h('path', { key: 'sw', d: 'M11 11 L11 2.5 A8.5 8.5 0 0 1 17.4 4.7 Z', fill: 'var(--bs-sky-soft)' }),
                h('path', { key: 'ln', d: 'M11 11 L11 2.5', stroke: 'var(--bs-sky)', strokeWidth: 1 }),
                h('circle', { key: 'd', cx: 11, cy: 11, r: 1.6, fill: 'var(--bs-sky)' }),
                h('circle', { key: 'b', cx: 16.6, cy: 13.4, r: 1.2, fill: 'var(--bs-green)' }),
            ]);
        }

        function radarOrbSvg(key) {
            return h('svg', { key: key || 'orb', viewBox: '0 0 120 120', 'aria-hidden': 'true' }, [
                h('circle', { key: 'r1', cx: 60, cy: 60, r: 54, fill: 'none', stroke: 'var(--bs-border-2)', strokeWidth: 1 }),
                h('circle', { key: 'r2', cx: 60, cy: 60, r: 38, fill: 'none', stroke: 'var(--bs-border)', strokeWidth: 1 }),
                h('circle', { key: 'r3', cx: 60, cy: 60, r: 22, fill: 'none', stroke: 'var(--bs-border)', strokeWidth: 1 }),
                h('path', { key: 'ax', d: 'M60 6 V114 M6 60 H114', stroke: 'var(--bs-border)', strokeWidth: 0.8 }),
                h('path', { key: 'tk', d: 'M60 8 V14 M60 106 V112 M8 60 H14 M106 60 H112', stroke: 'var(--bs-border-3)', strokeWidth: 1 }),
                h('path', { key: 'sw', d: 'M60 60 L60 22 A38 38 0 0 1 87 33 Z', fill: 'color-mix(in srgb,var(--bs-sky) 13%,transparent)' }),
                h('path', { key: 'ln', d: 'M60 60 L60 22', stroke: 'var(--bs-sky)', strokeWidth: 1.1 }),
                h('circle', { key: 'c', cx: 60, cy: 60, r: 2.4, fill: 'var(--bs-sky)' }),
                h('circle', { key: 'p1', cx: 86, cy: 43, r: 2, fill: 'var(--bs-green)' }),
                h('circle', { key: 'p2', cx: 39, cy: 78, r: 1.6, fill: 'var(--bs-sky)', opacity: 0.65 }),
            ]);
        }

        /** Derive the editable rows from the configForms snapshot, falling back to
         * the live host payload when the snapshot is empty. Full keys stay inside
         * `storedKey` (never rendered); inputs only ever receive newly typed text. */
        function deriveSettingsBase(snapValue, payload) {
            const payloadTargets = Array.isArray(payload?.targets) ? payload.targets : [];
            const probeFor = (id, name) => payloadTargets.find((p) => p && (p.id === id || (!id && p.name === name))) ?? null;
            const rowFromProbe = (probe, fallbackUrl, fallbackEnv, keySource, keyHint) => ({
                id: probe?.id || 'basalt',
                name: probe?.name || 'basalt',
                url: probe?.url || fallbackUrl || '',
                apiKeyEnv: probe?.apiKeyEnv || fallbackEnv || 'BASALT_API_KEY',
                apiKey: '',
                storedKey: '',
                keyConfigured: (probe?.keySource ?? keySource ?? 'none') !== 'none',
                keySource: probe?.keySource ?? keySource ?? 'none',
                keyHint: probe?.keyHint ?? keyHint ?? null,
            });
            const snapObject = snapValue && typeof snapValue === 'object' && Object.keys(snapValue).length > 0 ? snapValue : null;
            if (!snapObject) {
                const seededTargets = payloadTargets.length > 0
                    ? payloadTargets.map((probe) => rowFromProbe(probe, '', 'BASALT_API_KEY', 'none', null))
                    : (typeof payload?.serverUrl === 'string' && payload.serverUrl.trim() !== ''
                        ? [rowFromProbe(null, payload.serverUrl, payload.apiKeyEnv, payload.keySource, payload.keyHint)]
                        : []);
                return {
                    pollMs: Number.isFinite(Number(payload?.pollMs)) ? Number(payload.pollMs) : 1000,
                    targets: seededTargets,
                    seedingUrl: typeof payload?.serverUrl === 'string' && payload.serverUrl.trim() !== '' ? payload.serverUrl : '',
                    snapEmpty: true,
                };
            }
            const pollMs = Number.isFinite(Number(snapObject.pollMs)) ? Number(snapObject.pollMs) : 1000;
            if (Array.isArray(snapObject.targets)) {
                const targets = snapObject.targets.filter((raw) => raw && typeof raw === 'object').map((raw, index) => {
                    const probe = probeFor(raw.id, raw.name);
                    const storedKey = typeof raw.apiKey === 'string' ? raw.apiKey : '';
                    const id = String(raw.id || probe?.id || `target-${index + 1}`);
                    const keySource = probe?.keySource ?? (storedKey.trim() !== '' ? 'config' : 'none');
                    const keyHint = probe?.keyHint ?? (storedKey.length >= 8 ? storedKey.slice(-4) : (storedKey !== '' ? '' : null));
                    return {
                        id,
                        name: typeof raw.name === 'string' ? raw.name : '',
                        url: typeof raw.url === 'string' ? raw.url : '',
                        apiKeyEnv: typeof raw.apiKeyEnv === 'string' && raw.apiKeyEnv.trim() !== '' ? raw.apiKeyEnv : 'BASALT_API_KEY',
                        apiKey: '',
                        storedKey,
                        keyConfigured: keySource !== 'none' || storedKey.trim() !== '',
                        keySource,
                        keyHint,
                    };
                });
                return { pollMs, targets, seedingUrl: '', snapEmpty: false };
            }
            // Legacy single-service profile: present it as one editable target.
            const legacyUrl = typeof snapObject.url === 'string' ? snapObject.url : '';
            const probe = probeFor('basalt', 'basalt');
            const env = typeof snapObject.apiKeyEnv === 'string' && snapObject.apiKeyEnv.trim() !== '' ? snapObject.apiKeyEnv : 'BASALT_API_KEY';
            if (legacyUrl.trim() === '' && !probe)
                return { pollMs, targets: [], seedingUrl: '', snapEmpty: false };
            const storedKey = typeof snapObject.apiKey === 'string' ? snapObject.apiKey : '';
            const keySource = probe?.keySource ?? (storedKey.trim() !== '' ? 'config' : 'none');
            const keyHint = probe?.keyHint ?? (storedKey.length >= 8 ? storedKey.slice(-4) : (storedKey !== '' ? '' : null));
            return {
                pollMs,
                targets: [{
                    id: probe?.id || 'basalt',
                    name: probe?.name || 'basalt',
                    url: legacyUrl || probe?.url || '',
                    apiKeyEnv: probe?.apiKeyEnv || env,
                    apiKey: '',
                    storedKey,
                    keyConfigured: keySource !== 'none' || storedKey.trim() !== '',
                    keySource,
                    keyHint,
                }],
                seedingUrl: '',
                snapEmpty: false,
            };
        }

        function bsIcon(kind, key) {
            const props = {
                key: key || kind, width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none',
                stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
            };
            if (kind === 'logo')
                return h('svg', { ...props, width: 20, height: 20, strokeWidth: 1.6 }, [
                    h('circle', { key: 'c1', cx: 12, cy: 12, r: 8.2 }),
                    h('circle', { key: 'c2', cx: 12, cy: 12, r: 4.1, opacity: 0.55 }),
                    h('path', { key: 'ln', d: 'M12 12 17.2 7' }),
                    h('circle', { key: 'd', cx: 12, cy: 12, r: 1.1, fill: 'currentColor', stroke: 'none' }),
                ]);
            if (kind === 'lock')
                return h('svg', props, [
                    h('rect', { key: 'r', x: 5, y: 11, width: 14, height: 9, rx: 2 }),
                    h('path', { key: 'p', d: 'M8 11V8a4 4 0 0 1 8 0v3' }),
                ]);
            if (kind === 'chev')
                return h('svg', { ...props, strokeWidth: 2.4 }, [h('path', { key: 'p', d: 'm9 6 6 6-6 6' })]);
            if (kind === 'plug')
                return h('svg', props, [
                    h('path', { key: 'a', d: 'M9 2v6M15 2v6' }),
                    h('path', { key: 'b', d: 'M6 8h12v3a6 6 0 0 1-12 0V8Z' }),
                    h('path', { key: 'c', d: 'M12 17v5' }),
                ]);
            if (kind === 'check')
                return h('svg', { ...props, strokeWidth: 2.4 }, [h('path', { key: 'p', d: 'm5 12.5 4.2 4.2L19 7' })]);
            return h('svg', props, [
                h('path', { key: 'a', d: 'M12 3 2.8 19h18.4L12 3Z' }),
                h('path', { key: 'b', d: 'M12 9v5M12 17.2v.1' }),
            ]);
        }

        function BasaltSettings({ ctx }) {
            const TARGET_KEY = 'dsh-basalt-radar.target';
            const TARGET_EVENT = 'dsh-basalt-radar:target-change';
            const readStoredTarget = () => {
                try { return window.localStorage.getItem(TARGET_KEY) || null; }
                catch { return null; }
            };
            const omitKey = (obj, id) => {
                const next = { ...obj };
                delete next[id];
                return next;
            };
            const pollSigOf = (value) => {
                const raw = String(value ?? '').trim();
                if (raw === '') return 'empty';
                const num = Number(raw);
                return Number.isFinite(num) ? String(num) : 'bad:' + raw;
            };
            const keyBaseSigOf = (row) => (row.keyConfigured ? 'set:' + (String(row.storedKey ?? '') || 'cfg') : 'none');

            /** The configForms namespace is the loader's patch id ("basalt-radar", see
             * the bundle patch), not the package name: a package-name lookup hands back
             * an unavailable stub whose mutate always answers false. Package name stays
             * as a fallback. */
            const form = useMemo(() => {
                try {
                    const forms = ctx?.configForms ?? (typeof ctx?.get === 'function' ? ctx.get('configForms') : undefined);
                    if (!forms || typeof forms.get !== 'function')
                        return null;
                    for (const key of ['basalt-radar', 'dsh-basalt-radar']) {
                        let candidate = null;
                        try { candidate = forms.get(key) || null; }
                        catch { candidate = null; }
                        if (candidate) return candidate;
                    }
                    return null;
                }
                catch { return null; }
            }, [ctx]);
            const read = React.useCallback(() => {
                const snap = form && typeof form.getSnapshot === 'function' ? form.getSnapshot() : null;
                return { snap, value: snap && snap.value ? snap.value : null };
            }, [form]);
            const [state, setState] = useState(read);
            useEffect(() => (form && typeof form.subscribe === 'function' ? form.subscribe(() => setState(read())) : undefined), [form, read]);

            /** Live host payload: per-target reachability, active target and key hints. */
            const [payload, setPayload] = useState(null);
            const [prefTarget, setPrefTarget] = useState(readStoredTarget);
            const refreshPayload = React.useCallback(() => {
                const pref = readStoredTarget();
                const query = pref ? `?target=${encodeURIComponent(pref)}` : '';
                fetch(`/basalt/radar${query}`, { cache: 'no-store' })
                    .then((response) => response.json())
                    .then((data) => {
                        const next = data ?? {};
                        if (pref && next.selectedReason === 'auto' && next.targetId && next.targetId !== pref) {
                            try { window.localStorage.removeItem(TARGET_KEY); } catch { /* storage unavailable */ }
                            setPrefTarget(null);
                        }
                        else if (pref) {
                            setPrefTarget(pref);
                        }
                        setPayload(next);
                    })
                    .catch(() => setPayload({}));
            }, []);
            useEffect(() => {
                refreshPayload();
                const timer = window.setInterval(refreshPayload, 5000);
                return () => window.clearInterval(timer);
            }, [refreshPayload]);

            const [draft, setDraft] = useState(null);
            const [keyEdit, setKeyEdit] = useState({});
            const [keyShow, setKeyShow] = useState({});
            const [keyClear, setKeyClear] = useState({});
            const [feedback, setFeedback] = useState({});
            const [aliveOverride, setAliveOverride] = useState({});
            const [expanded, setExpanded] = useState({});
            const [advancedMap, setAdvancedMap] = useState({});
            const [saveResult, setSaveResult] = useState(null);
            const [saving, setSaving] = useState(false);
            const [removeConfirm, setRemoveConfirm] = useState(null);
            const [toast, setToast] = useState(null);
            const toastTimerRef = useRef(null);
            const idSeq = useRef(0);
            const fieldRefs = useRef({});

            const base = useMemo(() => deriveSettingsBase(state.value, payload), [state.value, payload]);
            const model = draft ?? base;
            const targets = Array.isArray(model.targets) ? model.targets : [];
            const payloadTargets = Array.isArray(payload?.targets) ? payload.targets : [];
            const activeId = payload?.selected ?? payload?.targetId ?? prefTarget;
            const probeFor = (row) => payloadTargets.find((p) => p && p.id === row.id) ?? null;

            const baseSig = useMemo(() => JSON.stringify({
                poll: pollSigOf(base.pollMs),
                targets: (Array.isArray(base.targets) ? base.targets : []).map((t) => [
                    t.id, String(t.name ?? '').trim(), String(t.url ?? '').trim(), String(t.apiKeyEnv ?? '').trim(), keyBaseSigOf(t),
                ]),
            }), [base]);
            const modelSig = useMemo(() => (!draft ? baseSig : JSON.stringify({
                poll: pollSigOf(model.pollMs),
                targets: targets.map((t) => [
                    t.id, String(t.name ?? '').trim(), String(t.url ?? '').trim(), String(t.apiKeyEnv ?? '').trim(),
                    keyClear[t.id] ? 'none' : (String(t.apiKey ?? '').trim() ? 'new:' + String(t.apiKey).trim() : keyBaseSigOf(t)),
                ]),
            })), [draft, model, targets, keyClear, baseSig]);
            const dirty = Boolean(draft) && modelSig !== baseSig;

            const pollErrText = (() => {
                const raw = String(model.pollMs ?? '').trim();
                if (raw === '') return '请输入采样间隔';
                const num = Number(raw);
                if (!Number.isFinite(num) || !Number.isInteger(num)) return '请输入整数毫秒';
                if (num < POLL_MIN || num > POLL_MAX) return '采样间隔需在 500–10000 ms 之间';
                return '';
            })();

            const rows = targets.map((row, index) => {
                const name = String(row.name ?? '');
                const url = String(row.url ?? '');
                const env = String(row.apiKeyEnv ?? '');
                const firstWithName = targets.findIndex((other) => String(other.name ?? '').trim() === name.trim());
                const nameErr = name.trim() === ''
                    ? '名称不能为空'
                    : firstWithName >= 0 && firstWithName !== index
                        ? '名称不能与其他服务重复'
                        : '';
                const urlErr = url.trim() === ''
                    ? (dirty ? '服务地址不能为空' : '')
                    : /^https?:\/\//i.test(url.trim()) ? '' : '地址需以 http:// 或 https:// 开头';
                const envErr = env.trim() === '' || ENV_NAME_RE.test(env.trim())
                    ? ''
                    : '只能包含字母、数字、下划线，且不能以数字开头';
                return { row, index, nameErr, urlErr, envErr };
            });
            const firstInvalid = rows.find((item) => item.nameErr || item.urlErr || item.envErr) ?? null;

            const statusFor = (row) => {
                const probe = probeFor(row);
                const hasOverride = Object.prototype.hasOwnProperty.call(aliveOverride, row.id);
                const probed = hasOverride || Boolean(probe);
                const alive = hasOverride ? Boolean(aliveOverride[row.id]) : Boolean(probe && probe.alive);
                const following = activeId === row.id;
                if (probed && alive) return { cls: 'online', text: '在线', following };
                if (probed) return { cls: 'offline', text: '离线', following };
                return { cls: 'untested', text: '未探测', following };
            };

            const isOpen = (row, index) => (Object.prototype.hasOwnProperty.call(expanded, row.id) ? !!expanded[row.id] : index === 0);
            const toggleOpen = (row, index) => {
                if (isOpen(row, index)) {
                    setExpanded((prev) => ({ ...prev, [row.id]: false }));
                    return;
                }
                const next = {};
                targets.forEach((t) => { next[t.id] = t.id === row.id; });
                setExpanded(next);
            };
            const toggleAdvanced = (id) => setAdvancedMap((prev) => ({ ...prev, [id]: !prev[id] }));

            const updateDraft = (updater) => {
                setDraft((prev) => {
                    const current = prev ?? { pollMs: base.pollMs, targets: base.targets.map((t) => ({ ...t })) };
                    return updater(current);
                });
                setSaveResult(null);
            };
            const clearRowFeedback = (rowId) => setFeedback((prev) => omitKey(prev, rowId));
            const setTargetField = (rowId, key, value) => {
                updateDraft((current) => ({
                    ...current,
                    targets: current.targets.map((t) => (t.id === rowId ? { ...t, [key]: value } : t)),
                }));
                if (key === 'url' || key === 'apiKey' || key === 'apiKeyEnv') {
                    clearRowFeedback(rowId);
                    if (key === 'url' || key === 'apiKeyEnv')
                        setAliveOverride((prev) => omitKey(prev, rowId));
                }
            };
            const setPoll = (value) => updateDraft((current) => ({ ...current, pollMs: value }));

            const beginKeyEdit = (row) => {
                setKeyClear((prev) => omitKey(prev, row.id));
                updateDraft((current) => ({
                    ...current,
                    targets: current.targets.map((t) => (t.id === row.id ? { ...t, apiKey: '' } : t)),
                }));
                setKeyEdit((prev) => ({ ...prev, [row.id]: true }));
                setKeyShow((prev) => ({ ...prev, [row.id]: false }));
                window.setTimeout(() => { fieldRefs.current[`${row.id}-key`]?.focus(); }, 0);
            };
            const cancelKeyEdit = (rowId) => {
                setDraft((prev) => {
                    if (!prev) return prev;
                    return { ...prev, targets: prev.targets.map((t) => (t.id === rowId ? { ...t, apiKey: '' } : t)) };
                });
                setKeyEdit((prev) => omitKey(prev, rowId));
                setKeyShow((prev) => omitKey(prev, rowId));
                clearRowFeedback(rowId);
                setSaveResult(null);
            };
            const markKeyClear = (row) => {
                updateDraft((current) => ({
                    ...current,
                    targets: current.targets.map((t) => (t.id === row.id ? { ...t, apiKey: '' } : t)),
                }));
                setKeyEdit((prev) => omitKey(prev, row.id));
                setKeyShow((prev) => omitKey(prev, row.id));
                setKeyClear((prev) => ({ ...prev, [row.id]: true }));
                clearRowFeedback(row.id);
            };
            const undoKeyClear = (rowId) => {
                setKeyClear((prev) => omitKey(prev, rowId));
                setSaveResult(null);
            };

            const showToast = (message, options = {}) => {
                if (toastTimerRef.current)
                    window.clearTimeout(toastTimerRef.current);
                const entry = { key: Date.now(), message, actionLabel: options.actionLabel || null, onAction: options.onAction || null };
                setToast(entry);
                toastTimerRef.current = window.setTimeout(() => setToast((cur) => (cur && cur.key === entry.key ? null : cur)), options.duration || 3600);
            };
            useEffect(() => () => { if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current); }, []);
            useEffect(() => {
                if (!removeConfirm) return undefined;
                const onKey = (event) => { if (event.key === 'Escape') setRemoveConfirm(null); };
                window.addEventListener('keydown', onKey);
                return () => window.removeEventListener('keydown', onKey);
            }, [removeConfirm]);

            const addTarget = () => {
                if (!form) return;
                const existing = draft ?? { pollMs: base.pollMs, targets: base.targets.map((t) => ({ ...t })) };
                const names = new Set(existing.targets.map((t) => String(t.name ?? '').trim()));
                let suffix = existing.targets.length + 1;
                while (names.has('service-' + suffix)) suffix += 1;
                const usedPorts = new Set(existing.targets.map((t) => {
                    const match = /:(\d+)(?:\/|$)/.exec(String(t.url ?? '').trim());
                    return match ? match[1] : '';
                }));
                let port = 8088 + existing.targets.length;
                while (usedPorts.has(String(port))) port += 1;
                idSeq.current += 1;
                const id = `t-${Date.now().toString(36)}-${idSeq.current}`;
                setDraft((prev) => {
                    const current = prev ?? { pollMs: base.pollMs, targets: base.targets.map((t) => ({ ...t })) };
                    return {
                        ...current,
                        targets: [...current.targets, {
                            id,
                            name: 'service-' + suffix,
                            url: `http://127.0.0.1:${port}`,
                            apiKeyEnv: 'BASALT_API_KEY',
                            apiKey: '',
                            storedKey: '',
                            keyConfigured: false,
                            keySource: 'none',
                            keyHint: null,
                            isNew: true,
                        }],
                    };
                });
                setSaveResult(null);
                const nextExpanded = {};
                targets.forEach((t) => { nextExpanded[t.id] = false; });
                nextExpanded[id] = true;
                setExpanded(nextExpanded);
                window.setTimeout(() => {
                    const input = fieldRefs.current[`${id}-name`];
                    if (input) { input.focus(); if (typeof input.select === 'function') input.select(); }
                }, 0);
            };

            const askRemove = (row) => {
                setRemoveConfirm({ id: row.id, name: String(row.name ?? '').trim() || '未命名服务' });
            };
            const confirmRemove = () => {
                if (!removeConfirm) return;
                const { id, name } = removeConfirm;
                const index = targets.findIndex((t) => t.id === id);
                if (index < 0) { setRemoveConfirm(null); return; }
                const removed = { ...targets[index] };
                updateDraft((current) => ({ ...current, targets: current.targets.filter((t) => t.id !== id) }));
                setKeyEdit((prev) => omitKey(prev, id));
                setKeyShow((prev) => omitKey(prev, id));
                setKeyClear((prev) => omitKey(prev, id));
                setFeedback((prev) => omitKey(prev, id));
                setAliveOverride((prev) => omitKey(prev, id));
                setAdvancedMap((prev) => omitKey(prev, id));
                setExpanded((prev) => omitKey(prev, id));
                setRemoveConfirm(null);
                showToast(`已移除「${name}」`, {
                    actionLabel: '撤销',
                    duration: 5000,
                    onAction: () => {
                        updateDraft((current) => {
                            const arr = [...current.targets];
                            arr.splice(Math.min(index, arr.length), 0, removed);
                            return { ...current, targets: arr };
                        });
                        const next = {};
                        targets.forEach((t) => { next[t.id] = t.id === id; });
                        next[id] = true;
                        setExpanded(next);
                        showToast('已恢复该服务');
                    },
                });
            };

            const makeActive = (row) => {
                try { window.localStorage.setItem(TARGET_KEY, row.id); } catch { /* storage unavailable */ }
                setPrefTarget(row.id);
                window.dispatchEvent(new CustomEvent(TARGET_EVENT, { detail: row.id }));
                refreshPayload();
                showToast(`已将「${String(row.name ?? '').trim() || '未命名服务'}」设为当前监测`);
            };

            const testConnection = async (row) => {
                const rowId = row.id;
                const targetUrl = normalizeUrl(row.url);
                if (!/^https?:\/\//i.test(targetUrl)) {
                    setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'fail', text: '请先填写有效的服务地址' } }));
                    return;
                }
                setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'testing', text: '测试中…' } }));
                try {
                    const response = await fetch('/basalt/radar/probe', {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        cache: 'no-store',
                        body: JSON.stringify({
                            url: targetUrl,
                            apiKey: String(row.apiKey ?? '').trim(),
                            apiKeyEnv: String(row.apiKeyEnv ?? '').trim(),
                            targetId: rowId,
                        }),
                    });
                    const out = await response.json();
                    if (out && out.ok && out.auth === false) {
                        setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'warn', text: `连接正常 · ${out.ms} ms；${out.warning ?? 'API 密钥未通过认证'}` } }));
                        setAliveOverride((prev) => ({ ...prev, [rowId]: true }));
                    }
                    else if (out && out.ok) {
                        setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'ok', text: `连接正常 · ${out.ms} ms${out.auth === true ? ' · /metrics 鉴权通过' : ''}` } }));
                        setAliveOverride((prev) => ({ ...prev, [rowId]: true }));
                    }
                    else {
                        setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'fail', text: `连接失败：${out?.error ?? '未知错误'}` } }));
                        setAliveOverride((prev) => ({ ...prev, [rowId]: false }));
                    }
                }
                catch {
                    setFeedback((prev) => ({ ...prev, [rowId]: { phase: 'fail', text: '连接失败：请求未送达' } }));
                    setAliveOverride((prev) => ({ ...prev, [rowId]: false }));
                }
            };

            const save = async () => {
                if (!form || saving) return;
                if (firstInvalid || pollErrText) {
                    setSaveResult({ tone: 'err', text: '请先修正标红的字段再保存' });
                    if (firstInvalid) {
                        const id = firstInvalid.row.id;
                        const field = firstInvalid.nameErr ? 'name' : firstInvalid.urlErr ? 'url' : 'apiKeyEnv';
                        const next = {};
                        targets.forEach((t) => { next[t.id] = t.id === id; });
                        setExpanded(next);
                        if (field === 'apiKeyEnv') setAdvancedMap((prev) => ({ ...prev, [id]: true }));
                        window.setTimeout(() => {
                            fieldRefs.current[`${id}-${field === 'apiKeyEnv' ? 'env' : field}`]?.focus();
                            fieldRefs.current[`${id}-${field === 'apiKeyEnv' ? 'env' : field}`]?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
                        }, 0);
                    }
                    else {
                        window.setTimeout(() => {
                            fieldRefs.current.poll?.focus();
                            fieldRefs.current.poll?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
                        }, 0);
                    }
                    showToast('请先修正标红的字段，再保存');
                    return;
                }
                try {
                    setSaving(true);
                    const savedTargets = targets.map((row) => {
                        const typedKey = String(row.apiKey ?? '').trim();
                        const storedKey = typeof row.storedKey === 'string' ? row.storedKey : '';
                        const cleared = !!keyClear[row.id];
                        return {
                            id: row.id,
                            name: String(row.name ?? '').trim(),
                            url: normalizeUrl(row.url),
                            apiKey: cleared ? '' : (typedKey !== '' ? typedKey : storedKey),
                            apiKeyEnv: String(row.apiKeyEnv ?? '').trim() || 'BASALT_API_KEY',
                        };
                    });
                    const ops = [
                        { op: 'set', path: ['targets'], value: savedTargets },
                        { op: 'set', path: ['pollMs'], value: Number(model.pollMs) },
                        { op: 'set', path: ['url'], value: '' },
                    ];
                    const missingPreservedKey = targets.some((row) => row.keyConfigured && row.keySource === 'config'
                        && !keyClear[row.id]
                        && String(row.apiKey ?? '').trim() === '' && String(row.storedKey ?? '').trim() === '');
                    if (!missingPreservedKey) {
                        ops.push({ op: 'set', path: ['apiKey'], value: '' });
                        ops.push({ op: 'set', path: ['apiKeyEnv'], value: 'BASALT_API_KEY' });
                    }
                    const accepted = await form.mutate(ops, state.snap?.revision);
                    if (accepted === false) {
                        setSaveResult({ tone: 'warn', text: '保存被拒：版本冲突，请重试' });
                    }
                    else {
                        setSaveResult({ tone: 'ok', text: '已保存，即时生效' });
                        setDraft(null);
                        setFeedback({});
                        setAliveOverride({});
                        setKeyEdit({});
                        setKeyShow({});
                        setKeyClear({});
                        setAdvancedMap({});
                        refreshPayload();
                        showToast('已保存，即时生效');
                    }
                }
                catch (error) {
                    setSaveResult({ tone: 'err', text: '保存失败：' + (error instanceof Error ? error.message : String(error)) });
                }
                finally {
                    setSaving(false);
                }
            };

            const reset = () => {
                setDraft(null);
                setSaveResult(null);
                setFeedback({});
                setAliveOverride({});
                setKeyEdit({});
                setKeyShow({});
                setKeyClear({});
                setAdvancedMap({});
                setExpanded({});
                showToast('已撤销未保存的更改');
            };

            let statusTone = 'ok';
            let statusText = '已保存 · 即时生效';
            if (!form) { statusTone = 'muted'; statusText = '表单未加载'; }
            else if (saving) { statusTone = 'busy'; statusText = '正在保存…'; }
            else if (saveResult) { statusTone = saveResult.tone; statusText = saveResult.text; }
            else if (dirty) { statusTone = 'dirty'; statusText = '有未保存更改'; }

            const renderTestResult = (fb) => {
                if (!fb) return null;
                const tone = fb.phase === 'ok' ? 'ok' : fb.phase === 'warn' ? 'warn' : fb.phase === 'fail' ? 'fail' : 'testing';
                const mark = fb.phase === 'testing'
                    ? h('span', { key: 'spin', className: 'bs-spinner', 'aria-hidden': 'true' })
                    : bsIcon(fb.phase === 'ok' ? 'check' : 'warn', 'mark');
                return h('span', { key: 'tr', className: 'bs-test-result bs-tr-' + tone, 'aria-live': 'polite' }, [mark, h('span', { key: 'tx' }, fb.text)]);
            };

            const renderKeyField = (row) => {
                const probe = probeFor(row);
                const keySource = probe?.keySource ?? row.keySource ?? 'none';
                const storedKey = String(row.storedKey ?? '').trim();
                const keyConfigured = Boolean(row.keyConfigured || storedKey !== '' || keySource !== 'none');
                const keyHint = probe?.keyHint ?? row.keyHint ?? (storedKey.length >= 8 ? storedKey.slice(-4) : '');
                const clearing = !!keyClear[row.id];
                const editingKey = !!keyEdit[row.id];
                const shown = !!keyShow[row.id];
                const canClear = keyConfigured && (storedKey !== '' || keySource !== 'env');
                if (clearing) {
                    return [
                        h('div', { key: 'line', className: 'bs-key-line' }, [
                            h('div', { key: 'box', className: 'bs-key-box bs-clearing' }, h('span', { key: 't', className: 'bs-key-text' }, '保存后将清除已保存的密钥')),
                            h('button', { key: 'undo', type: 'button', className: 'bs-btn sm', disabled: form === null, onClick: () => undoKeyClear(row.id) }, '撤销'),
                        ]),
                        h('p', { key: 'help', className: 'bs-helper' }, '清除后，若下方配置了环境变量名，将改为从该环境变量读取密钥。'),
                    ];
                }
                if (editingKey) {
                    return [
                        h('div', { key: 'line', className: 'bs-key-line' }, [
                            h('span', { key: 'wrap', className: 'bs-key-input-wrap' }, [
                                h('input', {
                                    key: 'i',
                                    id: `basalt-settings-key-${row.id}`,
                                    ref: (el) => { fieldRefs.current[`${row.id}-key`] = el; },
                                    className: 'bs-input bs-mono',
                                    type: shown ? 'text' : 'password',
                                    value: row.apiKey ?? '',
                                    placeholder: '输入新的 API 密钥',
                                    autoComplete: 'off',
                                    spellCheck: false,
                                    disabled: form === null,
                                    'aria-label': 'API 密钥',
                                    onChange: (event) => setTargetField(row.id, 'apiKey', event.target.value),
                                }),
                                h('button', {
                                    key: 'eye',
                                    type: 'button',
                                    className: 'bs-eye-btn',
                                    'aria-label': (shown ? '隐藏' : '显示') + ' API 密钥',
                                    onClick: () => setKeyShow((prev) => ({ ...prev, [row.id]: !shown })),
                                }, shown ? '隐藏' : '显示'),
                            ]),
                            h('button', { key: 'cancel', type: 'button', className: 'bs-btn sm', disabled: form === null, onClick: () => cancelKeyEdit(row.id) }, '取消'),
                        ]),
                        h('p', { key: 'help', className: 'bs-helper' }, '输入后点击右上角「保存更改」才会生效；取消则保留原密钥。'),
                    ];
                }
                if (keyConfigured) {
                    const text = keyHint
                        ? ['已配置 · ', h('code', { key: 'code' }, '••••' + keyHint)]
                        : '已配置';
                    return [
                        h('div', { key: 'line', className: 'bs-key-line' }, [
                            h('div', { key: 'box', className: 'bs-key-box' }, [bsIcon('lock', 'lk'), h('span', { key: 't', className: 'bs-key-text' }, text)]),
                            h('button', { key: 'edit', type: 'button', className: 'bs-btn sm', disabled: form === null, onClick: () => beginKeyEdit(row) }, '修改'),
                            canClear ? h('button', { key: 'clear', type: 'button', className: 'bs-btn sm danger-text', disabled: form === null, onClick: () => markKeyClear(row) }, '清除') : null,
                        ]),
                        h('p', { key: 'help', className: 'bs-helper' }, keySource === 'env'
                            ? `当前从环境变量 ${String(row.apiKeyEnv ?? '').trim() || 'BASALT_API_KEY'} 读取；输入新密钥可覆盖。`
                            : '密钥只保存在本机，页面不会回显完整内容。'),
                    ];
                }
                return [
                    h('div', { key: 'line', className: 'bs-key-line' }, [
                        h('div', { key: 'box', className: 'bs-key-box bs-empty' }, h('span', { key: 't', className: 'bs-key-text' }, '未设置（可选）')),
                        h('button', { key: 'set', type: 'button', className: 'bs-btn sm', disabled: form === null, onClick: () => beginKeyEdit(row) }, '设置密钥'),
                    ]),
                    h('p', { key: 'help', className: 'bs-helper' }, '未填写时，将尝试读取下方配置的环境变量。'),
                ];
            };

            const renderCard = (item) => {
                const { row, index, nameErr, urlErr, envErr } = item;
                const active = activeId === row.id;
                const open = isOpen(row, index);
                const st = statusFor(row);
                const probe = probeFor(row);
                const fb = feedback[row.id] || null;
                const adv = !!advancedMap[row.id];
                const keyParts = renderKeyField(row);
                const rmDisabled = form === null;
                const nameVal = String(row.name ?? '');
                const urlVal = String(row.url ?? '');
                const envVal = String(row.apiKeyEnv ?? '');
                return h('article', {
                    key: row.id,
                    className: 'bs-card' + (active ? ' active' : '') + (open ? ' editing' : ''),
                    'data-card-id': row.id,
                }, [
                    h('div', { key: 'hd', className: 'bs-card-head' }, [
                        h('div', { key: 'main', className: 'bs-card-main' }, [
                            h('div', { key: 'tl', className: 'bs-card-title-line' }, [
                                h('span', { key: 'nm', className: 'bs-card-name', title: nameVal }, nameVal.trim() || '未命名服务'),
                                active ? h('span', { key: 'badge', className: 'bs-badge-active' }, '当前监测') : null,
                                h('span', { key: 'st', className: 'bs-state ' + st.cls }, [
                                    h('i', { key: 'dot', className: 'bs-dot', 'aria-hidden': 'true' }),
                                    st.text,
                                ]),
                            ]),
                            h('div', { key: 'url', className: 'bs-card-url', title: urlVal }, urlVal.trim() || '—'),
                        ]),
                        h('div', { key: 'ac', className: 'bs-card-actions' }, [
                            !active ? h('button', {
                                key: 'ma',
                                type: 'button',
                                className: 'bs-btn outline sm bs-make-active',
                                disabled: form === null || row.isNew || !probe,
                                onClick: () => makeActive(row),
                            }, '设为当前') : null,
                            h('button', {
                                key: 'ed',
                                type: 'button',
                                className: 'bs-btn sm bs-edit-btn',
                                'aria-expanded': open,
                                disabled: rmDisabled,
                                onClick: () => toggleOpen(row, index),
                            }, open ? '收起' : '编辑'),
                            h('button', {
                                key: 'rm',
                                type: 'button',
                                className: 'bs-btn sm danger-text bs-remove-btn',
                                disabled: rmDisabled,
                                'aria-label': `移除 ${nameVal.trim() || '该服务'}`,
                                onClick: () => askRemove(row),
                            }, '移除'),
                        ]),
                    ]),
                    open ? h('div', { key: 'bd', className: 'bs-editor' }, [
                        row.isNew ? h('div', { key: 'new', className: 'bs-new-note' }, '新添加的服务：确认名称和端口后，点击右上角「保存更改」生效。') : null,
                        h('div', { key: 'grid', className: 'bs-form-grid' }, [
                            h('div', { key: 'name', className: 'bs-field bs-field-name' }, [
                                h('label', { key: 'l', htmlFor: `basalt-settings-name-${row.id}` }, '服务名称'),
                                h('input', {
                                    key: 'i',
                                    id: `basalt-settings-name-${row.id}`,
                                    ref: (el) => { fieldRefs.current[`${row.id}-name`] = el; },
                                    className: 'bs-input' + (nameErr ? ' invalid' : ''),
                                    'data-field': 'name',
                                    value: nameVal,
                                    placeholder: '例如 Engine A',
                                    autoComplete: 'off',
                                    maxLength: 48,
                                    disabled: form === null,
                                    'aria-label': '服务名称',
                                    'aria-invalid': nameErr ? 'true' : 'false',
                                    onChange: (event) => setTargetField(row.id, 'name', event.target.value),
                                }),
                                h('div', { key: 'e', className: 'bs-err', 'data-err': 'name', 'aria-live': 'polite' }, nameErr),
                            ]),
                            h('div', { key: 'url', className: 'bs-field bs-field-url' }, [
                                h('label', { key: 'l', htmlFor: `basalt-settings-url-${row.id}` }, '服务地址'),
                                h('input', {
                                    key: 'i',
                                    id: `basalt-settings-url-${row.id}`,
                                    ref: (el) => { fieldRefs.current[`${row.id}-url`] = el; },
                                    className: 'bs-input bs-mono' + (urlErr ? ' invalid' : ''),
                                    'data-field': 'url',
                                    value: urlVal,
                                    placeholder: 'http://127.0.0.1:8088',
                                    autoComplete: 'off',
                                    spellCheck: false,
                                    disabled: form === null,
                                    'aria-label': 'Basalt 服务地址',
                                    'aria-invalid': urlErr ? 'true' : 'false',
                                    onChange: (event) => setTargetField(row.id, 'url', event.target.value),
                                }),
                                h('div', { key: 'e', className: 'bs-err', 'data-err': 'url', 'aria-live': 'polite' }, urlErr),
                            ]),
                        ]),
                        h('div', { key: 'key', className: 'bs-field bs-mt' }, [
                            h('div', { key: 'l', className: 'bs-label' }, 'API 密钥'),
                            keyParts,
                        ]),
                        h('div', { key: 'test', className: 'bs-test-row' }, [
                            h('button', {
                                key: 'btn',
                                type: 'button',
                                className: 'bs-test-btn',
                                'data-act': 'test',
                                disabled: fb?.phase === 'testing',
                                onClick: () => testConnection(row),
                            }, [bsIcon('plug', 'ic'), h('span', { key: 't' }, fb?.phase === 'testing' ? '测试中…' : '测试连接')]),
                            renderTestResult(fb),
                        ]),
                        h('button', {
                            key: 'adv',
                            type: 'button',
                            className: 'bs-adv-toggle',
                            'data-act': 'advanced',
                            'aria-expanded': adv,
                            onClick: () => toggleAdvanced(row.id),
                        }, [h('span', { key: 'chev', className: 'bs-chev' }, bsIcon('chev', 'c')), '高级设置', h('span', { key: 'h', className: 'bs-adv-hint' }, '密钥环境变量名')]),
                        adv ? h('div', { key: 'advb', className: 'bs-adv-body' }, [
                            h('div', { key: 'f', className: 'bs-field' }, [
                                h('label', { key: 'l', htmlFor: `basalt-settings-env-${row.id}` }, '密钥环境变量名'),
                                h('input', {
                                    key: 'i',
                                    id: `basalt-settings-env-${row.id}`,
                                    ref: (el) => { fieldRefs.current[`${row.id}-env`] = el; },
                                    className: 'bs-input bs-mono' + (envErr ? ' invalid' : ''),
                                    'data-field': 'apiKeyEnv',
                                    value: envVal,
                                    placeholder: 'BASALT_API_KEY',
                                    autoComplete: 'off',
                                    spellCheck: false,
                                    disabled: form === null,
                                    'aria-label': '密钥环境变量名',
                                    'aria-invalid': envErr ? 'true' : 'false',
                                    onChange: (event) => setTargetField(row.id, 'apiKeyEnv', event.target.value),
                                }),
                                h('div', { key: 'e', className: 'bs-err', 'data-err': 'env', 'aria-live': 'polite' }, envErr),
                                h('p', { key: 'h', className: 'bs-helper' }, '未填写 API 密钥时，从该环境变量读取；留空默认使用 BASALT_API_KEY。'),
                            ]),
                        ]) : null,
                    ]) : null,
                ]);
            };

            const onlineCount = targets.filter((row) => statusFor(row).cls === 'online').length;
            const total = targets.length;
            const summaryText = total ? `${total} 个服务 · ${onlineCount} 个在线` : '暂无服务';
            const notes = [];
            if (form === null)
                notes.push(h('div', { key: 'nw', className: 'bs-note warn' }, [
                    h('span', { key: 'd', className: 'bs-note-dot', 'aria-hidden': 'true' }),
                    h('span', { key: 't', className: 'bs-note-text' }, '宿主未提供配置表单——重启应用后宿主 Config 生效才有此项。'),
                ]));
            if (base.snapEmpty && base.seedingUrl)
                notes.push(h('div', { key: 'ns', className: 'bs-note' }, [
                    h('span', { key: 'd', className: 'bs-note-dot', 'aria-hidden': 'true' }),
                    h('span', { key: 't', className: 'bs-note-text' }, `表单快照为空，以下值读自宿主生效配置（${base.seedingUrl}）；密钥不改动即保留原值。`),
                ]));

            const header = h('header', { key: 'hd', className: 'bs-head' }, [
                h('div', { key: 'title', className: 'bs-title' }, [
                    h('span', { key: 'logo', className: 'bs-logo' }, bsIcon('logo', 'logo')),
                    h('div', { key: 'txt' }, [
                        h('div', { key: 'e', className: 'bs-eyebrow' }, 'BASALT RADAR'),
                        h('h1', { key: 'h' }, '监测服务设置'),
                    ]),
                ]),
                h('div', { key: 'actions', className: 'bs-head-actions' }, [
                    h('span', { key: 'st', className: 'bs-save-state ' + statusTone, 'aria-live': 'polite' }, [
                        h('i', { key: 'dot', 'aria-hidden': 'true' }),
                        h('span', { key: 't' }, statusText),
                    ]),
                    h('button', {
                        key: 'undo',
                        type: 'button',
                        className: 'bs-btn bs-undo-btn',
                        disabled: form === null || saving || !dirty,
                        onClick: reset,
                    }, '撤销更改'),
                    h('button', {
                        key: 'save',
                        type: 'button',
                        className: 'bs-btn primary bs-save-btn',
                        disabled: form === null || saving || !dirty,
                        onClick: save,
                    }, saving ? '保存中…' : '保存更改'),
                ]),
            ]);

            const targetsPanel = h('section', { key: 'targets', className: 'bs-block', 'aria-labelledby': 'bs-svc-heading' }, [
                h('div', { key: 'bh', className: 'bs-block-head' }, [
                    h('div', { key: 'bt', className: 'bs-block-title' }, [
                        h('h2', { key: 'h', id: 'bs-svc-heading' }, '监测服务'),
                        h('span', { key: 's', className: 'bs-muted bs-service-summary' }, summaryText),
                    ]),
                    h('button', {
                        key: 'add',
                        type: 'button',
                        className: 'bs-btn outline sm bs-add-btn',
                        disabled: form === null,
                        onClick: addTarget,
                    }, '＋ 添加服务'),
                ]),
                total === 0
                    ? h('div', { key: 'empty', className: 'bs-empty-state' }, [
                        h('p', { key: 'p' }, [
                            '还没有监测服务',
                            h('span', { key: 's', className: 'bs-empty-sub' }, '添加一个 Basalt 服务地址后保存，药丸就会开始显示状态。'),
                        ]),
                        h('button', { key: 'b', type: 'button', className: 'bs-btn outline sm bs-empty-add', disabled: form === null, onClick: addTarget }, '＋ 添加第一个服务'),
                    ])
                    : h('div', { key: 'list', className: 'bs-service-list' }, rows.map(renderCard)),
            ]);

            const pollPanel = h('section', { key: 'poll', className: 'bs-block', 'aria-labelledby': 'bs-poll-heading' }, [
                h('div', { key: 'bh', className: 'bs-block-head' }, [
                    h('div', { key: 'bt', className: 'bs-block-title' }, [
                        h('h2', { key: 'h', id: 'bs-poll-heading' }, '采样间隔'),
                        h('span', { key: 's', className: 'bs-muted' }, '多久读取一次服务状态'),
                    ]),
                ]),
                h('div', { key: 'card', className: 'bs-poll-card' }, [
                    h('div', { key: 'seg', className: 'bs-seg', role: 'group', 'aria-label': '采样间隔预设' }, POLL_PRESETS.map((preset) => {
                        const isOn = Number(model.pollMs) === preset && String(model.pollMs).trim() !== '';
                        return h('button', {
                            key: preset,
                            type: 'button',
                            'data-preset': preset,
                            'aria-pressed': isOn ? 'true' : 'false',
                            className: isOn ? 'on' : '',
                            disabled: form === null,
                            onClick: () => setPoll(preset),
                        }, `${preset / 1000}s`);
                    })),
                    h('div', { key: 'custom', className: 'bs-poll-custom' }, [
                        h('label', { key: 'l', htmlFor: 'basalt-settings-poll' }, '自定义'),
                        h('span', { key: 'w', className: 'bs-poll-input' + (pollErrText ? ' invalid' : '') }, [
                            h('input', {
                                key: 'i',
                                id: 'basalt-settings-poll',
                                ref: (el) => { fieldRefs.current.poll = el; },
                                type: 'number',
                                min: POLL_MIN,
                                max: POLL_MAX,
                                step: 100,
                                inputMode: 'numeric',
                                value: model.pollMs ?? '',
                                disabled: form === null,
                                'aria-label': '自定义采样间隔，毫秒',
                                'aria-invalid': pollErrText ? 'true' : 'false',
                                onChange: (event) => setPoll(event.target.value),
                            }),
                            h('span', { key: 'u', className: 'bs-unit', 'aria-hidden': 'true' }, 'ms'),
                        ]),
                    ]),
                    pollErrText ? h('div', { key: 'err', className: 'bs-poll-err', role: 'alert' }, pollErrText) : null,
                    h('p', { key: 'help', className: 'bs-poll-help' }, '只对当前监测的服务读取完整指标，其余服务仅做轻量可达性探测。可设置范围 500–10000 ms。'),
                ]),
            ]);

            const modal = removeConfirm ? h('div', {
                key: 'modal',
                className: 'bs-modal-backdrop',
                onClick: (event) => { if (event.target === event.currentTarget) setRemoveConfirm(null); },
            }, [
                h('div', { key: 'd', className: 'bs-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bs-dialog-title', 'aria-describedby': 'bs-dialog-desc' }, [
                    h('h3', { key: 't', id: 'bs-dialog-title' }, '移除服务'),
                    h('p', { key: 'p', id: 'bs-dialog-desc' }, `将移除「${removeConfirm.name}」。保存前仍可以通过提示条撤销这次移除。`),
                    h('div', { key: 'a', className: 'bs-dialog-actions' }, [
                        h('button', { key: 'c', type: 'button', className: 'bs-btn bs-modal-cancel', onClick: () => setRemoveConfirm(null) }, '取消'),
                        h('button', { key: 'ok', type: 'button', className: 'bs-btn danger-solid bs-modal-confirm', autoFocus: true, onClick: confirmRemove }, '移除'),
                    ]),
                ]),
            ]) : null;

            const toastEl = toast ? h('div', { key: toast.key, className: 'bs-toast', role: 'status', 'aria-live': 'polite' }, [
                h('span', { key: 'm' }, toast.message),
                toast.actionLabel ? h('button', {
                    key: 'a',
                    type: 'button',
                    className: 'bs-toast-action',
                    onClick: () => {
                        const fn = toast.onAction;
                        setToast(null);
                        if (fn) fn();
                    },
                }, toast.actionLabel) : null,
            ]) : null;

            return h('div', { className: 'bras-settings' }, [
                header,
                h('p', { key: 'sub', className: 'bs-sub' }, '管理 Basalt Radar 监测的推理服务。同一端口上的多个模型填一条即可；不同模型分别启动、占用不同端口时逐条添加。保存后立即生效，无需重启。'),
                ...notes,
                targetsPanel,
                pollPanel,
                modal,
                toastEl,
            ]);
        }

        return {
            inject: ['slots'],
            apply(ctx) {
                ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
                    name: 'conversation.composer.dock',
                    id: 'basalt-radar',
                    order: 2,
                }, (props) => h(BasaltPill, props)));
                if (typeof ctx.inject === 'function') {
                    ctx.inject(['configForms'], (child) => {
                        child.slots.inject('plugins.bundle.config', () => child.slots.register({
                            name: 'plugins.bundle.config',
                            key: 'dsh-basalt-radar',
                            locale: 'dsh-basalt-radar',
                        }, () => h(BasaltSettings, { ctx: child })));
                    });
                }
            },
        };
    },
});