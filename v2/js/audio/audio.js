/* DARTS PRO v2 — Moteur audio procédural (Web Audio + synthèse vocale).
   Propriétaire : équipe Son. Voir ARCHITECTURE.md.

   Piloté uniquement par le bus d'événements : personne ne l'appelle à part
   `DP.Audio.init()` au premier geste utilisateur (main.js).
   Aucun fichier son, aucun réseau : tout est synthétisé, les tampons lourds
   (bruit rose, réverbe de salle, applaudissements, battement de cœur) sont
   générés une seule fois puis réutilisés.

   Graphe :
     sfx ──────┐
     music ────┤
     crowdIn ─ duck ─┤──> compresseur ─> adoucisseur (high-shelf) ─> master ─> sortie
     reverb ───┘
     ambiance ─> crowdIn (la foule coupée = ambiance coupée)
     voiceIn ─┬─ voiceDry ───────────────────────────────┐
              ├─ pré-délai ─ réverbe « grande salle » ─ voiceWet ─┤──> compresseur
              └─ écho de sono (slap) ────────────────────┘
     voiceRaw (réécoute brute du studio) ──> compresseur

   Voix de l'arbitre : les phrases enregistrées par le joueur (DP.VoicePack, js/audio/voice-pack.js)
   passent par voiceIn ; sinon repli sur la synthèse vocale du navigateur.
*/
(function (DP) {
    'use strict';
    if (!DP || !DP.bus) return;

    const bus = DP.bus;
    const AC = window.AudioContext || window.webkitAudioContext;
    const MASTER_LEVEL = 0.85;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const rand = (a, b) => a + Math.random() * (b - a);
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const nowMs = () => (window.performance && performance.now ? performance.now() : Date.now());

    function setting(key, fallback) {
        try {
            const v = DP.Settings && DP.Settings.get(key);
            return v === undefined || v === null ? fallback : v;
        } catch (e) { return fallback; }
    }

    /* ------------------------------------------------------------------ */
    /* État                                                                */
    /* ------------------------------------------------------------------ */
    const state = {
        enabled: setting('sound', true) !== false,
        crowd: setting('crowd', true) !== false,
        commentary: setting('commentary', true) !== false,
        screen: null,
        inMatch: false,
        mode: null,
        playerIndex: 0,
        aiTurn: false,
        matchDart: false,
        legDart: false,
        visitCheckout: false,
        lastReleaseAt: -1e9,
        nineAnnounced: false,
        matchCalled: false,
        required: {},
        lastReact: { pos: { level: 0, t: -1e9 }, neg: { level: 0, t: -1e9 } },
        lastFx: {}
    };

    let ctx = null;
    const N = {};   // nœuds persistants
    const B = {};   // tampons pré-générés

    const T = () => (ctx ? ctx.currentTime : 0);
    const can = () => !!(ctx && state.enabled && ctx.state !== 'closed');
    const canCrowd = () => can() && state.crowd && N.crowdIn;

    function resumeIfNeeded() {
        if (!ctx || !state.enabled) return;
        if (ctx.state === 'suspended') {
            try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
        }
    }

    /* Anti-doublon : un même effet ne rejoue pas dans la fenêtre donnée. */
    function once(key, ms) {
        const t = nowMs();
        if (state.lastFx[key] && t - state.lastFx[key] < ms) return false;
        state.lastFx[key] = t;
        return true;
    }

    /* ------------------------------------------------------------------ */
    /* Génération des tampons                                              */
    /* ------------------------------------------------------------------ */
    function normalizeRms(data, target) {
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length) || 1;
        const k = target / rms;
        for (let i = 0; i < data.length; i++) data[i] *= k;
    }

    function normalizePeak(channels, target) {
        let peak = 0;
        channels.forEach((d) => { for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); });
        if (!peak) return;
        const k = target / peak;
        channels.forEach((d) => { for (let i = 0; i < d.length; i++) d[i] *= k; });
    }

    function makePink(sec) {
        const sr = ctx.sampleRate, len = Math.floor(sr * sec);
        const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
            b6 = w * 0.115926;
        }
        // Fondu aux bords pour une boucle sans clic
        const f = Math.floor(sr * 0.01);
        for (let i = 0; i < f; i++) { d[i] *= i / f; d[len - 1 - i] *= i / f; }
        normalizeRms(d, 0.2);
        return buf;
    }

    function makeWhite(sec) {
        const sr = ctx.sampleRate, len = Math.floor(sr * sec);
        const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        normalizeRms(d, 0.3);
        return buf;
    }

    /* Réponse impulsionnelle d'une salle : queue qui s'assombrit avec le temps. */
    function makeRoomIR(sec) {
        const sr = ctx.sampleRate, len = Math.floor(sr * sec);
        const buf = ctx.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
            const d = buf.getChannelData(c);
            let y = 0;
            for (let i = 0; i < len; i++) {
                const p = i / len;
                const a = 0.55 - 0.42 * p;               // filtre passe-bas qui se ferme
                y += a * ((Math.random() * 2 - 1) - y);
                d[i] = y * Math.pow(1 - p, 2.6);
            }
            // Quelques réflexions précoces
            [0.011, 0.019, 0.027, 0.041].forEach((s, k) => {
                const idx = Math.floor(sr * (s + c * 0.002));
                if (idx < len) d[idx] += 0.5 / (k + 1);
            });
        }
        normalizePeak([buf.getChannelData(0), buf.getChannelData(1)], 0.6);
        return buf;
    }

    /* Grande salle (arène) pour la voix de l'arbitre : ~2,4 s, réflexions précoces éparses, queue sombre. */
    function makeHallIR(sec) {
        const sr = ctx.sampleRate, len = Math.floor(sr * sec);
        const buf = ctx.createBuffer(2, len, sr);
        const rt = sec * 0.9;
        for (let c = 0; c < 2; c++) {
            const d = buf.getChannelData(c);
            let y = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr, p = i / len;
                const a = 0.5 - 0.4 * p;
                y += a * ((Math.random() * 2 - 1) - y);
                const fadeIn = Math.min(1, t / 0.012);
                d[i] = y * fadeIn * Math.exp(-6.9 * t / rt);
            }
            [0.017, 0.029, 0.043, 0.061, 0.083, 0.112].forEach((s, k) => {
                const idx = Math.floor(sr * (s + (c ? 0.0031 : 0) * (k + 1)));
                if (idx < len) d[idx] += (k % 2 ? -0.42 : 0.42) / (1 + k * 0.6);
            });
        }
        normalizePeak([buf.getChannelData(0), buf.getChannelData(1)], 0.55);
        return buf;
    }

    /* Coefficients biquad passe-bande (RBJ) pour le rendu hors-ligne. */
    function bandpassCoefs(fc, q, sr) {
        const w0 = 2 * Math.PI * fc / sr, alpha = Math.sin(w0) / (2 * q), a0 = 1 + alpha;
        return { b0: alpha / a0, b2: -alpha / a0, a1: -2 * Math.cos(w0) / a0, a2: (1 - alpha) / a0 };
    }

    /* Applaudissements : des centaines de claquements filtrés, stéréo, rendus une fois. */
    function makeApplause(sec) {
        const sr = ctx.sampleRate, len = Math.floor(sr * sec);
        const buf = ctx.createBuffer(2, len, sr);
        const L = buf.getChannelData(0), R = buf.getChannelData(1);
        const clapLen = Math.floor(sr * 0.032), att = Math.floor(sr * 0.0012), tau = sr * 0.0065;
        const count = Math.floor(sec * 95);
        const margin = Math.floor(sr * 0.03);
        for (let k = 0; k < count; k++) {
            const start = margin + Math.floor(Math.random() * (len - clapLen - 2 * margin));
            const c = bandpassCoefs(rand(750, 2100), rand(1.1, 2.2), sr);
            const amp = rand(0.25, 1);
            const th = Math.random() * Math.PI / 2;
            const gl = Math.cos(th) * amp, gr = Math.sin(th) * amp;
            let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            for (let n = 0; n < clapLen; n++) {
                const env = n < att ? n / att : Math.exp(-(n - att) / tau);
                const x = (Math.random() * 2 - 1) * env;
                const y = c.b0 * x + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
                L[start + n] += y * gl;
                R[start + n] += y * gr;
            }
        }
        // Lit diffus de claquements lointains + adoucissement des aigus
        const bed = bandpassCoefs(1100, 0.7, sr);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0, lpL = 0, lpR = 0;
        for (let i = 0; i < len; i++) {
            const x = Math.random() * 2 - 1;
            const y = bed.b0 * x + bed.b2 * x2 - bed.a1 * y1 - bed.a2 * y2;
            x2 = x1; x1 = x; y2 = y1; y1 = y;
            const edge = Math.min(1, i / margin, (len - 1 - i) / margin);
            L[i] = (L[i] + y * 0.12) * edge;
            R[i] = (R[i] + y * 0.12) * edge;
            lpL += 0.55 * (L[i] - lpL); L[i] = lpL;
            lpR += 0.55 * (R[i] - lpR); R[i] = lpR;
        }
        normalizePeak([L, R], 0.8);
        return buf;
    }

    /* Battement de cœur « poum-poum » : fondamentale grave + harmonique audible sur haut-parleurs de portable. */
    function makeHeart() {
        const sr = ctx.sampleRate, len = Math.floor(sr * 0.6);
        const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
        const beat = (t0, amp, fBase) => {
            let ph = 0;
            for (let i = Math.floor(t0 * sr); i < len; i++) {
                const t = i / sr - t0;
                if (t > 0.25) break;
                const f = fBase + 28 * Math.exp(-t / 0.04);
                ph += 2 * Math.PI * f / sr;
                const env = Math.min(1, t / 0.005) * Math.exp(-t / 0.055);
                d[i] += amp * env * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
            }
        };
        beat(0, 1, 42);
        beat(0.2, 0.7, 47);
        normalizePeak([d], 0.9);
        return buf;
    }

    /* ------------------------------------------------------------------ */
    /* Graphe et helpers                                                   */
    /* ------------------------------------------------------------------ */
    function gainNode(v, dest) {
        const g = ctx.createGain();
        g.gain.value = v;
        if (dest) g.connect(dest);
        return g;
    }

    function filter(type, freq, q, dest) {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        if (q !== undefined) f.Q.value = q;
        if (dest) f.connect(dest);
        return f;
    }

    /* Enveloppe attaque/déclin exponentielle sur un AudioParam de gain. */
    function env(param, t, attack, peak, decay, hold) {
        const p = Math.max(0.0002, peak);
        param.setValueAtTime(0.0001, t);
        param.exponentialRampToValueAtTime(p, t + Math.max(0.001, attack));
        if (hold) param.setValueAtTime(p, t + attack + hold);
        param.exponentialRampToValueAtTime(0.0001, t + attack + (hold || 0) + Math.max(0.01, decay));
    }

    /* Déconnecte la chaîne quand la source s'arrête (libère la mémoire). */
    function cleanup(src, ...nodes) {
        src.onended = () => {
            try { src.disconnect(); } catch (e) { /* ignore */ }
            nodes.forEach((n) => { try { n.disconnect(); } catch (e) { /* ignore */ } });
        };
    }

    function send(node, amount) {
        if (!N.reverb || amount <= 0) return;
        const s = gainNode(amount, N.reverb);
        node.connect(s);
        return s;
    }

    function panTo(x, dest) {
        if (!ctx.createStereoPanner || typeof x !== 'number' || !isFinite(x)) return dest;
        const p = ctx.createStereoPanner();
        p.pan.value = clamp(x * 0.45, -0.6, 0.6);
        p.connect(dest);
        return p;
    }

    function noise(buffer, t, dur, dest, rate) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        if (rate) src.playbackRate.value = rate;
        src.connect(dest);
        const maxOff = Math.max(0, buffer.duration - dur - 0.05);
        src.start(t, Math.random() * maxOff, dur + 0.02);
        return src;
    }

    function tone(type, f0, f1, t, dur, peak, attack, dest) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        const g = gainNode(0.0001, dest);
        env(g.gain, t, attack || 0.002, peak, dur);
        o.connect(g);
        o.start(t);
        o.stop(t + (attack || 0.002) + dur + 0.05);
        cleanup(o, g);
        return o;
    }

    function buildGraph() {
        N.master = gainNode(0, ctx.destination);
        N.shelf = filter('highshelf', 6500, undefined, N.master);
        N.shelf.gain.value = -3;
        N.comp = ctx.createDynamicsCompressor();
        N.comp.threshold.value = -16;
        N.comp.knee.value = 10;
        N.comp.ratio.value = 3.5;
        N.comp.attack.value = 0.004;
        N.comp.release.value = 0.22;
        N.comp.connect(N.shelf);

        N.sfx = gainNode(0.9, N.comp);
        N.music = gainNode(0.7, N.comp);
        N.duck = gainNode(1, N.comp);
        N.crowdIn = gainNode(state.crowd ? 1 : 0, N.duck);
        N.amb = gainNode(0, N.crowdIn);

        N.reverb = ctx.createConvolver();
        N.reverb.buffer = B.ir;
        N.reverbOut = gainNode(0.28, N.comp);
        N.reverb.connect(N.reverbOut);

        N.heart = gainNode(0, N.sfx);

        // Voix de l'arbitre enregistrée : sec + pré-délai/réverbe de salle + écho de sono
        N.voiceIn = gainNode(1);
        N.voiceRaw = gainNode(0.9, N.comp);
        N.voiceDry = gainNode(0.85, N.comp);
        N.voiceIn.connect(N.voiceDry);
        N.voicePre = ctx.createDelay(0.5);
        N.voicePre.delayTime.value = 0.03;
        N.voiceVerb = ctx.createConvolver();
        N.voiceVerb.buffer = B.hall || B.ir;
        N.voiceWet = gainNode(0.28, N.comp);
        N.voiceIn.connect(N.voicePre);
        N.voicePre.connect(N.voiceVerb);
        N.voiceVerb.connect(N.voiceWet);
        N.voiceSlapDelay = ctx.createDelay(0.5);
        N.voiceSlapDelay.delayTime.value = 0.13;
        N.voiceSlapLp = filter('lowpass', 2800, 0.5);
        N.voiceSlap = gainNode(0.06, N.comp);
        N.voiceIn.connect(N.voiceSlapDelay);
        N.voiceSlapDelay.connect(N.voiceSlapLp);
        N.voiceSlapLp.connect(N.voiceSlap);
        N.voiceSlap.connect(N.voicePre);
        applyVoiceFx();
    }

    /* Réglage « Salle » du studio voix, appliqué en direct. */
    function applyVoiceFx() {
        if (!ctx || !N.voiceIn) return;
        let p = null;
        try { p = DP.VoicePack && DP.VoicePack.liveParams ? DP.VoicePack.liveParams() : null; } catch (e) { p = null; }
        p = p || { dry: 0.88, wet: 0.3, predelay: 0.033, slap: 0.08, slapTime: 0.14 };
        const t = T();
        N.voiceDry.gain.setTargetAtTime(p.dry * 0.9, t, 0.05);
        N.voiceWet.gain.setTargetAtTime(p.wet, t, 0.05);
        N.voicePre.delayTime.setTargetAtTime(p.predelay, t, 0.05);
        N.voiceSlap.gain.setTargetAtTime(p.slap, t, 0.05);
        N.voiceSlapDelay.delayTime.setTargetAtTime(p.slapTime, t, 0.05);
    }

    function buildAmbience() {
        if (!B.pink) return;
        const t = T();
        // Couche 1 : présence grave de la salle
        const room = ctx.createBufferSource();
        room.buffer = B.pink; room.loop = true;
        const roomLp = filter('lowpass', 210, 0.6);
        const roomG = gainNode(0.12, N.amb);
        room.connect(roomLp); roomLp.connect(roomG);
        room.start(t, 0.3);

        // Couche 2 : brouhaha du public (deux formants, respiration lente)
        const mur = ctx.createBufferSource();
        mur.buffer = B.pink; mur.loop = true; mur.playbackRate.value = 0.93;
        const murG = gainNode(0.16, N.amb);
        const f1 = filter('bandpass', 460, 0.9, murG);
        const f2 = filter('bandpass', 1050, 1.4);
        const f2g = gainNode(0.45, murG);
        f2.connect(f2g);
        mur.connect(f1); mur.connect(f2);
        mur.start(t, 1.7);

        const lfo1 = ctx.createOscillator(); lfo1.frequency.value = 0.09;
        const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.23;
        const d1 = gainNode(0.06, murG.gain), d2 = gainNode(0.03, murG.gain);
        lfo1.connect(d1); lfo2.connect(d2);
        lfo1.start(t); lfo2.start(t);
    }

    function updateAmbience() {
        if (!ctx || !N.amb) return;
        let level = 0;
        if (state.inMatch) {
            if (state.screen === 'pause') level = 0.3;
            else if (state.screen === 'results') level = 0.45;
            else if (state.matchDart) level = 0.28;     // la salle retient son souffle
            else if (state.legDart) level = 0.55;
            else level = 1;
        }
        N.amb.gain.setTargetAtTime(level, T(), level < 0.5 ? 0.35 : 0.8);
    }

    /* ------------------------------------------------------------------ */
    /* Lancer & impacts                                                    */
    /* ------------------------------------------------------------------ */
    const WHOOSH = {
        perfect: { f0: 520, f1: 2300, dur: 0.15, q: 2.4, peak: 1.25, flutter: 0 },
        good:    { f0: 440, f1: 1750, dur: 0.17, q: 1.9, peak: 1.1,  flutter: 0 },
        ok:      { f0: 380, f1: 1250, dur: 0.20, q: 1.4, peak: 1.0,  flutter: 0 },
        bad:     { f0: 300, f1: 820,  dur: 0.24, q: 1.0, peak: 0.95, flutter: 17 }
    };

    function whoosh(quality) {
        if (!can() || !B.pink) return;
        const p = WHOOSH[quality] || WHOOSH.good;
        const t = T() + 0.003;
        const out = gainNode(0.0001, N.sfx);
        const bp = filter('bandpass', p.f0 * rand(0.92, 1.08), p.q, out);
        bp.frequency.setValueAtTime(p.f0, t);
        bp.frequency.exponentialRampToValueAtTime(p.f1 * rand(0.94, 1.06), t + p.dur * 0.7);
        out.gain.setValueAtTime(0.0001, t);
        out.gain.linearRampToValueAtTime(p.peak, t + p.dur * 0.35);
        out.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
        const src = noise(B.pink, t, p.dur + 0.02, bp, rand(0.95, 1.1));
        let lfo = null;
        if (p.flutter) {
            // Lancer raté : la fléchette « flotte » (modulation d'amplitude)
            lfo = ctx.createOscillator();
            lfo.frequency.value = p.flutter;
            const depth = gainNode(p.peak * 0.4, out.gain);
            lfo.connect(depth);
            lfo.start(t); lfo.stop(t + p.dur + 0.05);
            cleanup(lfo, depth);
        }
        cleanup(src, bp, out);
    }

    /* Impact générique dans le sisal : clic + « tchock » fibreux + corps grave + options. */
    function thud(o, x) {
        const t = T() + 0.002;
        const out = gainNode(o.level || 1, panTo(x, N.sfx));
        send(out, o.verb || 0.12);

        // Clic de pointe (bref, filtré, jamais strident)
        const clickG = gainNode(0.0001, out);
        const clickF = filter('bandpass', o.clickF, o.clickQ || 1.2, clickG);
        env(clickG.gain, t, 0.0008, o.clickGain, o.clickDur || 0.022);
        cleanup(noise(B.white, t, 0.05, clickF), clickF, clickG);

        // « Tchock » des fibres
        const thockG = gainNode(0.0001, out);
        const thockF = filter('bandpass', o.thockF || 700, 1, thockG);
        env(thockG.gain, t, 0.002, o.thockGain || 2.4, o.thockDur || 0.045);
        cleanup(noise(B.pink, t, 0.08, thockF), thockF, thockG);

        // Corps grave
        tone('sine', o.bodyF, o.bodyEnd, t, o.bodyDur, o.bodyGain || 0.5, 0.002, out);

        // Résonances métalliques (bull / triple)
        (o.ring || []).forEach((f, i) => {
            tone('sine', f, f * 0.995, t + 0.004, o.ringDur * (1 - i * 0.25), o.ringGain / (i + 1), 0.003, out);
        });
        if (o.tick) tone('triangle', o.tick, o.tick * 0.97, t, 0.03, 0.035, 0.001, out);
    }

    function clatter(t, amp, x) {
        const out = gainNode(1, panTo(x, N.sfx));
        const g = gainNode(0.0001, out);
        const f = filter('bandpass', rand(2300, 3100), 2, g);
        env(g.gain, t, 0.001, amp * 1.6, 0.025);
        cleanup(noise(B.white, t, 0.05, f), f, g, out);
        tone('triangle', rand(820, 980), 700, t, 0.035, amp * 0.08, 0.001, out);
    }

    function impact(hit, x) {
        if (!can() || !B.white) return;
        const ring = (hit && hit.ring) || 'single';
        const t = T();
        switch (ring) {
            case 'miss': {
                // Contre le mur / la surround : sourd, sans éclat, puis chute au sol
                const out = gainNode(1, panTo(x, N.sfx));
                const g = gainNode(0.0001, out);
                const lp = filter('lowpass', 380, 0.7, g);
                env(g.gain, t, 0.003, 2.2, 0.12);
                cleanup(noise(B.pink, t, 0.16, lp), lp, g);
                tone('sine', 88, 44, t, 0.14, 0.38, 0.003, out);
                send(out, 0.18);
                clatter(t + 0.28, 0.3, x);
                clatter(t + 0.39, 0.13, x);
                break;
            }
            case 'bounce': {
                // Fil métallique : « tink » inharmonique puis la fléchette tombe
                const out = gainNode(1, panTo(x, N.sfx));
                const lp = filter('lowpass', 5200, 0.7, out);
                send(out, 0.25);
                [2350, 3720, 5180].forEach((f, i) => {
                    const ff = f * rand(0.96, 1.04);
                    tone('sine', ff, ff * 0.99, t, 0.11 - i * 0.025, [0.085, 0.05, 0.028][i], 0.001, lp);
                });
                const g = gainNode(0.0001, out);
                const bp = filter('bandpass', 1500, 1.5, g);
                env(g.gain, t, 0.001, 0.9, 0.03);
                cleanup(noise(B.white, t, 0.05, bp), bp, g);
                clatter(t + 0.32, 0.35, x);
                clatter(t + 0.43, 0.2, x);
                clatter(t + 0.5, 0.09, x);
                break;
            }
            case 'triple':
                // Plus sec : corps court, clic plus net, petit tintement
                thud({ clickF: 2900, clickQ: 1.3, clickGain: 2.4, clickDur: 0.016,
                       thockF: 850, thockGain: 2.2, thockDur: 0.03,
                       bodyF: 175, bodyEnd: 85, bodyDur: 0.05, bodyGain: 0.5,
                       ring: [1320], ringGain: 0.035, ringDur: 0.14, verb: 0.14 }, x);
                break;
            case 'double':
                thud({ clickF: 2200, clickGain: 2.1, thockGain: 2.4,
                       bodyF: 145, bodyEnd: 68, bodyDur: 0.08, tick: 3300, verb: 0.12 }, x);
                break;
            case 'bull':
                // Le bull : coupelle métallique, grave et gratifiant
                thud({ clickF: 2000, clickGain: 2, thockF: 600, thockGain: 2.6,
                       bodyF: 118, bodyEnd: 52, bodyDur: 0.12, bodyGain: 0.6,
                       ring: [1240, 1865], ringGain: 0.05, ringDur: 0.38, verb: 0.22 }, x);
                break;
            case 'outer-bull':
                thud({ clickF: 2000, clickGain: 2, thockF: 640, thockGain: 2.5,
                       bodyF: 128, bodyEnd: 58, bodyDur: 0.1, bodyGain: 0.55,
                       ring: [990], ringGain: 0.03, ringDur: 0.2, verb: 0.16 }, x);
                break;
            default:
                thud({ clickF: 1900, clickGain: 2, thockGain: 2.4,
                       bodyF: 140 * rand(0.95, 1.05), bodyEnd: 65, bodyDur: 0.085 }, x);
        }
    }

    function bustSound() {
        if (!can() || !once('bust', 1200)) return;
        const t = T() + 0.05;
        const lp = filter('lowpass', 1400, 0.7, N.sfx);
        [[233, 220], [185, 165]].forEach((f, i) => {
            tone('triangle', f[0], f[1], t + i * 0.13, 0.2, 0.2, 0.006, lp);
            tone('sine', f[0] / 2, f[1] / 2, t + i * 0.13, 0.22, 0.12, 0.006, lp);
        });
    }

    /* ------------------------------------------------------------------ */
    /* Foule                                                               */
    /* ------------------------------------------------------------------ */
    function applause(dur, peak, dense) {
        if (!canCrowd() || !B.applause) return;
        const t = T() + 0.02;
        const layers = dense ? 2 : 1;
        for (let i = 0; i < layers; i++) {
            const src = ctx.createBufferSource();
            src.buffer = B.applause;
            src.loop = true;
            src.playbackRate.value = rand(0.96, 1.05);
            const g = gainNode(0.0001, N.crowdIn);
            const p = peak * (i ? 0.75 : 1);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(p, t + 0.18 + i * 0.1);
            g.gain.setValueAtTime(p, t + dur * 0.45);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            src.connect(g);
            send(g, 0.3);
            src.start(t, rand(0, B.applause.duration * 0.8));
            src.stop(t + dur + 0.05);
            cleanup(src, g);
        }
    }

    function roar(dur, peak) {
        if (!canCrowd() || !B.pink) return;
        const t = T() + 0.02;
        const src = ctx.createBufferSource();
        src.buffer = B.pink; src.loop = true;
        const g = gainNode(0.0001, N.crowdIn);
        const bp = filter('bandpass', 380, 0.8, g);
        bp.frequency.setValueAtTime(380, t);
        bp.frequency.exponentialRampToValueAtTime(900, t + dur * 0.3);
        bp.frequency.exponentialRampToValueAtTime(480, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + dur * 0.2);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(bp);
        send(g, 0.35);
        src.start(t, rand(0, 2));
        src.stop(t + dur + 0.05);
        cleanup(src, bp, g);
    }

    const VOWELS = { a: [780, 1220], e: [480, 1720], o: [520, 880], u: [340, 760] };

    /* Voix de foule : une dizaine de « gorges » à hauteurs dispersées passées dans des formants. */
    function crowdVoice(o) {
        if (!canCrowd() || !B.pink) return;
        const t = T() + (o.delay || 0.02);
        const dur = o.dur, n = o.n || 9, attack = o.attack || 0.15;
        const vA = VOWELS[o.vowel[0]], vB = VOWELS[o.vowel[1] || o.vowel[0]];

        const out = gainNode(0.0001, N.crowdIn);
        out.gain.setValueAtTime(0.0001, t);
        out.gain.exponentialRampToValueAtTime(o.peak, t + attack);
        out.gain.setValueAtTime(o.peak, t + attack + dur * 0.25);
        out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        send(out, 0.45);

        const pre = gainNode(1);
        const lp = filter('lowpass', 1700, 0.5);
        pre.connect(lp);
        const f1 = filter('bandpass', vA[0], 5, out);
        const f2 = filter('bandpass', vA[1], 7);
        const f2g = gainNode(0.5, out);
        f2.connect(f2g);
        lp.connect(f1); lp.connect(f2);
        f1.frequency.setValueAtTime(vA[0], t);
        f1.frequency.linearRampToValueAtTime(vB[0], t + dur * 0.6);
        f2.frequency.setValueAtTime(vA[1], t);
        f2.frequency.linearRampToValueAtTime(vB[1], t + dur * 0.6);

        const vib = ctx.createOscillator();
        vib.frequency.value = rand(4.5, 6);
        const vibD = gainNode(14, null);
        vib.connect(vibD);
        vib.start(t); vib.stop(t + dur + 0.1);

        const ratio = o.pitch[1] / o.pitch[0];
        let last = null;
        for (let i = 0; i < n; i++) {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            const base = o.pitch[0] * rand(0.72, 1.35);
            const st = t + rand(0, attack * 0.8);
            osc.frequency.setValueAtTime(base, t);
            osc.frequency.exponentialRampToValueAtTime(base * ratio * rand(0.93, 1.07), t + dur * 0.85);
            osc.detune.value = rand(-20, 20);
            vibD.connect(osc.detune);
            const g = gainNode(rand(0.5, 1) / n, pre);
            osc.connect(g);
            osc.start(st);
            osc.stop(t + dur + 0.05);
            cleanup(osc, g);
            last = osc;
        }
        // Souffle (bruit) dans les mêmes formants
        const ns = ctx.createBufferSource();
        ns.buffer = B.pink; ns.loop = true;
        const ng = gainNode(o.breath === undefined ? 1.2 : o.breath, pre);
        ns.connect(ng);
        ns.start(t, rand(0, 2));
        ns.stop(t + dur + 0.05);
        cleanup(ns, ng);
        if (last) {
            const prev = last.onended;
            last.onended = () => {
                if (prev) prev();
                [pre, lp, f1, f2, f2g, out, vibD].forEach((x) => { try { x.disconnect(); } catch (e) { /* ignore */ } });
            };
        }
    }

    /* Réactions du public, avec anti-doublon par niveau (positif / négatif). */
    const REACTIONS = {
        small:     { kind: 'pos', level: 1, play: () => applause(1.5, 0.35) },
        cheer:     { kind: 'pos', level: 2, play: () => { applause(2.3, 0.5); crowdVoice({ vowel: ['e', 'a'], dur: 1.3, peak: 1.1, pitch: [170, 230], attack: 0.12 }); } },
        big:       { kind: 'pos', level: 3, play: () => { applause(3, 0.6, true); roar(2.2, 0.22); crowdVoice({ vowel: ['e', 'a'], dur: 2, peak: 1.6, pitch: [170, 260], attack: 0.15 }); } },
        huge:      { kind: 'pos', level: 4, play: () => { applause(4, 0.7, true); roar(3.4, 0.32); crowdVoice({ vowel: ['a', 'a'], dur: 3.2, peak: 2.2, pitch: [160, 290], attack: 0.18, n: 12 }); } },
        gameshot:  { kind: 'pos', level: 5, play: () => { applause(5.5, 0.8, true); roar(4.5, 0.36); crowdVoice({ vowel: ['e', 'a'], dur: 4, peak: 2.4, pitch: [180, 300], attack: 0.12, n: 12 }); } },
        gasp:      { kind: 'neg', level: 1, play: () => crowdVoice({ vowel: ['o', 'o'], dur: 0.7, peak: 0.9, pitch: [220, 175], attack: 0.06, breath: 1.6 }) },
        ooh:       { kind: 'neg', level: 2, play: () => crowdVoice({ vowel: ['u', 'o'], dur: 1.5, peak: 1.6, pitch: [245, 150], attack: 0.12, n: 11 }) },
        groan:     { kind: 'neg', level: 2, play: () => crowdVoice({ vowel: ['o', 'u'], dur: 1.1, peak: 1.1, pitch: [200, 130], attack: 0.1 }) },
        'big-ooh': { kind: 'neg', level: 3, play: () => crowdVoice({ vowel: ['u', 'o'], dur: 1.9, peak: 2.1, pitch: [260, 140], attack: 0.1, n: 12 }) },
        rise:      { kind: 'pos', level: 1, play: () => crowdVoice({ vowel: ['u', 'o'], dur: 2.4, peak: 0.9, pitch: [150, 240], attack: 1.2 }) }
    };

    function react(name) {
        const r = REACTIONS[name];
        if (!r || !canCrowd()) return;
        const last = state.lastReact[r.kind];
        const t = nowMs();
        if (t - last.t < 1500 && last.level >= r.level) return;
        state.lastReact[r.kind] = { level: r.level, t };
        try { r.play(); } catch (e) { console.warn('[audio] réaction', name, e); }
    }

    /* ------------------------------------------------------------------ */
    /* Battement de cœur (match dart)                                      */
    /* ------------------------------------------------------------------ */
    const heart = { timer: null, next: 0, bpm: 78, stopTimer: null };

    function startHeart() {
        if (heart.stopTimer) { clearTimeout(heart.stopTimer); heart.stopTimer = null; }
        if (!can() || !B.heart || heart.timer) return;
        heart.bpm = 78;
        heart.next = T() + 0.2;
        N.heart.gain.cancelScheduledValues(T());
        N.heart.gain.setTargetAtTime(state.aiTurn ? 0.4 : 0.55, T(), 0.25);
        heart.timer = setInterval(() => {
            if (!ctx || ctx.state !== 'running') return;
            while (heart.next < T() + 0.25) {
                if (heart.next < T()) heart.next = T() + 0.02;
                const src = ctx.createBufferSource();
                src.buffer = B.heart;
                src.connect(N.heart);
                src.start(heart.next);
                cleanup(src);
                heart.next += 60 / heart.bpm;
                heart.bpm = Math.min(104, heart.bpm + 1.5);
            }
        }, 90);
    }

    function stopHeart(delayMs) {
        if (heart.stopTimer) { clearTimeout(heart.stopTimer); heart.stopTimer = null; }
        const doStop = () => {
            heart.stopTimer = null;
            if (heart.timer) { clearInterval(heart.timer); heart.timer = null; }
            if (ctx && N.heart) N.heart.gain.setTargetAtTime(0, T(), 0.12);
        };
        if (delayMs) heart.stopTimer = setTimeout(doStop, delayMs);
        else doStop();
    }

    /* ------------------------------------------------------------------ */
    /* Musique : jingle 180 et fanfare de victoire                         */
    /* ------------------------------------------------------------------ */
    function timp(t, f, peak) {
        tone('sine', f, f * 0.45, t, 0.35, peak, 0.004, N.music);
    }

    function brass(t, freq, dur, vel) {
        const out = gainNode(0.0001, N.music);
        send(out, 0.35);
        const lp = filter('lowpass', 500, 1.2, out);
        lp.frequency.setValueAtTime(450, t);
        lp.frequency.exponentialRampToValueAtTime(2200, t + 0.06);
        lp.frequency.exponentialRampToValueAtTime(1100, t + dur);
        out.gain.setValueAtTime(0.0001, t);
        out.gain.exponentialRampToValueAtTime(vel, t + 0.03);
        out.gain.setValueAtTime(vel * 0.8, t + dur * 0.7);
        out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
        [-7, 7].forEach((cents) => {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = freq;
            o.detune.value = cents;
            o.connect(lp);
            o.start(t);
            o.stop(t + dur + 0.2);
            cleanup(o);
        });
        setTimeout(() => { try { lp.disconnect(); out.disconnect(); } catch (e) { /* ignore */ } }, (dur + 1.5) * 1000);
    }

    function fanfare() {
        if (!can() || !once('fanfare', 3000)) return;
        const t = T() + 0.35;
        const G4 = 392, C5 = 523.25, E5 = 659.25, G5 = 783.99, C4 = 261.63;
        brass(t, G4, 0.11, 0.09);
        brass(t + 0.14, G4, 0.11, 0.09);
        brass(t + 0.28, G4, 0.11, 0.09);
        brass(t + 0.42, C5, 0.3, 0.1);
        brass(t + 0.78, E5, 0.12, 0.09);
        brass(t + 0.92, G5, 0.12, 0.09);
        [C4, E5 / 2, G4, C5, E5].forEach((f) => brass(t + 1.08, f, 1.1, 0.06));
        timp(t + 0.42, 98, 0.35);
        timp(t + 1.08, 82, 0.45);
    }

    function sting180() {
        if (!can() || !once('sting180', 3000)) return;
        const t = T() + 0.05;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            tone('triangle', f, f, t + i * 0.07, 0.3, 0.09, 0.005, N.music);
        });
        timp(t, 92, 0.3);
        timp(t + 0.21, 92, 0.3);
        timp(t + 0.42, 120, 0.38);
    }

    /* ------------------------------------------------------------------ */
    /* Commentateur (arbitre)                                              */
    /* ------------------------------------------------------------------ */
    const synth = ('speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function')
        ? window.speechSynthesis : null;

    const FR_UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
        'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
    const FR_TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

    function frBelow100(n) {
        if (n < 20) return FR_UNITS[n];
        const t = Math.floor(n / 10), u = n % 10;
        if (t === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + FR_UNITS[10 + u];
        if (t === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + FR_UNITS[u];
        if (t === 9) return 'quatre-vingt-' + FR_UNITS[10 + u];
        if (u === 0) return FR_TENS[t];
        if (u === 1) return FR_TENS[t] + ' et un';
        return FR_TENS[t] + '-' + FR_UNITS[u];
    }

    function frNumber(n) {
        n = Math.max(0, Math.min(999, Math.round(n)));
        if (n < 100) return frBelow100(n);
        const h = Math.floor(n / 100), r = n % 100;
        const hw = h === 1 ? 'cent' : FR_UNITS[h] + ' cent' + (r === 0 ? 's' : '');
        return r === 0 ? hw : hw + ' ' + frBelow100(r);
    }

    const EN_UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
        'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

    function enNumber(n) {
        n = Math.max(0, Math.min(999, Math.round(n)));
        const b100 = (m) => (m < 20 ? EN_UNITS[m] : EN_TENS[Math.floor(m / 10)] + (m % 10 ? '-' + EN_UNITS[m % 10] : ''));
        if (n < 100) return b100(n);
        const h = Math.floor(n / 100), r = n % 100;
        return EN_UNITS[h] + ' hundred' + (r ? ' and ' + b100(r) : '');
    }

    let cachedVoice; // undefined = pas encore cherché, null = aucune voix
    const ROBOTIC = ['zarvox', 'trinoids', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'good news',
        'bad news', 'hysterical', 'organ', 'whisper', 'albert', 'fred', 'junior', 'kathy', 'princess',
        'ralph', 'bahh', 'jester', 'superstar', 'wobble', 'grandma', 'grandpa', 'eddy', 'flo', 'reed',
        'rocko', 'sandy', 'shelley', 'compact', 'espeak'];
    /* Voix plus naturelles d'abord (neuronales / premium), puis voix masculines (arbitre). */
    const PREFERRED = [
        ['natural', 90], ['neural', 90], ['online', 70], ['premium', 80], ['enhanced', 70], ['amélioré', 70],
        ['google français', 55], ['google', 30],
        ['henri', 30], ['thomas', 30], ['paul', 25], ['jacques', 20], ['rémy', 20], ['remy', 20], ['claude', 15],
        ['denise', 10], ['audrey', 8], ['aurélie', 8], ['amélie', 6], ['amelie', 6],
        ['daniel', 10], ['arthur', 8], ['google uk english male', 12]
    ];

    function pickVoice() {
        if (cachedVoice !== undefined) return cachedVoice;
        if (!synth) return null;
        let voices = [];
        try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
        if (!voices.length) return null; // on réessaiera plus tard
        const ok = voices.filter((v) => !ROBOTIC.some((b) => (v.name || '').toLowerCase().includes(b)));
        const score = (v) => {
            const name = (v.name || '').toLowerCase(), lang = (v.lang || '').toLowerCase().replace('_', '-');
            let s = 0;
            if (lang.startsWith('fr')) s += 1000;
            else if (lang.startsWith('en')) s += 500;
            else return -1;
            if (lang === 'fr-fr' || lang === 'en-gb') s += 20;
            if (!v.localService) s += 5;
            PREFERRED.forEach((kw) => { if (name.includes(kw[0])) s += kw[1]; });
            return s;
        };
        let best = null, bestScore = -1;
        ok.forEach((v) => { const s = score(v); if (s > bestScore) { bestScore = s; best = v; } });
        cachedVoice = best;
        return best;
    }

    if (synth) {
        try {
            if (synth.addEventListener) synth.addEventListener('voiceschanged', () => { cachedVoice = undefined; });
        } catch (e) { /* ignore */ }
    }

    function lang() {
        const v = pickVoice();
        if (!v) return 'fr';
        return (v.lang || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
    }

    /* Textes de l'arbitre pour la synthèse vocale (repli quand la voix n'est pas enregistrée).
       Phrases courtes, débit et hauteur proches du naturel : les écarts de pitch d'une ligne à
       l'autre sont ce qui fait le plus « robot ». Chaque appel renvoie [{text, rate, pitch, volume}]. */
    const CALLS = {
        fr: {
            gameOn: () => [{ text: 'Game on !', rate: 1.0, pitch: 1.0 }],
            score: (n) => {
                if (n === 180) return [{ text: 'Cent… quatre-vingts !', rate: 0.86, pitch: 1.04, volume: 1 }];
                if (n === 0) return [{ text: 'Pas de score.', rate: 1.0, pitch: 0.98 }];
                const strong = n >= 100;
                return [{ text: cap(frNumber(n)) + (strong ? ' !' : '.'), rate: strong ? 0.95 : 1.0,
                    pitch: n >= 140 ? 1.04 : 1.0, volume: strong ? 1 : 0.88 }];
            },
            bust: () => [{ text: 'Bust !', rate: 1.0, pitch: 0.98 }],
            require: (name, n) => [{ text: (name ? name + ', il' : 'Il') + ` vous faut ${frNumber(n)}.`, rate: 1.03, pitch: 1.0, volume: 0.88 }],
            leg: (name, co) => {
                const l = [{ text: 'Game shot, et la manche !', rate: 0.97, pitch: 1.02, volume: 1 }];
                if (co >= 100) l.push({ text: `Finition à ${frNumber(co)} !`, rate: 1.0, pitch: 1.02, volume: 1 });
                return l;
            },
            match: (name) => {
                const l = [{ text: 'Game shot… et le match !', rate: 0.92, pitch: 1.04, volume: 1 }];
                if (name) l.push({ text: `Victoire pour ${name}.`, rate: 1.0, pitch: 1.0, volume: 0.95 });
                return l;
            },
            nine: () => [{ text: 'Le neuf fléchettes est toujours en vie !', rate: 1.02, pitch: 1.02, volume: 0.95 }]
        },
        en: {
            gameOn: () => [{ text: 'Game on!', rate: 1.0, pitch: 1.0 }],
            score: (n) => {
                if (n === 180) return [{ text: 'One hundred… and eighty!', rate: 0.86, pitch: 1.04, volume: 1 }];
                if (n === 0) return [{ text: 'No score.', rate: 1.0, pitch: 0.98 }];
                const strong = n >= 100;
                return [{ text: cap(enNumber(n)) + (strong ? '!' : '.'), rate: strong ? 0.95 : 1.0,
                    pitch: n >= 140 ? 1.04 : 1.0, volume: strong ? 1 : 0.88 }];
            },
            bust: () => [{ text: 'Bust!', rate: 1.0, pitch: 0.98 }],
            require: (name, n) => [{ text: (name ? name + ', you' : 'You') + ` require ${enNumber(n)}.`, rate: 1.0, pitch: 1.0, volume: 0.88 }],
            leg: (name, co) => {
                const l = [{ text: 'Game shot, and the leg!', rate: 0.97, pitch: 1.02, volume: 1 }];
                if (co >= 100) l.push({ text: `A ${enNumber(co)} checkout!`, rate: 1.0, pitch: 1.02, volume: 1 });
                return l;
            },
            match: (name) => {
                const l = [{ text: 'Game shot… and the match!', rate: 0.92, pitch: 1.04, volume: 1 }];
                if (name) l.push({ text: `${name} wins.`, rate: 1.0, pitch: 1.0, volume: 0.95 });
                return l;
            },
            nine: () => [{ text: 'The nine-darter is still on!', rate: 1.02, pitch: 1.02, volume: 0.95 }]
        }
    };

    const voice = { current: null, pending: null, timers: [], seq: 0, safety: null, sources: [] };
    const preview = { sources: [], timer: 0 };

    /* Écart (s) entre la fin d'un fragment et le début du suivant : négatif = chevauchement
       (les fragments ont ~90 ms de queue en fondu). */
    const JOIN_GAP = { start: 0, tight: -0.1, phrase: -0.01, pause: 0.22 };

    const hasRecorder = () => !!(ctx && N.voiceIn && DP.VoicePack && typeof DP.VoicePack.plan === 'function');
    const synthBusy = () => !!(synth && (synth.speaking || synth.pending));
    const voiceBusy = () => synthBusy() || voice.sources.length > 0;

    function canSpeak() { return !!(state.enabled && state.commentary && (synth || hasRecorder())); }

    function duckCrowd(on) {
        if (!ctx || !N.duck) return;
        N.duck.gain.setTargetAtTime(on ? 0.55 : 1, T(), on ? 0.08 : 0.4);
    }

    function stopSources(list) {
        list.forEach((s) => { try { s.onended = null; s.stop(); s.disconnect(); } catch (e) { /* ignore */ } });
        list.length = 0;
    }

    /* Programme une suite de fragments [{buffer, join}] vers `dest`, raccords serrés. */
    function scheduleClips(items, dest) {
        const t0 = T() + 0.04;
        let t = t0, end = t0;
        const sources = [];
        items.forEach((it, i) => {
            if (!it || !it.buffer) return;
            if (i > 0) t = Math.max(t0, end + (JOIN_GAP[it.join] !== undefined ? JOIN_GAP[it.join] : 0));
            const s = ctx.createBufferSource();
            s.buffer = it.buffer;
            s.connect(dest);
            s.start(t);
            end = Math.max(end, t + it.buffer.duration);
            sources.push(s);
        });
        return { sources, end };
    }

    /* Annonce enregistrée prête à jouer, ou null (→ synthèse vocale). */
    function recordedPlan(key, args) {
        if (!hasRecorder()) return null;
        try {
            const p = DP.VoicePack.plan(key, args);
            return p && p.length && p.every((x) => x.buffer) ? p : null;
        } catch (e) { return null; }
    }

    function finishCurrent(id) {
        if (!voice.current || voice.current.id !== id) return;
        voice.current = null;
        voice.sources.length = 0;
        if (voice.safety) { clearTimeout(voice.safety); voice.safety = null; }
        duckCrowd(false);
        const p = voice.pending;
        voice.pending = null;
        if (p && nowMs() - p.at < 4000) speakNow(p.key, p.args, p.prio);
    }

    function cancelSpeech() {
        voice.timers.forEach((t) => clearTimeout(t.id));
        voice.timers = [];
        voice.pending = null;
        voice.current = null;
        if (voice.safety) { clearTimeout(voice.safety); voice.safety = null; }
        stopSources(voice.sources);
        if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
        duckCrowd(false);
    }

    function playRecorded(plan, id) {
        resumeIfNeeded();
        const sch = scheduleClips(plan, N.voiceIn);
        if (!sch.sources.length) { finishCurrent(id); return; }
        voice.sources = sch.sources;
        duckCrowd(true);
        sch.sources[sch.sources.length - 1].onended = () => finishCurrent(id);
        if (voice.safety) clearTimeout(voice.safety);
        voice.safety = setTimeout(() => finishCurrent(id), Math.max(0, sch.end - T()) * 1000 + 700);
    }

    function speakNow(key, args, prio) {
        if (!canSpeak()) return;
        const busy = voice.current && voiceBusy();
        if (busy && prio < voice.current.prio) {
            // Plus faible priorité : on attend la fin de la phrase en cours (une seule en attente)
            if (!voice.pending || prio >= voice.pending.prio) voice.pending = { key, args, prio, at: nowMs() };
            return;
        }
        // Voix enregistrée par le joueur en priorité (les noms sont omis : pas de mélange de voix)
        const rec = recordedPlan(key, args);
        let lines = null;
        if (!rec) {
            if (!synth) return;
            const L = lang();
            lines = CALLS[L][key] ? CALLS[L][key].apply(null, args || []) : null;
            if (!lines || !lines.length) return;
        }

        const id = ++voice.seq;
        const wasBusy = !!(voice.current || voiceBusy());
        if (wasBusy) {
            stopSources(voice.sources);
            if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
        }
        voice.current = { id, prio };

        if (rec) { playRecorded(rec, id); return; }

        const go = () => {
            if (!voice.current || voice.current.id !== id || !canSpeak()) return;
            const v = pickVoice();
            let chars = 0;
            lines.forEach((ln, i) => {
                chars += ln.text.length / (ln.rate || 1);
                const u = new window.SpeechSynthesisUtterance(ln.text);
                if (v) u.voice = v;
                u.lang = v ? v.lang : 'fr-FR';
                u.rate = ln.rate || 1;
                u.pitch = ln.pitch || 1;
                u.volume = ln.volume === undefined ? 0.9 : ln.volume;
                if (i === 0) u.onstart = () => { if (voice.current && voice.current.id === id) duckCrowd(true); };
                if (i === lines.length - 1) {
                    u.onend = () => finishCurrent(id);
                    u.onerror = () => finishCurrent(id);
                }
                try { synth.speak(u); } catch (e) { finishCurrent(id); }
            });
            // Filet de sécurité : certains navigateurs n'émettent pas toujours `onend`
            if (voice.safety) clearTimeout(voice.safety);
            voice.safety = setTimeout(() => finishCurrent(id), 1500 + chars * 85);
        };
        // Chrome perd parfois un speak() appelé juste après cancel()
        if (wasBusy) setTimeout(go, 40); else go();
    }

    /* Programme une annonce. `supersede` annule les annonces programmées de priorité inférieure. */
    function say(key, args, opts) {
        const o = opts || {};
        const prio = o.prio || 1;
        if (!canSpeak()) return;
        if (o.supersede) {
            voice.timers = voice.timers.filter((t) => {
                if (t.prio < prio) { clearTimeout(t.id); return false; }
                return true;
            });
            if (voice.pending && voice.pending.prio < prio) voice.pending = null;
        }
        const entry = { prio, id: 0 };
        entry.id = setTimeout(() => {
            voice.timers = voice.timers.filter((t) => t !== entry);
            speakNow(key, args, prio);
        }, o.delay || 0);
        voice.timers.push(entry);
    }

    /* ------------------------------------------------------------------ */
    /* Lecture de la vue du match (facultatif, défensif)                   */
    /* ------------------------------------------------------------------ */
    function view(v) {
        if (v) return v;
        try { return DP.Match && DP.Match.getView ? DP.Match.getView() : null; } catch (e) { return null; }
    }

    function playerName(i, v) {
        const vw = view(v);
        const p = vw && vw.players && vw.players[i];
        return p && p.name ? String(p.name) : '';
    }

    const isX01 = () => !state.mode || state.mode === 'x01';
    const BOGEY = [169, 168, 166, 165, 163, 162, 159];

    function callRequirement(i) {
        if (!isX01()) return;
        const vw = view();
        const p = vw && vw.players && vw.players[i];
        if (!p || typeof p.score !== 'number') return;
        const s = p.score;
        const doubleOut = vw.doubleOut !== false;
        let finishable = s >= 2 && s <= 170 && BOGEY.indexOf(s) < 0;
        try {
            if (DP.Rules && DP.Rules.checkoutRoute) finishable = s > 0 && !!DP.Rules.checkoutRoute(s, doubleOut);
        } catch (e) { /* garde l'estimation */ }
        if (!finishable || state.required[i] === s) return;
        state.required[i] = s;
        say('require', [p.name || '', s], { prio: 1, delay: 900 });
    }

    /* ------------------------------------------------------------------ */
    /* Réactions aux événements du bus                                     */
    /* ------------------------------------------------------------------ */
    function clearDartFlags() {
        state.matchDart = false;
        state.legDart = false;
    }

    function resetLeg() {
        clearDartFlags();
        state.required = {};
        state.nineAnnounced = false;
        stopHeart();
        updateAmbience();
    }

    bus.on('settings:changed', (p) => {
        if (!p) return;
        if (p.key === 'sound') API.setEnabled(p.value !== false);
        else if (p.key === 'crowd') API.setCrowd(p.value !== false);
        else if (p.key === 'commentary') API.setCommentary(p.value !== false);
        else if (p.key === 'voiceFx') applyVoiceFx();
    });

    bus.on('ui:screen', (p) => {
        const name = p && p.name;
        state.screen = name || null;
        if (name === 'menu' || name === 'setup') {
            state.inMatch = false;
            cancelSpeech();
        }
        if (name !== 'match') { stopHeart(); }
        else if (state.matchDart) startHeart();
        updateAmbience();
    });

    bus.on('match:start', (p) => {
        const v = p && p.view;
        state.mode = v && v.mode ? v.mode : null;
        state.inMatch = true;
        state.matchCalled = false;
        if (state.screen && state.screen !== 'match' && state.screen !== 'pause') state.screen = 'match';
        resetLeg();
        resumeIfNeeded();
        react('small');
        say('gameOn', [], { prio: 2, delay: 700, supersede: true });
    });

    bus.on('turn:start', (p) => {
        state.playerIndex = p && typeof p.playerIndex === 'number' ? p.playerIndex : 0;
        state.aiTurn = !!(p && p.isAI);
        state.visitCheckout = false;
        clearDartFlags();
        stopHeart(600);
        updateAmbience();
        callRequirement(state.playerIndex);
    });

    bus.on('aim:release', (p) => {
        state.lastReleaseAt = nowMs();
        resumeIfNeeded();
        whoosh(p && p.quality);
    });

    bus.on('dart:thrown', () => {
        // Les lancers de l'IA n'émettent pas aim:release
        if (nowMs() - state.lastReleaseAt < 400) return;
        whoosh(Math.random() < 0.3 ? 'perfect' : 'good');
    });

    bus.on('dart:landed', (p) => {
        if (!p) return;
        const hit = p.hit || {};
        impact(hit, p.x);
        const wasMatch = state.matchDart, wasLeg = state.legDart;
        if (p.checkout) {
            state.visitCheckout = true;
            react(wasMatch ? 'gameshot' : 'big');
            stopHeart();
        } else if (p.bust) {
            bustSound();
            react(wasMatch ? 'big-ooh' : 'groan');
        } else if (wasMatch) {
            react('big-ooh');            // double raté sur une fléchette de match
        } else if (wasLeg) {
            react('ooh');
        }
        if (wasMatch || wasLeg) {
            // Match ré-émet `match-dart` si la fléchette suivante peut encore gagner
            clearDartFlags();
            stopHeart(700);
            updateAmbience();
        }
    });

    bus.on('visit:end', (p) => {
        if (!p || !isX01()) return;
        if (p.bust) {
            bustSound();
            react('groan');
            say('bust', [], { prio: 2, delay: 250, supersede: true });
            return;
        }
        if (state.visitCheckout) return;
        const total = Math.round(p.total || 0);
        // Filet de sécurité si `moment` n'est pas émis : réactions par niveau (anti-doublon)
        if (total === 180) react('huge');
        else if (total >= 140) react('big');
        else if (total >= 100) react('cheer');
        else if (total === 0) react('gasp');
        // L'arbitre n'annonce que les volées qui comptent
        if (total >= 60 || total === 0) {
            say('score', [total], { prio: total === 180 ? 3 : 2, delay: total === 180 ? 450 : 300, supersede: true });
        }
    });

    /* La manche gagnante du match est annoncée tout de suite « Game shot, et le match »
       (match:won arrive plus tard, avec l'écran de résultats). */
    function winsMatch(p) {
        const vw = view();
        const i = p && typeof p.playerIndex === 'number' ? p.playerIndex : -1;
        return !!(vw && vw.legsToWin && p && p.legs && i >= 0 && p.legs[i] >= vw.legsToWin);
    }

    bus.on('leg:won', (p) => {
        state.visitCheckout = true;
        stopHeart();
        const i = p && typeof p.playerIndex === 'number' ? p.playerIndex : state.playerIndex;
        if (winsMatch(p)) {
            state.matchCalled = true;
            react('gameshot');
            say('match', [playerName(i)], { prio: 4, delay: 250, supersede: true });
        } else {
            react('big');
            say('leg', [playerName(i), (p && p.checkout) || 0], { prio: 3, delay: 250, supersede: true });
        }
        resetLeg();
    });

    bus.on('match:won', (p) => {
        stopHeart();
        clearDartFlags();
        react('gameshot');
        fanfare();
        if (!state.matchCalled) {
            const i = p && typeof p.winnerIndex === 'number' ? p.winnerIndex : state.playerIndex;
            say('match', [playerName(i, p && p.view)], { prio: 4, delay: 200, supersede: true });
        }
        state.matchCalled = false;
        updateAmbience();
    });

    bus.on('match:abandon', () => {
        state.inMatch = false;
        state.matchCalled = false;
        resetLeg();
        cancelSpeech();
    });

    bus.on('moment', (m) => {
        if (!m || !m.type) return;
        switch (String(m.type)) {
            case '180': react('huge'); sting180(); break;
            case 'ton40': react('big'); break;
            case 'ton': react('cheer'); break;
            case 'high-checkout': react('gameshot'); break;
            case 'checkout': react('big'); break;
            case 'bull': react('small'); break;
            case 'streak':
            case 'closed': react('small'); break;
            case 'bust': bustSound(); react('groan'); break;
            case 'miss-board':
            case 'bounce-out': react('gasp'); break;
            case 'match-dart':
                state.matchDart = true;
                state.legDart = false;
                startHeart();
                updateAmbience();
                break;
            case 'leg-dart':
                if (!state.matchDart) state.legDart = true;
                updateAmbience();
                break;
            case 'nine-darter-alive':
                react('rise');
                if (!state.nineAnnounced) {
                    state.nineAnnounced = true;
                    say('nine', [], { prio: 2, delay: 1200 });
                }
                break;
            default: break; // types inconnus ignorés
        }
    });

    if (document && document.addEventListener) {
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) resumeIfNeeded();
        });
    }

    /* ------------------------------------------------------------------ */
    /* API publique                                                        */
    /* ------------------------------------------------------------------ */
    const API = {
        init() {
            if (ctx) { resumeIfNeeded(); return; }
            if (!AC) return;
            try { ctx = new AC(); } catch (e) { ctx = null; return; }
            try {
                B.pink = makePink(3);
                B.white = makeWhite(1);
                B.ir = makeRoomIR(1.4);
                B.hall = makeHallIR(2.6);
                buildGraph();
                buildAmbience();
                // Déverrouillage iOS : un échantillon silencieux pendant le geste
                const s = ctx.createBufferSource();
                s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
                s.connect(ctx.destination);
                s.start(0);
                // Tampons plus coûteux : générés juste après pour ne pas bloquer le clic
                setTimeout(() => {
                    try { B.applause = makeApplause(5); B.heart = makeHeart(); } catch (e) { console.warn('[audio] tampons', e); }
                }, 30);
            } catch (e) {
                console.warn('[audio] initialisation', e);
            }
            pickVoice();
            if (DP.VoicePack && DP.VoicePack.load) DP.VoicePack.load();
            API.setEnabled(state.enabled);
            updateAmbience();
        },

        setEnabled(on) {
            state.enabled = !!on;
            if (!state.enabled) {
                cancelSpeech();
                stopHeart();
            }
            if (!ctx || !N.master) return;
            const t = T();
            N.master.gain.cancelScheduledValues(t);
            if (state.enabled) {
                resumeIfNeeded();
                N.master.gain.setTargetAtTime(MASTER_LEVEL, t, 0.06);
                updateAmbience();
                if (state.matchDart && state.screen !== 'pause') startHeart();
            } else {
                N.master.gain.setTargetAtTime(0, t, 0.03);
                // Contexte suspendu une fois le fondu terminé : plus aucun calcul audio
                setTimeout(() => {
                    if (!state.enabled && ctx && ctx.state === 'running') {
                        try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
                    }
                }, 250);
            }
        },

        setCrowd(on) {
            state.crowd = !!on;
            if (ctx && N.crowdIn) N.crowdIn.gain.setTargetAtTime(state.crowd ? 1 : 0, T(), 0.15);
        },

        setCommentary(on) {
            state.commentary = !!on;
            if (!state.commentary) cancelSpeech();
        },

        /* Pratique pour un bouton « tester le son » dans les options (facultatif). */
        preview(name) {
            API.init();
            resumeIfNeeded();
            if (name === 'crowd') react('cheer');
            else if (name === 'voice') say('score', [140], { prio: 2 });
            else if (name === 'fanfare') { state.lastFx.fanfare = 0; fanfare(); }
            else impact({ ring: 'triple' }, 0);
        },

        isReady() { return !!(ctx && ctx.state === 'running'); },

        /* Studio voix : lit un ou plusieurs fragments ([AudioBuffer] ou [{buffer, join}]) avec
           l'effet « voix d'arbitre » (réverbe de salle), ou en brut avec { raw:true }.
           Passe par le bus son (respecte le réglage Son) et baisse la foule pendant la lecture.
           Renvoie { duration, muted, stop() } ou null. */
        playVoice(clips, opts) {
            const o = opts || {};
            API.init();
            resumeIfNeeded();
            if (!ctx || !N.voiceIn) return null;
            API.stopVoice();
            const list = (Array.isArray(clips) ? clips : [clips]).map((c, i) => (
                c && c.buffer ? c : { buffer: c, join: i ? 'tight' : 'start' }
            )).filter((c) => c.buffer);
            if (!list.length) return null;
            const sch = scheduleClips(list, o.raw ? N.voiceRaw : N.voiceIn);
            preview.sources = sch.sources;
            const duration = Math.max(0, sch.end - T());
            duckCrowd(true);
            preview.timer = setTimeout(() => { preview.sources = []; if (!voice.current) duckCrowd(false); }, duration * 1000 + 300);
            return { duration, muted: !state.enabled, stop: API.stopVoice };
        },

        stopVoice() {
            clearTimeout(preview.timer);
            if (preview.sources.length) {
                stopSources(preview.sources);
                if (!voice.current) duckCrowd(false);
            }
        },

        /* Annonce de l'arbitre à la demande (studio) : voix enregistrée si complète, sinon synthèse. */
        announce(key, args) {
            API.init();
            resumeIfNeeded();
            say(key, args || [], { prio: 5, supersede: true });
        },

        getContext() { return ctx; }
    };

    DP.Audio = API;
})(window.DP);
