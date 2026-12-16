/* DARTS PRO v2 — Noyau partagé : espace de noms, bus d'événements, réglages, utilitaires.
   Propriétaire : producteur. Voir ARCHITECTURE.md. */
(function () {
    'use strict';
    const DP = window.DP = window.DP || {};

    /* ---------- Bus d'événements ---------- */
    const listeners = new Map();
    DP.bus = {
        on(evt, fn) {
            if (!listeners.has(evt)) listeners.set(evt, new Set());
            listeners.get(evt).add(fn);
            return () => listeners.get(evt) && listeners.get(evt).delete(fn);
        },
        once(evt, fn) {
            const off = DP.bus.on(evt, (p) => { off(); fn(p); });
            return off;
        },
        emit(evt, payload) {
            const set = listeners.get(evt);
            if (!set) return;
            [...set].forEach((fn) => {
                try { fn(payload); } catch (err) { console.warn(`[bus] ${evt}`, err); }
            });
        }
    };

    /* ---------- Réglages persistés ---------- */
    const SETTINGS_KEY = 'dp2.settings';
    const DEFAULTS = {
        sound: true,
        crowd: true,
        commentary: true,
        theme: 'pro',
        aimAssist: 'normal',
        playerName: 'Joueur 1'
    };
    let settings = { ...DEFAULTS };
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) settings = { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (err) { /* localStorage indisponible : on garde les valeurs par défaut */ }

    DP.Settings = {
        get(key) { return settings[key]; },
        all() { return { ...settings }; },
        set(key, value) {
            settings[key] = value;
            try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (err) { /* ignore */ }
            DP.bus.emit('settings:changed', { key, value });
        }
    };

    /* ---------- Utilitaires ---------- */
    DP.util = {
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
        lerp: (a, b, t) => a + (b - a) * t,
        rand: (a, b) => a + Math.random() * (b - a),
        pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
        /* Gaussienne standard (Box-Muller) */
        gauss() {
            let u = 0, v = 0;
            while (u === 0) u = Math.random();
            while (v === 0) v = Math.random();
            return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
        },
        escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }
    };
})();
