/**
 * UNICARE — Core UI Helpers, Web Audio SFX, Navigation, Modals & RBAC Auth
 */
/* ============================================================================
   2. UI HELPERS, MODERN PLATFORM BRIDGES, NAVIGATION & AUTHENTICATION
   ============================================================================ */
const SUPPORTS_POPOVER = Object.hasOwn(HTMLElement.prototype, 'popover');
const SUPPORTS_ANCHOR_AREA = Boolean(window.CSS && typeof CSS.supports === 'function' && CSS.supports('position-area: block-end'));
const SUPPORTS_USER_INVALID = Boolean(window.CSS && typeof CSS.supports === 'function' && CSS.supports('selector(:user-invalid)'));
const SUPPORTS_FOCUSGROUP = Object.hasOwn(HTMLElement.prototype, 'focusGroup');
const mobileNavMQ = window.matchMedia('(max-width: 1023px)');

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function paintIcons(root = document) {
    root.querySelectorAll('svg[data-ic]').forEach(el => {
        const iconDef = ICONS[el.dataset.ic];
        if (!iconDef) return;
        const isObj = typeof iconDef === 'object' && iconDef !== null;
        const isFilled = isObj && Boolean(iconDef.fill);
        const paths = isObj ? iconDef.paths : [iconDef];
        el.setAttribute('viewBox', '0 0 24 24');
        el.setAttribute('focusable', 'false');
        if (!el.hasAttribute('role')) el.setAttribute('aria-hidden', 'true');
        if (isFilled) {
            el.setAttribute('fill', 'currentColor');
            el.setAttribute('stroke', 'none');
            el.removeAttribute('stroke-width');
            el.removeAttribute('stroke-linecap');
            el.removeAttribute('stroke-linejoin');
        } else {
            el.setAttribute('fill', 'none');
            el.setAttribute('stroke', 'currentColor');
            el.setAttribute('stroke-linecap', 'round');
            el.setAttribute('stroke-linejoin', 'round');
            if (!el.style.strokeWidth) el.setAttribute('stroke-width', '2');
        }
        el.innerHTML = paths.map(d => `<path d="${d}"></path>`).join('');
    });
}

/* --- Restrained Tactile Web Audio SFX Engine (Zero External Assets) --- */
const UNICARE_SFX = (() => {
    const STORAGE_KEY = 'unicare_sfx_enabled';
    const MAX_EVENTS = 25;
    let ctx = null;
    let unlocked = false;
    let setupDone = false;
    let lastClickAt = -9999;
    let lastScrollGestureAt = -9999;
    let lastPopoverGestureAt = -9999;
    let lastInvalidAt = -9999;
    let lastTypingAt = -9999;
    let lastHoverAt = -9999;
    let lastHoverEl = null;
    let jitterPhase = 0;
    const bufferCache = new Map();
    const scrollState = new WeakMap();
    const events = [];

    function readEnabled() {
        try {
            return localStorage.getItem(STORAGE_KEY) !== 'false';
        } catch {
            return true;
        }
    }

    let enabled = readEnabled();

    function writeEnabled(val) {
        try {
            localStorage.setItem(STORAGE_KEY, val ? 'true' : 'false');
        } catch {}
    }

    function nextJitter() {
        jitterPhase = (jitterPhase + 1) % 7;
        return [0.18, 0.72, 0.35, 0.91, 0.08, 0.64, 0.49][jitterPhase];
    }

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function ensureContext() {
        if (!unlocked) return null;
        if (!ctx) {
            const Ctor = window.AudioContext || window.webkitAudioContext;
            if (!Ctor) return null;
            try {
                ctx = new Ctor({ latencyHint: 'interactive' });
            } catch {
                try { ctx = new Ctor(); } catch { return null; }
            }
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function unlockFromGesture() {
        if (!unlocked) unlocked = true;
        if (enabled && ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
    }

    function getDecayingNoiseBuffer(audioCtx, durationSec, tauSec, seed) {
        const key = `${durationSec}|${tauSec}|${seed}|${audioCtx.sampleRate}`;
        const existing = bufferCache.get(key);
        if (existing) return existing;

        const sr = audioCtx.sampleRate;
        const length = Math.max(1, Math.round(sr * durationSec));
        const buf = audioCtx.createBuffer(1, length, sr);
        const data = buf.getChannelData(0);
        const rand = mulberry32(seed);
        const fadeSamples = Math.max(1, Math.round(sr * 0.0006));
        for (let i = 0; i < length; i++) {
            const t = i / sr;
            const fadeIn = i < fadeSamples ? i / fadeSamples : 1;
            data[i] = (rand() * 2 - 1) * fadeIn * Math.exp(-t / tauSec);
        }
        bufferCache.set(key, buf);
        return buf;
    }

    function connectBandpassNoise(audioCtx, dest, startTime, {
        durationSec, tauSec, seed, freqHz, q, gainValue, attackSec = 0.0007, decayEndSec
    }) {
        const src = audioCtx.createBufferSource();
        src.buffer = getDecayingNoiseBuffer(audioCtx, durationSec, tauSec, seed);

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(freqHz, startTime);
        filter.Q.setValueAtTime(q, startTime);

        const gain = audioCtx.createGain();
        const endSec = typeof decayEndSec === 'number' ? decayEndSec : durationSec;
        gain.gain.setValueAtTime(0.0008, startTime);
        gain.gain.linearRampToValueAtTime(gainValue, startTime + attackSec);
        gain.gain.exponentialRampToValueAtTime(0.0008, startTime + endSec);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        src.start(startTime);
        src.stop(startTime + Math.max(durationSec, endSec) + 0.005);
    }

    function connectSweptSine(audioCtx, dest, startTime, {
        type = 'sine', freqStart, freqEnd, freqDuration, attackSec, peakGain, decayEndSec
    }) {
        const osc = audioCtx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, startTime);
        if (freqEnd && freqEnd !== freqStart && freqDuration > 0) {
            osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + freqDuration);
        }

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.0008, startTime);
        gain.gain.exponentialRampToValueAtTime(peakGain, startTime + attackSec);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + decayEndSec);

        osc.connect(gain);
        gain.connect(dest);

        osc.start(startTime);
        osc.stop(startTime + decayEndSec + 0.01);
    }

    function scheduleSound(audioCtx, soundId, startTime, volume, pitchScale) {
        const master = audioCtx.createGain();
        master.gain.setValueAtTime(volume, startTime);
        master.connect(audioCtx.destination);

        let dur = 0.032;
        switch (soundId) {
            case 'click-primary': {
                connectBandpassNoise(audioCtx, master, startTime, {
                    durationSec: 0.009, tauSec: 0.0022, seed: 1011, freqHz: 3400, q: 2.8, gainValue: 0.94
                });
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 235, freqEnd: 92, freqDuration: 0.022, attackSec: 0.0018, peakGain: 0.78, decayEndSec: 0.026
                });
                dur = 0.032;
                break;
            }
            case 'tick-glass': {
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 1960, freqEnd: 1780, freqDuration: 0.018, attackSec: 0.0012, peakGain: 0.345, decayEndSec: 0.024
                });
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 3920, freqEnd: 3920, freqDuration: 0, attackSec: 0.001, peakGain: 0.079, decayEndSec: 0.014
                });
                connectBandpassNoise(audioCtx, master, startTime, {
                    durationSec: 0.005, tauSec: 0.0012, seed: 2027, freqHz: 4800, q: 3.6, gainValue: 0.259
                });
                dur = 0.028;
                break;
            }
            case 'hover-card': {
                connectBandpassNoise(audioCtx, master, startTime, {
                    durationSec: 0.006, tauSec: 0.0016, seed: 3037, freqHz: 2300, q: 2.4, gainValue: 0.32
                });
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 640, freqEnd: 470, freqDuration: 0.014, attackSec: 0.0015, peakGain: 0.25, decayEndSec: 0.016
                });
                dur = 0.020;
                break;
            }
            case 'reveal-soft': {
                const lp = audioCtx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(380, startTime);
                lp.Q.setValueAtTime(0.8, startTime);
                lp.connect(master);

                connectSweptSine(audioCtx, lp, startTime, {
                    freqStart: 132, freqEnd: 62, freqDuration: 0.115, attackSec: 0.006, peakGain: 0.42, decayEndSec: 0.185
                });
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 264, freqEnd: 124, freqDuration: 0.095, attackSec: 0.006, peakGain: 0.12, decayEndSec: 0.135
                });
                connectSweptSine(audioCtx, master, startTime + 0.012, {
                    freqStart: 1480, freqEnd: 1450, freqDuration: 0.05, attackSec: 0.008, peakGain: 0.032, decayEndSec: 0.093
                });
                dur = 0.195;
                break;
            }
            case 'confirm-chime': {
                const lp = audioCtx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(2600, startTime);
                lp.Q.setValueAtTime(0.7, startTime);
                lp.connect(master);

                connectSweptSine(audioCtx, lp, startTime, {
                    freqStart: 587.33, freqEnd: 585.5, freqDuration: 0.1, attackSec: 0.004, peakGain: 0.315, decayEndSec: 0.140
                });
                connectSweptSine(audioCtx, lp, startTime, {
                    freqStart: 1174.66, freqEnd: 1171, freqDuration: 0.06, attackSec: 0.003, peakGain: 0.059, decayEndSec: 0.075
                });

                const n2 = startTime + 0.068;
                connectSweptSine(audioCtx, lp, n2, {
                    freqStart: 880.0, freqEnd: 878.0, freqDuration: 0.14, attackSec: 0.004, peakGain: 0.342, decayEndSec: 0.210
                });
                connectSweptSine(audioCtx, lp, n2, {
                    freqStart: 1760.0, freqEnd: 1756.0, freqDuration: 0.08, attackSec: 0.003, peakGain: 0.053, decayEndSec: 0.095
                });
                dur = 0.285;
                break;
            }
            case 'guardrail-soft': {
                const lp = audioCtx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(1200, startTime);
                lp.Q.setValueAtTime(0.8, startTime);
                lp.connect(master);

                connectSweptSine(audioCtx, lp, startTime, {
                    freqStart: 215, freqEnd: 138, freqDuration: 0.042, attackSec: 0.003, peakGain: 0.49, decayEndSec: 0.058
                });
                connectBandpassNoise(audioCtx, lp, startTime, {
                    durationSec: 0.006, tauSec: 0.0018, seed: 4099, freqHz: 1100, q: 2.2, gainValue: 0.165
                });

                const k2 = startTime + 0.082;
                connectSweptSine(audioCtx, lp, k2, {
                    freqStart: 178, freqEnd: 112, freqDuration: 0.048, attackSec: 0.003, peakGain: 0.425, decayEndSec: 0.066
                });
                connectBandpassNoise(audioCtx, lp, k2, {
                    durationSec: 0.006, tauSec: 0.0018, seed: 5107, freqHz: 950, q: 2.2, gainValue: 0.132
                });
                dur = 0.165;
                break;
            }
            case 'tile-tick': {
                connectBandpassNoise(audioCtx, master, startTime, {
                    durationSec: 0.004,
                    tauSec: 0.0011,
                    seed: 6113,
                    freqHz: 2750 * pitchScale,
                    q: 2.6,
                    gainValue: 0.16,
                    attackSec: 0.0006,
                    decayEndSec: 0.0045
                });
                connectSweptSine(audioCtx, master, startTime, {
                    freqStart: 460 * pitchScale,
                    freqEnd: 290 * pitchScale,
                    freqDuration: 0.009,
                    attackSec: 0.0011,
                    peakGain: 0.12,
                    decayEndSec: 0.011
                });
                dur = 0.016;
                break;
            }
            default: {
                try { master.disconnect(); } catch {}
                return { dur: 0, master: null };
            }
        }
        return { dur, master };
    }

    function recordEvent(id, reason, volume, pitchScale) {
        events.push({
            id,
            reason: reason || id,
            at: Math.round(performance.now()),
            volume,
            pitchScale
        });
        if (events.length > MAX_EVENTS) events.shift();
    }

    function play(soundId, options = {}) {
        if (!enabled || !unlocked) return false;
        const volume = Math.min(1, Math.max(0, typeof options.volume === 'number' ? options.volume : 1));
        const pitchScale = Math.min(1.5, Math.max(0.5, typeof options.pitchScale === 'number' ? options.pitchScale : 1));
        const delaySec = Math.max(0, typeof options.delaySec === 'number' ? options.delaySec : 0);

        recordEvent(soundId, options.reason || soundId, Number(volume.toFixed(2)), Number(pitchScale.toFixed(3)));

        const audioCtx = ensureContext();
        if (!audioCtx) return true;
        try {
            const startTime = audioCtx.currentTime + delaySec;
            const { dur, master } = scheduleSound(audioCtx, soundId, startTime, volume, pitchScale);
            if (dur > 0) {
                const cleanupMs = Math.ceil((delaySec + dur + 0.08) * 1000);
                setTimeout(() => {
                    try { if (master) master.disconnect(); } catch {}
                    if (ctx && ctx.state === 'closed') ctx = null;
                }, cleanupMs);
            }
        } catch {}
        return true;
    }

    function syncToggleButton() {
        const btn = document.getElementById('sfx-toggle-btn');
        if (!btn) return;
        btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        btn.setAttribute('aria-label', enabled ? 'Mute interface sounds' : 'Enable interface sounds');
        btn.setAttribute('title', enabled ? 'Interface sounds: On' : 'Interface sounds: Muted');
        const ic = btn.querySelector('svg[data-ic]');
        if (ic) {
            ic.dataset.ic = enabled ? 'volumeOn' : 'volumeOff';
            paintIcons(btn);
        }
    }

    function setEnabled(val) {
        enabled = Boolean(val);
        writeEnabled(enabled);
        syncToggleButton();
        return enabled;
    }

    function toggle() {
        unlockFromGesture();
        const next = setEnabled(!enabled);
        if (next) {
            play('tick-glass', { reason: 'toggle-on' });
        }
        return next;
    }

    function getClickFollowDelay() {
        return (performance.now() - lastClickAt) < 45 ? 0.055 : 0;
    }

    function notePopoverGesture() {
        lastPopoverGestureAt = performance.now();
    }

    function hasRecentPopoverGesture() {
        return (performance.now() - lastPopoverGestureAt) < 600;
    }

    function setup() {
        syncToggleButton();
        if (setupDone) return;
        setupDone = true;

        const PRIMARY_BTN_SEL = '.btn-p, .btn-a, .btn-danger, .wi-submit, .receipt-btn-pri, .btn-hist-pri, button[type="submit"]';
        const CARD_HOVER_SEL = '.ds-kpi, #dash-board > div, #dash-doctors > div, .wi-room, .rev-kpi-tile';
        const INTERACTIVE_HOVER_SEL = 'button:not(:disabled), [role="tab"]:not([aria-disabled="true"]), select:not(:disabled), .wi-bed-slot';
        const SCROLL_SFX_SEL = '.table-wrapper, #appointments-list, #notif-feed-list, #receipt-items, [aria-labelledby="basket-table-caption"]';
        const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'hidden']);
        const IGNORED_KEYS = new Set([
            'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape',
            'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
            'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Dead', 'Process'
        ]);
        const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

        document.addEventListener('pointerdown', () => {
            unlockFromGesture();
            lastScrollGestureAt = performance.now();
            lastPopoverGestureAt = lastScrollGestureAt;
        }, { capture: true, passive: true });

        document.addEventListener('pointermove', (e) => {
            if ((e.buttons & 1) === 1) lastScrollGestureAt = performance.now();
        }, { capture: true, passive: true });

        document.addEventListener('wheel', () => {
            lastScrollGestureAt = performance.now();
        }, { capture: true, passive: true });

        document.addEventListener('touchmove', () => {
            lastScrollGestureAt = performance.now();
        }, { capture: true, passive: true });

        // Capture phase ensures click SFX precedes synchronous showAlert()/dialog calls inside onclick
        document.addEventListener('click', (e) => {
            unlockFromGesture();
            const ctrl = e.target instanceof Element ? e.target.closest('button, [role="tab"]') : null;
            if (!ctrl || ctrl.disabled || ctrl.getAttribute('aria-disabled') === 'true' || ctrl.id === 'sfx-toggle-btn') return;
            if (ctrl.id === 'notif-bell-btn' || ctrl.id === 'session-avatar') {
                lastPopoverGestureAt = performance.now();
                return;
            }
            lastClickAt = performance.now();
            const isPrimary = ctrl.matches(PRIMARY_BTN_SEL);
            play(isPrimary ? 'click-primary' : 'tick-glass', {
                reason: isPrimary ? 'click-primary' : 'click-secondary'
            });
        }, true);

        document.addEventListener('change', (e) => {
            const el = e.target;
            if (!(el instanceof Element)) return;
            if (el.matches('select, input[type="checkbox"], input[type="radio"]')) {
                play('tick-glass', { reason: 'control-change' });
            }
        });

        document.addEventListener('pointerover', (e) => {
            if (e.pointerType === 'touch' || !(e.target instanceof Element)) return;
            const now = performance.now();
            const ctrl = e.target.closest(INTERACTIVE_HOVER_SEL);
            if (ctrl) {
                if (ctrl === lastHoverEl) return;
                lastHoverEl = ctrl;
                if (now - lastHoverAt < 90) return;
                lastHoverAt = now;
                play('tile-tick', {
                    reason: 'hover-interactive',
                    volume: 0.85,
                    pitchScale: 1.0 + nextJitter() * 0.03
                });
                return;
            }
            const card = e.target.closest(CARD_HOVER_SEL);
            if (card) {
                if (card === lastHoverEl) return;
                lastHoverEl = card;
                if (now - lastHoverAt < 90) return;
                lastHoverAt = now;
                play('hover-card', { reason: 'hover-card' });
                return;
            }
            lastHoverEl = null;
        }, { passive: true });

        document.addEventListener('keydown', (e) => {
            unlockFromGesture();
            const el = e.target;
            const now = performance.now();

            if (e.key === 'Escape') {
                lastPopoverGestureAt = now;
            }

            const isInputTarget = el instanceof Element && (
                el.tagName === 'TEXTAREA' ||
                (el.tagName === 'INPUT' && !NON_TEXT_INPUT_TYPES.has((el.type || 'text').toLowerCase()))
            );

            if (!isInputTarget && SCROLL_KEYS.has(e.key)) {
                lastScrollGestureAt = now;
            }

            if (!isInputTarget || el.readOnly || el.disabled) return;
            if (IGNORED_KEYS.has(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;

            const minCooldown = e.repeat ? 55 : 42;
            if (now - lastTypingAt < minCooldown) return;
            lastTypingAt = now;

            let pitchScale = 0.96 + nextJitter() * 0.08;
            let volume = 0.92;
            if (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter') {
                pitchScale = 0.84;
                volume = 0.95;
            } else if (e.key === ' ' || e.key === 'Spacebar') {
                pitchScale = 0.92;
                volume = 0.90;
            }

            play('tile-tick', { reason: 'typing', volume, pitchScale });
        }, true);

        document.addEventListener('scroll', (e) => {
            const el = e.target;
            if (!(el instanceof Element)) return;

            let isAllowedScroll = el.matches(SCROLL_SFX_SEL);
            if (!isAllowedScroll && el.classList.contains('uc-scroll')) {
                const billItemized = document.getElementById('bill-pharmacy-itemized');
                if (billItemized && el.contains(billItemized)) isAllowedScroll = true;
            }
            if (!isAllowedScroll) return;

            const now = performance.now();
            if (now - lastScrollGestureAt >= 450) return;

            let st = scrollState.get(el);
            if (!st) {
                st = { lastTop: el.scrollTop, lastLeft: el.scrollLeft, accum: 0, lastTickAt: -9999 };
                scrollState.set(el, st);
            }
            const delta = Math.abs(el.scrollTop - st.lastTop) + Math.abs(el.scrollLeft - st.lastLeft);
            st.lastTop = el.scrollTop;
            st.lastLeft = el.scrollLeft;

            if (delta <= 0 || delta > 600) return;
            st.accum += delta;
            if (st.accum >= 44 && (now - st.lastTickAt) >= 48) {
                st.accum = st.accum % 44;
                st.lastTickAt = now;
                play('tile-tick', {
                    reason: 'table-scroll',
                    volume: 0.78,
                    pitchScale: 0.95 + nextJitter() * 0.09
                });
            }
        }, { capture: true, passive: true });

        document.addEventListener('invalid', () => {
            const now = performance.now();
            if (now - lastInvalidAt < 150) return;
            lastInvalidAt = now;
            play('guardrail-soft', {
                reason: 'form-invalid',
                delaySec: getClickFollowDelay()
            });
        }, true);
    }

    return {
        play,
        isEnabled: () => enabled,
        setEnabled,
        toggle,
        syncToggleButton,
        isUnlocked: () => unlocked,
        getClickFollowDelay,
        notePopoverGesture,
        hasRecentPopoverGesture,
        getLastEvents: () => events.slice(),
        clearEvents: () => { events.length = 0; },
        setup
    };
})();

window.UNICARE_SFX = UNICARE_SFX;
function toggleUnicareSfx() {
    return UNICARE_SFX.toggle();
}

function getInitials(name) {
    return (name || 'PT').replace(/^Dr\.\s*/i, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

function getRoleInitials(role, fallback = 'ST') {
    const letters = String(role || '')
        .split(/\s+/)
        .map(w => w.replace(/[^A-Za-z]/g, ''))
        .filter(w => w && /^[A-Z]/.test(w))
        .map(w => w[0]);
    return letters.slice(0, 2).join('') || fallback;
}

function avatar(name, size = 40, rect = false) {
    const safeName = escapeHtml(name);
    const url = PHOTO_URLS.people[name] || '';
    const st = rect
        ? `width:100%;height:${size}px;border-radius:14px`
        : `width:${size}px;height:${size}px;border-radius:50%;font-size:${Math.max(10, Math.round(size * 0.34))}px`;
    return `<div class="ph shrink-0" style="${st}" aria-hidden="true"><span>${escapeHtml(getInitials(name))}</span>${url ? `<img src="${url}" alt="" onerror="this.remove()">` : ''}</div>`;
}

const VIEW_LABELS = {
    dashboard: 'Operations Dashboard',
    patients: 'Patient Registry (MPI)',
    inpatient: 'Inpatient Wards (IPD)',
    clearances: 'Discharge Clearances',
    pharmacy: 'Central Pharmacy',
    triage: 'Outpatient Triage (OPD)',
    billing: 'Billing & Discharge',
    audit: 'Audit Logs & Security'
};
let currentUsername = 'admin.recto';
let activeViewId = 'dashboard';
let isLiveSessionAuthenticated = false;
let isAuthLocked = false;
let isLoggingOut = false;

function isAuthGateLocked() {
    return isAuthLocked || (isSupabaseLive() && !isLiveSessionAuthenticated);
}

async function withButtonBusy(buttons, busyText, task) {
    const list = (Array.isArray(buttons) ? buttons : [buttons]).filter(Boolean);
    const primary = list[0] || null;
    if (primary && primary.disabled) return;
    const prevStates = list.map(b => ({ el: b, disabled: b.disabled, label: b.textContent }));
    list.forEach(b => {
        b.disabled = true;
        b.setAttribute('aria-busy', 'true');
    });
    if (primary && busyText) primary.textContent = busyText;
    try {
        return await task();
    } finally {
        prevStates.forEach(({ el, disabled, label }) => {
            el.disabled = disabled;
            el.removeAttribute('aria-busy');
            if (el === primary && busyText && el.textContent === busyText) {
                el.textContent = label;
            }
        });
    }
}

function syncAuthGateState(locked) {
    isAuthLocked = Boolean(locked);
    const sidebar = document.getElementById('sidebar');
    const mainShell = document.getElementById('main-shell');
    const loginDlg = document.getElementById('login-screen');

    if (sidebar) {
        sidebar.style.visibility = isAuthLocked ? 'hidden' : '';
        sidebar.inert = isAuthLocked;
    }
    if (mainShell) {
        mainShell.style.visibility = isAuthLocked ? 'hidden' : '';
        mainShell.inert = isAuthLocked;
    }
    if (loginDlg) {
        loginDlg.setAttribute('closedby', 'none');
    }
    if (!isAuthLocked) {
        syncSidebarResponsive();
    } else {
        const mascot = document.getElementById('dash-mascot-slot');
        if (mascot) mascot.style.display = 'none';
    }
}
let alertTimeoutId = null;
let alertAutoDismissMs = 4500;
let alertPaused = false;
let toastPreviousFocus = null;
let notifFilterMode = 'all';
let notificationFeed = [];

function formatNotifTime(dateObj) {
    const t = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const d = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${t} • ${d}`;
}

/* --- Runtime probe for discrete display transition & top-layer exit fallback --- */
let supportsDisplayTransitionCache;
function canTransitionDisplay() {
    if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
        return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransitionCache;
}

function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

function openNativeDialog(dialog) {
    if (!dialog) return;
    hideAlert(false, true);
    dialog.removeAttribute('data-closing');
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
        const firstFocus = dialog.querySelector('[autofocus], input, select, button');
        if (firstFocus) firstFocus.focus();
    }
    if (window.UNICARE_SFX) {
        window.UNICARE_SFX.play('reveal-soft', { reason: 'dialog-open:' + (dialog.id || 'dialog') });
    }
}

async function closeTopLayer(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
        dialog.setAttribute('data-closing', '');
        const animations = typeof dialog.getAnimations === 'function'
            ? dialog.getAnimations({ subtree: true })
            : [];
        if (animations.length > 0) {
            await Promise.race([
                Promise.allSettled(animations.map(a => a.finished)),
                new Promise(r => setTimeout(r, 400))
            ]);
        }
        if (!dialog.hasAttribute('data-closing')) return;
        dialog.removeAttribute('data-closing');
    }
    if (typeof dialog.close === 'function') {
        dialog.close();
    } else {
        dialog.removeAttribute('open');
    }
}

function setupDialogsAndInvokerFallbacks() {
    document.querySelectorAll('dialog.uc-dialog').forEach(dlg => {
        dlg.addEventListener('close', () => {
            dlg.returnValue = '';
            dlg.removeAttribute('data-closing');
            if (dlg.id === 'add-drug-modal') {
                resetDrugModalToAddMode();
            } else if (dlg.id === 'admin-unlock-modal') {
                const form = document.getElementById('admin-unlock-form');
                if (form) form.reset();
                const pwEl = document.getElementById('admin-unlock-password');
                const pwBtn = document.getElementById('toggle-admin-unlock-password');
                const pwIc = document.getElementById('toggle-admin-unlock-password-ic');
                if (pwEl) pwEl.type = 'password';
                if (pwBtn) {
                    pwBtn.setAttribute('aria-pressed', 'false');
                    pwBtn.setAttribute('aria-label', 'Show admin password');
                }
                if (pwIc) {
                    pwIc.dataset.ic = 'eye';
                    if (pwBtn) paintIcons(pwBtn);
                }
            } else if (dlg.id === 'confirm-modal') {
                pendingConfirmAction = null;
            }
        });
        dlg.addEventListener('cancel', (event) => {
            if (dlg.id === 'login-screen') {
                if (event.cancelable) event.preventDefault();
                return;
            }
            if (!supportsTopLayerExit() && event.cancelable) {
                event.preventDefault();
                closeTopLayer(dlg);
            }
        });
        dlg.addEventListener('command', (event) => {
            if (dlg.id === 'login-screen' && event.command === 'close') {
                if (event.cancelable) event.preventDefault();
                return;
            }
            if (event.command === 'close' && !supportsTopLayerExit()) {
                event.preventDefault();
                closeTopLayer(dlg);
            }
        });
    });

    // closedby="any" fallback for browsers without native HTMLDialogElement.prototype.closedBy (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        const isOutsideDialog = (e, dialog) => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        document.querySelectorAll('dialog[closedby="any"]').forEach(dialog => {
            let pressedOutside = false;
            dialog.addEventListener('pointerdown', (e) => {
                pressedOutside = isOutsideDialog(e, dialog);
            });
            dialog.addEventListener('pointerup', (e) => {
                if (pressedOutside && isOutsideDialog(e, dialog)) {
                    closeTopLayer(dialog);
                }
                pressedOutside = false;
            });
        });
    }

    // Invoker Commands fallback for browsers lacking command/commandfor
    if (!('commandForElement' in HTMLButtonElement.prototype)) {
        document.addEventListener('click', (event) => {
            const btn = event.target.closest('button[command][commandfor]');
            if (!btn) return;
            const cmd = btn.getAttribute('command');
            if (cmd.startsWith('--copy')) return;
            const target = document.getElementById(btn.getAttribute('commandfor'));
            if (!target) return;
            if (cmd === 'show-modal' && target.tagName === 'DIALOG') {
                openNativeDialog(target);
            } else if (cmd === 'close' && target.tagName === 'DIALOG') {
                if (target.id === 'login-screen') return;
                closeTopLayer(target);
            }
        });
    }
}

/* --- Accessible Copy Button (Invoker Commands + Async Clipboard + legacy fallback) --- */
const copyTimers = new WeakMap();
let lastCopyAnnouncedMessage = '';

function legacyCopyText(text) {
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try { return document.execCommand('copy'); } catch { return false; } finally { field.remove(); }
}

function reportCopyOutcome(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastCopyAnnouncedMessage) message += '\u00A0';
    lastCopyAnnouncedMessage = message;
    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    const svg = button.querySelector('svg[data-ic]');
    if (svg && ok) {
        svg.dataset.ic = 'check';
        paintIcons(button);
    }
    requestAnimationFrame(() => { if (tip) tip.textContent = message; });
    copyTimers.set(button, setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        if (tip) tip.textContent = '';
        if (svg) {
            svg.dataset.ic = 'copy';
            paintIcons(button);
        }
    }, 2000));
}

async function copyTargetElement(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(text);
        } else if (!legacyCopyText(text)) {
            throw new Error('Clipboard unavailable');
        }
        reportCopyOutcome(button, true);
    } catch {
        if (legacyCopyText(text)) {
            reportCopyOutcome(button, true);
        } else {
            reportCopyOutcome(button, false);
        }
    }
}

function setupCopyButtons() {
    if ('CommandEvent' in window) {
        document.addEventListener('command', (event) => {
            if (event.command && event.command.startsWith('--copy') && event.source) {
                copyTargetElement(event.source, event.target);
            }
        }, true);
    } else {
        document.addEventListener('click', (event) => {
            const button = event.target.closest('button[command^="--copy"][commandfor]');
            if (!button) return;
            const target = document.getElementById(button.getAttribute('commandfor'));
            if (target) copyTargetElement(button, target);
        });
    }
}

/* --- Accessible Form Validation & :user-invalid ARIA Sync Engine --- */
const validationFlagged = new WeakSet();
const validationAnnounced = new WeakSet();
const fallbackDirtyState = new WeakMap();
let formAnnounceTimer = null;
let formAnnouncedField = null;

function linkErrorDescribedBy(el, shown) {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
}

function spokenNodeText(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach(n => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach(n => n.replaceWith(`${n.getAttribute('aria-label')}: `));
    return copy.textContent.replace(/\s+/g, ' ').trim();
}

function updateDynamicErrorMessage(el) {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const errorEl = document.getElementById(errorId);
    if (!errorEl) return;
    const textSpan = errorEl.querySelector('span:last-child');
    if (!textSpan) return;
    if (!errorEl.dataset.defaultMsg) {
        errorEl.dataset.defaultMsg = textSpan.textContent.trim();
    }
    const v = el.validity;
    if (!v || v.valid) {
        textSpan.textContent = errorEl.dataset.defaultMsg;
        return;
    }
    if (v.customError && el.validationMessage) {
        textSpan.textContent = el.validationMessage;
    } else if (v.valueMissing) {
        textSpan.textContent = errorEl.dataset.defaultMsg;
    } else if (v.tooShort) {
        textSpan.textContent = `Enter at least ${el.minLength} characters.`;
    } else if (v.rangeUnderflow) {
        textSpan.textContent = `Value must be at least ${el.min}.`;
    } else if (v.rangeOverflow) {
        textSpan.textContent = `Value cannot exceed ${el.max}.`;
    } else if (v.stepMismatch) {
        textSpan.textContent = el.step === '1' ? 'Enter a whole number.' : `Enter a valid number (step ${el.step}).`;
    } else if (v.badInput) {
        textSpan.textContent = 'Enter a valid numeric value.';
    } else {
        textSpan.textContent = errorEl.dataset.defaultMsg;
    }
}

function announceFieldError(el) {
    const announcer = document.getElementById('form-error-announcer');
    const errorEl = el.dataset?.error ? document.getElementById(el.dataset.error) : null;
    if (!announcer || !errorEl) return;
    const label = el.labels?.[0] ? `${spokenNodeText(el.labels[0])}: ` : '';
    clearTimeout(formAnnounceTimer);
    announcer.textContent = '';
    formAnnouncedField = el;
    formAnnounceTimer = setTimeout(() => {
        announcer.textContent = label + spokenNodeText(errorEl);
    }, 500);
}

function syncFieldAria(el, announce = false, forceShowIfInvalid = false) {
    if (!el || !el.matches?.('input, select, textarea')) return;
    if (el.type === 'hidden' || el.type === 'file') return;
    updateDynamicErrorMessage(el);
    const hasValidState = Boolean(el.validity);
    if (hasValidState) {
        if (forceShowIfInvalid && !el.validity.valid) {
            el.classList.add('user-invalid-fallback');
            el.classList.remove('user-valid-fallback');
        } else if (el.validity.valid) {
            el.classList.remove('user-invalid-fallback');
        }
    }
    const invalid = (SUPPORTS_USER_INVALID && el.matches(':user-invalid')) || el.classList.contains('user-invalid-fallback');
    const group = el.closest('.form-group');

    if (group) {
        if (invalid) group.setAttribute('data-invalid', 'true');
        else if (validationFlagged.has(el) || el.getAttribute('aria-invalid') !== 'true') group.removeAttribute('data-invalid');
    }
    if (typeof SEARCHABLE_COMBO_STATE !== 'undefined' && SEARCHABLE_COMBO_STATE.has(el.id)) {
        const comboSt = SEARCHABLE_COMBO_STATE.get(el.id);
        if (comboSt && comboSt.input) {
            comboSt.input.classList.toggle('user-invalid-fallback', invalid);
            comboSt.input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        }
    }
    if (invalid) {
        if (announce && !validationAnnounced.has(el)) {
            announceFieldError(el);
            validationAnnounced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkErrorDescribedBy(el, true);
        if (group) group.setAttribute('data-invalid', 'true');
        validationFlagged.add(el);
    } else if (validationFlagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkErrorDescribedBy(el, false);
        if (group) group.removeAttribute('data-invalid');
        validationFlagged.delete(el);
        validationAnnounced.delete(el);
        if (formAnnouncedField === el) {
            clearTimeout(formAnnounceTimer);
            const announcer = document.getElementById('form-error-announcer');
            if (announcer) announcer.textContent = '';
        }
    }
}

function validateFormControls(form) {
    if (!form) return true;
    const controls = Array.from(form.querySelectorAll('input, select, textarea'));
    let firstInvalid = null;
    controls.forEach(el => {
        if (!el.willValidate) return;
        if (!el.validity.valid) {
            el.classList.add('user-invalid-fallback');
            el.classList.remove('user-valid-fallback');
            if (!firstInvalid) firstInvalid = el;
        } else {
            el.classList.remove('user-invalid-fallback');
        }
    });
    if (!form.checkValidity()) {
        controls.forEach(el => syncFieldAria(el, el === firstInvalid));
        if (firstInvalid) {
            const comboSt = typeof SEARCHABLE_COMBO_STATE !== 'undefined' ? SEARCHABLE_COMBO_STATE.get(firstInvalid.id) : null;
            if (comboSt && comboSt.input) comboSt.input.focus();
            else firstInvalid.focus();
        }
        return false;
    }
    controls.forEach(el => syncFieldAria(el, false));
    return true;
}

function setupAccessibleValidation() {
    document.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.type !== 'hidden' && el.type !== 'file') {
            el.setAttribute('aria-invalid', 'false');
        }
    });

    if (SUPPORTS_USER_INVALID) {
        document.addEventListener('blur', (e) => syncFieldAria(e.target, true), true);
        document.addEventListener('input', (e) => {
            if (e.target.matches?.('input, select, textarea')) {
                e.target.setCustomValidity('');
                if (e.target.id === 'modal-drug-id') validateUniqueDrugId(e.target);
                if (e.target.id === 'bill-stay-days') { handleStayDaysChange(); return; }
                if (e.target.id === 'bill-discount' || e.target.id === 'bill-surcharge' || e.target.id === 'bill-phic-amount' || e.target.id === 'bill-hmo-deduction') { recalculateTotalBill(); return; }
                if (e.target.hasAttribute('aria-invalid')) syncFieldAria(e.target, false);
            }
        });
        document.addEventListener('change', (e) => {
            if (e.target.matches?.('input, select, textarea')) {
                e.target.setCustomValidity('');
                if (e.target.id === 'bill-stay-days') { handleStayDaysChange(); return; }
                if (e.target.id === 'bill-discount' || e.target.id === 'bill-surcharge' || e.target.id === 'bill-phic-amount' || e.target.id === 'bill-hmo-deduction') { recalculateTotalBill(); return; }
                syncFieldAria(e.target, true);
            }
        }, true);
        document.addEventListener('invalid', (e) => {
            validationAnnounced.add(e.target);
            syncFieldAria(e.target, false, true);
        }, true);
        document.addEventListener('reset', (e) => {
            setTimeout(() => {
                if (e.target?.elements) {
                    [...e.target.elements].forEach(el => {
                        el.classList?.remove('user-invalid-fallback', 'user-valid-fallback');
                        if (el.setCustomValidity) el.setCustomValidity('');
                        syncFieldAria(el, false);
                    });
                }
            });
        }, true);
    } else {
        // WeakMap fallback when :user-invalid is unsupported
        const updateFallback = (input, announce = false) => {
            if (!input.validity) return;
            const isValid = input.validity.valid;
            input.classList.toggle('user-invalid-fallback', !isValid);
            input.classList.toggle('user-valid-fallback', isValid);
            syncFieldAria(input, announce && !isValid);
        };
        document.addEventListener('invalid', (e) => {
            fallbackDirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
            validationAnnounced.add(e.target);
            updateFallback(e.target, false);
        }, true);
        document.addEventListener('input', (e) => {
            const el = e.target;
            if (!el.matches?.('input, select, textarea')) return;
            el.setCustomValidity('');
            if (el.id === 'modal-drug-id') validateUniqueDrugId(el);
            if (el.id === 'bill-stay-days') { handleStayDaysChange(); return; }
            if (el.id === 'bill-discount' || el.id === 'bill-surcharge' || el.id === 'bill-phic-amount' || el.id === 'bill-hmo-deduction') { recalculateTotalBill(); return; }
            const st = fallbackDirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
            st.hasInteracted = true;
            fallbackDirtyState.set(el, st);
            if (st.hasBlurred || el.classList.contains('user-invalid-fallback')) updateFallback(el, false);
        });
        document.addEventListener('change', (e) => {
            const el = e.target;
            if (!el.matches?.('input, select, textarea')) return;
            el.setCustomValidity('');
            if (el.id === 'bill-stay-days') { handleStayDaysChange(); return; }
            if (el.id === 'bill-discount' || el.id === 'bill-surcharge' || el.id === 'bill-phic-amount' || el.id === 'bill-hmo-deduction') { recalculateTotalBill(); return; }
            const st = fallbackDirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
            st.hasInteracted = true;
            st.hasBlurred = true;
            fallbackDirtyState.set(el, st);
            updateFallback(el, true);
        }, true);
        document.addEventListener('blur', (e) => {
            const el = e.target;
            if (!el.matches?.('input, select, textarea')) return;
            const st = fallbackDirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
            st.hasBlurred = true;
            fallbackDirtyState.set(el, st);
            if (st.hasInteracted) updateFallback(el, true);
        }, true);
        document.addEventListener('reset', (e) => {
            setTimeout(() => {
                for (const control of (e.target?.elements || [])) {
                    fallbackDirtyState.delete(control);
                    control.classList.remove('user-invalid-fallback', 'user-valid-fallback');
                    if (control.setCustomValidity) control.setCustomValidity('');
                    syncFieldAria(control, false);
                }
            });
        }, true);
    }
}

/* --- Focusgroup Tablist & Roving Tabindex Keyboard Fallback --- */
function syncTablistSelection(tabIds, activeId) {
    tabIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const isActive = id === activeId;
        el.setAttribute('aria-selected', isActive ? 'true' : 'false');
        el.classList.toggle('pill-tab-active', isActive);
        el.toggleAttribute('focusgroupstart', isActive);
        if (!SUPPORTS_FOCUSGROUP) {
            el.tabIndex = isActive ? 0 : -1;
        }
        if (isActive && typeof el.scrollIntoView === 'function') {
            try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch {}
        }
    });
}

function setupTablists() {
    document.querySelectorAll('[role="tablist"]').forEach(tablist => {
        const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
        if (!SUPPORTS_FOCUSGROUP) {
            tabs.forEach(t => { t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1; });
            tablist.addEventListener('keydown', (e) => {
                const currentIndex = tabs.indexOf(document.activeElement);
                if (currentIndex === -1) return;
                const isRtl = getComputedStyle(tablist).direction === 'rtl';
                const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
                const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
                let nextIndex = null;
                if (e.key === nextKey) nextIndex = (currentIndex + 1) % tabs.length;
                else if (e.key === prevKey) nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
                else if (e.key === 'Home') nextIndex = 0;
                else if (e.key === 'End') nextIndex = tabs.length - 1;
                if (nextIndex === null) return;
                e.preventDefault();
                tabs[nextIndex].focus();
                tabs[nextIndex].click();
            });
        }
    });
}

/* --- Responsive Sidebar Drawer & Mascot Alignment --- */
const BASE_BROWSER_DPR = window.devicePixelRatio || 1;
let mascotRafPending = false;
function getBrowserZoomPercent() {
    const vvScale = window.visualViewport && typeof window.visualViewport.scale === 'number'
        ? window.visualViewport.scale
        : 1;
    const dpr = window.devicePixelRatio || BASE_BROWSER_DPR;
    return Math.round((dpr / BASE_BROWSER_DPR) * vvScale * 100);
}

function schedulePositionDashboardMascot() {
    if (mascotRafPending) return;
    mascotRafPending = true;
    requestAnimationFrame(() => {
        mascotRafPending = false;
        positionDashboardMascot();
    });
}

function syncSidebarResponsive() {
    const btn = document.getElementById('sidebar-toggle-btn');
    const sidebar = document.getElementById('sidebar');
    const scrim = document.getElementById('sidebar-scrim');
    const mainShell = document.getElementById('main-shell');
    if (!btn || !sidebar) return;

    if (isAuthGateLocked()) {
        sidebar.inert = true;
        if (mainShell) mainShell.inert = true;
        const mascot = document.getElementById('dash-mascot-slot');
        if (mascot) mascot.style.display = 'none';
        return;
    }

    const isMobile = mobileNavMQ.matches;
    if (!isMobile) {
        btn.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
        sidebar.classList.remove('open');
        sidebar.removeAttribute('role');
        sidebar.removeAttribute('aria-modal');
        sidebar.inert = false;
        if (mainShell) mainShell.inert = false;
        if (scrim) scrim.classList.add('hidden');
    } else {
        btn.style.display = 'inline-flex';
        sidebar.setAttribute('role', 'dialog');
        const isOpen = sidebar.classList.contains('open');
        sidebar.inert = !isOpen;
        if (isOpen) {
            sidebar.setAttribute('aria-modal', 'true');
            if (mainShell) mainShell.inert = true;
        } else {
            sidebar.removeAttribute('aria-modal');
            if (mainShell) mainShell.inert = false;
        }
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }

    positionDashboardMascot();
}

function toggleSidebar(forceState, { restoreFocus = true } = {}) {
    const sidebar = document.getElementById('sidebar');
    const scrim = document.getElementById('sidebar-scrim');
    const btn = document.getElementById('sidebar-toggle-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const mainShell = document.getElementById('main-shell');
    if (!sidebar) return;

    if (!mobileNavMQ.matches) {
        syncSidebarResponsive();
        return;
    }

    const wasOpen = sidebar.classList.contains('open');
    const isOpen = typeof forceState === 'boolean' ? forceState : !wasOpen;
    if (isOpen === wasOpen) return;

    sidebar.classList.toggle('open', isOpen);
    if (scrim) scrim.classList.toggle('hidden', !isOpen);
    if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    if (isOpen) {
        closeHeaderPopovers();
        sidebar.inert = false;
        sidebar.setAttribute('aria-modal', 'true');
        if (mainShell) mainShell.inert = true;
        if (closeBtn) closeBtn.focus();
    } else {
        sidebar.removeAttribute('aria-modal');
        sidebar.inert = true;
        if (mainShell) mainShell.inert = false;
        if (restoreFocus && btn) btn.focus();
    }
}

function positionDashboardMascot() {
    const mascot = document.getElementById('dash-mascot-slot');
    const shell = document.getElementById('main-shell');
    const card = document.getElementById('kpi-unbilled-card');
    const kpiGrid = document.getElementById('dash-kpi-grid');
    const dashView = document.getElementById('view-dashboard');
    const mainScroll = document.getElementById('main-scroll');
    if (!mascot || !shell || !card || !dashView) return;

    const effectiveWidth = document.documentElement.clientWidth || window.innerWidth;
    const zoomPct = getBrowserZoomPercent();
    const isDashboardActive = dashView.classList.contains('active');
    const withinZoomLimit = zoomPct >= 1 && zoomPct <= 115;

    // Only show on wide 4-column KPI layouts so mascot never overlaps Row 1 cards on smaller widths
    const cardRect = card.getBoundingClientRect();
    const gridRect = kpiGrid ? kpiGrid.getBoundingClientRect() : cardRect;
    const isTopRowCard = Math.abs(cardRect.top - gridRect.top) < 20;

    if (isAuthGateLocked() || !isDashboardActive || !withinZoomLimit || effectiveWidth < 1280 || !isTopRowCard) {
        mascot.style.display = 'none';
        return;
    }

    const shellRect = shell.getBoundingClientRect();
    const mainRect = mainScroll ? mainScroll.getBoundingClientRect() : shellRect;

    if (cardRect.width <= 0 || cardRect.top < mainRect.top - 12 || cardRect.top > mainRect.bottom) {
        mascot.style.display = 'none';
        return;
    }

    const cssZoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const cardWidth = cardRect.width / cssZoom;
    const mascotWidth = Math.round(Math.min(156, Math.max(120, cardWidth * 0.54)));
    const mascotHeight = Math.round(mascotWidth * (180 / 177));

    const mascotImg = document.getElementById('dash-mascot-img');
    let trimRatio = 0.315;
    if (mascotImg && mascotImg.complete && mascotImg.naturalWidth > 0) {
        if (typeof mascotImg.dataset.trimRatio === 'string') {
            trimRatio = parseFloat(mascotImg.dataset.trimRatio);
        } else {
            try {
                const c = document.createElement('canvas');
                c.width = mascotImg.naturalWidth;
                c.height = mascotImg.naturalHeight;
                const ctx = c.getContext('2d');
                ctx.drawImage(mascotImg, 0, 0);
                const data = ctx.getImageData(0, 0, c.width, c.height).data;
                let lastOpaqueY = c.height - 1;
                outer: for (let y = c.height - 1; y >= 0; y--) {
                    for (let x = 0; x < c.width; x++) {
                        if (data[(y * c.width + x) * 4 + 3] > 20) {
                            lastOpaqueY = y;
                            break outer;
                        }
                    }
                }
                trimRatio = (c.height - 1 - lastOpaqueY) / c.height;
                mascotImg.dataset.trimRatio = String(trimRatio);
            } catch (_e) {
                mascotImg.dataset.trimRatio = String(trimRatio);
            }
        }
    }

    const bottomBleed = Math.round(mascotHeight * trimRatio);
    const rightOffset = Math.min(20, Math.round(cardWidth * 0.06));
    const localLeft = (cardRect.right - shellRect.left) / cssZoom - mascotWidth - rightOffset;
    const localTop = (cardRect.top - shellRect.top) / cssZoom - mascotHeight + bottomBleed;

    const clockCard = document.getElementById('dash-live-clock-card');
    if (clockCard) {
        const clockRect = clockCard.getBoundingClientRect();
        const clockLocalRight = (clockRect.right - shellRect.left) / cssZoom;
        const clockLocalBottom = (clockRect.bottom - shellRect.top) / cssZoom;
        const clockLocalTop = (clockRect.top - shellRect.top) / cssZoom;
        const mascotLocalBottom = localTop + mascotHeight - bottomBleed;
        const overlapsHorizontally = localLeft < clockLocalRight + 8;
        const overlapsVertically = localTop < clockLocalBottom && mascotLocalBottom > clockLocalTop;
        if (overlapsHorizontally && overlapsVertically) {
            mascot.style.display = 'none';
            return;
        }
    }

    mascot.style.width = `${mascotWidth}px`;
    mascot.style.left = `${Math.round(localLeft)}px`;
    mascot.style.top = `${Math.round(localTop)}px`;
    mascot.style.right = 'auto';
    mascot.style.bottom = 'auto';
    mascot.style.display = 'flex';
}

/* --- Native Header Popovers + Anchor Positioning Fallback --- */
function positionPopoverFallback(triggerEl, popEl) {
    if (!triggerEl || !popEl || SUPPORTS_ANCHOR_AREA) return;
    const tr = triggerEl.getBoundingClientRect();
    const pr = popEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 10;
    const popW = pr.width || Math.min(400, vw - 24);
    const popH = pr.height || 320;
    let left = Math.max(12, Math.min(tr.right - popW, vw - popW - 12));
    let top = tr.bottom + gap;
    if (top + popH > vh - 12 && tr.top - gap - popH >= 12) {
        top = tr.top - gap - popH;
    }
    popEl.style.inset = 'auto';
    popEl.style.margin = '0';
    popEl.style.left = `${Math.round(left)}px`;
    popEl.style.top = `${Math.round(top)}px`;
}

function isPopoverOpenSafe(popEl) {
    if (!popEl) return false;
    if (SUPPORTS_POPOVER) {
        try { return popEl.matches(':popover-open'); } catch { return false; }
    }
    return popEl.classList.contains('hdr-popover-fallback-open');
}

function hidePopoverSafe(popEl, triggerEl) {
    if (!popEl) return;
    if (SUPPORTS_POPOVER) {
        if (isPopoverOpenSafe(popEl)) {
            try { popEl.hidePopover(); } catch {}
        }
    } else {
        popEl.classList.remove('hdr-popover-fallback-open');
        if (triggerEl) triggerEl.setAttribute('aria-expanded', 'false');
    }
}

function closeHeaderPopovers() {
    hidePopoverSafe(document.getElementById('notif-popover'), document.getElementById('notif-bell-btn'));
    hidePopoverSafe(document.getElementById('avatar-popover'), document.getElementById('session-avatar'));
}

function toggleAvatarPopover(e) {
    if (e) e.stopPropagation();
    const ap = document.getElementById('avatar-popover');
    const trigger = document.getElementById('session-avatar');
    if (!ap) return;
    if (SUPPORTS_POPOVER) {
        try { ap.togglePopover(); } catch {}
    } else {
        const willOpen = !ap.classList.contains('hdr-popover-fallback-open');
        closeHeaderPopovers();
        ap.classList.toggle('hdr-popover-fallback-open', willOpen);
        if (trigger) trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) positionPopoverFallback(trigger, ap);
        if (window.UNICARE_SFX) {
            window.UNICARE_SFX.play(willOpen ? 'reveal-soft' : 'tick-glass', {
                reason: (willOpen ? 'popover-open:' : 'popover-close:') + ap.id,
                volume: willOpen ? 1 : 0.75
            });
        }
    }
}

function toggleNotifPopover(e) {
    if (e) e.stopPropagation();
    const np = document.getElementById('notif-popover');
    const trigger = document.getElementById('notif-bell-btn');
    if (!np) return;
    if (SUPPORTS_POPOVER) {
        try { np.togglePopover(); } catch {}
    } else {
        const willOpen = !np.classList.contains('hdr-popover-fallback-open');
        closeHeaderPopovers();
        np.classList.toggle('hdr-popover-fallback-open', willOpen);
        if (trigger) trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) {
            renderNotificationFeed();
            positionPopoverFallback(trigger, np);
        }
        if (window.UNICARE_SFX) {
            window.UNICARE_SFX.play(willOpen ? 'reveal-soft' : 'tick-glass', {
                reason: (willOpen ? 'popover-open:' : 'popover-close:') + np.id,
                volume: willOpen ? 1 : 0.75
            });
        }
    }
}

function setupHeaderPopovers() {
    const pairs = [
        { pop: document.getElementById('notif-popover'), trigger: document.getElementById('notif-bell-btn'), onOpen: renderNotificationFeed },
        { pop: document.getElementById('avatar-popover'), trigger: document.getElementById('session-avatar'), onOpen: updateAvatarPopoverInfo }
    ];

    pairs.forEach(({ pop, trigger, onOpen }) => {
        if (!pop || !trigger) return;
        if (SUPPORTS_POPOVER) {
            pop.addEventListener('toggle', (e) => {
                const open = e.newState === 'open';
                trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
                if (open) {
                    if (onOpen) onOpen();
                    if (!SUPPORTS_ANCHOR_AREA) {
                        requestAnimationFrame(() => positionPopoverFallback(trigger, pop));
                    }
                    if (window.UNICARE_SFX) {
                        window.UNICARE_SFX.play('reveal-soft', { reason: 'popover-open:' + pop.id });
                    }
                } else if (window.UNICARE_SFX && window.UNICARE_SFX.hasRecentPopoverGesture() && !document.querySelector('dialog:modal:not([data-closing])')) {
                    window.UNICARE_SFX.play('tick-glass', { reason: 'popover-close:' + pop.id, volume: 0.75 });
                }
            });
        } else {
            trigger.addEventListener('click', (e) => {
                e.preventDefault();
                if (pop.id === 'notif-popover') toggleNotifPopover(e);
                else toggleAvatarPopover(e);
            });
        }
    });

    if (!SUPPORTS_POPOVER) {
        document.addEventListener('click', (e) => {
            const avatarWrap = document.getElementById('avatar-menu-wrap');
            const notifWrap = document.getElementById('notif-menu-wrap');
            if (avatarWrap && !avatarWrap.contains(e.target)) hidePopoverSafe(document.getElementById('avatar-popover'), document.getElementById('session-avatar'));
            if (notifWrap && !notifWrap.contains(e.target)) hidePopoverSafe(document.getElementById('notif-popover'), document.getElementById('notif-bell-btn'));
        });
    }

    if (!SUPPORTS_ANCHOR_AREA) {
        window.addEventListener('resize', () => {
            pairs.forEach(({ pop, trigger }) => {
                if (isPopoverOpenSafe(pop)) positionPopoverFallback(trigger, pop);
            });
        });
    }
}

function setNotifFilter(mode) {
    notifFilterMode = mode;
    syncTablistSelection(['notif-filter-all', 'notif-filter-unread'], `notif-filter-${mode}`);
    renderNotificationFeed();
}

function markNotificationRead(id) {
    const item = notificationFeed.find(n => n.id === id);
    if (item) {
        item.unread = false;
        renderNotificationFeed();
    }
}

function markAllNotificationsRead() {
    notificationFeed.forEach(n => { n.unread = false; });
    renderNotificationFeed();
}

function pushNotificationItem(message, isError = false) {
    notificationFeed.unshift({
        id: Date.now() + Math.random(),
        message,
        isError,
        timestamp: formatNotifTime(new Date()),
        unread: true
    });
    if (notificationFeed.length > 40) notificationFeed.pop();
    renderNotificationFeed();
}

function syncBellDot() {
    const bellDot = document.getElementById('bell-dot');
    const bellBtn = document.getElementById('notif-bell-btn');
    const unreadCount = notificationFeed.filter(n => n.unread).length;
    if (bellDot) bellDot.classList.toggle('hidden', unreadCount === 0);
    if (bellBtn) {
        bellBtn.setAttribute('aria-label', unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications');
    }
}

function renderNotificationFeed() {
    const listEl = document.getElementById('notif-feed-list');
    const unreadPill = document.getElementById('notif-unread-pill');
    if (!listEl) return;

    const unreadCount = notificationFeed.filter(n => n.unread).length;
    if (unreadPill) unreadPill.textContent = `${unreadCount} New`;
    syncBellDot();

    const visibleItems = notifFilterMode === 'unread'
        ? notificationFeed.filter(n => n.unread)
        : notificationFeed;

    if (!visibleItems.length) {
        listEl.innerHTML = `<li class="py-8 text-center text-xs text-slate-400">No ${notifFilterMode === 'unread' ? 'unread ' : ''}notifications yet.</li>`;
        return;
    }

    listEl.innerHTML = visibleItems.map(item => {
        const avColor = item.isError ? 'text-red-700' : 'text-brand-800';
        const icName = item.isError ? 'kpiAlert' : 'notifCheck';
        return `
            <li>
              <button type="button" onclick="markNotificationRead(${item.id})" class="notif-item ${item.unread ? 'unread' : ''}">
                  <span class="notif-av ${avColor}" aria-hidden="true">
                      <svg class="ic" data-ic="${icName}"></svg>
                  </span>
                  <span class="min-w-0 flex-1 space-y-1.5 block">
                      <span class="block text-xs ${item.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'} leading-relaxed">${escapeHtml(item.message)}</span>
                      <span class="block text-[11px] font-semibold ${item.unread ? 'text-brand-700' : 'text-slate-400'}">${escapeHtml(item.timestamp)}${item.unread ? ' • Unread' : ''}</span>
                  </span>
                  ${item.unread ? '<span aria-hidden="true" class="w-2.5 h-2.5 rounded-full bg-brand-600 mt-1.5 shrink-0"></span>' : ''}
              </button>
            </li>`;
    }).join('');
    paintIcons(listEl);
}

function updateAvatarPopoverInfo() {
    const meta = ROLE_META[currentRole] || ROLE_META["Hospital Administrator"];
    const initials = getRoleInitials(currentRole, 'HA');
    const badge = document.getElementById('avatar-pop-badge');
    const roleEl = document.getElementById('avatar-pop-role');
    const userEl = document.getElementById('avatar-pop-username');
    const descEl = document.getElementById('avatar-pop-desc');
    const modsEl = document.getElementById('avatar-pop-modules');

    if (badge) badge.textContent = initials;
    if (roleEl) roleEl.textContent = currentRole;
    if (userEl) userEl.textContent = currentUsername || 'admin.recto';
    if (descEl) descEl.textContent = meta.sub;
    if (modsEl) {
        modsEl.innerHTML = meta.views.map(v => `<span class="chip chip-green">${escapeHtml(VIEW_LABELS[v] || v)}</span>`).join('');
    }
}

function setGreeting() {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const meta = ROLE_META[currentRole] || ROLE_META["Hospital Administrator"];
    document.getElementById('header-greeting').textContent = `${part}, ${meta.short}`;
    document.getElementById('header-sub').textContent = meta.sub;
}

/* === EXISTING AUTHENTICATION & PERMISSION LOGIC (PRESERVED UNCHANGED) === */
function applyRoleNav() {
    const allowed = ROLE_META[currentRole].views;
    ALL_VIEWS.forEach(v => {
        const navBtn = document.getElementById(`nav-${v}`);
        if (!navBtn) return;
        const hide = !allowed.includes(v);
        navBtn.classList.toggle('hidden', hide);
        if (navBtn.parentElement && navBtn.parentElement.tagName === 'LI') {
            navBtn.parentElement.classList.toggle('hidden', hide);
        }
    });
    setGreeting();
    updateAvatarPopoverInfo();
}

function setDialogInlineError(elId, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (message) {
        el.textContent = message;
        el.classList.remove('hidden');
    } else {
        el.textContent = '';
        el.classList.add('hidden');
    }
}

function setAuthTransitionOverlay(visible, title, sub) {
    const overlay = document.getElementById('auth-transition-overlay');
    if (!overlay) return;
    const titleEl = document.getElementById('auth-transition-title');
    const subEl = document.getElementById('auth-transition-sub');
    if (titleEl && typeof title === 'string') titleEl.textContent = title;
    if (subEl && typeof sub === 'string') subEl.textContent = sub;
    overlay.setAttribute('aria-busy', visible ? 'true' : 'false');
    overlay.classList.toggle('hidden', !visible);
}

function resetLoginFormState({ clearUsername = true } = {}) {
    const formEl = document.getElementById('login-form');
    const userEl = document.getElementById('login-username');
    const roleEl = document.getElementById('login-role');
    const pwEl = document.getElementById('login-password');
    const pwBtn = document.getElementById('toggle-login-password');
    const pwIc = document.getElementById('toggle-login-password-ic');

    const preservedUser = !clearUsername && userEl ? userEl.value : '';
    const preservedRole = roleEl ? roleEl.value : '';

    if (formEl) formEl.reset();

    if (userEl) {
        userEl.value = clearUsername ? '' : preservedUser;
    }
    if (roleEl && preservedRole && ROLE_META[preservedRole]) {
        roleEl.value = preservedRole;
    }
    if (pwEl) {
        pwEl.value = '';
        pwEl.type = 'password';
    }
    if (pwBtn) {
        pwBtn.setAttribute('aria-pressed', 'false');
        pwBtn.setAttribute('aria-label', 'Show password');
    }
    if (pwIc) {
        pwIc.dataset.ic = 'eye';
        if (pwBtn) paintIcons(pwBtn);
    }
    setDialogInlineError('login-auth-error', '');
    [userEl, roleEl, pwEl].forEach(el => {
        if (!el) return;
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        if (typeof el.setCustomValidity === 'function') el.setCustomValidity('');
        const group = el.closest('.form-group');
        if (group) group.removeAttribute('data-invalid');
        syncFieldAria(el, false);
    });
}

function storeBrowserPasswordCredential(username, password, displayName) {
    if (!username || !password) return;
    try {
        if (typeof window.PasswordCredential === 'function' && navigator.credentials && typeof navigator.credentials.store === 'function') {
            const cred = new window.PasswordCredential({
                id: username,
                name: displayName || username,
                password
            });
            Promise.resolve(navigator.credentials.store(cred)).catch(() => {});
        }
    } catch {}
}

function syncBrowserAuthRoute(routeHash, { push = false } = {}) {
    const cleanHash = String(routeHash || 'dashboard').replace(/^#/, '');
    const targetUrl = `#${cleanHash}`;
    const state = { unicareAuth: !isAuthGateLocked(), view: cleanHash };
    try {
        if (push && typeof history.pushState === 'function') {
            history.pushState(state, '', targetUrl);
        } else if (typeof history.replaceState === 'function') {
            history.replaceState(state, '', targetUrl);
        }
    } catch {}
}

function appendAuditLog({ module = 'Operations', action = 'UPDATE', entityType = 'record', entityId = '—', summary = '', beforeData = null, afterData = null, remarks = '', signedBy = '' } = {}) {
    if (!Array.isArray(auditLogs)) return null;
    const actorUser = currentUsername || 'system';
    const actorRole = currentRole || 'Staff';
    const entry = {
        id: auditLogs.length ? Math.max(...auditLogs.map(x => Number(x.id) || 0)) + 1 : 1,
        at: formatSettlementDate(new Date()),
        actorUser,
        actorRole,
        module,
        action,
        entityType,
        entityId: String(entityId || '—'),
        summary: summary || `${action} on ${entityType} ${entityId}`,
        beforeData,
        afterData,
        remarks: String(remarks || '').trim(),
        signedBy: signedBy || `${actorUser} (${actorRole})`
    };
    auditLogs.unshift(entry);
    if (typeof renderAuditView === 'function') renderAuditView();
    return entry;
}

function refreshAllOperationalViews() {
    if (typeof renderPatients === 'function') renderPatients();
    if (typeof renderPatientSelects === 'function') renderPatientSelects();
    if (typeof renderDoctorSelects === 'function') renderDoctorSelects();
    if (typeof renderBeds === 'function') renderBeds();
    if (typeof renderClearances === 'function') renderClearances();
    if (typeof renderPharmacy === 'function') renderPharmacy();
    if (typeof renderBasket === 'function') renderBasket();
    if (typeof renderTriage === 'function') renderTriage();
    if (typeof renderBillingOptions === 'function') renderBillingOptions();
    if (typeof renderAuditView === 'function') renderAuditView();
    if (typeof updateDashboardMetrics === 'function') updateDashboardMetrics();
}

/* --- Accessible Searchable Combobox Progressive Wrapper --- */
const SEARCHABLE_COMBO_STATE = new Map();

function initSearchableCombo(selectId, opts = {}) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    let st = SEARCHABLE_COMBO_STATE.get(selectId);
    if (st && st.wrap && st.wrap.isConnected) {
        syncSearchableCombo(selectId);
        return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'uc-combo-wrap';
    wrap.dataset.comboFor = selectId;

    const inputRow = document.createElement('div');
    inputRow.className = 'uc-combo-input-row';

    const searchSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    searchSvg.setAttribute('class', 'ic uc-combo-search-ic');
    searchSvg.setAttribute('data-ic', 'search');
    searchSvg.setAttribute('aria-hidden', 'true');

    const input = document.createElement('input');
    input.type = 'text';
    input.id = `${selectId}-combo-input`;
    input.className = 'field uc-combo-input';
    if (sel.classList.contains('field-sm')) input.classList.add('field-sm');
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = opts.placeholder || sel.dataset.placeholder || 'Type to search or choose...';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', `${selectId}-combo-menu`);
    if (sel.getAttribute('aria-label')) input.setAttribute('aria-label', sel.getAttribute('aria-label'));
    const labelEl = document.querySelector(`label[for="${CSS.escape(selectId)}"]`);
    if (labelEl) {
        if (!labelEl.id) labelEl.id = `${selectId}-lbl`;
        input.setAttribute('aria-labelledby', labelEl.id);
    }

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'uc-combo-clear hidden';
    clearBtn.setAttribute('aria-label', 'Clear search filter');
    clearBtn.textContent = '×';

    const menu = document.createElement('div');
    menu.id = `${selectId}-combo-menu`;
    menu.className = 'uc-combo-menu uc-scroll hidden';
    menu.setAttribute('role', 'listbox');

    inputRow.append(searchSvg, input, clearBtn);
    wrap.append(inputRow, menu);
    sel.parentNode.insertBefore(wrap, sel);

    sel.classList.add('visually-hidden');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');

    st = {
        selectId,
        sel,
        wrap,
        input,
        clearBtn,
        menu,
        isOpen: false,
        filtering: false,
        highlightIdx: -1,
        emptyText: opts.emptyText || 'No matching records found.'
    };
    SEARCHABLE_COMBO_STATE.set(selectId, st);
    paintIcons(wrap);

    const renderMenu = (filterQuery = '') => {
        const q = String(filterQuery || '').trim().toLowerCase();
        const optsList = Array.from(sel.options).map((opt, idx) => ({
            value: opt.value,
            text: opt.textContent || '',
            disabled: opt.disabled,
            sub: opt.dataset.sub || '',
            badge: opt.dataset.badge || '',
            selected: opt.value === sel.value,
            idx
        })).filter(o => {
            if (!q) return true;
            return o.text.toLowerCase().includes(q) || o.sub.toLowerCase().includes(q) || o.badge.toLowerCase().includes(q) || o.value.toLowerCase().includes(q);
        });

        menu.innerHTML = '';
        if (!optsList.length) {
            const empty = document.createElement('div');
            empty.className = 'uc-combo-empty';
            empty.textContent = st.emptyText;
            menu.appendChild(empty);
            st.highlightIdx = -1;
            return;
        }

        const enabledIndices = [];
        optsList.forEach((o, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `uc-combo-option${o.selected ? ' is-selected' : ''}`;
            btn.setAttribute('role', 'option');
            btn.setAttribute('aria-selected', o.selected ? 'true' : 'false');
            btn.dataset.value = o.value;
            if (o.disabled) btn.disabled = true;
            else enabledIndices.push(i);

            const badgeHtml = o.badge ? `<span class="chip ${o.disabled ? 'chip-red' : 'chip-green'} shrink-0">${escapeHtml(o.badge)}</span>` : '';
            const subHtml = o.sub ? `<span class="uc-combo-opt-meta font-data">${escapeHtml(o.sub)}</span>` : '';
            btn.innerHTML = `<span class="uc-combo-opt-head"><span class="truncate">${escapeHtml(o.text)}</span>${badgeHtml}</span>${subHtml}`;
            btn.addEventListener('mousedown', (ev) => ev.preventDefault());
            btn.addEventListener('click', () => {
                if (o.disabled) return;
                sel.value = o.value;
                st.filtering = false;
                input.value = o.text;
                closeMenu();
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            });
            menu.appendChild(btn);
        });
        st.highlightIdx = enabledIndices.length ? enabledIndices[0] : -1;
        syncHighlight();
    };

    const syncHighlight = () => {
        const items = Array.from(menu.querySelectorAll('.uc-combo-option'));
        items.forEach((el, i) => {
            el.classList.toggle('is-highlighted', i === st.highlightIdx);
            if (i === st.highlightIdx) {
                try { el.scrollIntoView({ block: 'nearest' }); } catch {}
            }
        });
    };

    const openMenu = (showAll = false) => {
        st.isOpen = true;
        menu.classList.remove('hidden');
        input.setAttribute('aria-expanded', 'true');
        renderMenu(showAll ? '' : (st.filtering ? input.value : ''));
    };

    const closeMenu = () => {
        st.isOpen = false;
        menu.classList.add('hidden');
        input.setAttribute('aria-expanded', 'false');
        st.filtering = false;
        syncSearchableCombo(selectId);
    };

    input.addEventListener('focus', () => {
        input.select();
        openMenu(true);
    });
    input.addEventListener('click', () => {
        if (!st.isOpen) openMenu(true);
    });
    input.addEventListener('input', () => {
        st.filtering = true;
        clearBtn.classList.toggle('hidden', !input.value);
        openMenu(false);
    });
    clearBtn.addEventListener('click', () => {
        input.value = '';
        st.filtering = true;
        clearBtn.classList.add('hidden');
        input.focus();
        openMenu(true);
    });
    input.addEventListener('keydown', (e) => {
        const items = Array.from(menu.querySelectorAll('.uc-combo-option:not(:disabled)'));
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!st.isOpen) openMenu(true);
            const all = Array.from(menu.querySelectorAll('.uc-combo-option'));
            let next = st.highlightIdx;
            for (let step = 0; step < all.length; step++) {
                next = (next + 1) % all.length;
                if (!all[next].disabled) { st.highlightIdx = next; break; }
            }
            syncHighlight();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!st.isOpen) openMenu(true);
            const all = Array.from(menu.querySelectorAll('.uc-combo-option'));
            let prev = st.highlightIdx < 0 ? 0 : st.highlightIdx;
            for (let step = 0; step < all.length; step++) {
                prev = (prev - 1 + all.length) % all.length;
                if (!all[prev].disabled) { st.highlightIdx = prev; break; }
            }
            syncHighlight();
        } else if (e.key === 'Enter' && st.isOpen) {
            e.preventDefault();
            const all = Array.from(menu.querySelectorAll('.uc-combo-option'));
            const targetBtn = (st.highlightIdx >= 0 && all[st.highlightIdx] && !all[st.highlightIdx].disabled)
                ? all[st.highlightIdx]
                : items[0];
            if (targetBtn) targetBtn.click();
        } else if (e.key === 'Escape' && st.isOpen) {
            e.preventDefault();
            e.stopPropagation();
            closeMenu();
        }
    });
    input.addEventListener('blur', () => {
        setTimeout(() => {
            if (!wrap.contains(document.activeElement)) closeMenu();
        }, 120);
    });

    syncSearchableCombo(selectId);
}

function syncSearchableCombo(selectId) {
    const st = SEARCHABLE_COMBO_STATE.get(selectId);
    if (!st || !st.sel) return;
    const selOpt = st.sel.selectedOptions && st.sel.selectedOptions[0];
    if (!st.filtering) {
        st.input.value = selOpt ? selOpt.textContent : '';
    }
    st.clearBtn.classList.toggle('hidden', !st.input.value);
    const isErr = st.sel.classList.contains('user-invalid-fallback') || st.sel.getAttribute('aria-invalid') === 'true';
    st.input.classList.toggle('user-invalid-fallback', isErr);
}

function toggleLoginRecoveryPanel(showRecovery) {
    const primary = document.getElementById('login-primary-panel');
    const recovery = document.getElementById('forgot-password-panel');
    const titleEl = document.getElementById('login-dialog-title');
    setDialogInlineError('login-auth-error', '');
    setDialogInlineError('forgot-recovery-error', '');
    const statusEl = document.getElementById('forgot-recovery-status');
    if (statusEl && !showRecovery) {
        statusEl.classList.add('hidden');
        statusEl.innerHTML = '';
    }
    if (primary) primary.classList.toggle('hidden', Boolean(showRecovery));
    if (recovery) recovery.classList.toggle('hidden', !showRecovery);
    if (titleEl) titleEl.textContent = showRecovery ? 'Staff Password Recovery' : 'Staff Sign In to UNICARE';
    if (showRecovery) {
        const loginUser = document.getElementById('login-username')?.value.trim();
        const fUser = document.getElementById('forgot-username');
        const fRole = document.getElementById('forgot-role');
        if (fUser) {
            if (loginUser) fUser.value = loginUser;
            requestAnimationFrame(() => fUser.focus());
        }
        if (fRole && document.getElementById('login-role')?.value) {
            fRole.value = document.getElementById('login-role').value;
        }
    } else {
        requestAnimationFrame(() => document.getElementById('login-username')?.focus());
    }
}

async function handleForgotPasswordSubmit(e) {
    e.preventDefault();
    setDialogInlineError('forgot-recovery-error', '');
    if (!validateFormControls(e.target)) return;

    const uname = (document.getElementById('forgot-username').value || '').trim();
    const role = document.getElementById('forgot-role').value;
    const note = (document.getElementById('forgot-note').value || '').trim();

    let ticketCode = '';
    if (isSupabaseLive()) {
        const submitBtn = e.target.querySelector('button[type="submit"]');
        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.setAttribute('aria-busy', 'true');
            }
            const res = await window.UnicareBackend.submitPasswordResetRequest({
                username: uname,
                requestedRole: role,
                contactNote: note || 'Terminal verification requested at workstation.'
            });
            ticketCode = res.ticket_code || `PWR-${new Date().getFullYear()}-${String(res.id || 1).padStart(3, '0')}`;
        } catch (err) {
            const msg = err.message || 'Unable to submit password recovery ticket.';
            setDialogInlineError('forgot-recovery-error', msg);
            showAlert(`Recovery Request Error: ${msg}`, true);
            return;
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.removeAttribute('aria-busy');
            }
        }
    } else {
        const ticketNum = nextResetReqId++;
        ticketCode = `PWR-2026-${String(ticketNum).padStart(3, '0')}`;
        const reqObj = {
            id: ticketNum,
            ticketCode,
            username: uname,
            requestedRole: role,
            contactNote: note || 'Terminal verification requested at workstation.',
            status: 'Pending',
            requestedAt: formatSettlementDate(new Date()),
            resolvedBy: null,
            resolutionRemarks: '',
            resolvedAt: null
        };
        if (Array.isArray(passwordResetRequests)) {
            passwordResetRequests.unshift(reqObj);
        }
        appendAuditLog({
            module: 'Security',
            action: 'REQUEST_PASSWORD_RESET',
            entityType: 'staff_profile',
            entityId: uname,
            summary: `Submitted password recovery ticket ${ticketCode} for ${uname} (${role}).`,
            remarks: reqObj.contactNote,
            signedBy: `${uname} (Self-Service Request)`
        });
    }
    pushNotificationItem(`Security Ticket ${ticketCode}: ${uname} (${role}) requested an Admin-verified password reset.`, false);

    const statusEl = document.getElementById('forgot-recovery-status');
    if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.innerHTML = `
            <p class="font-bold text-brand-900">Recovery Ticket Logged: <span class="font-data">${escapeHtml(ticketCode)}</span></p>
            <p class="mt-1 text-xs text-slate-700">Under <b>RA 10173 / NPC Circular No. 2023-06</b>, shared hospital terminals cannot overwrite staff passwords without Administrator verification. Present ticket <b>${escapeHtml(ticketCode)}</b> to the <b>Hospital Administrator</b> (visible in Audit Logs &amp; Security) to complete your reset.</p>`;
    }
    e.target.reset();
    showAlert(`Password Recovery Ticket ${ticketCode} logged for Administrator review.`);
}

function openLoginScreen() {
    closeHeaderPopovers();
    toggleSidebar(false, { restoreFocus: false });
    toggleLoginRecoveryPanel(false);
    sessionHistoryOverride = false;
    renderSettlementHistory();
    setDialogInlineError('login-auth-error', '');
    syncAuthGateState(true);
    document.title = 'Sign In | UNICARE — Recto Medical';
    syncBrowserAuthRoute('login', { push: false });
    const dlg = document.getElementById('login-screen');
    const roleSel = document.getElementById('login-role');
    if (roleSel && ROLE_META[currentRole]) roleSel.value = currentRole;
    openNativeDialog(dlg);
    const userEl = document.getElementById('login-username');
    if (userEl) {
        requestAnimationFrame(() => {
            try { userEl.focus({ preventScroll: true }); } catch {}
        });
    }
}

async function handleStaffLogout() {
    if (isLoggingOut) return;
    isLoggingOut = true;
    try {
        closeHeaderPopovers();
        toggleSidebar(false, { restoreFocus: false });
        hideAlert(false, true);
        document.querySelectorAll('dialog.uc-dialog[open]').forEach(d => {
            d.removeAttribute('data-closing');
            try { d.close(); } catch { d.removeAttribute('open'); }
        });

        isLiveSessionAuthenticated = false;
        syncAuthGateState(true);
        setAuthTransitionOverlay(true, 'Signing out of UNICARE…', 'Clearing your session securely');

        const minTransition = new Promise(resolve => setTimeout(resolve, 550));
        const cleanupPromise = (async () => {
            if (isSupabaseLive()) {
                if (sessionHistoryOverride) {
                    await window.UnicareBackend.revokeHistoryOverride().catch(() => {});
                }
                await window.UnicareBackend.signOut().catch(() => {});
            }
            sessionHistoryOverride = false;
            currentUsername = '';
            renderSettlementHistory();
            resetLoginFormState({ clearUsername: true });
        })();

        await Promise.all([minTransition, cleanupPromise]);
        openLoginScreen();
        setAuthTransitionOverlay(false);
    } finally {
        setAuthTransitionOverlay(false);
        isLoggingOut = false;
    }
}

async function handleStaffLogin(e) {
    e.preventDefault();
    setDialogInlineError('login-auth-error', '');
    if (!validateFormControls(e.target)) return;
    const role = document.getElementById('login-role').value;
    const uname = (document.getElementById('login-username').value || '').trim();
    const pw = document.getElementById('login-password').value || '';
    if (!uname || !pw) {
        setDialogInlineError('login-auth-error', 'Enter both your assigned staff username and password.');
        return;
    }
    const roleRoutes = {
        "Hospital Administrator": "dashboard",
        "Front Desk & Admissions Staff": "inpatient",
        "Attending Physician / Clinical": "clearances",
        "Hospital Pharmacist": "pharmacy",
        "Billing & Discharge Officer": "billing"
    };

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('login-submit-btn');
        if (submitBtn && submitBtn.disabled) return;
        const originalLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.setAttribute('aria-busy', 'true');
            submitBtn.textContent = 'Signing in…';
        }
        try {
            const profile = await window.UnicareBackend.signIn(uname, pw, role);
            currentUsername = profile.username || uname;
            currentRole = profile.role || role;
            const submittedUser = currentUsername;
            const submittedPass = pw;
            const submittedRole = currentRole;
            const targetRoute = roleRoutes[currentRole] || "dashboard";

            const initials = getRoleInitials(currentRole, 'ST');
            document.getElementById('session-role-label').textContent = currentRole;
            document.getElementById('session-avatar').textContent = initials;
            setDialogInlineError('login-auth-error', '');
            await refreshFromSupabase();
            await window.UnicareBackend.subscribeRealtime(() => { refreshFromSupabase().catch(() => {}); });

            storeBrowserPasswordCredential(submittedUser, submittedPass, submittedRole);
            isLiveSessionAuthenticated = true;
            syncAuthGateState(false);
            applyRoleNav();
            switchView(targetRoute, { animate: false, focusHeading: true, syncRoute: false });
            await closeTopLayer(document.getElementById('login-screen'));
            syncBrowserAuthRoute(targetRoute, { push: true });
            setTimeout(() => {
                if (!isAuthGateLocked()) resetLoginFormState({ clearUsername: true });
            }, 150);
            showAlert(`Supabase Session Authenticated: Logged in as ${currentRole} (${currentUsername}).`);
        } catch (err) {
            const errMsg = `Authentication Failed: ${err.message || 'Unable to sign in.'}`;
            setDialogInlineError('login-auth-error', errMsg);
            showAlert(errMsg, true);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.removeAttribute('aria-busy');
                submitBtn.textContent = originalLabel || 'Sign In to UNICARE';
            }
        }
        return;
    }

    const submittedUser = uname;
    const submittedPass = pw;
    const submittedRole = role;
    const targetRoute = roleRoutes[role] || "dashboard";

    storeBrowserPasswordCredential(submittedUser, submittedPass, submittedRole);
    currentUsername = uname;
    currentRole = role;
    sessionHistoryOverride = false;
    isAuthLocked = false;
    syncAuthGateState(false);

    const initials = getRoleInitials(role, 'ST');
    document.getElementById('session-role-label').textContent = role;
    document.getElementById('session-avatar').textContent = initials;
    await closeTopLayer(document.getElementById('login-screen'));

    applyRoleNav();
    renderSettlementHistory();
    switchView(targetRoute, { focusHeading: true, syncRoute: false });
    syncBrowserAuthRoute(targetRoute, { push: true });
    setTimeout(() => {
        if (!isAuthGateLocked()) resetLoginFormState({ clearUsername: true });
    }, 150);
    showAlert(`Session Authenticated: Logged in as ${role} (${uname}).`);
}

function switchView(viewId, options = {}) {
    if (!ROLE_META[currentRole].views.includes(viewId)) {
        showAlert('Access restricted: your role cannot open this module.', true);
        return;
    }
    const { animate = true, focusHeading = true, syncRoute = true } = options;
    activeViewId = viewId;
    toggleSidebar(false, { restoreFocus: false });
    closeHeaderPopovers();

    const applyDomSwitch = () => {
        document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.nav-btn').forEach(el => {
            el.classList.remove('nav-active');
            el.removeAttribute('aria-current');
        });
        const targetSection = document.getElementById(`view-${viewId}`);
        const targetNav = document.getElementById(`nav-${viewId}`);
        if (targetSection) targetSection.classList.add('active');
        if (targetNav) {
            targetNav.classList.add('nav-active');
            targetNav.setAttribute('aria-current', 'page');
        }
        document.title = `${VIEW_LABELS[viewId] || 'Operations'} | UNICARE — Recto Medical`;
        if (syncRoute && !isAuthGateLocked()) {
            syncBrowserAuthRoute(viewId, { push: false });
        }
        const mainScroll = document.getElementById('main-scroll');
        if (mainScroll) mainScroll.scrollTop = 0;
        positionDashboardMascot();
    };

    const routeFocus = () => {
        positionDashboardMascot();
        if (focusHeading) {
            const heading = document.getElementById(`view-${viewId}-heading`);
            if (heading) heading.focus({ preventScroll: true });
        }
    };

    if (animate && typeof document.startViewTransition === 'function') {
        try {
            const transition = document.startViewTransition(() => applyDomSwitch());
            if (transition.ready && typeof transition.ready.catch === 'function') {
                transition.ready.catch(() => {});
            }
            transition.finished.catch(() => {}).finally(routeFocus);
            return;
        } catch {
            // Fall back to direct DOM update if transition is interrupted
        }
    }

    applyDomSwitch();
    routeFocus();
}

/* --- Accessible Toast Notification (ariaNotify + Top-Layer Manual Popover) --- */
function announceStatusMessage(message, isError = false) {
    if (typeof document.ariaNotify === 'function') {
        try {
            document.ariaNotify(message, { priority: isError ? 'high' : 'normal' });
            return;
        } catch {}
    }
    const liveEl = document.getElementById(isError ? 'sr-alert-fallback' : 'sr-status-fallback');
    if (!liveEl) return;
    liveEl.textContent = '';
    requestAnimationFrame(() => { liveEl.textContent = message; });
}

function scheduleAlertAutoDismiss() {
    if (alertTimeoutId) {
        clearTimeout(alertTimeoutId);
        alertTimeoutId = null;
    }
    if (alertPaused) return;
    alertTimeoutId = setTimeout(() => {
        const banner = document.getElementById('alert-banner');
        if (banner && banner.contains(document.activeElement)) {
            alertPaused = true;
            return;
        }
        hideAlert(false);
    }, alertAutoDismissMs);
}

function showAlert(message, isError = false, skipLog = false) {
    const banner = document.getElementById('alert-banner');
    const msgSpan = document.getElementById('alert-message');
    const iconWrap = document.getElementById('alert-icon-wrap');

    if (!skipLog) {
        pushNotificationItem(message, isError);
    }

    announceStatusMessage(message, isError);
    if (window.UNICARE_SFX) {
        window.UNICARE_SFX.play(isError ? 'guardrail-soft' : 'confirm-chime', {
            reason: isError ? 'alert-error' : 'alert-confirm',
            delaySec: window.UNICARE_SFX.getClickFollowDelay()
        });
    }

    // Do not display background toasts while an active (non-closing) modal dialog blocks the page
    const activeModal = document.querySelector('dialog:modal:not([data-closing])');
    if (activeModal || !banner || !msgSpan) return;

    if (document.activeElement && !banner.contains(document.activeElement)) {
        toastPreviousFocus = document.activeElement;
    }

    banner.className = isError
        ? 'bg-red-50 text-red-700 border border-red-200 text-xs sm:text-sm font-semibold'
        : 'bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs sm:text-sm font-semibold';

    if (iconWrap) {
        iconWrap.className = isError
            ? 'w-7 h-7 rounded-full bg-red-500 text-white grid place-items-center shrink-0'
            : 'w-7 h-7 rounded-full bg-brand-800 text-white grid place-items-center shrink-0';
        iconWrap.innerHTML = `<svg class="ic" data-ic="bell" style="width:15px;height:15px"></svg>`;
        paintIcons(iconWrap);
    }

    msgSpan.textContent = message;
    alertAutoDismissMs = isError ? 6000 : 4500;
    alertPaused = false;

    if (SUPPORTS_POPOVER) {
        try {
            if (banner.matches(':popover-open')) banner.hidePopover();
            banner.showPopover();
        } catch {
            banner.classList.add('toast-visible');
        }
    } else {
        banner.classList.remove('toast-visible');
        void banner.offsetWidth;
        banner.classList.add('toast-visible');
    }

    scheduleAlertAutoDismiss();
}

function hideAlert(restoreFocus = false, instant = false) {
    if (alertTimeoutId) {
        clearTimeout(alertTimeoutId);
        alertTimeoutId = null;
    }
    alertPaused = false;
    const banner = document.getElementById('alert-banner');
    if (!banner) return;
    const wasFocusedInside = banner.contains(document.activeElement);
    if (instant) {
        banner.style.transition = 'none';
    }
    if (SUPPORTS_POPOVER) {
        try {
            if (banner.matches(':popover-open')) banner.hidePopover();
        } catch {}
    }
    banner.classList.remove('toast-visible');
    if (instant) {
        void banner.offsetWidth;
        banner.style.transition = '';
    }

    if (restoreFocus && wasFocusedInside && toastPreviousFocus && toastPreviousFocus.isConnected) {
        try { toastPreviousFocus.focus(); } catch {}
    }
}

function showNotifications() {
    toggleNotifPopover();
}
