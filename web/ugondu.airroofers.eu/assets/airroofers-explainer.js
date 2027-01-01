/******************************************************************************
 * Project        : Air Roofers Ecosystem
 * Module         : Centralized Adaptive Explainer SDK
 * File           : airroofers-explainer.js
 * Version        : 1.1.0
 * Author         : Ignatus Chika Ujomor <Chicitadel@users.noreply.github.com>
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-24
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | SHARED UI SDK
 *
 * Governance:
 * - Corporate Governance Approved
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Copyright (c) 2026-2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.AirRoofersExplainer = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var STYLE_ID = 'ar-central-explainer-styles';
    var POPUP_ID = 'ar-central-explainer-popup';

    function injectStyles() {
        if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
        var st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = [
            '#' + POPUP_ID + ' { position:fixed; z-index:9999; display:none; width:min(370px, calc(100vw - 24px)); border-radius:12px; padding:0.78rem 0.92rem; font-family:inherit; color:#e2e8f0; pointer-events:auto; border:1px solid var(--page-border, rgba(56,189,248,0.45)); border-top:3px solid var(--page-accent, #38bdf8); box-shadow:0 20px 44px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.05); transition:opacity 0.14s ease; -webkit-touch-callout:none; user-select:none; }',
            '#' + POPUP_ID + '[data-ar-style="glass"] { background:rgba(10,15,31,0.94); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); }',
            '#' + POPUP_ID + '[data-ar-style="solid"] { background:#0f172a; }',
            '#' + POPUP_ID + '[data-ar-style="minimal"] { background:#111827; box-shadow:0 10px 26px rgba(0,0,0,0.5); padding:0.65rem 0.8rem; }',
            '.ar-exp-head { display:flex; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.36rem; }',
            '.ar-exp-badge { font-size:0.64rem; font-weight:800; letter-spacing:0.45px; text-transform:uppercase; padding:0.16rem 0.48rem; border-radius:999px; background:var(--page-bg, rgba(56,189,248,0.16)); color:var(--page-accent, #38bdf8); border:1px solid var(--page-border, rgba(56,189,248,0.38)); }',
            '.ar-exp-title { font-size:0.82rem; font-weight:700; color:#f8fafc; margin-bottom:0.26rem; line-height:1.3; }',
            '.ar-exp-body { font-size:0.75rem; color:#cbd5e1; line-height:1.46; margin-bottom:0.52rem; }',
            '.ar-exp-controls { display:flex; align-items:center; justify-content:space-between; gap:0.4rem; flex-wrap:wrap; }',
            '.ar-exp-btn { background:#1e293b; color:#cbd5e1; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:0.24rem 0.54rem; min-height:28px; font-size:0.68rem; font-weight:600; cursor:pointer; }',
            '.ar-exp-btn:hover { background:var(--page-bg, rgba(56,189,248,0.18)); color:#ffffff; border-color:var(--page-accent, #38bdf8); }',
            '.ar-exp-track { width:100%; height:3px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden; margin-top:0.48rem; }',
            '.ar-exp-fill { height:100%; width:100%; background:var(--page-accent, #38bdf8); transition:width 0.1s linear; }'
        ].join('\n');
        document.head.appendChild(st);
    }

    function parseInlineEnterAttr(el) {
        if (!el || !el.getAttribute) return null;
        var raw = el.getAttribute('onmouseenter') || '';
        var m = raw.match(/show(?:Admin|Fintm|Nein)?Explainer\s*\(\s*event\s*,\s*(['"])([\s\S]*?)\1\s*,\s*(['"])([\s\S]*?)\3(?:\s*,\s*(['"])([\s\S]*?)\5)?/);
        return m ? { el: el, title: m[2], body: m[4], badge: m[6] || 'INSIGHT' } : null;
    }

    function createEngine(opts) {
        opts = opts || {};
        var prefix = opts.storagePrefix || 'ar_explainer';
        var hoverDelayMs = typeof opts.hoverDelayMs === 'number' ? opts.hoverDelayMs : 900;
        var longPressMs = typeof opts.longPressMs === 'number' ? opts.longPressMs : 480;
        var longPressEnabled = opts.longPressEnabled !== false;
        var keyboardFocusEnabled = opts.keyboardFocusEnabled !== false;
        var cooldownMs = typeof opts.cooldownMs === 'number' ? opts.cooldownMs : 60000;
        var durationMs = typeof opts.durationMs === 'number' ? opts.durationMs : 6000;
        var navMap = opts.navExplainers || {};
        var customDerive = typeof opts.deriveExplainer === 'function' ? opts.deriveExplainer : null;
        var toggleSelector = opts.toggleSelector || null;

        var enabled = true;
        var timerMode = opts.defaultTimerMode || 'both';
        var visualStyle = opts.style || 'glass';
        try {
            if (localStorage.getItem(prefix + '_enabled') === '0') enabled = false;
            var sm = localStorage.getItem(prefix + '_timer_mode');
            if (sm === 'bar' || sm === 'countdown' || sm === 'both') timerMode = sm;
            var ss = localStorage.getItem(prefix + '_style');
            if (ss === 'glass' || ss === 'solid' || ss === 'minimal') visualStyle = ss;
        } catch (_) {}

        var EXP_I18N = {
            en: { on:'💡 Explainers: ON', off:'💡 Explainers: OFF', pause:'⏸ Pause', resume:'▶ Resume', paused:'Paused', extend:'+10s Extend', bar:'⏱ Bar', countdown:'⏱ Timer', both:'⏱ Both', glass:'🎨 Glass', solid:'🎨 Solid', minimal:'🎨 Minimal', insight:'INSIGHT', link:'LINK', action:'ACTION', ctrl:'Interactive control: "{t}".' },
            fr: { on:'💡 Explications : ON', off:'💡 Explications : OFF', pause:'⏸ Pause', resume:'▶ Reprendre', paused:'En pause', extend:'+10s Prolonger', bar:'⏱ Barre', countdown:'⏱ Chrono', both:'⏱ Les deux', glass:'🎨 Verre', solid:'🎨 Solide', minimal:'🎨 Minimal', insight:'INFO', link:'LIEN', action:'ACTION', ctrl:'Contrôle interactif : « {t} ».' },
            de: { on:'💡 Erklärungen: AN', off:'💡 Erklärungen: AUS', pause:'⏸ Pause', resume:'▶ Fortsetzen', paused:'Pausiert', extend:'+10s Verlängern', bar:'⏱ Balken', countdown:'⏱ Timer', both:'⏱ Beides', glass:'🎨 Glas', solid:'🎨 Solid', minimal:'🎨 Minimal', insight:'HINWEIS', link:'LINK', action:'AKTION', ctrl:'Interaktives Element: „{t}“.' },
            es: { on:'💡 Explicaciones: ON', off:'💡 Explicaciones: OFF', pause:'⏸ Pausa', resume:'▶ Reanudar', paused:'En pausa', extend:'+10s Ampliar', bar:'⏱ Barra', countdown:'⏱ Tiempo', both:'⏱ Ambos', glass:'🎨 Cristal', solid:'🎨 Sólido', minimal:'🎨 Mínimo', insight:'DETALLE', link:'ENLACE', action:'ACCIÓN', ctrl:'Control interactivo: «{t}».' },
            it: { on:'💡 Spiegazioni: ON', off:'💡 Spiegazioni: OFF', pause:'⏸ Pausa', resume:'▶ Riprendi', paused:'In pausa', extend:'+10s Estendi', bar:'⏱ Barra', countdown:'⏱ Timer', both:'⏱ Entrambi', glass:'🎨 Vetro', solid:'🎨 Solido', minimal:'🎨 Minimale', insight:'INFO', link:'LINK', action:'AZIONE', ctrl:'Controllo interattivo: «{t}».' },
            nl: { on:'💡 Uitleg: AAN', off:'💡 Uitleg: UIT', pause:'⏸ Pauze', resume:'▶ Hervatten', paused:'Gepauzeerd', extend:'+10s Verlengen', bar:'⏱ Balk', countdown:'⏱ Timer', both:'⏱ Beide', glass:'🎨 Glas', solid:'🎨 Vast', minimal:'🎨 Minimaal', insight:'INZICHT', link:'LINK', action:'ACTIE', ctrl:'Interactief element: "{t}".' },
            pt: { on:'💡 Explicações: ON', off:'💡 Explicações: OFF', pause:'⏸ Pausa', resume:'▶ Retomar', paused:'Pausado', extend:'+10s Estender', bar:'⏱ Barra', countdown:'⏱ Timer', both:'⏱ Ambos', glass:'🎨 Vidro', solid:'🎨 Sólido', minimal:'🎨 Mínimo', insight:'DETALHE', link:'LINK', action:'AÇÃO', ctrl:'Controlo interativo: «{t}».' },
            ar: { on:'💡 الشرح: مفعّل', off:'💡 الشرح: متوقف', pause:'⏸ إيقاف مؤقت', resume:'▶ استئناف', paused:'متوقف مؤقتاً', extend:'+10ث تمديد', bar:'⏱ شريط', countdown:'⏱ مؤقت', both:'⏱ كلاهما', glass:'🎨 زجاجي', solid:'🎨 صلب', minimal:'🎨 بسيط', insight:'معلومة', link:'رابط', action:'إجراء', ctrl:'عنصر تفاعلي: "{t}".' }
        };
        function normLoc(l) {
            var s = String(l || 'en').toLowerCase().slice(0, 2);
            return EXP_I18N[s] ? s : 'en';
        }
        var docLang = (typeof document !== 'undefined' && document.documentElement) ? document.documentElement.lang : 'en';
        var activeLocale = normLoc(opts.locale || docLang || 'en');
        function tr(k) { return (EXP_I18N[activeLocale] && EXP_I18N[activeLocale][k]) || EXP_I18N.en[k] || k; }

        var cooldowns = typeof WeakMap === 'function' ? new WeakMap() : null;
        var state = {
            totalMs: durationMs, remainingMs: durationMs, paused: false, manualPaused: false,
            tickHandle: null, lastTick: 0, hoverTimer: null, leaveTimer: null,
            longPressTimer: null, longPressFired: false, suppressClickUntil: 0,
            lastPointerAt: 0, lastTouchAt: 0, lastKeyNavAt: 0,
            downX: 0, downY: 0, pendingAnchor: null, activeAnchor: null
        };

        function syncToggleUi() {
            if (!toggleSelector || typeof document === 'undefined') return;
            var btn = document.querySelector(toggleSelector);
            if (!btn) return;
            btn.textContent = enabled ? tr('on') : tr('off');
            btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
            btn.style.opacity = enabled ? '1' : '0.68';
        }

        function syncModeUi() {
            if (typeof document === 'undefined') return;
            var popup = document.getElementById(POPUP_ID);
            if (!popup) return;
            popup.setAttribute('data-ar-style', visualStyle);
            popup.setAttribute('dir', activeLocale === 'ar' ? 'rtl' : 'ltr');
            var track = popup.querySelector('.ar-exp-track');
            var cd = popup.querySelector('.ar-exp-cd');
            var mBtn = popup.querySelector('.ar-exp-mode-btn');
            var sBtn = popup.querySelector('.ar-exp-style-btn');
            var pBtn = popup.querySelector('.ar-exp-pause-btn');
            var eBtn = popup.querySelector('.ar-exp-extend-btn');
            if (track) track.style.display = (timerMode === 'bar' || timerMode === 'both') ? 'block' : 'none';
            if (cd) cd.style.display = (timerMode === 'countdown' || timerMode === 'both') ? 'inline' : 'none';
            if (mBtn) mBtn.textContent = timerMode === 'bar' ? tr('bar') : (timerMode === 'countdown' ? tr('countdown') : tr('both'));
            if (sBtn) sBtn.textContent = tr(visualStyle);
            if (pBtn) pBtn.textContent = state.manualPaused ? tr('resume') : tr('pause');
            if (eBtn) eBtn.textContent = tr('extend');
        }

        function ensureDom() {
            injectStyles();
            var el = document.getElementById(POPUP_ID);
            if (el) return el;
            el = document.createElement('div');
            el.id = POPUP_ID;
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            el.innerHTML =
                '<div class="ar-exp-head"><span class="ar-exp-badge">INSIGHT</span>' +
                '<div style="display:flex;gap:0.3rem;align-items:center;">' +
                '<button type="button" class="ar-exp-btn ar-exp-style-btn" title="Switch explainer style">🎨 Glass</button>' +
                '<button type="button" class="ar-exp-btn ar-exp-mode-btn" title="Switch timer display">⏱ Both</button>' +
                '<button type="button" class="ar-exp-btn ar-exp-close-btn" aria-label="Close explainer">×</button>' +
                '</div></div><div class="ar-exp-title"></div><div class="ar-exp-body"></div>' +
                '<div class="ar-exp-controls"><span class="ar-exp-cd" style="font-size:0.68rem;color:#94a3b8;font-variant-numeric:tabular-nums;">6.0s</span>' +
                '<div style="display:flex;gap:0.35rem;margin-left:auto;">' +
                '<button type="button" class="ar-exp-btn ar-exp-pause-btn">⏸ Pause</button>' +
                '<button type="button" class="ar-exp-btn ar-exp-extend-btn">+10s Extend</button>' +
                '</div></div><div class="ar-exp-track"><div class="ar-exp-fill"></div></div>';

            el.addEventListener('mouseenter', function () { clearTimeout(state.leaveTimer); state.paused = true; });
            el.addEventListener('mouseleave', function () { if (!state.manualPaused) { state.paused = false; close(false); } });
            el.querySelector('.ar-exp-close-btn').addEventListener('click', function () { close(true); });
            el.querySelector('.ar-exp-pause-btn').addEventListener('click', togglePause);
            el.querySelector('.ar-exp-extend-btn').addEventListener('click', function () { extend(10000); });
            el.querySelector('.ar-exp-mode-btn').addEventListener('click', function () {
                timerMode = timerMode === 'both' ? 'countdown' : (timerMode === 'countdown' ? 'bar' : 'both');
                try { localStorage.setItem(prefix + '_timer_mode', timerMode); } catch (_) {}
                syncModeUi();
            });
            el.querySelector('.ar-exp-style-btn').addEventListener('click', function () {
                visualStyle = visualStyle === 'glass' ? 'solid' : (visualStyle === 'solid' ? 'minimal' : 'glass');
                try { localStorage.setItem(prefix + '_style', visualStyle); } catch (_) {}
                syncModeUi();
            });
            document.body.appendChild(el);
            syncModeUi();
            return el;
        }

        function position(el, evt, anchorEl) {
            var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
            var vh = window.innerHeight || document.documentElement.clientHeight || 768;
            var margin = 14;
            el.style.display = 'block';
            el.style.left = '0px';
            el.style.top = '0px';
            var rect = el.getBoundingClientRect();
            var pw = rect.width || 350;
            var ph = rect.height || 160;
            if (vw <= 600) {
                el.style.left = Math.max(margin, Math.round((vw - pw) / 2)) + 'px';
                el.style.top = Math.max(margin, vh - ph - margin) + 'px';
                return;
            }
            var ar = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : {
                left: (evt && evt.clientX) || vw / 2, right: (evt && evt.clientX) || vw / 2,
                top: (evt && evt.clientY) || vh / 2, bottom: (evt && evt.clientY) || vh / 2
            };
            function cx(v) { return Math.max(margin, Math.min(v, vw - pw - margin)); }
            function cy(v) { return Math.max(margin, Math.min(v, vh - ph - margin)); }
            var x, y;
            if (ar.bottom + 12 + ph + margin <= vh) { x = cx(ar.left); y = ar.bottom + 12; }
            else if (ar.top - ph - 12 >= margin) { x = cx(ar.left); y = ar.top - ph - 12; }
            else if (ar.left - pw - 14 >= margin) { x = ar.left - pw - 14; y = cy(ar.top); }
            else if (ar.right + 14 + pw + margin <= vw) { x = ar.right + 14; y = cy(ar.top); }
            else {
                var midY = (ar.top + ar.bottom) / 2;
                x = cx(ar.left);
                y = midY < vh / 2 ? Math.max(margin, vh - ph - margin) : margin;
            }
            el.style.left = Math.round(x) + 'px';
            el.style.top = Math.round(y) + 'px';
        }

        function startTick() {
            if (state.tickHandle) clearInterval(state.tickHandle);
            state.lastTick = Date.now();
            state.tickHandle = setInterval(function () {
                var now = Date.now();
                var dt = now - state.lastTick;
                state.lastTick = now;
                if (!state.paused) state.remainingMs = Math.max(0, state.remainingMs - dt);
                var popup = document.getElementById(POPUP_ID);
                if (!popup) return;
                var pct = state.totalMs > 0 ? Math.max(0, Math.min(100, (state.remainingMs * 100) / state.totalMs)) : 0;
                var fill = popup.querySelector('.ar-exp-fill');
                var cd = popup.querySelector('.ar-exp-cd');
                if (fill) fill.style.width = pct.toFixed(1) + '%';
                if (cd) cd.textContent = state.manualPaused ? tr('paused') : ((state.remainingMs / 1000).toFixed(1) + 's');
                if (state.remainingMs <= 0) close(false);
            }, 100);
        }

        function show(evt, title, body, badge, anchorEl) {
            var isExplicit = evt && (evt.type === 'click' || evt.type === 'longpress');
            if (!enabled && !isExplicit) return;
            var targetAnchor = anchorEl || (evt && evt.currentTarget && typeof evt.currentTarget.getBoundingClientRect === 'function' ? evt.currentTarget : null);
            if (targetAnchor && !isExplicit && cooldowns && Date.now() < (cooldowns.get(targetAnchor) || 0)) return;
            clearTimeout(state.leaveTimer);
            state.activeAnchor = targetAnchor;
            var el = ensureDom();
            el.querySelector('.ar-exp-title').textContent = title || '';
            el.querySelector('.ar-exp-body').textContent = body || '';
            el.querySelector('.ar-exp-badge').textContent = badge || tr('insight');
            state.totalMs = durationMs;
            state.remainingMs = durationMs;
            state.paused = false;
            state.manualPaused = false;
            syncModeUi();
            position(el, evt, targetAnchor);
            startTick();
        }

        function togglePause() {
            state.manualPaused = !state.manualPaused;
            state.paused = state.manualPaused;
            var btn = document.querySelector('#' + POPUP_ID + ' .ar-exp-pause-btn');
            if (btn) btn.textContent = state.manualPaused ? tr('resume') : tr('pause');
        }

        function extend(extraMs) {
            state.remainingMs += (extraMs || 10000);
            state.totalMs = Math.max(state.totalMs, state.remainingMs);
            state.manualPaused = false;
            state.paused = false;
            var btn = document.querySelector('#' + POPUP_ID + ' .ar-exp-pause-btn');
            if (btn) btn.textContent = tr('pause');
        }

        function close(userDismissed) {
            clearTimeout(state.leaveTimer);
            clearTimeout(state.longPressTimer);
            if (userDismissed && state.activeAnchor && cooldowns) cooldowns.set(state.activeAnchor, Date.now() + cooldownMs);
            if (state.tickHandle) { clearInterval(state.tickHandle); state.tickHandle = null; }
            state.manualPaused = false;
            state.paused = false;
            var el = typeof document !== 'undefined' ? document.getElementById(POPUP_ID) : null;
            if (el) el.style.display = 'none';
            state.activeAnchor = null;
        }

        function toggleEnabled() {
            enabled = !enabled;
            try { localStorage.setItem(prefix + '_enabled', enabled ? '1' : '0'); } catch (_) {}
            syncToggleUi();
            if (!enabled) close(false);
            return enabled;
        }

        function defaultDerive(target, includeInlineEnter) {
            if (!target || !target.closest || target.closest('#' + POPUP_ID)) return null;
            var explicit = target.closest('[data-explain-title]');
            if (explicit) {
                return {
                    el: explicit, title: explicit.getAttribute('data-explain-title'),
                    body: explicit.getAttribute('data-explain-body') || '',
                    badge: explicit.getAttribute('data-explain-badge') || 'GUIDE'
                };
            }
            if (includeInlineEnter) {
                var parsed = parseInlineEnterAttr(target.closest('[onmouseenter]'));
                if (parsed) return parsed;
            }
            if (customDerive) {
                var custom = customDerive(target, navMap);
                if (custom) return custom;
            }
            var navBtn = target.closest('[id]');
            if (navBtn && navMap[navBtn.id]) {
                var entry = navMap[navBtn.id];
                return { el: navBtn, title: entry[0], body: entry[1], badge: entry[2] };
            }
            var actionBtn = target.closest('button:not(.is-inactive), a[href], summary, [role="button"], .card, .plan-card, .hub-card, .kpi-card');
            if (actionBtn && (!actionBtn.hasAttribute('onmouseenter') || includeInlineEnter) && !actionBtn.closest('#' + POPUP_ID)) {
                var heading = actionBtn.querySelector && actionBtn.querySelector('h2, h3, h4, strong, .plan-name, .hub-card-lbl, .kpi-label');
                var descEl = actionBtn.querySelector && actionBtn.querySelector('p, .plan-desc, .cmd-item-desc');
                var txt = ((heading && heading.textContent) || actionBtn.getAttribute('aria-label') || actionBtn.getAttribute('title') || actionBtn.textContent || '').trim().replace(/\s+/g, ' ');
                if (txt && txt.length > 1 && txt.length <= 84) {
                    var bodyTxt = actionBtn.getAttribute('data-explain-body') || actionBtn.getAttribute('title') || (descEl && descEl.textContent && descEl.textContent.trim().slice(0, 170)) || tr('ctrl').replace('{t}', txt);
                    return { el: actionBtn, title: txt, body: bodyTxt, badge: actionBtn.tagName === 'A' ? tr('link') : tr('action') };
                }
            }
            return null;
        }

        function applyRemoteConfig(exp) {
            if (!exp) return;
            if (typeof exp.hover_delay_ms === 'number') hoverDelayMs = exp.hover_delay_ms;
            if (typeof exp.long_press_ms === 'number' && exp.long_press_ms >= 200) longPressMs = exp.long_press_ms;
            if (typeof exp.long_press_enabled === 'boolean') longPressEnabled = exp.long_press_enabled;
            if (typeof exp.keyboard_focus_enabled === 'boolean') keyboardFocusEnabled = exp.keyboard_focus_enabled;
            if (typeof exp.duration_ms === 'number') durationMs = exp.duration_ms;
            if (typeof exp.cooldown_ms === 'number') cooldownMs = exp.cooldown_ms;
            if (typeof exp.enabled === 'boolean') {
                try { if (localStorage.getItem(prefix + '_enabled') === null) enabled = exp.enabled; } catch (_) { enabled = exp.enabled; }
                syncToggleUi();
            }
        }

        function cancelLongPress() {
            if (state.longPressTimer) { clearTimeout(state.longPressTimer); state.longPressTimer = null; }
        }

        function startTouchHold(target, clientX, clientY) {
            var popup = document.getElementById(POPUP_ID);
            if (popup && popup.style.display === 'block' && target && !popup.contains(target) && (!state.activeAnchor || !state.activeAnchor.contains(target))) close(false);
            if (!enabled || !longPressEnabled || !target || (target.closest && target.closest('#' + POPUP_ID))) return;
            if (target.closest && target.closest('[data-explain-trigger="tap"]')) return;
            var info = defaultDerive(target, true);
            if (!info) return;
            cancelLongPress();
            state.longPressFired = false;
            state.downX = clientX || 0;
            state.downY = clientY || 0;
            state.pendingAnchor = info.el;
            state.longPressTimer = setTimeout(function () {
                state.longPressTimer = null;
                state.longPressFired = true;
                state.suppressClickUntil = Date.now() + 900;
                if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') { try { navigator.vibrate(14); } catch (_) {} }
                show({ type: 'longpress', clientX: state.downX, clientY: state.downY }, info.title, info.body, info.badge, info.el);
            }, longPressMs);
        }

        function checkTouchMove(clientX, clientY) {
            if (!state.longPressTimer) return;
            var dx = (clientX || 0) - state.downX, dy = (clientY || 0) - state.downY;
            if ((dx * dx + dy * dy) > 144) cancelLongPress();
        }

        function bindDocument() {
            syncToggleUi();
            var defaultRemote = (typeof location !== 'undefined' && location.hostname === 'admin.airroofers.eu')
                ? ('/api/v1/remote-config?product=' + encodeURIComponent(opts.product || 'admin'))
                : ('https://admin.airroofers.eu/api/v1/remote-config?product=' + encodeURIComponent(opts.product || 'global'));
            var srbcUrl = opts.remoteConfigUrl === undefined ? defaultRemote : opts.remoteConfigUrl;
            try {
                var cached = localStorage.getItem(prefix + '_srbc_cache');
                if (cached) {
                    var p = JSON.parse(cached);
                    applyRemoteConfig((p && p.config && p.config.explainer) || (p && p.explainer));
                }
            } catch (_) {}
            if (typeof fetch === 'function' && srbcUrl) {
                var sameOrigin = typeof srbcUrl === 'string' && srbcUrl.charAt(0) === '/';
                fetch(srbcUrl, { credentials: sameOrigin ? 'same-origin' : 'omit' })
                    .then(function (r) { return r.ok ? r.json() : null; })
                    .then(function (j) {
                        var exp = (j && j.config && j.config.explainer) || (j && j.explainer);
                        if (!exp) return;
                        try { localStorage.setItem(prefix + '_srbc_cache', JSON.stringify(j)); } catch (_) {}
                        applyRemoteConfig(exp);
                    }).catch(function () {});
            }

            document.addEventListener('mouseover', function (e) {
                if (!enabled || !e.target || (Date.now() - state.lastTouchAt < 2500)) return;
                if (e.target.closest && e.target.closest('#' + POPUP_ID)) { clearTimeout(state.leaveTimer); return; }
                if (e.target.closest && e.target.closest('[onmouseenter]')) return;
                var info = defaultDerive(e.target, false);
                if (!info) return;
                if (state.activeAnchor === info.el) { clearTimeout(state.leaveTimer); return; }
                if (cooldowns && Date.now() < (cooldowns.get(info.el) || 0)) return;
                clearTimeout(state.hoverTimer);
                state.pendingAnchor = info.el;
                state.hoverTimer = setTimeout(function () {
                    if (state.pendingAnchor !== info.el) return;
                    show(e, info.title, info.body, info.badge, info.el);
                }, hoverDelayMs);
            });

            if (typeof window !== 'undefined' && 'PointerEvent' in window) {
                document.addEventListener('pointerdown', function (e) {
                    state.lastPointerAt = Date.now();
                    if (e.pointerType === 'mouse') {
                        var p = document.getElementById(POPUP_ID);
                        if (p && p.style.display === 'block' && e.target && !p.contains(e.target) && (!state.activeAnchor || !state.activeAnchor.contains(e.target))) close(false);
                        return;
                    }
                    state.lastTouchAt = Date.now();
                    startTouchHold(e.target, e.clientX, e.clientY);
                }, { passive: true });
                document.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') checkTouchMove(e.clientX, e.clientY); }, { passive: true });
                document.addEventListener('pointerup', cancelLongPress, { passive: true });
                document.addEventListener('pointercancel', cancelLongPress, { passive: true });
            } else {
                document.addEventListener('touchstart', function (e) { state.lastPointerAt = Date.now(); state.lastTouchAt = Date.now(); var t = e.touches && e.touches[0]; if (t) startTouchHold(e.target, t.clientX, t.clientY); }, { passive: true });
                document.addEventListener('touchmove', function (e) { var t = e.touches && e.touches[0]; if (t) checkTouchMove(t.clientX, t.clientY); }, { passive: true });
                document.addEventListener('touchend', cancelLongPress, { passive: true });
                document.addEventListener('touchcancel', cancelLongPress, { passive: true });
            }

            document.addEventListener('click', function (e) {
                if (state.longPressFired || Date.now() < state.suppressClickUntil) {
                    if (e.target && (!e.target.closest || !e.target.closest('#' + POPUP_ID))) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    state.longPressFired = false;
                    state.suppressClickUntil = 0;
                    return;
                }
                var tapBtn = e.target && e.target.closest && e.target.closest('[data-explain-trigger="tap"]');
                if (tapBtn) {
                    var info = defaultDerive(tapBtn, true);
                    if (info) { e.preventDefault(); show(e, info.title, info.body, info.badge, info.el); }
                }
            }, true);

            document.addEventListener('contextmenu', function (e) {
                if (state.longPressTimer || state.longPressFired || Date.now() < state.suppressClickUntil) e.preventDefault();
            }, true);

            document.addEventListener('focusin', function (e) {
                if (!enabled || !keyboardFocusEnabled || !e.target) return;
                if (state.lastPointerAt >= state.lastKeyNavAt || (Date.now() - state.lastPointerAt < 750)) return;
                var info = defaultDerive(e.target, false);
                if (!info || (cooldowns && Date.now() < (cooldowns.get(info.el) || 0))) return;
                show(e, info.title, info.body, info.badge, info.el);
            });
            document.addEventListener('focusout', function (e) {
                var rel = e.relatedTarget, popup = document.getElementById(POPUP_ID);
                if (rel && popup && popup.contains(rel)) return;
                if (state.activeAnchor && (!rel || !state.activeAnchor.contains(rel)) && !state.manualPaused) close(false);
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') close(true);
                else if (e.key === 'Tab' || (e.key && e.key.indexOf('Arrow') === 0)) state.lastKeyNavAt = Date.now();
            });
            document.addEventListener('mouseout', function (e) {
                var rel = e.relatedTarget, popup = document.getElementById(POPUP_ID);
                if (rel && popup && popup.contains(rel)) return;
                if (state.pendingAnchor && (!rel || !state.pendingAnchor.contains(rel))) { clearTimeout(state.hoverTimer); state.pendingAnchor = null; }
                if (state.activeAnchor && (!rel || !state.activeAnchor.contains(rel)) && !state.manualPaused) {
                    clearTimeout(state.leaveTimer);
                    state.leaveTimer = setTimeout(function () { if (!state.manualPaused) close(false); }, 120);
                }
            });
        }

        if (typeof document !== 'undefined') {
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindDocument);
            else bindDocument();
        }

        return {
            show: show, close: close, togglePause: togglePause, extend: extend,
            toggleEnabled: toggleEnabled, applyRemoteConfig: applyRemoteConfig,
            setLocale: function (loc) { activeLocale = normLoc(loc); syncToggleUi(); syncModeUi(); },
            getLocale: function () { return activeLocale; },
            getLongPressMs: function () { return longPressMs; },
            isEnabled: function () { return enabled; }
        };
    }

    return { init: createEngine };
});
