/* DARTS PRO v2 — Rendu de scène : décor (projecteurs, foule en bokeh), cible, fléchettes 2.5D,
   viseur (dispersion + anneau de timing), boucle d'animation. Mode démo : ?demo=1.
   Propriétaire : équipe Visuel. Voir ARCHITECTURE.md. */
(function (DP) {
    'use strict';

    const TAU = Math.PI * 2;
    const Board = DP.Board;
    const FX = () => DP.FX;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

    let DEMO = false;
    try { DEMO = new URLSearchParams(window.location.search).get('demo') === '1'; } catch (e) { DEMO = false; }

    /* ---------- État ---------- */
    let canvas = null, ctx = null;
    let w = 0, h = 0, dpr = 1;
    let running = false, lastNow = 0, time = 0;
    const bg = document.createElement('canvas');
    let beamSprite = null;
    let bgDirty = true;

    const PLAYER_COLORS = ['#f5b301', '#38bdf8'];
    const playerColors = PLAYER_COLORS.slice();
    const tone = new Map(); // couleur → { base, light, dark, deep }

    /* ---------- Couleurs utilitaires ---------- */
    function hexRgb(hex) {
        let s = String(hex || '').replace('#', '');
        if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
        const n = parseInt(s, 16);
        if (isNaN(n) || s.length !== 6) return [245, 179, 1];
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function mix(rgb, t, target) {
        return 'rgb(' + Math.round(rgb[0] + (target - rgb[0]) * t) + ',' + Math.round(rgb[1] + (target - rgb[1]) * t) + ',' + Math.round(rgb[2] + (target - rgb[2]) * t) + ')';
    }
    function tones(color) {
        let t = tone.get(color);
        if (t) return t;
        const rgb = hexRgb(color);
        t = { base: mix(rgb, 0, 0), light: mix(rgb, 0.45, 255), dark: mix(rgb, 0.35, 0), deep: mix(rgb, 0.65, 0) };
        tone.set(color, t);
        return t;
    }

    /* ==========================================================================
       DÉCOR
       ========================================================================== */
    function rng(seed) {
        let a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function buildBackground() {
        const T = Board.theme();
        const B = T.bg;
        const g = Board.geom;
        bg.width = Math.max(1, Math.round(w * dpr));
        bg.height = Math.max(1, Math.round(h * dpr));
        const c = bg.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);

        let gr = c.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, B.top);
        gr.addColorStop(0.55, B.mid);
        gr.addColorStop(1, B.bottom);
        c.fillStyle = gr;
        c.fillRect(0, 0, w, h);

        const R = g.R, cx = g.cx, cy = g.cy;
        const rnd = rng(99);

        if (B.wall === 'wood') {
            // Lambris de bois vertical
            const plank = Math.max(40, R * 0.34);
            for (let x = -plank * 0.3, i = 0; x < w; x += plank, i++) {
                c.fillStyle = (i % 2) ? 'rgba(90,52,24,0.20)' : 'rgba(60,34,15,0.18)';
                c.fillRect(x, 0, plank, h);
                c.fillStyle = 'rgba(0,0,0,0.45)';
                c.fillRect(x, 0, 2, h);
                c.lineWidth = 1;
                for (let k = 0; k < 7; k++) {
                    const gx = x + 6 + rnd() * (plank - 12);
                    c.strokeStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,140,0.04)';
                    c.beginPath();
                    c.moveTo(gx, 0);
                    for (let y = 0; y <= h; y += h / 12) c.lineTo(gx + Math.sin(y * 0.01 + k) * 3, y);
                    c.stroke();
                }
            }
            // Plinthe / comptoir sombre en bas
            gr = c.createLinearGradient(0, h * 0.86, 0, h);
            gr.addColorStop(0, 'rgba(0,0,0,0)');
            gr.addColorStop(1, 'rgba(0,0,0,0.6)');
            c.fillStyle = gr;
            c.fillRect(0, h * 0.86, w, h * 0.14);
        } else if (B.wall === 'grid') {
            // Sol quadrillé en perspective (synthwave discret)
            const hy = h * 0.74;
            c.save();
            c.beginPath();
            c.rect(0, hy, w, h - hy);
            c.clip();
            c.strokeStyle = B.accent;
            c.lineWidth = 1;
            for (let i = -18; i <= 18; i++) {
                c.globalAlpha = 0.16;
                c.beginPath();
                c.moveTo(cx + i * 12, hy);
                c.lineTo(cx + i * w * 0.16, h + 20);
                c.stroke();
            }
            for (let k = 1; k < 14; k++) {
                const y = hy + Math.pow(k / 13, 2.2) * (h - hy);
                c.globalAlpha = 0.05 + (k / 13) * 0.18;
                c.beginPath();
                c.moveTo(0, y);
                c.lineTo(w, y);
                c.stroke();
            }
            c.restore();
            gr = c.createLinearGradient(0, hy - 2, w, hy + 2);
            gr.addColorStop(0, 'rgba(0,0,0,0)');
            gr.addColorStop(0.5, B.accent2);
            gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.globalAlpha = 0.5;
            c.fillStyle = gr;
            c.fillRect(0, hy - 1, w, 2);
            c.globalAlpha = 1;
        } else {
            // Arène TV : panneaux LED verticaux très discrets + estrade
            c.fillStyle = 'rgba(255,255,255,0.018)';
            const step = Math.max(26, R * 0.14);
            for (let x = (cx % step); x < w; x += step) c.fillRect(x, 0, 1, h * 0.8);
            c.strokeStyle = 'rgba(255,255,255,0.045)';
            c.lineWidth = 1;
            [1.48, 1.62].forEach((k) => { c.beginPath(); c.arc(cx, cy, R * k, 0, TAU); c.stroke(); });
            const sy = h * 0.88;
            gr = c.createLinearGradient(0, 0, w, 0);
            gr.addColorStop(0, 'rgba(0,0,0,0)');
            gr.addColorStop(0.25, B.accent2);
            gr.addColorStop(0.5, '#ffffff');
            gr.addColorStop(0.75, B.accent);
            gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.globalAlpha = 0.22;
            c.fillStyle = gr;
            c.fillRect(0, sy, w, 2);
            c.globalAlpha = 0.06;
            c.fillRect(0, sy + 2, w, h - sy);
            c.globalAlpha = 1;
        }

        // Vignettage profond
        gr = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, Math.max(w, h) * 0.78);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(0,0,0,0.72)');
        c.fillStyle = gr;
        c.fillRect(0, 0, w, h);

        // Faisceau de projecteur (sprite)
        const bw = 256, bh = 512;
        beamSprite = document.createElement('canvas');
        beamSprite.width = bw; beamSprite.height = bh;
        const b = beamSprite.getContext('2d');
        const rgb = hexRgb(B.beam);
        const col = (a) => 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')';
        const lg = b.createLinearGradient(0, 0, 0, bh);
        lg.addColorStop(0, col(0.9));
        lg.addColorStop(0.6, col(0.25));
        lg.addColorStop(1, col(0));
        b.fillStyle = lg;
        b.beginPath();
        b.moveTo(bw * 0.44, 0);
        b.lineTo(bw * 0.56, 0);
        b.lineTo(bw, bh);
        b.lineTo(0, bh);
        b.closePath();
        b.fill();
        // bords adoucis
        b.globalCompositeOperation = 'destination-out';
        const eg = b.createLinearGradient(0, 0, bw, 0);
        eg.addColorStop(0, 'rgba(0,0,0,1)');
        eg.addColorStop(0.3, 'rgba(0,0,0,0)');
        eg.addColorStop(0.7, 'rgba(0,0,0,0)');
        eg.addColorStop(1, 'rgba(0,0,0,1)');
        b.fillStyle = eg;
        b.fillRect(0, 0, bw, bh);

        seedCrowd();
        bgDirty = false;
    }

    /* Foule en bokeh + flashs photo + poussières dans la lumière */
    const bokeh = [];
    const motes = [];
    const pops = [];
    for (let i = 0; i < 18; i++) pops.push({ on: false, x: 0, y: 0, t: 0, dur: 0.2, s: 10 });

    function seedCrowd() {
        const g = Board.geom;
        const T = Board.theme();
        const rnd = rng(2024);
        bokeh.length = 0;
        const avoid = g.R * 1.45;
        let tries = 0;
        while (bokeh.length < 48 && tries++ < 800) {
            const x = rnd() * w;
            const y = h * (0.3 + rnd() * 0.72);
            const dx = x - g.cx, dy = y - g.cy;
            if (dx * dx + dy * dy < avoid * avoid) continue;
            const depth = rnd();
            bokeh.push({
                x, y,
                r: 4 + depth * depth * Math.min(28, g.R * 0.09),
                a: 0.05 + (1 - depth) * 0.08 + rnd() * 0.05,
                ph: rnd() * TAU, sp: 0.4 + rnd() * 1.6,
                sprite: DP.FX ? DP.FX.softSprite(T.bg.bokeh[Math.floor(rnd() * T.bg.bokeh.length)]) : null
            });
        }
        motes.length = 0;
        for (let i = 0; i < 36; i++) {
            motes.push({ x: rnd() * w, y: rnd() * h, vx: (rnd() - 0.5) * 6, vy: -2 - rnd() * 5, s: 0.6 + rnd() * 1.4, a: 0.12 + rnd() * 0.25, ph: rnd() * TAU });
        }
    }

    function spawnPop() {
        if (!bokeh.length) return;
        const g = Board.geom;
        let p = null;
        for (let i = 0; i < pops.length; i++) if (!pops[i].on) { p = pops[i]; break; }
        if (!p) return;
        for (let k = 0; k < 8; k++) {
            const x = Math.random() * w, y = h * (0.3 + Math.random() * 0.7);
            const dx = x - g.cx, dy = y - g.cy;
            if (dx * dx + dy * dy < (g.R * 1.4) * (g.R * 1.4)) continue;
            p.on = true; p.x = x; p.y = y; p.t = -Math.random() * 0.6; p.dur = 0.16 + Math.random() * 0.1;
            p.s = 8 + Math.random() * 14;
            return;
        }
    }

    function drawBackground(dt) {
        if (bgDirty) buildBackground();
        const g = Board.geom, T = Board.theme(), B = T.bg;
        const cam = DP.FX ? DP.FX.camera : null;
        const exc = DP.FX ? DP.FX.excitement : 0;

        // Parallaxe légère : le décor zoome moins que la cible
        const z = cam ? 1 + (cam.zoom - 1) * 0.3 : 1;
        const sx = cam ? cam.shakeX * 0.3 : 0, sy = cam ? cam.shakeY * 0.3 : 0;
        ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (g.cx * (1 - z) + sx), dpr * (g.cy * (1 - z) + sy));
        ctx.drawImage(bg, 0, 0, w, h);

        ctx.globalCompositeOperation = 'lighter';

        // Halo du projecteur principal, légère respiration
        const haloS = g.R * 3.4;
        const hx = g.cx + Math.sin(time * 0.23) * g.R * 0.05;
        const hy = g.cy - g.R * 0.25 + Math.cos(time * 0.17) * g.R * 0.03;
        if (DP.FX) {
            ctx.globalAlpha = B.haloA * (0.9 + 0.1 * Math.sin(time * 0.9)) * (1 + exc * 0.6);
            ctx.drawImage(DP.FX.softSprite(B.halo), hx - haloS / 2, hy - haloS / 2, haloS, haloS);
        }

        // Faisceaux croisés venant des cintres
        if (beamSprite) {
            const len = Math.hypot(w * 0.35, g.cy + 40) * 1.15;
            const bw = g.R * 1.5;
            for (let s = -1; s <= 1; s += 2) {
                const ox = g.cx + s * w * 0.34, oy = -30;
                const ang = Math.atan2(g.cy - oy, g.cx - ox) - Math.PI / 2 + Math.sin(time * 0.31 + s) * 0.035;
                ctx.save();
                ctx.translate(ox, oy);
                ctx.rotate(ang);
                ctx.globalAlpha = B.beamA * (0.85 + 0.15 * Math.sin(time * 0.7 + s * 2)) * (1 + exc * 1.2);
                ctx.drawImage(beamSprite, -bw / 2, 0, bw, len);
                ctx.restore();
            }
        }

        // Foule en bokeh
        const flick = 1 + exc * 2.2;
        for (let i = 0; i < bokeh.length; i++) {
            const b = bokeh[i];
            if (!b.sprite) continue;
            const a = b.a * (0.65 + 0.35 * Math.sin(time * b.sp * (1 + exc * 3) + b.ph)) * flick;
            ctx.globalAlpha = a > 1 ? 1 : a;
            const r = b.r * (1 + exc * 0.15);
            ctx.drawImage(b.sprite, b.x - r, b.y - r - exc * 3 * Math.abs(Math.sin(time * 6 + b.ph)), r * 2, r * 2);
        }

        // Flashs photo pendant les temps forts
        if (DP.FX && DP.FX.crowdFlashes > 0) {
            const n = Math.min(DP.FX.crowdFlashes, 18);
            for (let i = 0; i < n; i++) spawnPop();
            DP.FX.crowdFlashes = 0;
        }
        if (DP.FX) {
            const sp = DP.FX.sprite('#ffffff');
            for (let i = 0; i < pops.length; i++) {
                const p = pops[i];
                if (!p.on) continue;
                p.t += dt;
                if (p.t < 0) continue;
                if (p.t >= p.dur) { p.on = false; continue; }
                const k = 1 - p.t / p.dur;
                ctx.globalAlpha = k;
                const s = p.s * (0.6 + k * 0.6);
                ctx.drawImage(sp, p.x - s, p.y - s, s * 2, s * 2);
            }
        }

        // Poussières dans la lumière
        ctx.fillStyle = B.beam;
        for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            m.x += (m.vx + Math.sin(time * 0.5 + m.ph) * 3) * dt;
            m.y += m.vy * dt;
            if (m.y < -4) { m.y = h + 4; m.x = Math.random() * w; }
            if (m.x < -4) m.x = w + 4; else if (m.x > w + 4) m.x = -4;
            const dx = m.x - g.cx, dy = m.y - g.cy;
            const near = 1 - clamp(Math.sqrt(dx * dx + dy * dy) / (g.R * 2.4), 0, 1);
            if (near <= 0.02) continue;
            ctx.globalAlpha = m.a * near * (0.6 + 0.4 * Math.sin(time * 1.3 + m.ph));
            ctx.fillRect(m.x, m.y, m.s, m.s);
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
    }

    /* Anneau néon pulsant (thème néon) ou liseré lumineux de la cible */
    function drawBoardGlow() {
        const T = Board.theme();
        const g = Board.geom;
        const exc = DP.FX ? DP.FX.excitement : 0;
        if (!T.neonRing) return;
        const r = g.R * (Board.SURROUND + 0.035);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = T.neonRing;
        const base = 0.16 + 0.06 * Math.sin(time * 2.2) + exc * 0.25;
        for (let i = 0; i < 3; i++) {
            ctx.globalAlpha = base / (i + 1);
            ctx.lineWidth = g.R * (0.012 + i * 0.022);
            ctx.beginPath();
            ctx.arc(g.cx, g.cy, r, 0, TAU);
            ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
    }

    /* ==========================================================================
       FLÉCHETTES (pseudo-3D)
       ========================================================================== */
    const DARTS_MAX = 10;
    const darts = [];
    for (let i = 0; i < DARTS_MAX; i++) {
        darts.push({
            on: false, state: 0, player: 0, index: 0,
            x: 0, y: 0,                 // point d'impact (normalisé)
            sx: 0, sy: 0, cx: 0, cy: 0, // départ et point de contrôle (px monde)
            t: 0, dur: 0.4,
            ux: 0.4, uy: 0.9, len: 60,  // direction pointe → ailettes une fois plantée
            roll: 0, wob: 9, alpha: 1,
            fx: 0, fy: 0, fvx: 0, fvy: 0, frot: 0, fvr: 0
        });
    }
    const S_FLY = 1, S_PLANTED = 2, S_FALL = 3, S_FADE = 4;

    function takeDart() {
        for (let i = 0; i < DARTS_MAX; i++) if (!darts[i].on) return darts[i];
        let best = darts[0];
        for (let i = 0; i < DARTS_MAX; i++) if (darts[i].state !== S_FLY) { best = darts[i]; break; }
        return best;
    }

    function plantedPose(d) {
        // Orientation : la fléchette sort de la cible vers la caméra (légèrement en bas à droite),
        // la perspective l'écarte un peu du centre. Petite variation par fléchette.
        const jitter = (Math.random() - 0.5) * 0.35;
        let ux = 0.5 + d.x * 0.22, uy = 0.82 + d.y * 0.18;
        const c = Math.cos(jitter), s = Math.sin(jitter);
        const rx = ux * c - uy * s, ry = ux * s + uy * c;
        const n = Math.hypot(rx, ry) || 1;
        d.ux = rx / n; d.uy = ry / n;
        d.len = Board.geom.R * (0.25 + Math.random() * 0.03);
    }

    function onThrown(p) {
        if (!p || !p.target) return;
        aiMark.fading = true;
        const g = Board.geom;
        const d = takeDart();
        d.on = true; d.state = S_FLY; d.alpha = 1;
        d.player = p.playerIndex | 0; d.index = p.dartIndex | 0;
        d.x = p.target.x; d.y = p.target.y;
        d.t = 0; d.dur = Math.max(0.12, (p.durationMs || 400) / 1000);
        const side = d.player === 0 ? 1 : -1;
        d.sx = g.cx + side * g.R * 0.35;
        d.sy = g.h + g.R * 0.55;
        const tx = g.cx + d.x * g.R, ty = g.cy + d.y * g.R;
        d.cx = (d.sx + tx) / 2 + side * g.R * 0.1;
        d.cy = Math.min(d.sy, ty) - g.R * 0.3;
        d.roll = Math.random() * TAU;
        d.wob = 9;
        plantedPose(d);
    }

    function onLanded(p) {
        if (!p) return;
        let d = null;
        for (let i = 0; i < DARTS_MAX; i++) {
            const c = darts[i];
            if (c.on && c.state === S_FLY && c.player === (p.playerIndex | 0) && c.index === (p.dartIndex | 0)) { d = c; break; }
        }
        if (!d) { d = takeDart(); d.on = true; d.player = p.playerIndex | 0; d.index = p.dartIndex | 0; d.roll = Math.random() * TAU; }
        if (typeof p.x === 'number') { d.x = p.x; d.y = p.y; }
        if (!d.len || d.state !== S_FLY) plantedPose(d);
        d.alpha = 1;
        const ring = p.hit && p.hit.ring;
        if (ring === 'bounce') {
            const g = Board.geom;
            d.state = S_FALL;
            d.t = 0;
            d.fx = g.cx + d.x * g.R; d.fy = g.cy + d.y * g.R;
            d.fvx = (Math.random() - 0.5) * g.R * 0.5;
            d.fvy = -g.R * 0.35;
            d.frot = 0; d.fvr = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 4);
        } else {
            d.state = S_PLANTED;
            d.wob = 0;
        }
    }

    function clearDarts() {
        for (let i = 0; i < DARTS_MAX; i++) {
            const d = darts[i];
            if (d.on && d.state !== S_FLY) { d.state = S_FADE; d.t = 0; }
        }
    }

    function updateDarts(dt, sdt) {
        const g = Board.geom;
        for (let i = 0; i < DARTS_MAX; i++) {
            const d = darts[i];
            if (!d.on) continue;
            if (d.state === S_FLY) {
                d.t += dt; // vol en temps réel : synchronisé avec Match (durationMs)
                d.roll += dt * 22;
                if (d.t > d.dur + 1.5) { d.state = S_PLANTED; d.wob = 9; } // filet de sécurité si dart:landed n'arrive jamais
            } else if (d.state === S_PLANTED) {
                d.wob += sdt;
            } else if (d.state === S_FALL) {
                d.t += sdt;
                d.fvy += g.R * 3.2 * sdt;
                d.fx += d.fvx * sdt; d.fy += d.fvy * sdt;
                d.frot += d.fvr * sdt;
                d.alpha = clamp(1 - (d.t - 0.5) / 0.5, 0, 1);
                if (d.t > 1.0) d.on = false;
            } else if (d.state === S_FADE) {
                d.t += dt;
                d.alpha = clamp(1 - d.t / 0.25, 0, 1);
                if (d.t > 0.25) d.on = false;
            }
        }
    }

    /* Dessine une fléchette. (tx,ty) = pointe en px monde ; (ux,uy) = direction pointe → queue ;
       len = longueur projetée ; k = échelle des largeurs ; roll = rotation des ailettes. */
    function drawDart(tx, ty, ux, uy, len, k, roll, color, alpha) {
        const t = tones(color);
        const px = -uy, py = ux; // perpendiculaire
        ctx.globalAlpha = alpha;
        ctx.lineJoin = 'round';

        const ax = (s) => tx + ux * len * s;
        const ay = (s) => ty + uy * len * s;
        const wid = (s) => k * (1 + s * 0.6);

        // Ailettes arrière (dos à la lumière)
        drawFlights(tx, ty, ux, uy, px, py, len, k, roll, t, false);

        // Pointe acier
        let s0 = 0, s1 = 0.17;
        quad(ax(s0), ay(s0), ax(s1), ay(s1), px, py, wid(s0) * 0.18, wid(s1) * 0.5);
        ctx.fillStyle = '#aab3bf';
        ctx.fill();

        // Fût tungstène
        s0 = 0.16; s1 = 0.47;
        quad(ax(s0), ay(s0), ax(s1), ay(s1), px, py, wid(s0) * 1.0, wid(s1) * 1.05);
        ctx.fillStyle = '#8b95a3';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = Math.max(0.5, k * 0.2);
        ctx.stroke();
        // reflet
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = wid(0.3) * 0.32;
        ctx.lineCap = 'round';
        const hlx = px * wid(0.3) * 0.32, hly = py * wid(0.3) * 0.32;
        ctx.beginPath();
        ctx.moveTo(ax(0.19) - hlx, ay(0.19) - hly);
        ctx.lineTo(ax(0.44) - hlx, ay(0.44) - hly);
        ctx.stroke();
        // moletage
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = Math.max(0.6, k * 0.22);
        ctx.beginPath();
        for (let s = 0.22; s < 0.45; s += 0.055) {
            const ww = wid(s) * 0.95;
            ctx.moveTo(ax(s) + px * ww, ay(s) + py * ww);
            ctx.lineTo(ax(s) - px * ww, ay(s) - py * ww);
        }
        ctx.stroke();
        // bague couleur joueur
        quad(ax(0.45), ay(0.45), ax(0.5), ay(0.5), px, py, wid(0.45) * 1.08, wid(0.5) * 1.0);
        ctx.fillStyle = t.base;
        ctx.fill();

        // Tige
        s0 = 0.49; s1 = 0.76;
        quad(ax(s0), ay(s0), ax(s1), ay(s1), px, py, wid(s0) * 0.5, wid(s1) * 0.42);
        ctx.fillStyle = '#16181d';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = Math.max(0.5, k * 0.2);
        ctx.beginPath();
        ctx.moveTo(ax(0.5) - px * wid(0.5) * 0.2, ay(0.5) - py * wid(0.5) * 0.2);
        ctx.lineTo(ax(0.75) - px * wid(0.75) * 0.2, ay(0.75) - py * wid(0.75) * 0.2);
        ctx.stroke();

        // Ailettes avant
        drawFlights(tx, ty, ux, uy, px, py, len, k, roll, t, true);
        ctx.globalAlpha = 1;
    }

    function quad(x0, y0, x1, y1, px, py, w0, w1) {
        ctx.beginPath();
        ctx.moveTo(x0 + px * w0, y0 + py * w0);
        ctx.lineTo(x1 + px * w1, y1 + py * w1);
        ctx.lineTo(x1 - px * w1, y1 - py * w1);
        ctx.lineTo(x0 - px * w0, y0 - py * w0);
        ctx.closePath();
    }

    function drawFlights(tx, ty, ux, uy, px, py, len, k, roll, t, front) {
        const F = k * 5.6;
        const sA = 0.7, sB = 1.0;
        for (let i = 0; i < 4; i++) {
            const phi = roll + i * (Math.PI / 2);
            const depth = Math.sin(phi);
            if ((depth >= 0) !== front) continue;
            const spread = Math.cos(phi);
            const ex = px * spread * F, ey = py * spread * F;
            const dzx = ux * depth * F * 0.25, dzy = uy * depth * F * 0.25;
            const bx0 = tx + ux * len * sA, by0 = ty + uy * len * sA;
            const bx1 = tx + ux * len * sB, by1 = ty + uy * len * sB;
            const mx = tx + ux * len * 0.82, my = ty + uy * len * 0.82;
            ctx.beginPath();
            ctx.moveTo(bx0, by0);
            ctx.lineTo(mx + ex * 0.8 + dzx, my + ey * 0.8 + dzy);
            ctx.lineTo(bx1 + ex * 1.0 + dzx * 1.4, by1 + ey * 1.0 + dzy * 1.4);
            ctx.lineTo(bx1, by1);
            ctx.closePath();
            const lit = Math.abs(spread) * 0.6 + (front ? 0.4 : 0.1);
            ctx.fillStyle = lit > 0.75 ? t.light : (lit > 0.45 ? t.base : (lit > 0.25 ? t.dark : t.deep));
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = Math.max(0.5, k * 0.18);
            ctx.stroke();
        }
    }

    function drawDartShadow(tx, ty, ux, uy, len, k, alpha) {
        const R = Board.geom.R;
        const ex = tx + ux * len * 0.55 + R * 0.015, ey = ty + uy * len * 0.55 + R * 0.10;
        ctx.globalAlpha = 0.28 * alpha;
        ctx.strokeStyle = '#000';
        ctx.lineCap = 'round';
        ctx.lineWidth = k * 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.globalAlpha = 0.18 * alpha;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(ex + ux * k * 2, ey + k * 2, k * 4.2, k * 2.2, Math.atan2(uy, ux), 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    function drawDarts() {
        const g = Board.geom;
        const k0 = Math.max(1.6, g.R * 0.0105);
        // Ombres d'abord (sous toutes les fléchettes)
        for (let i = 0; i < DARTS_MAX; i++) {
            const d = darts[i];
            if (!d.on || (d.state !== S_PLANTED && d.state !== S_FADE)) continue;
            const tx = g.cx + d.x * g.R, ty = g.cy + d.y * g.R;
            drawDartShadow(tx, ty, d.ux, d.uy, d.len, k0, d.alpha);
            // trou d'impact
            ctx.globalAlpha = 0.7 * d.alpha;
            ctx.fillStyle = '#050505';
            ctx.beginPath();
            ctx.arc(tx, ty, k0 * 0.55, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        for (let i = 0; i < DARTS_MAX; i++) {
            const d = darts[i];
            if (!d.on || d.state === S_FLY) continue;
            const color = playerColors[d.player] || PLAYER_COLORS[d.player % 2];
            if (d.state === S_FALL) {
                const c = Math.cos(d.frot), s = Math.sin(d.frot);
                drawDart(d.fx, d.fy, d.ux * c - d.uy * s, d.ux * s + d.uy * c, d.len, k0, d.roll, color, d.alpha);
                continue;
            }
            const tx = g.cx + d.x * g.R, ty = g.cy + d.y * g.R;
            // vibration amortie à l'impact
            const wob = d.wob < 0.6 ? Math.sin(d.wob * 62) * Math.exp(-d.wob * 9) * 0.16 : 0;
            const c = Math.cos(wob), s = Math.sin(wob);
            drawDart(tx, ty, d.ux * c - d.uy * s, d.ux * s + d.uy * c, d.len, k0, d.roll, color, d.alpha);
        }
        // Fléchettes en vol par-dessus tout
        for (let i = 0; i < DARTS_MAX; i++) {
            const d = darts[i];
            if (!d.on || d.state !== S_FLY) continue;
            const raw = clamp(d.t / d.dur, 0, 1);
            const slow = DP.FX && DP.FX.slowMo;
            const p = slow ? 1 - Math.pow(1 - raw, 3.2) : 1 - Math.pow(1 - raw, 1.8);
            const tx = g.cx + d.x * g.R, ty = g.cy + d.y * g.R;
            const q = 1 - p;
            const bx = q * q * d.sx + 2 * q * p * d.cx + p * p * tx;
            const by = q * q * d.sy + 2 * q * p * d.cy + p * p * ty;
            const sc = 1 + 3.4 * Math.pow(q, 1.6);
            // vue de dos : la queue pointe vers la caméra (d'où elle vient), puis prend sa pose finale
            let fx = bx - d.cx, fy = by - d.cy;
            const fn = Math.hypot(fx, fy) || 1;
            fx /= fn; fy /= fn;
            const m = p * p * p;
            let ux = fx * (1 - m) + d.ux * m, uy = fy * (1 - m) + d.uy * m;
            const un = Math.hypot(ux, uy) || 1;
            ux /= un; uy /= un;
            const len = g.R * 0.09 * sc * (1 - p * p) + d.len * p * p;
            // l'ombre apparaît à l'approche
            if (p > 0.6) drawDartShadow(bx, by, ux, uy, len, k0, (p - 0.6) / 0.4);
            drawDart(bx, by, ux, uy, len, k0 * sc, d.roll, playerColors[d.player] || PLAYER_COLORS[d.player % 2], clamp(raw * 6, 0, 1));
        }
    }

    /* ==========================================================================
       VISEUR — mécanique « Souffle » (voir core/aim.js) :
       maintenir = le cercle de dispersion se resserre ; relâcher au plus serré = parfait ;
       trop tard = crispation, le cercle regrossit. Le CERCLE est l'indicateur principal,
       l'anneau de timing autour (rayon figé au début de la charge) le confirme.
       ========================================================================== */
    const SWEET_DEMO = { from: 0.7, to: 0.86, perfectFrom: 0.75, perfectTo: 0.81 };
    const demoAim = { enabled: false, x: 0, y: -0.6, spread: 0.12, charging: false, charge: 0, overhold: 0, sweet: SWEET_DEMO, quality: null, pressure: 0, zone: false };
    const mouseAim = { enabled: false, x: 0, y: 0, spread: 0.12, charging: false, charge: 0, overhold: 0, sweet: SWEET_DEMO, quality: null, pressure: 0, zone: false };
    let mouseChargeStart = 0;
    let aimAlpha = 0, ringAlpha = 0, zoneAlpha = 0, ringRadius = 26, wasCharging = false;
    const last = { x: 0, y: 0, spread: 0.06, charge: 0, from: 0.7, to: 0.86, pFrom: 0.75, pTo: 0.81, pressure: 0, quality: null, overhold: 0, charging: false };
    const hover = {};
    const scr = { x: 0, y: 0 };
    const labelW = new Map();
    const aiMark = { on: false, x: 0, y: 0, code: '', player: 1, a: 0, fading: false };

    /* Simulation locale de la mécanique (démo / absence de DP.Aim) */
    function simulateBreath(a, el) {
        const fill = 0.82;
        a.charge = clamp(el / fill, 0, 1);
        a.overhold = el > fill ? clamp((el - fill) / 0.9, 0, 1) : 0;
        const s = a.sweet, c = a.charge;
        let mult;
        if (a.overhold > 0) { mult = 2.25 + 1.75 * a.overhold; a.quality = 'bad'; }
        else if (c >= s.from && c <= s.to) {
            const inP = c >= s.perfectFrom && c <= s.perfectTo;
            mult = inP ? 1 : 1.2; a.quality = inP ? 'perfect' : 'good';
        } else if (c < s.from) { mult = 1.45 + 2.4 * (s.from - c) / s.from; a.quality = (s.from - c) < 0.07 ? 'ok' : 'bad'; }
        else { mult = 1.6; a.quality = 'ok'; }
        a.spread = 0.035 * mult * (1 + a.pressure * 0.2);
    }

    function getAim() {
        if (DEMO) return demoAim;
        if (DP.Aim && typeof DP.Aim.getState === 'function') {
            try { return DP.Aim.getState(); } catch (e) { return null; }
        }
        if (mouseAim.charging) simulateBreath(mouseAim, (performance.now() - mouseChargeStart) / 1000);
        else { mouseAim.spread = 0.035 * 3.85; mouseAim.quality = null; }
        return mouseAim;
    }

    function updateAim(dt) {
        const a = getAim();
        const on = !!(a && a.enabled);
        const charging = !!(on && a.charging);
        aimAlpha += ((on ? 1 : 0) - aimAlpha) * (1 - Math.exp(-dt * 14));
        if (on) {
            last.x = +a.x || 0; last.y = +a.y || 0;
            last.spread = clamp(+a.spread || 0, 0, 1.2);
            last.pressure = clamp(+a.pressure || 0, 0, 1);
            last.quality = charging ? (a.quality || null) : null;
            last.overhold = clamp(+a.overhold || 0, 0, 1);
            last.charging = charging;
            if (charging) {
                last.charge = clamp(+a.charge || 0, 0, 1);
                const s = a.sweet;
                if (s) {
                    last.from = clamp(+s.from || 0, 0, 1); last.to = clamp(+s.to || 0, 0, 1);
                    last.pFrom = s.perfectFrom != null ? clamp(+s.perfectFrom, 0, 1) : last.from;
                    last.pTo = s.perfectTo != null ? clamp(+s.perfectTo, 0, 1) : last.to;
                }
            }
            if (DP.FX) { DP.FX.lastAim.x = last.x; DP.FX.lastAim.y = last.y; }
            zoneAlpha += ((a.zone ? 1 : 0) - zoneAlpha) * (1 - Math.exp(-dt * 6));
        }
        // rayon de l'anneau figé au début de la charge : le cercle « respire » à l'intérieur
        if (charging && !wasCharging) ringRadius = Math.max(26, last.spread * Board.radius() + 12);
        wasCharging = charging;
        ringAlpha += ((charging ? 1 : 0) - ringAlpha) * (1 - Math.exp(-dt * 16));
        if (aiMark.on) {
            aiMark.a += ((aiMark.fading ? 0 : 1) - aiMark.a) * (1 - Math.exp(-dt * (aiMark.fading ? 10 : 5)));
            if (aiMark.fading && aiMark.a < 0.02) aiMark.on = false;
        }
    }

    function drawAimWorld() {
        if (aimAlpha < 0.02) return;
        const seg = Board.segmentAt(last.x, last.y, hover);
        if (seg.ring === 'miss') return;
        const T = Board.theme();
        const z = DP.FX ? DP.FX.camera.zoom : 1;
        Board.pathSegment(ctx, seg);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.16 * aimAlpha;
        ctx.fillStyle = T.highlight;
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.7 * aimAlpha;
        ctx.strokeStyle = T.highlight;
        ctx.lineWidth = 1.6 / z;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    function ringColor(ring) {
        if (ring === 'triple') return '#ffd45c';
        if (ring === 'double' || ring === 'outer-bull') return '#5dffa8';
        if (ring === 'bull') return '#ff5d75';
        return '#ffffff';
    }

    const Q_COLOR = { perfect: '#2ee88a', good: '#a6f5c8', ok: '#ffe7a3', late: '#ff6a3d', early: '#ffffff' };
    function circleColor() {
        if (!last.charging) return '#ffffff';
        if (last.overhold > 0 || last.charge > last.to) return last.quality === 'ok' ? Q_COLOR.ok : Q_COLOR.late;
        if (last.quality === 'perfect') return Q_COLOR.perfect;
        if (last.quality === 'good') return Q_COLOR.good;
        if (last.quality === 'ok') return Q_COLOR.ok;
        return Q_COLOR.early;
    }

    function arc(x, y, r, a0, a1) { ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); }

    function drawAimOverlay() {
        if (aimAlpha < 0.02) return;
        const cam = DP.FX ? DP.FX.camera : null;
        Board.toCanvas(last.x, last.y, scr);
        const x = scr.x + (cam ? cam.shakeX : 0), y = scr.y + (cam ? cam.shakeY : 0);
        const sp = Math.max(0, last.spread * Board.radius());
        const A = aimAlpha;
        const col = circleColor();
        const perfect = last.charging && last.quality === 'perfect';
        const late = last.charging && (last.overhold > 0 || last.charge > last.to);

        // 1. Cercle de dispersion (zone d'impact probable, ~86 % des fléchettes) = indicateur de timing
        if (sp > 2) {
            ctx.globalAlpha = A * (perfect ? 0.2 : (last.charging ? 0.12 : 0.08));
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(x, y, sp, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = A * 0.6;
            ctx.strokeStyle = 'rgba(0,0,0,0.65)';
            ctx.lineWidth = perfect ? 5 : 3.5;
            ctx.stroke();
            if (late) ctx.setLineDash([5, 4]);
            ctx.globalAlpha = A;
            ctx.strokeStyle = col;
            ctx.lineWidth = perfect ? 2.6 : (last.charging ? 2 : 1.5);
            ctx.stroke();
            if (late) ctx.setLineDash([]);
            if (perfect) {
                // halo « c'est maintenant »
                const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 70);
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = A * (0.25 + pulse * 0.25);
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.arc(x, y, sp + 3, 0, TAU);
                ctx.stroke();
                ctx.globalCompositeOperation = 'source-over';
            }
        }

        // 2. Mire (dorée quand le joueur est « dans la zone »)
        const gap = 4, L = 8;
        ctx.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
            ctx.globalAlpha = A * (pass ? 1 : 0.7);
            ctx.strokeStyle = pass ? (zoneAlpha > 0.5 ? '#ffd45c' : '#ffffff') : 'rgba(0,0,0,0.75)';
            ctx.lineWidth = pass ? 1.6 : 3.6;
            ctx.beginPath();
            ctx.moveTo(x - gap - L, y); ctx.lineTo(x - gap, y);
            ctx.moveTo(x + gap, y); ctx.lineTo(x + gap + L, y);
            ctx.moveTo(x, y - gap - L); ctx.lineTo(x, y - gap);
            ctx.moveTo(x, y + gap); ctx.lineTo(x, y + gap + L);
            ctx.stroke();
        }
        ctx.globalAlpha = A;
        ctx.fillStyle = zoneAlpha > 0.5 ? '#ffd45c' : '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, TAU);
        ctx.fill();

        // 3. Anneau de timing : fenêtre idéale (vert) + cœur parfait (vert vif) + progression
        const rr = last.charging ? Math.max(ringRadius, sp + 8) : Math.max(26, sp + 12);
        if (ringAlpha > 0.02) {
            const RA = ringAlpha * A;
            const start = -Math.PI / 2;
            const ch = last.charge;
            ctx.lineCap = 'butt';
            ctx.globalAlpha = RA * 0.6;
            ctx.strokeStyle = '#05070c';
            ctx.lineWidth = 7;
            arc(x, y, rr, 0, TAU);
            ctx.globalAlpha = RA * 0.22;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            arc(x, y, rr, 0, TAU);
            ctx.globalAlpha = RA * 0.7;
            ctx.strokeStyle = '#1f9d5c';
            ctx.lineWidth = 4;
            arc(x, y, rr, start + last.from * TAU, start + Math.max(last.from + 0.005, last.to) * TAU);
            ctx.globalAlpha = RA;
            ctx.strokeStyle = '#2ee88a';
            ctx.lineWidth = perfect ? 7 : 5;
            arc(x, y, rr, start + last.pFrom * TAU, start + Math.max(last.pFrom + 0.004, last.pTo) * TAU);
            ctx.lineCap = 'round';
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.5;
            if (ch > 0.002) arc(x, y, rr, start, start + ch * TAU);
            const hx = x + Math.cos(start + ch * TAU) * rr, hy = y + Math.sin(start + ch * TAU) * rr;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(hx, hy, perfect ? 5 : 4, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.7)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // 4. Étiquette de la zone visée
        const seg = hover;
        if (seg.ring && seg.ring !== 'miss') {
            const text = seg.label;
            ctx.font = '800 15px ' + Board.FONT;
            let tw = labelW.get(text);
            if (tw === undefined) { tw = ctx.measureText(text).width; labelW.set(text, tw); }
            const pw = tw + 14, ph = 22;
            let lx = x + rr * 0.72 + 8;
            const ly = y - rr * 0.72 - 8 - ph;
            if (lx + pw > w - 6) lx = x - rr * 0.72 - 8 - pw;
            const lc = ringColor(seg.ring);
            ctx.globalAlpha = A * 0.88;
            ctx.fillStyle = '#080a10';
            roundRect(lx, ly, pw, ph, 6);
            ctx.fill();
            ctx.globalAlpha = A;
            ctx.strokeStyle = zoneAlpha > 0.5 ? '#ffd45c' : lc;
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = lc;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, lx + pw / 2, ly + ph / 2 + 1);
        }
        ctx.globalAlpha = 1;
    }

    /* Cible visée par l'IA (discret) : petit réticule fantôme à la couleur de l'adversaire */
    function drawAiMark() {
        if (!aiMark.on || aiMark.a < 0.02) return;
        const cam = DP.FX ? DP.FX.camera : null;
        Board.toCanvas(aiMark.x, aiMark.y, scr);
        const x = scr.x + (cam ? cam.shakeX : 0), y = scr.y + (cam ? cam.shakeY : 0);
        const color = playerColors[aiMark.player] || PLAYER_COLORS[1];
        const pulse = 0.85 + 0.15 * Math.sin(performance.now() / 160);
        const r = 11 * pulse;
        ctx.globalAlpha = aiMark.a * 0.55;
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 3.5;
        arc(x, y, r, 0, TAU);
        ctx.globalAlpha = aiMark.a * 0.8;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3.4]);
        arc(x, y, r, 0, TAU);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
        if (aiMark.code) {
            ctx.font = '800 11px ' + Board.FONT;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(5,7,12,0.85)';
            ctx.strokeText(aiMark.code, x + r + 4, y - r * 0.6);
            ctx.fillText(aiMark.code, x + r + 4, y - r * 0.6);
        }
        ctx.globalAlpha = 1;
    }

    function roundRect(x, y, ww, hh, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + ww - r, y);
        ctx.arcTo(x + ww, y, x + ww, y + r, r);
        ctx.lineTo(x + ww, y + hh - r);
        ctx.arcTo(x + ww, y + hh, x + ww - r, y + hh, r);
        ctx.lineTo(x + r, y + hh);
        ctx.arcTo(x, y + hh, x, y + hh - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
    }

    /* ==========================================================================
       BOUCLE
       ========================================================================== */
    function frame(now) {
        if (!running) return;
        requestAnimationFrame(frame);
        const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
        lastNow = now;
        if (w < 2 || h < 2) return;
        if (DP.FX) DP.FX.update(dt);
        const sdt = dt * (DP.FX ? DP.FX.timeScale : 1);
        time += sdt;

        updateAim(dt);
        updateDarts(dt, sdt);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        drawBackground(sdt);

        Board.applyCamera(ctx, true);
        drawBoardGlow();
        Board.draw(ctx);
        if (DP.FX) DP.FX.drawWorld(ctx);
        drawAimWorld();
        drawDarts();

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (DP.FX) DP.FX.drawOverlay(ctx);
        drawAiMark();
        drawAimOverlay();
        if (DP.FX) DP.FX.drawPost(ctx, w, h);
    }

    function measure() {
        if (!canvas) return;
        const parent = canvas.parentElement;
        let cw = 0, chh = 0;
        if (parent) {
            // clientWidth/Height : taille de mise en page (ignore les transform CSS décoratives de l'UI)
            cw = parent.clientWidth; chh = parent.clientHeight;
            if (chh < 200) chh = Math.max(300, window.innerHeight - Math.max(0, parent.offsetTop));
        } else { cw = window.innerWidth; chh = window.innerHeight; }
        cw = Math.max(1, Math.floor(cw)); chh = Math.max(1, Math.floor(chh));
        const ndpr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (cw === w && chh === h && ndpr === dpr) return;
        w = cw; h = chh; dpr = ndpr;
        // La taille CSS du canvas appartient à l'UI (width/height 100 % de #stage) ; filet si aucun CSS
        if (Math.abs(canvas.clientWidth - w) > 2 || Math.abs(canvas.clientHeight - h) > 2) { canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        Board.layout(w, h, dpr);
        bgDirty = true;
    }

    function setTheme(id) {
        const map = { cyber: 'neon', office: 'pro' };
        const tid = Board.THEMES[id] ? id : (map[id] || 'pro');
        Board.setTheme(tid);
        bgDirty = true;
    }

    function bindMouseFallback() {
        // Viseur de démonstration à la souris tant que DP.Aim n'existe pas
        canvas.addEventListener('pointermove', (e) => {
            if (DP.Aim) return;
            const p = Board.toNormalized(e.clientX, e.clientY);
            mouseAim.x = p.x; mouseAim.y = p.y; mouseAim.enabled = true;
        });
        canvas.addEventListener('pointerleave', () => { if (!DP.Aim) mouseAim.enabled = false; });
        canvas.addEventListener('pointerdown', () => {
            if (DP.Aim) return;
            mouseAim.charging = true; mouseChargeStart = performance.now();
        });
        window.addEventListener('pointerup', () => { mouseAim.charging = false; mouseAim.charge = 0; });
    }

    function init(cv) {
        if (!cv || running) return;
        canvas = cv;
        ctx = canvas.getContext('2d');
        Board.attach(canvas);
        setTheme((DP.Settings && DP.Settings.get('theme')) || 'pro');
        measure();
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(measure);
            if (canvas.parentElement) ro.observe(canvas.parentElement);
        }
        window.addEventListener('resize', measure);
        if (window.matchMedia) {
            try { window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)').addEventListener('change', measure); } catch (e) { /* ignore */ }
        }
        bindMouseFallback();
        running = true;
        lastNow = performance.now();
        requestAnimationFrame(frame);
        if (DEMO) setTimeout(runDemo, 600);
    }

    /* ---------- Bus ---------- */
    function takeColors(view) {
        if (!view || !Array.isArray(view.players)) return;
        view.players.forEach((p, i) => { if (p && p.color) playerColors[i] = p.color; });
    }
    if (DP.bus) {
        DP.bus.on('dart:thrown', onThrown);
        DP.bus.on('dart:landed', onLanded);
        DP.bus.on('turn:start', (p) => { clearDarts(); aiMark.fading = true; });
        DP.bus.on('ai:aim', (p) => {
            if (!p || !p.aim) return;
            aiMark.on = true; aiMark.fading = false; aiMark.a = 0;
            aiMark.x = +p.aim.x || 0; aiMark.y = +p.aim.y || 0;
            aiMark.code = p.code ? String(p.code) : '';
            aiMark.player = p.playerIndex | 0;
        });
        DP.bus.on('match:start', (p) => {
            for (let i = 0; i < DARTS_MAX; i++) darts[i].on = false;
            playerColors[0] = PLAYER_COLORS[0]; playerColors[1] = PLAYER_COLORS[1];
            takeColors(p && p.view);
        });
        DP.bus.on('state:changed', (p) => takeColors(p && p.view));
        DP.bus.on('settings:changed', (p) => { if (p && p.key === 'theme') setTheme(p.value); });
    }

    /* ==========================================================================
       MODE DÉMO (?demo=1) — simule une partie via le bus, pour tester le rendu seul
       ========================================================================== */
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const emit = (e, p) => { if (DP.bus) DP.bus.emit(e, p); };

    function demoPoint(code) {
        const RG = Board.RINGS;
        if (code === 'BOUNCE') return { x: 0, y: -RG.TRIPLE_IN, bounce: true };
        if (code === 'MISS') return { x: 0.52, y: -1.12 };
        const c = Board.zoneCenter(code) || { x: 0, y: 0 };
        const j = code === 'BULL' ? 0.01 : 0.014;
        return { x: c.x + (Math.random() - 0.5) * j, y: c.y + (Math.random() - 0.5) * j };
    }

    function demoHit(pt) {
        if (pt.bounce) return { ring: 'bounce', number: 0, multiplier: 0, points: 0, label: 'REBOND', isDouble: false };
        const s = Board.segmentAt(pt.x, pt.y, {});
        return { ring: s.ring, number: s.number, multiplier: s.multiplier, points: s.points, label: s.label, isDouble: s.isDouble };
    }

    async function demoAimTo(pt, ms) {
        const x0 = demoAim.x, y0 = demoAim.y;
        demoAim.enabled = true;
        const t0 = performance.now();
        for (;;) {
            const k = clamp((performance.now() - t0) / ms, 0, 1);
            const e = k * k * (3 - 2 * k);
            const sway = (1 - k * 0.6) * 0.02;
            demoAim.x = x0 + (pt.x - x0) * e + Math.sin(performance.now() / 170) * sway;
            demoAim.y = y0 + (pt.y - y0) * e + Math.cos(performance.now() / 210) * sway;
            demoAim.spread = 0.035 * 3.85 * (1 + demoAim.pressure * 0.2);
            if (k >= 1) break;
            await sleep(16);
        }
        demoAim.charging = true;
        emit('aim:charge-start', { x: pt.x, y: pt.y });
        // relâche le plus souvent dans la fenêtre parfaite, parfois un peu tard
        const goal = Math.random() < 0.7 ? 0.78 : 0.84;
        const stopEl = goal * 0.82;
        const t1 = performance.now();
        for (;;) {
            const el = (performance.now() - t1) / 1000;
            simulateBreath(demoAim, el);
            const amp = 0.012 * (1 - Math.min(1, demoAim.charge / 0.78) * 0.7);
            demoAim.x = pt.x + Math.sin(performance.now() / 150) * amp;
            demoAim.y = pt.y + Math.cos(performance.now() / 190) * amp;
            if (el >= stopEl) break;
            await sleep(16);
        }
        const quality = demoAim.quality;
        demoAim.charging = false;
        demoAim.enabled = false;
        emit('aim:release', { quality, spread: demoAim.spread, aim: { x: demoAim.x, y: demoAim.y } });
    }

    async function demoVisit(player, codes, opts) {
        const o = opts || {};
        emit('turn:start', { playerIndex: player, isAI: player === 1 });
        await sleep(500);
        let total = 0;
        const hits = [];
        for (let i = 0; i < codes.length; i++) {
            const pt = demoPoint(codes[i]);
            if (o.matchDart && i === codes.length - 1) {
                demoAim.pressure = 0.8;
                emit('moment', { type: 'match-dart', playerIndex: player, text: 'Fléchette de match', value: o.matchDart });
                await sleep(700);
            }
            if (player === 0) await demoAimTo(pt, 650);
            else { emit('ai:aim', { playerIndex: player, aim: { x: pt.x, y: pt.y }, code: codes[i] === 'MISS' ? 'D20' : (codes[i] === 'BOUNCE' ? 'T20' : codes[i]) }); await sleep(650); }
            const slow = DP.FX && DP.FX.slowMo;
            const dur = slow ? 750 : 380;
            emit('dart:thrown', { playerIndex: player, dartIndex: i, target: { x: pt.x, y: pt.y }, durationMs: dur });
            await sleep(dur);
            const hit = demoHit(pt);
            total += hit.points;
            hits.push(hit);
            const last = i === codes.length - 1;
            const checkout = !!(o.checkout && last);
            const isBust = !!(o.bust && last);
            emit('dart:landed', { playerIndex: player, dartIndex: i, x: pt.x, y: pt.y, hit, bust: isBust, checkout });
            if (hit.label === 'T20') emit('moment', { type: 'triple20', playerIndex: player });
            if (hit.ring === 'bull') emit('moment', { type: 'bull', playerIndex: player });
            if (hit.ring === 'bounce') emit('moment', { type: 'bounce-out', playerIndex: player });
            if (isBust) emit('moment', { type: 'bust', playerIndex: player, text: 'Bust' });
            await sleep(350);
        }
        demoAim.pressure = 0;
        if (total === 180) emit('moment', { type: '180', playerIndex: player, text: '180 !', value: 180 });
        else if (total >= 140) emit('moment', { type: 'ton40', playerIndex: player, value: total });
        else if (total >= 100) emit('moment', { type: 'ton', playerIndex: player, value: total });
        emit('visit:end', { playerIndex: player, darts: hits, total, bust: !!o.bust });
        await sleep(1300);
        return total;
    }

    async function runDemo() {
        const view = { players: [{ name: 'Joueur', color: '#f5b301' }, { name: 'Adversaire', color: '#38bdf8' }] };
        for (;;) {
            emit('match:start', { view });
            await sleep(500);
            await demoVisit(0, ['T20', 'T20', 'T20']);
            await demoVisit(1, ['T19', '19', 'T19']);
            await demoVisit(0, ['T20', '1', 'BOUNCE']);
            await demoVisit(1, ['20', 'T20', 'MISS']);
            await demoVisit(0, ['BULL', 'T20', 'D16']);
            await demoVisit(1, ['T20', '20', 'D8'], { bust: true });
            await demoVisit(0, ['8', 'D16'], { matchDart: 32, checkout: true });
            emit('leg:won', { playerIndex: 0, legs: [1, 0], checkout: 40, darts: 14 });
            emit('moment', { type: 'checkout', playerIndex: 0, value: 40 });
            emit('match:won', { winnerIndex: 0, view });
            await sleep(6500);
        }
    }

    DP.Render = {
        init,
        themes: Board.themes,
        setTheme,
        getTheme() { return Board.themeId(); },
        isDemo() { return DEMO; }
    };
})(window.DP);
