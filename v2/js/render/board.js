/* DARTS PRO v2 — Cible : thèmes, géométrie écran ↔ normalisée, rendu en cache.
   Propriétaire : équipe Visuel. Voir ARCHITECTURE.md.
   Repère normalisé : (0,0) = centre, 1.0 = bord extérieur du double, y vers le bas. */
(function (DP) {
    'use strict';

    const NUMBERS = (typeof DARTBOARD_NUMBERS !== 'undefined') ? DARTBOARD_NUMBERS
        : [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const RG = (typeof RINGS !== 'undefined') ? RINGS
        : { INNER_BULL: 0.042, OUTER_BULL: 0.105, TRIPLE_IN: 0.575, TRIPLE_OUT: 0.640, DOUBLE_IN: 0.935, DOUBLE_OUT: 1.0 };

    const TAU = Math.PI * 2;
    const STEP = TAU / 20;
    const SURROUND = 1.30;      // rayon extérieur du surround (normalisé)
    const NUM_R = 1.145;        // rayon de la couronne des numéros
    const MARGIN = 0.05;        // marge autour de la cible dans le canvas
    const SUPERSAMPLE = 1.35;   // le cache est plus fin que l'écran (zoom caméra sans flou)
    const MAX_CACHE = 3600;     // px max du cache
    const FONT = "'Avenir Next Condensed', 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif";

    /* ---------- Thèmes ---------- */
    const THEMES = {
        pro: {
            id: 'pro', label: 'Pro (TV)',
            dark: '#1c1b1a', light: '#eee1c2', red: '#c8192c', green: '#0a7d45',
            surround: ['#2a2a2f', '#0b0b0d'], side: '#020203',
            wire: ['#ffffff', '#c5ccd6', '#59616d'], wireGlow: null,
            number: '#ffffff', numberGlow: null, brand: 'rgba(255,255,255,0.28)',
            noise: 0.34, fibers: 0.07, lamp: 0.11, neonRing: null, cabinet: null,
            highlight: '#ffffff',
            bg: {
                top: '#111a2e', mid: '#070b15', bottom: '#020306', wall: 'arena',
                halo: '#c6d8ff', haloA: 0.20, beam: '#dbe7ff', beamA: 0.085,
                accent: '#e11d48', accent2: '#3b82f6',
                bokeh: ['#ffd7a1', '#a9c8ff', '#ffffff', '#ff9c8f', '#9ff3ff']
            }
        },
        pub: {
            id: 'pub', label: 'Pub (bar)',
            dark: '#2c2119', light: '#d9c094', red: '#9a1c1c', green: '#1b6436',
            surround: ['#1d1611', '#0a0705'], side: '#050302',
            wire: ['#fff0c2', '#cfa14a', '#6b4914'], wireGlow: null,
            number: '#f4cf72', numberGlow: null, brand: 'rgba(244,207,114,0.30)',
            noise: 0.42, fibers: 0.09, lamp: 0.13, neonRing: null,
            cabinet: ['#6b4424', '#432913', '#22140a'],
            highlight: '#ffe2a0',
            bg: {
                top: '#2b1a0e', mid: '#170d07', bottom: '#060302', wall: 'wood',
                halo: '#ffcf8a', haloA: 0.26, beam: '#ffd9a0', beamA: 0.07,
                accent: '#f59e0b', accent2: '#b45309',
                bokeh: ['#ffb347', '#ffd27a', '#ff8a3d', '#fff1c9']
            }
        },
        neon: {
            id: 'neon', label: 'Néon (soirée)',
            dark: '#0b0e1e', light: '#212b52', red: '#ff2a8a', green: '#16d9f5',
            surround: ['#120d26', '#05030b'], side: '#020106',
            wire: ['#f2fdff', '#8fecff', '#2d6f8f'], wireGlow: 'rgba(34,211,238,0.9)',
            number: '#ffffff', numberGlow: 'rgba(255,42,138,0.95)', brand: 'rgba(143,236,255,0.35)',
            noise: 0.20, fibers: 0.05, lamp: 0.06, neonRing: '#ff2a8a', cabinet: null,
            highlight: '#7ff6ff',
            bg: {
                top: '#140a2a', mid: '#08051a', bottom: '#020108', wall: 'grid',
                halo: '#b16cff', haloA: 0.22, beam: '#ff4fd8', beamA: 0.06,
                accent: '#ff2a8a', accent2: '#22d3ee',
                bokeh: ['#ff2a8a', '#22d3ee', '#a855f7', '#60a5fa']
            }
        }
    };
    const THEME_LIST = Object.keys(THEMES).map((id) => ({ id, label: THEMES[id].label }));

    /* ---------- État ---------- */
    const geom = { w: 0, h: 0, dpr: 1, cx: 0, cy: 0, R: 0 };
    let theme = THEMES.pro;
    let canvasEl = null;
    const cache = document.createElement('canvas');
    let cacheR = 0, cacheHalf = 0, cacheTheme = '', cacheDpr = 0, dirtyAt = 0, lastBuild = 0;
    let noiseTile = null;

    const IDENTITY_CAM = { zoom: 1, x: 0, y: 0, shakeX: 0, shakeY: 0 };
    function cam() { return (DP.FX && DP.FX.camera) || IDENTITY_CAM; }

    /* ---------- Étiquettes pré-calculées (aucune allocation par frame) ---------- */
    const LBL = { single: {}, double: {}, triple: {} };
    NUMBERS.forEach((n) => { LBL.single[n] = String(n); LBL.double[n] = 'D' + n; LBL.triple[n] = 'T' + n; });

    /* ---------- Hasard déterministe (texture identique à chaque redessin) ---------- */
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

    function makeNoiseTile() {
        const size = 160;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const img = g.createImageData(size, size);
        const rnd = rng(1337);
        const raw = new Float32Array(size * size);
        for (let i = 0; i < raw.length; i++) raw[i] = rnd();
        // léger lissage horizontal + vertical : grain de sisal plutôt que bruit numérique
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = y * size + x;
                const l = raw[y * size + ((x + size - 1) % size)];
                const u = raw[((y + size - 1) % size) * size + x];
                const v = raw[i] * 0.6 + l * 0.2 + u * 0.2;
                const c8 = Math.round(70 + v * 115);
                const p = i * 4;
                img.data[p] = img.data[p + 1] = img.data[p + 2] = c8;
                img.data[p + 3] = 255;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }

    /* ---------- Construction du cache ---------- */
    function build() {
        const R = geom.R;
        if (R < 10) return;
        const T = theme;
        const ext = T.cabinet ? 1.66 : 1.48;
        const half = Math.ceil(R * ext);
        const scale = Math.min(geom.dpr * SUPERSAMPLE, MAX_CACHE / (half * 2));
        cache.width = Math.ceil(half * 2 * scale);
        cache.height = cache.width;
        const c = cache.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, cache.width, cache.height);
        c.setTransform(scale, 0, 0, scale, half * scale, half * scale); // origine = centre de la cible

        if (T.cabinet) drawCabinet(c, R, scale, T);

        // Ombre portée de la cible sur le mur (lumière zénithale)
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.8)';
        c.shadowBlur = R * 0.14 * scale;
        c.shadowOffsetY = R * 0.07 * scale;
        c.shadowOffsetX = R * 0.012 * scale;
        c.beginPath();
        c.arc(0, 0, SURROUND * R, 0, TAU);
        c.fillStyle = '#000';
        c.fill();
        c.restore();

        // Épaisseur de la cible (2.5D) : tranche visible sous le surround
        c.beginPath();
        c.arc(0, R * 0.024, SURROUND * R, 0, TAU);
        c.fillStyle = T.side;
        c.fill();

        // Surround
        let g = c.createRadialGradient(0, -R * 0.35, R * 0.9, 0, 0, SURROUND * R);
        g.addColorStop(0, T.surround[0]);
        g.addColorStop(1, T.surround[1]);
        c.beginPath();
        c.arc(0, 0, SURROUND * R, 0, TAU);
        c.fillStyle = g;
        c.fill();

        // Biseau du surround : reflet en haut, ombre en bas
        g = c.createLinearGradient(0, -SURROUND * R, 0, SURROUND * R);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.03)');
        g.addColorStop(0.7, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.45)');
        c.lineWidth = R * 0.016;
        c.strokeStyle = g;
        c.beginPath();
        c.arc(0, 0, SURROUND * R - R * 0.008, 0, TAU);
        c.stroke();

        if (T.neonRing) {
            c.save();
            c.shadowColor = T.neonRing;
            c.shadowBlur = R * 0.05 * scale;
            c.strokeStyle = T.neonRing;
            c.lineWidth = R * 0.008;
            c.beginPath();
            c.arc(0, 0, SURROUND * R - R * 0.02, 0, TAU);
            c.stroke();
            c.restore();
        }

        drawSegments(c, R, T);
        drawTexture(c, R, scale, T);
        drawWires(c, R, scale, T);
        drawNumbers(c, R, scale, T);
        drawBrand(c, R, T);

        cacheR = R;
        cacheHalf = half;
        cacheTheme = T.id;
        cacheDpr = geom.dpr;
        lastBuild = performance.now();
    }

    function drawCabinet(c, R, scale, T) {
        const r = R * 1.56;
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.75)';
        c.shadowBlur = R * 0.16 * scale;
        c.shadowOffsetY = R * 0.08 * scale;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        const g = c.createRadialGradient(-R * 0.3, -R * 0.5, R * 0.2, 0, 0, r);
        g.addColorStop(0, T.cabinet[0]);
        g.addColorStop(0.7, T.cabinet[1]);
        g.addColorStop(1, T.cabinet[2]);
        c.fillStyle = g;
        c.fill();
        c.restore();
        // Veinage du bois
        c.save();
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.clip();
        const rnd = rng(42);
        c.lineWidth = Math.max(0.6, R * 0.004);
        for (let i = 0; i < 90; i++) {
            const y0 = -r + (i / 90) * 2 * r + (rnd() - 0.5) * R * 0.02;
            const amp = R * (0.01 + rnd() * 0.03);
            const freq = 1.5 + rnd() * 2.5;
            const ph = rnd() * TAU;
            c.strokeStyle = rnd() < 0.5 ? 'rgba(20,10,4,0.22)' : 'rgba(255,210,150,0.06)';
            c.beginPath();
            for (let k = 0; k <= 24; k++) {
                const x = -r + (k / 24) * 2 * r;
                const y = y0 + Math.sin(ph + (k / 24) * freq * Math.PI) * amp;
                if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
            c.stroke();
        }
        c.restore();
        // Liseré et biseau
        c.lineWidth = R * 0.02;
        c.strokeStyle = 'rgba(0,0,0,0.55)';
        c.beginPath();
        c.arc(0, 0, r - R * 0.01, 0, TAU);
        c.stroke();
        c.lineWidth = R * 0.006;
        c.strokeStyle = 'rgba(255,215,150,0.18)';
        c.beginPath();
        c.arc(0, 0, r - R * 0.025, Math.PI * 1.05, Math.PI * 1.95);
        c.stroke();
    }

    function drawSegments(c, R, T) {
        for (let i = 0; i < 20; i++) {
            const a0 = -Math.PI / 2 - STEP / 2 + i * STEP;
            const a1 = a0 + STEP;
            const even = i % 2 === 0;
            c.beginPath();
            c.moveTo(0, 0);
            c.arc(0, 0, R * RG.DOUBLE_OUT, a0, a1);
            c.closePath();
            c.fillStyle = even ? T.dark : T.light;
            c.fill();
            const multi = even ? T.red : T.green;
            annulus(c, R * RG.DOUBLE_IN, R * RG.DOUBLE_OUT, a0, a1);
            c.fillStyle = multi;
            c.fill();
            annulus(c, R * RG.TRIPLE_IN, R * RG.TRIPLE_OUT, a0, a1);
            c.fill();
        }
        c.beginPath();
        c.arc(0, 0, R * RG.OUTER_BULL, 0, TAU);
        c.fillStyle = T.green;
        c.fill();
        c.beginPath();
        c.arc(0, 0, R * RG.INNER_BULL, 0, TAU);
        c.fillStyle = T.red;
        c.fill();
    }

    function annulus(c, r0, r1, a0, a1) {
        c.beginPath();
        c.arc(0, 0, r1, a0, a1);
        c.arc(0, 0, r0, a1, a0, true);
        c.closePath();
    }

    function drawTexture(c, R, scale, T) {
        c.save();
        c.beginPath();
        c.arc(0, 0, R * RG.DOUBLE_OUT, 0, TAU);
        c.clip();

        // 1. Grain (bruit procédural) en mode overlay, en pixels du cache
        if (!noiseTile) noiseTile = makeNoiseTile();
        const pat = c.createPattern(noiseTile, 'repeat');
        if (pat) {
            c.save();
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.globalCompositeOperation = 'overlay';
            c.globalAlpha = T.noise;
            c.fillStyle = pat;
            c.fillRect(0, 0, cache.width, cache.height);
            c.restore();
        }

        // 2. Fibres radiales de sisal (deux chemins groupés → deux appels de dessin)
        const rnd = rng(7);
        const count = Math.min(9000, Math.round(R * R * 0.05));
        c.lineWidth = Math.max(0.5, R * 0.0028);
        c.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
            c.beginPath();
            for (let k = 0; k < count / 2; k++) {
                const rr = R * (0.11 + 0.89 * Math.sqrt(rnd()));
                const a = rnd() * TAU;
                const len = R * (0.006 + rnd() * 0.012);
                const ca = Math.cos(a), sa = Math.sin(a);
                c.moveTo(ca * rr, sa * rr);
                c.lineTo(ca * (rr + len), sa * (rr + len));
            }
            c.strokeStyle = pass === 0 ? 'rgba(0,0,0,1)' : 'rgba(255,250,235,1)';
            c.globalAlpha = T.fibers * (pass === 0 ? 1 : 0.8);
            c.stroke();
        }
        c.globalAlpha = 1;

        // 3. Éclairage : spot zénithal + vignettage des bords
        const g = c.createRadialGradient(-R * 0.18, -R * 0.42, R * 0.02, 0, 0, R * 1.05);
        g.addColorStop(0, 'rgba(255,248,228,' + T.lamp + ')');
        g.addColorStop(0.55, 'rgba(255,248,228,0)');
        g.addColorStop(0.82, 'rgba(0,0,0,0.08)');
        g.addColorStop(1, 'rgba(0,0,0,0.34)');
        c.fillStyle = g;
        c.fillRect(-R, -R, R * 2, R * 2);
        c.restore();

        // Bord du sisal enfoncé dans le surround
        c.lineWidth = R * 0.014;
        c.strokeStyle = 'rgba(0,0,0,0.55)';
        c.beginPath();
        c.arc(0, 0, R * RG.DOUBLE_OUT + R * 0.007, 0, TAU);
        c.stroke();
    }

    function wirePath(R) {
        const p = new Path2D();
        const rings = [RG.INNER_BULL, RG.OUTER_BULL, RG.TRIPLE_IN, RG.TRIPLE_OUT, RG.DOUBLE_IN, RG.DOUBLE_OUT];
        rings.forEach((r) => { p.moveTo(R * r, 0); p.arc(0, 0, R * r, 0, TAU); });
        for (let i = 0; i < 20; i++) {
            const a = -Math.PI / 2 - STEP / 2 + i * STEP;
            const ca = Math.cos(a), sa = Math.sin(a);
            p.moveTo(ca * R * RG.OUTER_BULL, sa * R * RG.OUTER_BULL);
            p.lineTo(ca * R * (RG.DOUBLE_OUT + 0.012), sa * R * (RG.DOUBLE_OUT + 0.012));
        }
        return p;
    }

    function drawWires(c, R, scale, T) {
        const ww = Math.max(0.9, R * 0.0058);
        const p = wirePath(R);
        c.lineCap = 'round';
        // Ombre des fils sur le sisal
        c.save();
        c.translate(ww * 0.45, ww * 1.0);
        c.strokeStyle = 'rgba(0,0,0,0.5)';
        c.lineWidth = ww * 1.25;
        c.stroke(p);
        c.restore();
        // Fil métallique (dégradé directionnel)
        const g = c.createLinearGradient(-R, -R, R, R);
        g.addColorStop(0, T.wire[0]);
        g.addColorStop(0.45, T.wire[1]);
        g.addColorStop(1, T.wire[2]);
        c.save();
        if (T.wireGlow) {
            c.shadowColor = T.wireGlow;
            c.shadowBlur = R * 0.018 * scale;
        }
        c.strokeStyle = g;
        c.lineWidth = ww;
        c.stroke(p);
        c.restore();
        // Reflet spéculaire fin
        const s = c.createLinearGradient(-R * 0.6, -R * 0.9, R * 0.3, R * 0.5);
        s.addColorStop(0, 'rgba(255,255,255,0.85)');
        s.addColorStop(0.5, 'rgba(255,255,255,0.25)');
        s.addColorStop(1, 'rgba(255,255,255,0)');
        c.save();
        c.translate(-ww * 0.18, -ww * 0.22);
        c.strokeStyle = s;
        c.lineWidth = ww * 0.38;
        c.stroke(p);
        c.restore();
    }

    function drawNumbers(c, R, scale, T) {
        // Anneau métallique porte-numéros
        c.lineWidth = Math.max(0.8, R * 0.005);
        c.strokeStyle = 'rgba(255,255,255,0.10)';
        c.beginPath();
        c.arc(0, 0, R * 1.225, 0, TAU);
        c.stroke();

        c.save();
        c.font = '700 ' + Math.round(R * 0.118) + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = T.number;
        if (T.numberGlow) {
            c.shadowColor = T.numberGlow;
            c.shadowBlur = R * 0.03 * scale;
        } else {
            c.shadowColor = 'rgba(0,0,0,0.85)';
            c.shadowBlur = R * 0.01 * scale;
            c.shadowOffsetY = R * 0.006 * scale;
        }
        for (let i = 0; i < 20; i++) {
            const a = -Math.PI / 2 + i * STEP;
            c.fillText(String(NUMBERS[i]), Math.cos(a) * R * NUM_R, Math.sin(a) * R * NUM_R + R * 0.004);
        }
        c.restore();
    }

    function drawBrand(c, R, T) {
        const text = 'DARTS PRO';
        const r = R * 1.262;
        c.save();
        c.font = '700 ' + Math.max(7, Math.round(R * 0.04)) + 'px ' + FONT;
        c.fillStyle = T.brand;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const stepA = 0.045;
        const start = Math.PI / 2 + stepA * (text.length - 1) / 2;
        for (let i = 0; i < text.length; i++) {
            const a = start - i * stepA;
            c.save();
            c.translate(Math.cos(a) * r, Math.sin(a) * r);
            c.rotate(a - Math.PI / 2);
            c.fillText(text[i], 0, 0);
            c.restore();
        }
        c.restore();
    }

    /* ---------- Géométrie : zone sous un point ---------- */
    function segmentAt(x, y, out) {
        const o = out || {};
        const r = Math.sqrt(x * x + y * y);
        let idx = Math.round((Math.atan2(y, x) + Math.PI / 2) / STEP);
        idx = ((idx % 20) + 20) % 20;
        const mid = -Math.PI / 2 + idx * STEP;
        const n = NUMBERS[idx];
        o.number = n;
        o.a0 = mid - STEP / 2;
        o.a1 = mid + STEP / 2;
        o.isDouble = false;
        if (r <= RG.INNER_BULL) {
            o.ring = 'bull'; o.multiplier = 2; o.points = 50; o.label = 'BULL'; o.number = 25;
            o.r0 = 0; o.r1 = RG.INNER_BULL; o.isDouble = true;
        } else if (r <= RG.OUTER_BULL) {
            o.ring = 'outer-bull'; o.multiplier = 1; o.points = 25; o.label = '25'; o.number = 25;
            o.r0 = RG.INNER_BULL; o.r1 = RG.OUTER_BULL;
        } else if (r < RG.TRIPLE_IN) {
            o.ring = 'single'; o.multiplier = 1; o.points = n; o.label = LBL.single[n];
            o.r0 = RG.OUTER_BULL; o.r1 = RG.TRIPLE_IN;
        } else if (r <= RG.TRIPLE_OUT) {
            o.ring = 'triple'; o.multiplier = 3; o.points = n * 3; o.label = LBL.triple[n];
            o.r0 = RG.TRIPLE_IN; o.r1 = RG.TRIPLE_OUT;
        } else if (r < RG.DOUBLE_IN) {
            o.ring = 'single'; o.multiplier = 1; o.points = n; o.label = LBL.single[n];
            o.r0 = RG.TRIPLE_OUT; o.r1 = RG.DOUBLE_IN;
        } else if (r <= RG.DOUBLE_OUT) {
            o.ring = 'double'; o.multiplier = 2; o.points = n * 2; o.label = LBL.double[n];
            o.r0 = RG.DOUBLE_IN; o.r1 = RG.DOUBLE_OUT; o.isDouble = true;
        } else {
            o.ring = 'miss'; o.multiplier = 0; o.points = 0; o.label = 'RATÉ'; o.number = 0;
            o.r0 = RG.DOUBLE_OUT; o.r1 = SURROUND;
        }
        return o;
    }

    /* Centre d'une zone ('T20', 'D16', 'S5', '20', 'BULL', '25') en coordonnées normalisées. */
    function zoneCenter(code) {
        const s = String(code || '').toUpperCase().trim();
        if (s === 'BULL' || s === 'DB' || s === '50') return { x: 0, y: 0 };
        if (s === '25' || s === 'SB') return { x: 0, y: -(RG.INNER_BULL + RG.OUTER_BULL) / 2 };
        const m = /^([SDT]?)(\d+)$/.exec(s);
        if (!m) return null;
        const n = parseInt(m[2], 10);
        const idx = NUMBERS.indexOf(n);
        if (idx < 0) return null;
        let r = (RG.TRIPLE_OUT + RG.DOUBLE_IN) / 2;
        if (m[1] === 'T') r = (RG.TRIPLE_IN + RG.TRIPLE_OUT) / 2;
        else if (m[1] === 'D') r = (RG.DOUBLE_IN + RG.DOUBLE_OUT) / 2;
        const a = -Math.PI / 2 + idx * STEP;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    }

    /* Trace (beginPath inclus) le contour d'une zone, en px « monde » (repère du canvas sans caméra). */
    function pathSegment(ctx, seg) {
        const R = geom.R, cx = geom.cx, cy = geom.cy;
        ctx.beginPath();
        if (seg.ring === 'bull' || seg.ring === 'outer-bull') {
            ctx.arc(cx, cy, seg.r1 * R, 0, TAU);
            if (seg.r0 > 0) {
                ctx.moveTo(cx + seg.r0 * R, cy);
                ctx.arc(cx, cy, seg.r0 * R, TAU, 0, true);
            }
        } else {
            ctx.arc(cx, cy, seg.r1 * R, seg.a0, seg.a1);
            ctx.arc(cx, cy, seg.r0 * R, seg.a1, seg.a0, true);
            ctx.closePath();
        }
    }

    /* ---------- API ---------- */
    DP.Board = {
        THEMES,
        themes: THEME_LIST,
        FONT,
        SURROUND,
        NUMBERS,
        RINGS: RG,
        geom,

        attach(canvas) { canvasEl = canvas; },

        /* Taille CSS du canvas → géométrie. Le cache est reconstruit au besoin (anti-rafale au resize). */
        layout(w, h, dpr) {
            geom.w = w; geom.h = h; geom.dpr = dpr || 1;
            geom.cx = w / 2; geom.cy = h / 2;
            geom.R = Math.max(40, (Math.min(w, h) / 2) * (1 - MARGIN) / SURROUND);
            dirtyAt = performance.now();
        },

        theme() { return theme; },
        themeId() { return theme.id; },
        setTheme(id) {
            const next = THEMES[id] || THEMES.pro;
            if (next === theme) return;
            theme = next;
            cacheTheme = '';
        },

        /* Dessine la cible (ctx en px monde : transform caméra déjà appliquée). */
        draw(ctx) {
            if (geom.R < 10) return;
            const now = performance.now();
            const stale = cacheR !== geom.R || cacheDpr !== geom.dpr;
            if (cacheTheme !== theme.id || cacheR === 0 || (stale && (now - dirtyAt > 120 || now - lastBuild > 400))) build();
            if (!cacheR) return;
            const k = geom.R / cacheR;
            const half = cacheHalf * k;
            ctx.drawImage(cache, geom.cx - half, geom.cy - half, half * 2, half * 2);
        },

        /* Applique au contexte : dpr + caméra (zoom, cadrage, secousse optionnelle). */
        applyCamera(ctx, withShake) {
            const c = cam(), dpr = geom.dpr, z = c.zoom;
            const tx = geom.cx * (1 - z) - c.x * geom.R * z + (withShake ? c.shakeX : 0);
            const ty = geom.cy * (1 - z) - c.y * geom.R * z + (withShake ? c.shakeY : 0);
            ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * tx, dpr * ty);
        },

        /* Coordonnées client (souris) → normalisées, caméra comprise (sans la secousse). */
        toNormalized(clientX, clientY) {
            let sx = clientX, sy = clientY;
            if (canvasEl) {
                const rect = canvasEl.getBoundingClientRect();
                sx -= rect.left; sy -= rect.top;
                if (rect.width > 0 && geom.w > 0) { sx *= geom.w / rect.width; sy *= geom.h / rect.height; }
            }
            const c = cam();
            const k = geom.R * c.zoom || 1;
            return { x: (sx - geom.cx) / k + c.x, y: (sy - geom.cy) / k + c.y };
        },

        /* Normalisé → px CSS relatifs au coin haut-gauche du canvas TEL QU'AFFICHÉ (caméra comprise,
           sans la secousse ; mise à l'échelle CSS du canvas prise en compte).
           Inverse exact de toNormalized : sert à placer des éléments HTML par-dessus la cible. */
        toScreen(x, y, out) {
            const o = DP.Board.toCanvas(x, y, out);
            if (canvasEl && geom.w > 0) {
                const rect = canvasEl.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    o.x *= rect.width / geom.w;
                    o.y *= rect.height / geom.h;
                }
            }
            return o;
        },

        /* Normalisé → px du repère de dessin du canvas (taille de mise en page, avant mise à l'échelle CSS).
           Usage interne au rendu (pas de lecture de layout). */
        toCanvas(x, y, out) {
            const c = cam();
            const k = geom.R * c.zoom;
            const o = out || {};
            o.x = geom.cx + (x - c.x) * k;
            o.y = geom.cy + (y - c.y) * k;
            return o;
        },

        /* Normalisé → px « monde » (repère du canvas avant caméra). */
        toWorld(x, y, out) {
            const o = out || {};
            o.x = geom.cx + x * geom.R;
            o.y = geom.cy + y * geom.R;
            return o;
        },

        /* Rayon (px CSS à l'écran, zoom compris) du bord extérieur du double. */
        radius() { return geom.R * cam().zoom; },
        center() { return { x: geom.cx, y: geom.cy }; },

        segmentAt,
        zoneCenter,
        pathSegment
    };
})(window.DP);
