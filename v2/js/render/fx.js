/* DARTS PRO v2 — Effets visuels (« juice ») : flash de zone, étiquettes d'impact, particules,
   secousse, ralenti + zoom caméra sur match dart, confettis, désaturation du bust.
   Propriétaire : équipe Visuel. Voir ARCHITECTURE.md.
   Sobre par principe : pas de bannières texte (c'est l'UI), lisibilité d'abord. */
(function (DP) {
    'use strict';

    const TAU = Math.PI * 2;
    const B = () => DP.Board;

    /* ---------- Caméra (lue par DP.Board pour toScreen / toNormalized) ---------- */
    const camera = { zoom: 1, x: 0, y: 0, shakeX: 0, shakeY: 0 };
    const camTarget = { zoom: 1, x: 0, y: 0 };

    let trauma = 0;            // secousse (0..1), décroît
    let timeScale = 1, timeScaleTarget = 1;
    let excitement = 0;        // public : 0..1, anime le décor
    let desat = 0, desatHold = 0;
    let flashA = 0, flashColor = '#ffd36a';
    let clock = 0;             // temps réel (s)
    let matchDart = false, releaseAt = 0;
    let lastImpact = { x: 0, y: 0 };

    /* ---------- Pools (aucune allocation pendant le jeu) ---------- */
    const P_MAX = 700;
    const parts = [];
    for (let i = 0; i < P_MAX; i++) {
        parts.push({ on: false, kind: 0, screen: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, size: 1, color: '#fff', rot: 0, vr: 0, ph: 0 });
    }
    const K_SPARK = 1, K_DUST = 2, K_CONFETTI = 3;
    let pCursor = 0;

    function spawn() {
        for (let n = 0; n < P_MAX; n++) {
            const p = parts[pCursor];
            pCursor = (pCursor + 1) % P_MAX;
            if (!p.on) return p;
        }
        const p = parts[pCursor]; // pool plein : on recycle la plus ancienne
        pCursor = (pCursor + 1) % P_MAX;
        return p;
    }

    const flashes = [];
    for (let i = 0; i < 6; i++) flashes.push({ on: false, t: 0, dur: 0.65, color: '#fff', seg: { ring: '', r0: 0, r1: 0, a0: 0, a1: 0 } });
    const labels = [];
    for (let i = 0; i < 8; i++) labels.push({ on: false, x: 0, y: 0, text: '', sub: '', color: '#fff', t: 0, dur: 1.2, small: false });
    const pulses = [];
    for (let i = 0; i < 10; i++) pulses.push({ on: false, x: 0, y: 0, t: 0, dur: 0.5, r0: 0, r1: 0, color: '#fff', width: 2 });

    function take(pool) {
        let oldest = pool[0];
        for (let i = 0; i < pool.length; i++) {
            if (!pool[i].on) return pool[i];
            if (pool[i].t > oldest.t) oldest = pool[i];
        }
        return oldest;
    }

    /* ---------- Couleurs ---------- */
    const COL = {
        triple: '#ffd45c', double: '#5dffa8', bull: '#ff4d6d', outer: '#5dffa8',
        single: '#ffffff', miss: '#9aa3b2', gold: '#ffcf4a', white: '#ffffff'
    };
    const CONFETTI = ['#ffd45c', '#ffffff', '#ff4d6d', '#38bdf8', '#5dffa8', '#f59e0b'];
    const FONT = () => (B() && B().FONT) || 'Arial, sans-serif';
    let fontMain = '', fontSub = '', fontSmall = '';
    function fonts() {
        if (fontMain) return;
        fontMain = '800 24px ' + FONT();
        fontSub = '700 14px ' + FONT();
        fontSmall = '800 12px ' + FONT();
    }

    /* ---------- Sprites lumineux (cache par couleur) ---------- */
    const spriteCache = new Map();
    function sprite(color) {
        let s = spriteCache.get(color);
        if (s) return s;
        s = document.createElement('canvas');
        s.width = s.height = 128;
        const g = s.getContext('2d');
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, color);
        gr.addColorStop(0.25, color);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = 1;
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
        // cœur plus dense
        const c2 = g.createRadialGradient(64, 64, 0, 64, 64, 40);
        c2.addColorStop(0, 'rgba(255,255,255,0.55)');
        c2.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = c2;
        g.fillRect(0, 0, 128, 128);
        spriteCache.set(color, s);
        return s;
    }
    function softSprite(color) {
        const key = 'soft:' + color;
        let s = spriteCache.get(key);
        if (s) return s;
        s = document.createElement('canvas');
        s.width = s.height = 128;
        const g = s.getContext('2d');
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, color);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
        spriteCache.set(key, s);
        return s;
    }

    /* ---------- Émetteurs ---------- */
    const tmp = { x: 0, y: 0 };

    function sparks(wx, wy, count, color, speed, life) {
        const R = B() ? B().geom.R : 300;
        for (let i = 0; i < count; i++) {
            const p = spawn();
            const a = Math.random() * TAU;
            const v = (0.35 + Math.random() * 0.65) * speed * R;
            p.on = true; p.kind = K_SPARK; p.screen = false;
            p.x = wx; p.y = wy;
            p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - R * 0.25;
            p.g = R * 1.6; p.drag = 3.2;
            p.life = p.max = life * (0.6 + Math.random() * 0.6);
            p.size = 1 + Math.random() * 1.4;
            p.color = (i % 4 === 0) ? COL.white : color;
        }
    }

    function dust(wx, wy, count, color) {
        const R = B() ? B().geom.R : 300;
        for (let i = 0; i < count; i++) {
            const p = spawn();
            const a = Math.random() * TAU;
            const v = (0.1 + Math.random() * 0.3) * R;
            p.on = true; p.kind = K_DUST; p.screen = false;
            p.x = wx; p.y = wy;
            p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - R * 0.1;
            p.g = R * 1.2; p.drag = 4;
            p.life = p.max = 0.35 + Math.random() * 0.35;
            p.size = 0.8 + Math.random() * 1.3;
            p.color = color;
        }
    }

    function confetti(w, h, count) {
        for (let i = 0; i < count; i++) {
            const p = spawn();
            p.on = true; p.kind = K_CONFETTI; p.screen = true;
            p.x = Math.random() * w;
            p.y = -20 - Math.random() * h * 0.5;
            p.vx = (Math.random() - 0.5) * 120;
            p.vy = 60 + Math.random() * 140;
            p.g = 140; p.drag = 0.9;
            p.life = p.max = 4 + Math.random() * 2.5;
            p.size = 5 + Math.random() * 5;
            p.rot = Math.random() * TAU; p.vr = (Math.random() - 0.5) * 9;
            p.ph = Math.random() * TAU;
            p.color = CONFETTI[i % CONFETTI.length];
        }
    }

    function pulse(wx, wy, r0, r1, dur, color, width) {
        const q = take(pulses);
        q.on = true; q.x = wx; q.y = wy; q.t = 0; q.dur = dur; q.r0 = r0; q.r1 = r1; q.color = color; q.width = width;
    }

    function label(wx, wy, text, sub, color, small) {
        if (!small) {
            // une seule étiquette d'impact lisible à la fois : la précédente s'efface vite
            for (let i = 0; i < labels.length; i++) {
                const o = labels[i];
                if (o.on && !o.small && o.dur - o.t > 0.12) o.dur = o.t + 0.12;
            }
        }
        const l = take(labels);
        l.on = true; l.x = wx; l.y = wy; l.text = text; l.sub = sub || ''; l.color = color; l.t = 0;
        l.dur = small ? 0.8 : 1.25; l.small = !!small;
    }

    function flashSegment(x, y, color, dur) {
        if (!B()) return;
        const f = take(flashes);
        B().segmentAt(x, y, f.seg);
        if (f.seg.ring === 'miss') return;
        f.on = true; f.t = 0; f.dur = dur || 0.7; f.color = color;
    }

    /* ---------- Réactions aux événements ---------- */
    function onLanded(p) {
        if (!p || !B()) return;
        const hit = p.hit || {};
        const ring = hit.ring || 'single';
        const R = B().geom.R;
        B().toWorld(p.x || 0, p.y || 0, tmp);
        lastImpact.x = p.x || 0; lastImpact.y = p.y || 0;
        const wx = tmp.x, wy = tmp.y;
        const T = B().theme();

        if (ring === 'bounce') {
            label(wx, wy, hit.label || 'REBOND', '', COL.miss);
            sparks(wx, wy, 7, '#e6ecf5', 0.9, 0.35);
            trauma = Math.min(1, trauma + 0.08);
        } else if (ring === 'miss') {
            label(wx, wy, hit.label || 'RATÉ', '', COL.miss);
            trauma = Math.min(1, trauma + 0.05);
        } else {
            let color = COL.single;
            if (ring === 'triple') color = COL.triple;
            else if (ring === 'double') color = COL.double;
            else if (ring === 'bull') color = COL.bull;
            else if (ring === 'outer-bull') color = COL.outer;
            const pts = hit.points != null ? hit.points : 0;
            const sub = (hit.multiplier > 1 || ring === 'bull') ? String(pts) : '';
            label(wx, wy, hit.label || String(pts), sub, color);
            flashSegment(p.x, p.y, ring === 'single' ? T.highlight : color, ring === 'single' ? 0.5 : 0.75);
            dust(wx, wy, ring === 'single' ? 4 : 6, T.light);
            if (ring === 'triple') {
                sparks(wx, wy, 16, COL.triple, 1.1, 0.55);
                pulse(wx, wy, R * 0.02, R * 0.16, 0.45, COL.triple, 2);
            } else if (ring === 'bull') {
                sparks(wx, wy, 24, COL.bull, 1.25, 0.6);
                pulse(wx, wy, R * 0.02, R * 0.22, 0.55, COL.bull, 2.5);
                excitement = Math.max(excitement, 0.4);
            } else if (ring === 'double' || ring === 'outer-bull') {
                sparks(wx, wy, 6, color, 0.8, 0.4);
                pulse(wx, wy, R * 0.02, R * 0.12, 0.4, color, 1.5);
            }
        }

        if (p.checkout) {
            sparks(wx, wy, 34, COL.gold, 1.5, 0.8);
            pulse(wx, wy, R * 0.03, R * 0.35, 0.7, COL.gold, 3);
            pulse(wx, wy, R * 0.03, R * 0.55, 1.0, COL.gold, 1.5);
            excitement = 1;
            trauma = Math.min(1, trauma + 0.25);
            DP.FX.crowdFlashes += 8;
        }
        if (p.bust) bust();

        if (matchDart) releaseAt = clock + 0.9;
    }

    function bust() {
        desat = 1;
        desatHold = 0.3;
        trauma = Math.min(1, trauma + 0.18);
    }

    function zoneForScore(v) {
        if (v === 50) return 'BULL';
        if (v > 0 && v <= 40 && v % 2 === 0) return 'D' + (v / 2);
        return null;
    }

    function startMatchDart(m) {
        let code = zoneForScore(m && m.value);
        if (!code && m && typeof m.text === 'string') {
            const mm = /\b(D\d{1,2}|BULL)\b/i.exec(m.text);
            if (mm) code = mm[1].toUpperCase();
        }
        let pt = null;
        if (code && DP.Rules && DP.Rules.targetPoint) { try { pt = DP.Rules.targetPoint(code); } catch (e) { pt = null; } }
        if (!pt && code && B()) pt = B().zoneCenter(code);
        if (!pt) pt = { x: 0, y: 0 };
        camTarget.zoom = 1.3;
        camTarget.x = pt.x * 0.55;
        camTarget.y = pt.y * 0.55;
        timeScaleTarget = 0.45;
        matchDart = true;
        releaseAt = Infinity;
    }

    function releaseCamera() {
        camTarget.zoom = 1; camTarget.x = 0; camTarget.y = 0;
        timeScaleTarget = 1;
        matchDart = false;
        releaseAt = Infinity;
    }

    function onMoment(m) {
        if (!m) return;
        B() && B().toWorld(lastImpact.x, lastImpact.y, tmp);
        switch (m.type) {
            case '180':
                trauma = Math.min(1, trauma + 0.55);
                flashA = 0.32; flashColor = '#ffd36a';
                excitement = 1;
                DP.FX.crowdFlashes += 16;
                sparks(tmp.x, tmp.y, 40, COL.gold, 1.8, 0.9);
                break;
            case 'ton40':
                trauma = Math.min(1, trauma + 0.15);
                excitement = Math.max(excitement, 0.7);
                DP.FX.crowdFlashes += 6;
                break;
            case 'ton':
                excitement = Math.max(excitement, 0.45);
                DP.FX.crowdFlashes += 3;
                break;
            case 'high-checkout':
                trauma = Math.min(1, trauma + 0.4);
                flashA = 0.28; flashColor = '#ffd36a';
                excitement = 1;
                DP.FX.crowdFlashes += 14;
                break;
            case 'checkout':
                excitement = Math.max(excitement, 0.8);
                DP.FX.crowdFlashes += 6;
                break;
            case 'bust':
                bust();
                break;
            case 'match-dart':
                startMatchDart(m);
                excitement = Math.max(excitement, 0.5);
                break;
            case 'leg-dart':
                excitement = Math.max(excitement, 0.3);
                break;
            case 'streak': {
                // « Dans la zone » : onde dorée autour du viseur
                excitement = Math.max(excitement, 0.4);
                const a = DP.FX.lastAim;
                if (B()) {
                    B().toWorld(a.x, a.y, tmp);
                    const R = B().geom.R;
                    pulse(tmp.x, tmp.y, R * 0.05, R * 0.3, 0.8, COL.gold, 2.5);
                    pulse(tmp.x, tmp.y, R * 0.05, R * 0.18, 0.6, COL.gold, 1.5);
                }
                break;
            }
            case 'closed':
                excitement = Math.max(excitement, 0.35);
                DP.FX.crowdFlashes += 2;
                break;
            case 'double-missed':
                excitement = Math.max(excitement, 0.15);
                break;
            case 'nine-darter-alive':
                excitement = Math.max(excitement, 0.9);
                DP.FX.crowdFlashes += 8;
                break;
            case 'bull':
                excitement = Math.max(excitement, 0.35);
                break;
            case 'triple20':
                excitement = Math.max(excitement, 0.2);
                break;
            case 'miss-board':
            case 'bounce-out':
                trauma = Math.min(1, trauma + 0.06);
                break;
            default: break;
        }
    }

    function onRelease(p) {
        const q = p && p.quality;
        if (!q || !B()) return;
        const a = (p.aim && typeof p.aim.x === 'number') ? p.aim : DP.FX.lastAim;
        B().toWorld(a.x, a.y, tmp);
        const R = B().geom.R;
        if (q === 'perfect') {
            pulse(tmp.x, tmp.y, R * 0.04, R * 0.2, 0.45, '#2ee88a', 2.5);
            label(tmp.x, tmp.y - R * 0.12, 'PARFAIT', '', '#2ee88a', true);
        } else if (q === 'good') {
            pulse(tmp.x, tmp.y, R * 0.04, R * 0.15, 0.4, '#a6f5c8', 1.5);
            label(tmp.x, tmp.y - R * 0.12, 'BIEN', '', '#a6f5c8', true);
        } else if (q === 'bad') {
            pulse(tmp.x, tmp.y, R * 0.04, R * 0.12, 0.35, '#ff8a3d', 1.5);
        }
    }

    function reset() {
        for (let i = 0; i < P_MAX; i++) parts[i].on = false;
        flashes.forEach((f) => { f.on = false; });
        labels.forEach((l) => { l.on = false; });
        pulses.forEach((q) => { q.on = false; });
        trauma = 0; desat = 0; flashA = 0; excitement = 0;
        releaseCamera();
    }

    /* ---------- Mise à jour ---------- */
    function update(dt) {
        clock += dt;
        if (clock >= releaseAt) releaseCamera();

        const kc = 1 - Math.exp(-dt * 3.2);
        camera.zoom += (camTarget.zoom - camera.zoom) * kc;
        camera.x += (camTarget.x - camera.x) * kc;
        camera.y += (camTarget.y - camera.y) * kc;
        timeScale += (timeScaleTarget - timeScale) * (1 - Math.exp(-dt * 5));

        trauma = Math.max(0, trauma - dt * 1.5);
        const R = B() ? B().geom.R : 300;
        const mag = trauma * trauma * R * 0.045;
        camera.shakeX = mag * (Math.sin(clock * 53.1) + 0.5 * Math.sin(clock * 31.7 + 1.3)) / 1.5;
        camera.shakeY = mag * (Math.cos(clock * 47.3) + 0.5 * Math.sin(clock * 27.9 + 0.7)) / 1.5;

        excitement = Math.max(0, excitement - dt * 0.28);
        if (desatHold > 0) desatHold -= dt; else desat = Math.max(0, desat - dt * 1.3);
        flashA = Math.max(0, flashA - dt * 1.6);

        const sdt = dt * timeScale;
        for (let i = 0; i < P_MAX; i++) {
            const p = parts[i];
            if (!p.on) continue;
            const d = (p.kind === K_CONFETTI) ? dt : sdt;
            p.life -= d;
            if (p.life <= 0) { p.on = false; continue; }
            const dr = Math.exp(-p.drag * d);
            p.vx *= dr; p.vy = p.vy * dr + p.g * d;
            p.x += p.vx * d; p.y += p.vy * d;
            if (p.kind === K_CONFETTI) {
                p.rot += p.vr * d; p.ph += d * 6;
                p.x += Math.sin(p.ph * 0.7) * 20 * d;
            }
        }
        for (let i = 0; i < flashes.length; i++) { const f = flashes[i]; if (f.on && (f.t += sdt) >= f.dur) f.on = false; }
        for (let i = 0; i < labels.length; i++) { const l = labels[i]; if (l.on && (l.t += dt) >= l.dur) l.on = false; }
        for (let i = 0; i < pulses.length; i++) { const q = pulses[i]; if (q.on && (q.t += sdt) >= q.dur) q.on = false; }
    }

    /* ---------- Dessin ---------- */
    // Sous les fléchettes, en px monde (transform caméra appliquée par le renderer)
    function drawWorld(ctx) {
        if (!B()) return;
        const z = camera.zoom;
        for (let i = 0; i < flashes.length; i++) {
            const f = flashes[i];
            if (!f.on) continue;
            const k = 1 - f.t / f.dur;
            const a = k * k;
            B().pathSegment(ctx, f.seg);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = a * 0.42;
            ctx.fillStyle = f.color;
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = a * 0.95;
            ctx.strokeStyle = f.color;
            ctx.lineWidth = 2.4 / z;
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    // Au-dessus de tout, en px écran (dpr seul) : particules, anneaux, étiquettes
    function drawOverlay(ctx) {
        if (!B()) return;
        fonts();
        const g = B().geom, z = camera.zoom;
        const tx = g.cx * (1 - z) - camera.x * g.R * z + camera.shakeX;
        const ty = g.cy * (1 - z) - camera.y * g.R * z + camera.shakeY;

        // Particules monde
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = 0; i < P_MAX; i++) {
            const p = parts[i];
            if (!p.on || p.screen) continue;
            const a = p.life / p.max;
            const sx = p.x * z + tx, sy = p.y * z + ty;
            ctx.globalAlpha = a;
            if (p.kind === K_SPARK) {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * (0.6 + a * 0.6);
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx - p.vx * 0.035 * z, sy - p.vy * 0.035 * z);
                ctx.stroke();
            }
        }
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < P_MAX; i++) {
            const p = parts[i];
            if (!p.on || p.screen || p.kind !== K_DUST) continue;
            ctx.globalAlpha = (p.life / p.max) * 0.7;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * z + tx - p.size / 2, p.y * z + ty - p.size / 2, p.size, p.size);
        }

        // Anneaux d'onde
        for (let i = 0; i < pulses.length; i++) {
            const q = pulses[i];
            if (!q.on) continue;
            const k = q.t / q.dur;
            const e = 1 - (1 - k) * (1 - k);
            ctx.globalAlpha = (1 - k) * 0.9;
            ctx.strokeStyle = q.color;
            ctx.lineWidth = q.width * (1 - k * 0.5);
            ctx.beginPath();
            ctx.arc(q.x * z + tx, q.y * z + ty, (q.r0 + (q.r1 - q.r0) * e) * z, 0, TAU);
            ctx.stroke();
        }

        // Étiquettes flottantes
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round';
        for (let i = 0; i < labels.length; i++) {
            const l = labels[i];
            if (!l.on) continue;
            const k = l.t / l.dur;
            const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : (k < 0.22 ? 1.15 - ((k - 0.12) / 0.1) * 0.15 : 1);
            const a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
            const sx = l.x * z + tx;
            const sy = l.y * z + ty - (l.small ? 0 : 26) - k * 22;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.scale(pop, pop);
            ctx.globalAlpha = a;
            ctx.font = l.small ? fontSmall : fontMain;
            ctx.lineWidth = l.small ? 3 : 5;
            ctx.strokeStyle = 'rgba(5,7,12,0.85)';
            ctx.strokeText(l.text, 0, 0);
            ctx.fillStyle = l.color;
            ctx.fillText(l.text, 0, 0);
            if (l.sub) {
                ctx.font = fontSub;
                ctx.lineWidth = 4;
                ctx.strokeText(l.sub, 0, 16);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(l.sub, 0, 16);
            }
            ctx.restore();
        }
        ctx.globalAlpha = 1;
    }

    // Post-traitement plein écran (px écran) : désaturation, éclat, confettis
    function drawPost(ctx, w, h) {
        if (desat > 0.01) {
            ctx.globalCompositeOperation = 'saturation';
            ctx.globalAlpha = Math.min(1, desat) * 0.9;
            ctx.fillStyle = '#808080';
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'multiply';
            ctx.globalAlpha = Math.min(1, desat) * 0.35;
            ctx.fillStyle = '#7a2a2a';
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over';
        }
        if (flashA > 0.01 && B()) {
            const g = B().geom;
            const s = Math.max(w, h) * 1.3;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashA;
            ctx.drawImage(softSprite(flashColor), g.cx - s / 2, g.cy - s / 2, s, s);
            ctx.globalCompositeOperation = 'source-over';
        }
        // Confettis (px écran)
        const dpr = B() ? B().geom.dpr : 1;
        let any = false;
        for (let i = 0; i < P_MAX; i++) {
            const p = parts[i];
            if (!p.on || p.kind !== K_CONFETTI) continue;
            any = true;
            const c = Math.cos(p.rot), s = Math.sin(p.rot), f = Math.cos(p.ph);
            ctx.setTransform(dpr * c, dpr * s, -dpr * s * f, dpr * c * f, dpr * p.x, dpr * p.y);
            ctx.globalAlpha = Math.min(1, p.life / 0.8);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        }
        if (any) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
    }

    /* ---------- Bus ---------- */
    if (DP.bus) {
        DP.bus.on('dart:landed', onLanded);
        DP.bus.on('moment', onMoment);
        DP.bus.on('aim:release', onRelease);
        DP.bus.on('turn:start', () => { if (matchDart) releaseCamera(); });
        DP.bus.on('match:start', reset);
        DP.bus.on('match:won', () => {
            const g = B() ? B().geom : { w: 800, h: 600 };
            confetti(g.w, g.h, 180);
            excitement = 1;
            flashA = Math.max(flashA, 0.22); flashColor = '#ffd36a';
            DP.FX.crowdFlashes += 20;
            releaseAt = clock + 1.4;
        });
    }

    DP.FX = {
        camera,
        crowdFlashes: 0,                // lu et consommé par le décor (flashs photo dans la foule)
        lastAim: { x: 0, y: 0 },        // position normalisée du viseur, tenue à jour par le renderer
        get excitement() { return excitement; },
        get timeScale() { return timeScale; },
        get slowMo() { return matchDart; },
        update,
        drawWorld,
        drawOverlay,
        drawPost,
        sprite,
        softSprite,
        // API manuelle (tests, autres équipes)
        shake(amount) { trauma = Math.min(1, trauma + (amount || 0.3)); },
        excite(amount) { excitement = Math.max(excitement, amount || 0.5); },
        slowMotion(on, code) { if (on) startMatchDart({ text: code || '' }); else releaseCamera(); },
        confetti(count) { const g = B() ? B().geom : { w: 800, h: 600 }; confetti(g.w, g.h, count || 150); },
        reset
    };
})(window.DP);
