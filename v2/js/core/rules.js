/* DARTS PRO v2 — Règles pures : impact, cibles, dispersion, checkouts, X01.
   Propriétaire : équipe gameplay. Aucune dépendance au DOM : testable sous Node.
   Repère : centre (0,0), 1.0 = bord extérieur du double, y vers le bas, 20 en haut. */
(function (DP) {
    'use strict';
    const C = DP.Const;
    const NUMS = C.DARTBOARD_NUMBERS;
    const R = C.RINGS;
    const DEG = Math.PI / 180;

    /* ---------- Impact ---------- */

    /* Angle horaire depuis le haut, en degrés [0, 360). */
    function angleOf(x, y) {
        let a = Math.atan2(x, -y) / DEG;
        if (a < 0) a += 360;
        return a;
    }

    function sectorIndexAt(angleDeg) {
        return Math.floor(((angleDeg + 9) % 360) / 18);
    }

    /* La fléchette est-elle posée pile sur un fil (anneau ou rayon) ? */
    function isOnWire(dist, angleDeg) {
        const w = C.WIRE_HALF_WIDTH;
        const rings = [R.INNER_BULL, R.OUTER_BULL, R.TRIPLE_IN, R.TRIPLE_OUT, R.DOUBLE_IN, R.DOUBLE_OUT];
        for (let i = 0; i < rings.length; i++) if (Math.abs(dist - rings[i]) < w) return true;
        if (dist > R.OUTER_BULL && dist <= R.DOUBLE_OUT) {
            const off = (angleDeg + 9) % 18;               // 0 = sur un rayon
            const arc = Math.min(off, 18 - off) * DEG * dist; // distance au rayon
            if (arc < w) return true;
        }
        return false;
    }

    function makeHit(ring, number, multiplier, label, extra) {
        return Object.assign({
            ring,
            number,
            multiplier,
            points: number * multiplier,
            label,
            isDouble: ring === 'double' || ring === 'bull',
            isTriple: ring === 'triple',
            isBull: ring === 'bull' || ring === 'outer-bull',
            sectorIndex: -1,
            onWire: false
        }, extra || {});
    }

    /* Évalue un impact. opts.bounceChance : probabilité de rebond si la fléchette est sur un fil.
       opts.random : générateur (tests). */
    function evaluateHit(x, y, opts) {
        const o = opts || {};
        const rnd = o.random || Math.random;
        const dist = Math.hypot(x, y);
        const ang = angleOf(x, y);
        const onWire = isOnWire(dist, ang);
        const chance = typeof o.bounceChance === 'number' ? o.bounceChance : C.BOUNCE_CHANCE;

        if (onWire && dist <= R.DOUBLE_OUT + C.WIRE_HALF_WIDTH && rnd() < chance) {
            return makeHit('bounce', 0, 0, 'REBOND', { onWire: true });
        }
        if (dist > R.DOUBLE_OUT) return makeHit('miss', 0, 0, 'RATÉ', { onWire });
        if (dist <= R.INNER_BULL) return makeHit('bull', 25, 2, 'BULL', { onWire });
        if (dist <= R.OUTER_BULL) return makeHit('outer-bull', 25, 1, '25', { onWire });

        const sectorIndex = sectorIndexAt(ang);
        const n = NUMS[sectorIndex];
        if (dist >= R.DOUBLE_IN) return makeHit('double', n, 2, 'D' + n, { sectorIndex, onWire });
        if (dist >= R.TRIPLE_IN && dist <= R.TRIPLE_OUT) return makeHit('triple', n, 3, 'T' + n, { sectorIndex, onWire });
        return makeHit('single', n, 1, String(n), { sectorIndex, onWire });
    }

    /* ---------- Codes de zones ---------- */

    /* 'T20' | 'D16' | 'S5' | '5' | '25' | 'BULL' | '50' | 'SB' | 'DB' → { ring, number, multiplier, value } */
    function parseCode(code) {
        const c = String(code || '').trim().toUpperCase();
        if (c === 'BULL' || c === '50' || c === 'DB' || c === 'D25') return { ring: 'bull', number: 25, multiplier: 2, value: 50 };
        if (c === '25' || c === 'SB' || c === 'OB' || c === 'S25') return { ring: 'outer-bull', number: 25, multiplier: 1, value: 25 };
        const m = /^([SDT]?)(\d{1,2})$/.exec(c);
        if (!m) return null;
        const n = +m[2];
        if (n < 1 || n > 20) return null;
        const mult = m[1] === 'T' ? 3 : m[1] === 'D' ? 2 : 1;
        return { ring: mult === 3 ? 'triple' : mult === 2 ? 'double' : 'single', number: n, multiplier: mult, value: n * mult };
    }

    /* Centre visé d'une zone, en coordonnées normalisées. */
    function targetPoint(code) {
        const p = parseCode(code);
        if (!p) return { x: 0, y: 0 };
        if (p.ring === 'bull') return { x: 0, y: 0 };
        if (p.ring === 'outer-bull') return { x: 0, y: -(R.INNER_BULL + R.OUTER_BULL) / 2 };
        let r = C.SINGLE_AIM_RADIUS;
        if (p.ring === 'triple') r = (R.TRIPLE_IN + R.TRIPLE_OUT) / 2;
        if (p.ring === 'double') r = (R.DOUBLE_IN + R.DOUBLE_OUT) / 2;
        const a = NUMS.indexOf(p.number) * 18 * DEG;
        return { x: Math.sin(a) * r, y: -Math.cos(a) * r };
    }

    /* Dispersion gaussienne autour d'une cible (spread = écart-type par axe, normalisé).
       Même physique pour le joueur et l'IA. */
    function scatter(target, spread) {
        const s = Math.max(0, +spread || 0);
        return {
            x: target.x + DP.util.gauss() * s,
            y: target.y + DP.util.gauss() * s
        };
    }

    /* ---------- Checkouts ---------- */

    const SEGMENTS = [];
    for (let n = 20; n >= 1; n--) SEGMENTS.push('T' + n);
    for (let n = 20; n >= 1; n--) SEGMENTS.push(String(n));
    for (let n = 20; n >= 1; n--) SEGMENTS.push('D' + n);
    SEGMENTS.push('25', 'BULL');
    const VALUE = {};
    SEGMENTS.forEach((s) => { VALUE[s] = parseCode(s).value; });

    /* Préférence de double final (plus petit = mieux) : doubles « qui se divisent bien ». */
    const DOUBLE_PREF = ['D20', 'D16', 'D8', 'D18', 'D12', 'D10', 'D4', 'D14', 'D6', 'D2', 'D19', 'D17',
        'D15', 'D13', 'D11', 'D9', 'D7', 'D5', 'D3', 'D1', 'BULL'];
    function finalCost(seg, doubleOut) {
        if (doubleOut) return DOUBLE_PREF.indexOf(seg);
        if (seg === 'BULL') return 8;
        if (seg === '25') return 6;
        const p = parseCode(seg);
        return p.multiplier === 1 ? 0 : p.multiplier === 2 ? 3 : 2;
    }
    function setupCost(seg) {
        if (seg === 'T20') return 0;
        if (seg === 'T19') return 1;
        if (seg === 'T18') return 2;
        if (seg === 'T17' || seg === 'T16') return 3;
        if (seg === '25') return 7;
        if (seg === 'BULL') return 8;
        const p = parseCode(seg);
        if (p.multiplier === 3) return 5;
        if (p.multiplier === 1) return 4;
        return 9; // un double en préparation est un mauvais choix
    }
    function canFinishOn(seg, doubleOut) {
        return !doubleOut || seg === 'BULL' || seg[0] === 'D';
    }

    const solveCache = new Map();
    /* Meilleure route avec au plus `darts` fléchettes, ou null. */
    function solve(score, doubleOut, darts) {
        const key = score + '|' + (doubleOut ? 1 : 0) + '|' + darts;
        if (solveCache.has(key)) return solveCache.get(key);
        let best = null, bestCost = Infinity;
        const finals = SEGMENTS.filter((s) => canFinishOn(s, doubleOut));
        const consider = (route) => {
            const cost = route.length * 1000 + finalCost(route[route.length - 1], doubleOut) * 10 +
                route.slice(0, -1).reduce((a, s) => a + setupCost(s), 0);
            if (cost < bestCost) { bestCost = cost; best = route; }
        };
        for (let n = 1; n <= darts && !best; n++) {
            if (n === 1) {
                finals.forEach((f) => { if (VALUE[f] === score) consider([f]); });
            } else if (n === 2) {
                SEGMENTS.forEach((a) => finals.forEach((f) => { if (VALUE[a] + VALUE[f] === score) consider([a, f]); }));
            } else {
                SEGMENTS.forEach((a) => SEGMENTS.forEach((b) => finals.forEach((f) => {
                    if (VALUE[a] + VALUE[b] + VALUE[f] === score) consider([a, b, f]);
                })));
            }
        }
        const out = best ? best.join(' ') : null;
        solveCache.set(key, out);
        return out;
    }

    /* Route conseillée (ex. "T20 T20 D20") pour finir `score` avec `dartsLeft` fléchettes. */
    function checkoutRoute(score, doubleOut, dartsLeft) {
        const dOut = doubleOut !== false;
        const darts = dartsLeft == null ? 3 : Math.max(0, Math.min(3, dartsLeft | 0));
        if (!Number.isInteger(score) || score < 1 || darts === 0) return null;
        if (dOut && (score < 2 || score > 170)) return null;
        if (!dOut && score > 180) return null;
        if (dOut && darts === 3 && C.CHECKOUT_TABLE[score]) return C.CHECKOUT_TABLE[score];
        if (dOut && C.CHECKOUT_TABLE[score] && routeDarts(C.CHECKOUT_TABLE[score]).length <= darts) {
            return C.CHECKOUT_TABLE[score];
        }
        return solve(score, dOut, darts);
    }

    function routeDarts(route) {
        return route ? String(route).trim().split(/\s+/) : [];
    }

    /* Nombre minimal de fléchettes pour finir (Infinity si > 3 et non calculable simplement). */
    function minDartsToFinish(score, doubleOut) {
        for (let n = 1; n <= 3; n++) if (checkoutRoute(score, doubleOut, n)) return n;
        return Infinity;
    }

    function isOneDartFinish(score, doubleOut) {
        return !!checkoutRoute(score, doubleOut, 1);
    }

    /* ---------- X01 ---------- */

    /* Applique une fléchette sur un score restant. → { remaining, bust, finished } */
    function x01Apply(remaining, hit, doubleOut) {
        const dOut = doubleOut !== false;
        const next = remaining - (hit.points || 0);
        if (next < 0) return { remaining, bust: true, finished: false };
        if (dOut && next === 1) return { remaining, bust: true, finished: false };
        if (next === 0) {
            if (dOut && !hit.isDouble) return { remaining, bust: true, finished: false };
            return { remaining: 0, bust: false, finished: true };
        }
        return { remaining: next, bust: false, finished: false };
    }

    DP.Rules = {
        evaluateHit,
        targetPoint,
        scatter,
        checkoutRoute,
        routeDarts,
        minDartsToFinish,
        isOneDartFinish,
        x01Apply,
        parseCode,
        segmentValue: (code) => { const p = parseCode(code); return p ? p.value : 0; },
        angleOf,
        sectorIndexAt,
        SEGMENTS: SEGMENTS.slice()
    };
})(window.DP);
