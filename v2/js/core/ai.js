/* DARTS PRO v2 — Intelligence artificielle des adversaires (DP.AI).
   Propriétaire : équipe IA. Voir ARCHITECTURE.md.

   Principe :
   - Chaque profil a une dispersion `spread` (écart-type gaussien par axe, en unités
     normalisées de la cible) calibrée par simulation pour coller à sa moyenne réelle,
     et un multiplicateur `doubleMul` appliqué quand il vise un double ou le bull
     (calibré sur son % de checkout).
   - Le choix de cible en X01 vient d'une table de décision calculée par programmation
     dynamique POUR LA PRÉCISION DU JOUEUR : pour chaque score restant et chaque nombre
     de fléchettes restantes, on choisit la zone qui minimise le nombre moyen de volées
     pour finir la manche (en tenant compte des ratés probables, des bust, des doubles
     laissés). Les routes classiques (T20-D20 sur 100, simple 20 pour laisser D20,
     éviter les « bogey numbers », le bull seulement quand il le faut...) émergent
     naturellement, et un joueur faible choisit des routes plus prudentes qu'un pro.
   - Les joueurs de petit niveau ne connaissent pas toujours leurs routes : ils
     retombent parfois sur une logique naïve.
   - Pression (match dart, adversaire en position de finir), forme du jour et style
     modulent la dispersion au moment du lancer. */
(function (DP) {
    'use strict';
    if (!DP) return;

    /* ======================================================================
       OUTILS & GÉOMÉTRIE (repli autonome si DP.Rules n'est pas encore là)
       ====================================================================== */
    const util = DP.util || {};
    const clamp = util.clamp || ((v, a, b) => Math.max(a, Math.min(b, v)));
    const rand = util.rand || ((a, b) => a + Math.random() * (b - a));
    function gauss() {
        if (typeof util.gauss === 'function') return util.gauss();
        let u = 0, v = 0;
        while (u === 0) u = Math.random();
        while (v === 0) v = Math.random();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    /* global RINGS, DARTBOARD_NUMBERS */
    const K = DP.Const || {};
    const R = K.RINGS || ((typeof RINGS !== 'undefined' && RINGS) ? RINGS : null) || {
        INNER_BULL: 0.042, OUTER_BULL: 0.105, TRIPLE_IN: 0.575,
        TRIPLE_OUT: 0.640, DOUBLE_IN: 0.935, DOUBLE_OUT: 1.000
    };
    const NUMBERS = K.DARTBOARD_NUMBERS || ((typeof DARTBOARD_NUMBERS !== 'undefined' && DARTBOARD_NUMBERS) ? DARTBOARD_NUMBERS : null)
        || [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

    const R_TRIPLE = (R.TRIPLE_IN + R.TRIPLE_OUT) / 2;
    const R_DOUBLE = (R.DOUBLE_IN + R.DOUBLE_OUT) / 2;
    const R_SINGLE = K.SINGLE_AIM_RADIUS || 0.79;     // simple extérieur (le plus « large »)

    function rules() { return DP.Rules || null; }

    /* Évaluation d'un impact (repli, sans rebond) — même format que DP.Rules.evaluateHit. */
    function localEvaluate(x, y) {
        const dist = Math.sqrt(x * x + y * y);
        if (dist > R.DOUBLE_OUT) return mkHit('miss', 0, 0, 'RATÉ');
        if (dist <= R.INNER_BULL) return mkHit('bull', 25, 2, 'BULL');
        if (dist <= R.OUTER_BULL) return mkHit('outer-bull', 25, 1, '25');
        let ang = Math.atan2(x, -y) * 180 / Math.PI;
        if (ang < 0) ang += 360;
        const num = NUMBERS[Math.floor(((ang + 9) % 360) / 18)];
        if (dist >= R.DOUBLE_IN) return mkHit('double', num, 2, 'D' + num);
        if (dist >= R.TRIPLE_IN && dist <= R.TRIPLE_OUT) return mkHit('triple', num, 3, 'T' + num);
        return mkHit('single', num, 1, String(num));
    }
    function mkHit(ring, number, multiplier, label) {
        const points = ring === 'miss' ? 0 : number * multiplier;
        return { ring, number, multiplier, points, label, isDouble: ring === 'double' || ring === 'bull' };
    }

    function evaluate(x, y) {
        const r = rules();
        if (r && typeof r.evaluateHit === 'function') {
            try {
                const h = r.evaluateHit(x, y);
                if (h && typeof h.points === 'number') return h;
            } catch (err) { /* repli local */ }
        }
        return localEvaluate(x, y);
    }

    /* Centre d'une zone : 'T20', 'D16', 'S5', 'BULL', '25'. */
    function localTargetPoint(code) {
        if (code === 'BULL') return { x: 0, y: 0 };
        if (code === '25') return { x: 0, y: -(R.INNER_BULL + R.OUTER_BULL) / 2 };
        const kind = code.charAt(0);
        const num = parseInt(code.slice(1), 10);
        const idx = NUMBERS.indexOf(num);
        if (idx < 0) return { x: 0, y: 0 };
        const r = kind === 'T' ? R_TRIPLE : kind === 'D' ? R_DOUBLE : R_SINGLE;
        const a = idx * 18 * Math.PI / 180;
        return { x: Math.sin(a) * r, y: -Math.cos(a) * r };
    }
    const pointCache = new Map();
    function targetPoint(code) {
        const r = rules();
        if (r && typeof r.targetPoint === 'function') {
            try {
                const p = r.targetPoint(code);
                if (p && isFinite(p.x) && isFinite(p.y)) return { x: p.x, y: p.y };
            } catch (err) { /* repli local */ }
        }
        if (!pointCache.has(code)) pointCache.set(code, localTargetPoint(code));
        const p = pointCache.get(code);
        return { x: p.x, y: p.y };
    }

    function scatter(target, spread) {
        const r = rules();
        if (r && typeof r.scatter === 'function') {
            try {
                const p = r.scatter(target, spread);
                if (p && isFinite(p.x) && isFinite(p.y)) return { x: p.x, y: p.y };
            } catch (err) { /* repli local */ }
        }
        return { x: target.x + gauss() * spread, y: target.y + gauss() * spread };
    }

    function codePoints(code) {
        if (code === 'BULL') return 50;
        if (code === '25') return 25;
        const n = parseInt(code.slice(1), 10);
        const k = code.charAt(0);
        return k === 'T' ? 3 * n : k === 'D' ? 2 * n : n;
    }
    function isDoubleCode(code) { return code === 'BULL' || code.charAt(0) === 'D'; }

    /* ======================================================================
       PROFILS (adversaires fictifs)
       spread / doubleMul : calibrés par simulation (501 double out, des milliers
       de manches) pour que la moyenne 3 fléchettes simulée colle à `avg` (±2).
       ====================================================================== */
    const profiles = [
        { id: 'gerard', name: 'Gérard Pouillard', nickname: 'Le Pastis', country: 'France', countryCode: 'FR', flag: '🇫🇷',
          level: 1, avg: 35, checkoutPct: 7, style: 'irrégulier', color: '#f59e0b',
          bio: 'Roi du comptoir depuis 1998, il lance comme il trinque : sans trop viser.',
          spread: 0.2029, doubleMul: 0.84 },
        { id: 'kev', name: 'Kevin Dobbs', nickname: 'La Pinte', country: 'Angleterre', countryCode: 'ENG', flag: '🏴',
          level: 2, avg: 45, checkoutPct: 11, style: 'nerveux', color: '#84cc16',
          bio: 'Capitaine de l’équipe du pub, il tremble dès qu’il reste un double.',
          spread: 0.1332, doubleMul: 0.97 },
        { id: 'sanne', name: 'Sanne Verhoek', nickname: 'La Tulipe', country: 'Pays-Bas', countryCode: 'NL', flag: '🇳🇱',
          level: 3, avg: 53, checkoutPct: 18, style: 'régulier', color: '#fb923c',
          bio: 'Pas spectaculaire, mais elle ne lâche jamais une manche facilement.',
          spread: 0.1124, doubleMul: 1.00 },
        { id: 'bruno', name: 'Bruno Castagnet', nickname: 'Le Marteau', country: 'Belgique', countryCode: 'BE', flag: '🇧🇪',
          level: 4, avg: 60, checkoutPct: 19, style: 'scoreur', color: '#ef4444',
          bio: 'Il cogne le T20 sans relâche… et oublie souvent de finir.',
          spread: 0.0951, doubleMul: 1.10 },
        { id: 'aoife', name: 'Aoife Brennagh', nickname: 'Trèfle', country: 'Irlande', countryCode: 'IE', flag: '🇮🇪',
          level: 5, avg: 67, checkoutPct: 27, style: 'finisseur', color: '#22c55e',
          bio: 'Moyenne modeste, mais une main en or quand il faut trouver le double.',
          spread: 0.0873, doubleMul: 0.94 },
        { id: 'dieter', name: 'Dieter Wolkenhaus', nickname: 'Le Métronome', country: 'Allemagne', countryCode: 'DE', flag: '🇩🇪',
          level: 6, avg: 73, checkoutPct: 27, style: 'régulier', color: '#94a3b8',
          bio: 'Même rythme, même geste, volée après volée. Impossible à déstabiliser.',
          spread: 0.0787, doubleMul: 1.04 },
        { id: 'lenny', name: 'Lenny Moreau', nickname: 'Disco', country: 'France', countryCode: 'FR', flag: '🇫🇷',
          level: 7, avg: 79, checkoutPct: 28, style: 'showman', color: '#e879f9',
          bio: 'Paillettes, chorégraphie et finitions au bull : le public l’adore.',
          spread: 0.0700, doubleMul: 1.14 },
        { id: 'jarrah', name: 'Jarrah Quinlan', nickname: 'Le Cyclone', country: 'Australie', countryCode: 'AU', flag: '🇦🇺',
          level: 8, avg: 84, checkoutPct: 31, style: 'scoreur', color: '#facc15',
          bio: 'Des 180 en rafale, des doubles parfois capricieux.',
          spread: 0.0653, doubleMul: 1.13 },
        { id: 'rui', name: 'Rui Falcão', nickname: 'O Falcão', country: 'Portugal', countryCode: 'PT', flag: '🇵🇹',
          level: 8, avg: 89, checkoutPct: 34, style: 'irrégulier', color: '#14b8a6',
          bio: 'Génial un soir, méconnaissable le lendemain. Personne ne sait lequel viendra.',
          spread: 0.0609, doubleMul: 1.12 },
        { id: 'ewan', name: 'Ewan MacTavish', nickname: 'Le Highlander', country: 'Écosse', countryCode: 'SCO', flag: '🏴',
          level: 9, avg: 94, checkoutPct: 38, style: 'nerveux', color: '#3b82f6',
          bio: 'Un talent immense qui se crispe parfois sur la fléchette décisive.',
          spread: 0.0566, doubleMul: 1.05 },
        { id: 'yuki', name: 'Yuki Tanabe', nickname: 'Shōgun', country: 'Japon', countryCode: 'JP', flag: '🇯🇵',
          level: 10, avg: 98, checkoutPct: 43, style: 'finisseur', color: '#f43f5e',
          bio: 'Calme absolu, regard fixe : chaque double est une formalité.',
          spread: 0.0542, doubleMul: 0.98 },
        { id: 'mats', name: 'Mats Lindqvist', nickname: 'Le Roi du Nord', country: 'Suède', countryCode: 'SE', flag: '🇸🇪',
          level: 10, avg: 102, checkoutPct: 42, style: 'régulier', color: '#a78bfa',
          bio: 'Champion du monde en titre. Il ne gagne pas toujours de beaucoup, mais il gagne.',
          spread: 0.0509, doubleMul: 1.07 }
    ];

    /* Paramètres de style : redirection T19, sensibilité à la pression, variance de forme. */
    const STYLES = {
        'scoreur':    { t19: 0.05, nerve: 1.0, form: 0.05 },
        'finisseur':  { t19: 0.07, nerve: 0.7, form: 0.05 },
        'régulier':   { t19: 0.04, nerve: 0.6, form: 0.025 },
        'irrégulier': { t19: 0.06, nerve: 1.1, form: 0.10 },
        'nerveux':    { t19: 0.05, nerve: 2.0, form: 0.06 },
        'showman':    { t19: 0.08, nerve: 0.9, form: 0.07 }
    };
    const DEFAULT_STYLE = { t19: 0.05, nerve: 1.0, form: 0.05 };

    function getProfile(id) {
        return profiles.find((p) => p.id === id) || null;
    }

    /* Interpolation moyenne → spread à partir des profils calibrés (profils de carrière générés). */
    function spreadForAverage(avg) {
        const pts = profiles.slice().sort((a, b) => a.avg - b.avg);
        if (avg <= pts[0].avg) return pts[0].spread * Math.pow(pts[0].avg / Math.max(10, avg), 0.9);
        const last = pts[pts.length - 1];
        if (avg >= last.avg) return last.spread * Math.pow(last.avg / Math.min(125, avg), 1.6);
        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i];
            if (avg <= b.avg) {
                const t = (avg - a.avg) / Math.max(1e-6, b.avg - a.avg);
                return Math.exp(Math.log(a.spread) + t * (Math.log(b.spread) - Math.log(a.spread)));
            }
        }
        return last.spread;
    }
    /* % de checkout « naturel » d'un joueur de cette moyenne (doubleMul = 1). */
    function naturalCheckoutPct(avg) { return clamp(18 + (avg - 53) * 0.55, 4, 55); }

    /* Normalise un profil (objet, id, ou profil de carrière partiel { avg, checkoutPct, style }). */
    function resolveProfile(p) {
        if (typeof p === 'string') p = getProfile(p);
        if (!p || typeof p !== 'object') p = profiles[4];
        if (typeof p.spread === 'number' && typeof p.doubleMul === 'number' && p._resolved) return p;
        const avg = typeof p.avg === 'number' ? p.avg : 60;
        const spread = typeof p.spread === 'number' ? p.spread : spreadForAverage(avg);
        let doubleMul = p.doubleMul;
        if (typeof doubleMul !== 'number') {
            doubleMul = typeof p.checkoutPct === 'number'
                ? clamp(1 + (naturalCheckoutPct(avg) - p.checkoutPct) / naturalCheckoutPct(avg), 0.7, 1.5)
                : 1;
        }
        const level = typeof p.level === 'number' ? p.level : clamp(Math.round((avg - 35) / 7.4) + 1, 1, 10);
        return Object.assign({}, p, {
            id: p.id || ('anon-' + Math.round(avg)),
            avg, spread, doubleMul, level,
            style: p.style || 'régulier',
            _resolved: true
        });
    }

    function pickOpponent(level) {
        const lv = clamp(Math.round(typeof level === 'number' ? level : 5), 1, 10);
        let best = [], bestD = Infinity;
        profiles.forEach((p) => {
            const d = Math.abs(p.level - lv);
            if (d < bestD) { bestD = d; best = [p]; } else if (d === bestD) best.push(p);
        });
        return best[Math.floor(Math.random() * best.length)];
    }

    /* ======================================================================
       FORME DU JOUR (par match) — réinitialisée à chaque match:start
       ====================================================================== */
    const forms = new Map();
    function styleOf(p) { return STYLES[p.style] || DEFAULT_STYLE; }
    function rollForm(p) {
        const sd = styleOf(p).form;
        return Math.exp(gauss() * sd - sd * sd / 2);
    }
    function formFor(p) {
        if (!forms.has(p.id)) forms.set(p.id, rollForm(p));
        return forms.get(p.id);
    }
    function describeForm(profileOrId) {
        const p = resolveProfile(profileOrId);
        const f = formFor(p);
        if (f < 0.95) return 'en feu';
        if (f > 1.06) return 'dans le dur';
        return 'normal';
    }
    if (DP.bus && typeof DP.bus.on === 'function') {
        DP.bus.on('match:start', () => forms.clear());
    }

    /* ======================================================================
       TABLE DE DÉCISION X01 (programmation dynamique, par niveau de précision)
       ====================================================================== */
    const MAX_SCORE = 501;
    const BUST_PENALTY = 0.15;   // une volée perdue coûte un peu plus que la simple stagnation
    const TARGETS = [];
    for (let n = 1; n <= 20; n++) TARGETS.push('S' + n, 'T' + n, 'D' + n);
    TARGETS.push('25', 'BULL');
    const SCORING_TARGETS = ['T20', 'T19', 'T18', 'T17'].map((c) => TARGETS.indexOf(c));
    const TARGET_PTS = TARGETS.map(codePoints);
    const TARGET_DBL = TARGETS.map(isDoubleCode);

    /* Habitudes de jeu : un vrai joueur ne vise pas n'importe quoi même si c'est
       « mathématiquement » proche. Pénalité (en volées) utilisée pour le CHOIX seulement.
       Infinity = cible exclue. */
    function habitPenalty(ti, s, doubleOut) {
        const code = TARGETS[ti];
        const pts = TARGET_PTS[ti];
        const rest = s - pts;
        /* On ne vise jamais une zone qui fait bust si on la touche. */
        if (rest < 0 || (doubleOut && rest === 1)) return Infinity;
        if (rest === 0 && doubleOut && !TARGET_DBL[ti]) return Infinity;
        const kind = code.charAt(0);
        if (kind === 'T') {
            const n = pts / 3;
            if (n < 10) return Infinity;              // personne ne joue T3 pour se placer
            if (s > 130) return n === 20 ? 0 : n === 19 ? 0.10 : 0.2;
            if (s <= 60) return 0.06;                 // simple + double suffit : on joue le simple
            return 0;
        }
        if (kind === 'S' && s > 100) return s > 130 ? 0.15 : 0.05;  // on se place au simple seulement près de la fin
        if (code === 'BULL' && rest !== 0) return s > 100 ? 0.04 : 0.02;
        if (kind === 'D' && rest !== 0) return 0.02;  // double de placement : rare
        return 0;
    }

    /* Échantillon gaussien fixe (déterministe) → distributions lisses et reproductibles. */
    const SAMPLE_N = 700;
    const SAMPLE = (function () {
        let seed = 1234567;
        const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed + 0.5) / 0x80000000; };
        const out = new Float64Array(SAMPLE_N * 2);
        for (let i = 0; i < SAMPLE_N; i++) {
            const u = rnd(), v = rnd();
            const m = Math.sqrt(-2 * Math.log(u));
            out[2 * i] = m * Math.cos(2 * Math.PI * v);
            out[2 * i + 1] = m * Math.sin(2 * Math.PI * v);
        }
        return out;
    })();

    /* Distribution des résultats en visant `code` avec la dispersion `s`. */
    function outcomeDistribution(code, s) {
        const t = targetPoint(code);
        const acc = new Map();
        for (let i = 0; i < SAMPLE_N; i++) {
            const h = localEvaluate(t.x + SAMPLE[2 * i] * s, t.y + SAMPLE[2 * i + 1] * s);
            const key = h.points * 2 + (h.isDouble ? 1 : 0);
            acc.set(key, (acc.get(key) || 0) + 1);
        }
        const pts = [], dbl = [], prob = [];
        acc.forEach((count, key) => {
            pts.push(key >> 1); dbl.push(key & 1); prob.push(count / SAMPLE_N);
        });
        return { pts, dbl, prob };
    }

    const tableCache = new Map();
    function tableKey(spread, doubleMul, doubleOut) {
        const s = Math.round(spread / 0.0025) * 0.0025;
        const d = Math.round(doubleMul / 0.05) * 0.05;
        return s.toFixed(4) + '|' + d.toFixed(2) + '|' + (doubleOut ? 'D' : 'S');
    }

    function buildTable(spread, doubleMul, doubleOut) {
        const dists = TARGETS.map((code) => outcomeDistribution(code, isDoubleCode(code) ? spread * doubleMul : spread));
        const E = new Float64Array(MAX_SCORE + 1);          // volées restantes en début de volée
        const W = [null, new Float64Array(MAX_SCORE + 1), new Float64Array(MAX_SCORE + 1), new Float64Array(MAX_SCORE + 1)];
        const best = new Int16Array(4 * (MAX_SCORE + 1)).fill(-1);
        const allIdx = TARGETS.map((_, i) => i);
        const penalties = new Float64Array(TARGETS.length * (MAX_SCORE + 1));
        for (let ti = 0; ti < TARGETS.length; ti++) {
            for (let s = 0; s <= MAX_SCORE; s++) penalties[ti * (MAX_SCORE + 1) + s] = habitPenalty(ti, s, doubleOut);
        }

        function finishes(newScore, isDbl) { return newScore === 0 && (!doubleOut || isDbl); }
        function busts(newScore) { return newScore < 0 || (doubleOut && newScore === 1) || newScore === 0; }

        /* Calcule W[1..3][s] pour une valeur supposée de E[s] ; renvoie 1 + W[3][s]. */
        function evalScore(s, Es, record) {
            const cand = s > 170 ? SCORING_TARGETS : allIdx;
            for (let d = 1; d <= 3; d++) {
                let bestV = Infinity, bestI = cand[0];
                let bestScore = Infinity;
                for (let c = 0; c < cand.length; c++) {
                    const ti = cand[c];
                    const pen = penalties[ti * (MAX_SCORE + 1) + s];
                    if (pen === Infinity) continue;
                    const D = dists[ti];
                    let v = 0;
                    for (let k = 0; k < D.pts.length; k++) {
                        const ns = s - D.pts[k];
                        let ov;
                        if (finishes(ns, D.dbl[k])) ov = 0;
                        else if (busts(ns)) ov = Es + BUST_PENALTY;
                        else if (ns === s) ov = d === 1 ? Es : W[d - 1][s];
                        else ov = d === 1 ? E[ns] : W[d - 1][ns];
                        v += D.prob[k] * ov;
                    }
                    if (v + pen < bestScore - 1e-12) { bestScore = v + pen; bestV = v; bestI = ti; }
                }
                if (bestV === Infinity) {
                    /* Aucune cible « propre » (ex. 1 fléchette à 3) : on prend la moins risquée. */
                    bestI = cand[0];
                    bestV = W[d - 1] ? (d === 1 ? Es : W[d - 1][s]) : Es;
                }
                W[d][s] = bestV;
                if (record) best[d * (MAX_SCORE + 1) + s] = bestI;
            }
            return 1 + W[3][s];
        }

        const start = doubleOut ? 2 : 1;
        for (let s = start; s <= MAX_SCORE; s++) {
            /* E[s] = 1 + f(E[s]) : point fixe résolu par sécante (f concave, pente < 1). */
            let x0 = s > start ? E[s - 1] : 3;
            let g0 = evalScore(s, x0, false) - x0;
            let x1 = x0 + g0;
            for (let it = 0; it < 12; it++) {
                const g1 = evalScore(s, x1, false) - x1;
                if (Math.abs(g1) < 1e-7) break;
                const denom = g1 - g0;
                let x2 = Math.abs(denom) > 1e-12 ? x1 - g1 * (x1 - x0) / denom : x1 + g1;
                if (!isFinite(x2) || x2 < 1) x2 = x1 + g1;
                x0 = x1; g0 = g1; x1 = Math.min(x2, 400);
            }
            E[s] = x1;
            evalScore(s, x1, true);
        }
        return { E, W, best, dists, doubleOut };
    }

    /* Valeur (volées restantes attendues) de viser la cible ti à score s avec d fléchettes. */
    function targetValue(table, ti, s, d) {
        const D = table.dists[ti];
        const E = table.E, W = table.W;
        let v = 0;
        for (let k = 0; k < D.pts.length; k++) {
            const ns = s - D.pts[k];
            let ov;
            if (ns === 0 && (!table.doubleOut || D.dbl[k])) ov = 0;
            else if (ns < 0 || ns === 0 || (table.doubleOut && ns === 1)) ov = E[s] + BUST_PENALTY;
            else ov = d === 1 ? E[ns] : W[d - 1][ns];
            v += D.prob[k] * ov;
        }
        return v;
    }

    /* Première fléchette de la route « du manuel » (DP.Rules.checkoutRoute), au format de nos codes. */
    function bookFirstDart(score, doubleOut, darts) {
        const r = rules();
        if (!r || typeof r.checkoutRoute !== 'function') return null;
        let route = null;
        try { route = r.checkoutRoute(score, doubleOut, darts); } catch (err) { return null; }
        if (!route) return null;
        let tok = String(route).trim().split(/[\s-]+/).filter(Boolean)[0];
        if (!tok) return null;
        tok = tok.toUpperCase();
        if (tok === '50' || tok === 'DB') tok = 'BULL';
        if (tok === 'SB' || tok === 'OB' || tok === 'S25') tok = '25';
        if (/^\d+$/.test(tok) && tok !== '25') tok = 'S' + tok;
        return TARGETS.indexOf(tok) >= 0 ? tok : null;
    }

    function getTable(p, doubleOut) {
        const key = tableKey(p.spread, p.doubleMul, doubleOut);
        let t = tableCache.get(key);
        if (!t) {
            t = buildTable(Math.round(p.spread / 0.0025) * 0.0025, Math.round(p.doubleMul / 0.05) * 0.05, doubleOut);
            if (tableCache.size > 48) tableCache.delete(tableCache.keys().next().value);
            tableCache.set(key, t);
        }
        return t;
    }

    /* Pré-calcule les tables des profils (à appeler pendant un écran de chargement si besoin). */
    function warmup(list) {
        (list || profiles).forEach((p) => { getTable(resolveProfile(p), true); });
    }

    /* ======================================================================
       STRATÉGIE X01
       ====================================================================== */
    const BOGEY = new Set([169, 168, 166, 165, 163, 162, 159]);
    function isFinishable(score, doubleOut) {
        if (!doubleOut) return score > 0 && score <= 180;
        return score >= 2 && score <= 170 && !BOGEY.has(score);
    }

    /* Logique naïve d'un joueur qui ne connaît pas ses routes (inspirée de la v1). */
    function naiveX01(score, doubleOut) {
        if (!doubleOut) {
            if (score <= 20) return 'S' + score;
            if (score === 25 || score === 50) return score === 50 ? 'BULL' : '25';
            if (score <= 60 && score % 3 === 0) return 'T' + score / 3;
            if (score <= 40 && score % 2 === 0) return 'D' + score / 2;
            return score > 60 ? 'T20' : 'S20';
        }
        if (score === 50) return 'BULL';
        if (score <= 40 && score % 2 === 0) return 'D' + score / 2;
        if (score < 40) return 'S1';
        if (score <= 60) return 'S' + (score - 40);
        return 'T20';
    }

    function planX01(ctx, p) {
        const score = ctx.score;
        const doubleOut = ctx.doubleOut !== false;
        const darts = clamp(ctx.dartsLeft || 3, 1, 3);
        const st = styleOf(p);
        if (score > MAX_SCORE) return { code: Math.random() < st.t19 ? 'T19' : 'T20', intent: 'scoring' };

        const table = getTable(p, doubleOut);
        const idx = table.best[darts * (MAX_SCORE + 1) + score];
        let code = idx >= 0 ? TARGETS[idx] : 'T20';
        const finishable = isFinishable(score, doubleOut);

        /* Route du manuel (celle que la télé affiche) si elle est quasiment aussi bonne
           pour CE joueur : l'IA reste lisible pour le spectateur. */
        if (finishable && score <= 170) {
            const book = bookFirstDart(score, doubleOut, darts);
            if (book && book !== code) {
                const bi = TARGETS.indexOf(book);
                const vb = targetValue(table, bi, score, darts);
                const vo = targetValue(table, idx, score, darts);
                if (vb - vo < 0.04 + 0.004 * p.level) code = book;
            }
        }

        /* Méconnaissance des routes pour les petits niveaux. */
        const knowledge = clamp(p.level / 10, 0.1, 1);
        if (finishable && score <= 170 && Math.random() < (1 - knowledge) * 0.55) {
            code = naiveX01(score, doubleOut);
        }

        /* Showman : adore finir au bull (170, 167, 164, 161, 50 avec plusieurs fléchettes). */
        if (p.style === 'showman' && score === 50) code = 'BULL';

        /* Redirection T19 en phase de scoring (lit encombré, habitude, envie de changer). */
        if (score > 200 && code === 'T20') {
            const visit = Array.isArray(ctx.visit) ? ctx.visit : [];
            const blocked = visit.some((h) => h && h.label === 'T20');
            if (Math.random() < st.t19 + (blocked ? 0.2 : 0)) code = 'T19';
        }

        const pts = codePoints(code);
        const checkoutAttempt = isDoubleCode(code) || !doubleOut ? pts === score : false;
        return {
            code,
            intent: checkoutAttempt ? 'checkout' : (score <= 170 && finishable ? 'setup' : 'scoring'),
            checkoutAttempt,
            onFinish: finishable && score <= 170
        };
    }

    /* ======================================================================
       STRATÉGIE CRICKET
       modeData attendu : { marks:{20:n,...,25:n}, opponentMarks:{...}, points, opponentPoints }
       ====================================================================== */
    const CRICKET_NUMS = [20, 19, 18, 17, 16, 15, 25];
    function marksOf(obj, n) {
        if (!obj) return 0;
        let v = obj[n];
        if (v === undefined) v = obj[String(n)];
        if (v === undefined && n === 25) v = obj.bull !== undefined ? obj.bull : obj.BULL;
        return typeof v === 'number' ? v : 0;
    }
    function cricketCode(n, p, scoring) {
        if (n === 25) return 'BULL';
        return (p.level >= 4 || scoring) ? 'T' + n : 'S' + n;
    }
    function planCricket(ctx, p) {
        const md = ctx.modeData || {};
        const mine = md.marks || md.myMarks || {};
        const opp = md.opponentMarks || md.oppMarks || {};
        const myPts = typeof md.points === 'number' ? md.points : 0;
        const oppPts = typeof md.opponentPoints === 'number' ? md.opponentPoints : 0;

        const open = CRICKET_NUMS.filter((n) => marksOf(mine, n) < 3);
        const scoring = CRICKET_NUMS.filter((n) => marksOf(mine, n) >= 3 && marksOf(opp, n) < 3);
        const threats = open.filter((n) => marksOf(opp, n) >= 3);
        const live = open.filter((n) => marksOf(opp, n) < 3);
        const behind = myPts < oppPts;

        let n, intent;
        if (behind && scoring.length && (live.length || !threats.length)) {
            /* En retard : on marque des points là où l'adversaire ne peut plus répondre. */
            n = scoring[0]; intent = 'score';
        } else if (threats.length) {
            n = threats[0]; intent = 'defend';
        } else if (live.length) {
            /* On ferme : le plus haut, sauf un numéro presque fermé (2 marques) tout proche. */
            const near = live.find((x) => marksOf(mine, x) === 2);
            n = near && live.indexOf(near) <= 1 ? near : live[0];
            intent = 'close';
        } else if (scoring.length) {
            n = scoring[0]; intent = 'score';
        } else {
            n = 20; intent = 'score';
        }
        return { code: cricketCode(n, p, intent === 'score'), intent, checkoutAttempt: false, onFinish: false };
    }

    /* ======================================================================
       TOUR DE L'HORLOGE
       modeData attendu : { target: 1..20 | 25, ring?: 'single'|'double'|'triple', multiplierAdvances?: bool }
       ====================================================================== */
    function planATC(ctx, p) {
        const md = ctx.modeData || {};
        let t = md.target !== undefined ? md.target : (md.next !== undefined ? md.next : ctx.score);
        if (t === 'BULL' || t === 'bull' || t === 25 || t === 50 || t > 20) return { code: 'BULL', intent: 'atc' };
        t = clamp(parseInt(t, 10) || 1, 1, 20);
        let code = 'S' + t;
        if (md.ring === 'double') code = 'D' + t;
        else if (md.ring === 'triple') code = 'T' + t;
        else if (md.multiplierAdvances && p.level >= 7) code = 'T' + t;
        return { code, intent: 'atc', checkoutAttempt: false, onFinish: false };
    }

    /* ======================================================================
       PRESSION & PLANIFICATION D'UNE FLÉCHETTE
       ====================================================================== */
    function pressureFactor(ctx, p, plan) {
        const md = ctx.modeData || {};
        const st = styleOf(p);
        /* Sang-froid : champ `clutch` 0..100 (carrière) sinon déduit du niveau. */
        const clutch = typeof p.clutch === 'number'
            ? clamp(1.3 - p.clutch / 100, 0.3, 1.3)
            : clamp(1.15 - p.level * 0.07, 0.4, 1.1);
        const nerve = 0.06 * st.nerve * clutch;
        let pr = 0;
        if (plan.checkoutAttempt) {
            pr += 0.6;
            const legs = Array.isArray(md.legs) ? md.legs : null;
            const legsToWin = md.legsToWin || ctx.legsToWin;
            const myIdx = typeof md.myIndex === 'number' ? md.myIndex : 0;
            if (ctx.matchDart || md.matchDart || (legs && legsToWin && legs[myIdx] === legsToWin - 1)) pr += 1.2;
        }
        const oppScore = typeof md.opponentScore === 'number' ? md.opponentScore : null;
        if (oppScore !== null && (ctx.mode || 'x01') === 'x01' && isFinishable(oppScore, ctx.doubleOut !== false)) {
            pr += oppScore <= 40 ? 0.8 : 0.4;
        }
        return 1 + nerve * pr;
    }

    function thinkTime(ctx, p, plan, pressure) {
        let ms = rand(450, 900);
        if (plan.onFinish || plan.intent === 'setup') ms += rand(150, 400);
        if (plan.checkoutAttempt) ms += rand(250, 550);
        if (pressure > 1.08) ms += rand(200, 500);
        if (p.style === 'nerveux') ms *= 1.15;
        if (p.style === 'showman') ms *= 1.1;
        if (p.level >= 9) ms *= 0.9;
        return Math.round(ms);
    }

    function planDart(context) {
        const ctx = context || {};
        const p = resolveProfile(ctx.profile);
        const mode = ctx.mode || 'x01';
        let plan;
        try {
            if (mode === 'cricket') plan = planCricket(ctx, p);
            else if (mode === 'atc') plan = planATC(ctx, p);
            else if (mode === 'x01' && typeof ctx.score === 'number' && ctx.score > 0) plan = planX01(ctx, p);
            else plan = { code: 'T20', intent: 'scoring', checkoutAttempt: false };
        } catch (err) {
            plan = { code: 'T20', intent: 'scoring', checkoutAttempt: false };
        }

        const form = typeof ctx.form === 'number' ? ctx.form : formFor(p);
        const pressure = pressureFactor(ctx, p, plan);
        let spread = p.spread * form * pressure;
        if (isDoubleCode(plan.code)) spread *= p.doubleMul;

        const aim = targetPoint(plan.code);
        const landing = scatter(aim, spread);
        return {
            aim, code: plan.code, landing,
            thinkMs: thinkTime(ctx, p, plan, pressure),
            intent: plan.intent,
            checkoutAttempt: !!plan.checkoutAttempt,
            spread, pressure
        };
    }

    /* ======================================================================
       SIMULATION RAPIDE D'UN MATCH X01 (carrière : autres matchs du tableau)
       ====================================================================== */
    function simulateMatch(profileA, profileB, options) {
        const opts = options || {};
        const legsToWin = Math.max(1, opts.legsToWin || 3);
        const startScore = opts.startScore || 501;
        const doubleOut = opts.doubleOut !== false;
        const P = [resolveProfile(profileA), resolveProfile(profileB)];
        const form = [rollForm(P[0]), rollForm(P[1])];

        const legs = [0, 0], points = [0, 0], darts = [0, 0], s180 = [0, 0], hiCo = [0, 0];
        const atDouble = [0, 0], coHit = [0, 0], tons = [0, 0];
        const log = opts.log ? [] : null;
        let starter = Math.random() < 0.5 ? 0 : 1;
        let guard = 0;

        while (legs[0] < legsToWin && legs[1] < legsToWin && guard++ < 200) {
            const score = [startScore, startScore];
            const legNo = legs[0] + legs[1] + 1;
            let cur = starter;
            let legOver = false;
            let visits = 0;
            while (!legOver && visits++ < 400) {
                const visitStart = score[cur];
                let visitPts = 0;
                let bust = false;
                const labels = log ? [] : null;
                for (let d = 0; d < 3; d++) {
                    const plan = planDart({
                        mode: 'x01', score: score[cur], dartsLeft: 3 - d, doubleOut,
                        profile: P[cur], form: form[cur],
                        modeData: { opponentScore: score[1 - cur], legs, legsToWin, myIndex: cur }
                    });
                    const hit = evaluate(plan.landing.x, plan.landing.y);
                    darts[cur]++;
                    if (labels) labels.push(hit.label);
                    if (plan.checkoutAttempt) atDouble[cur]++;
                    const ns = score[cur] - hit.points;
                    if (ns === 0 && (!doubleOut || hit.isDouble)) {
                        score[cur] = 0; visitPts += hit.points;
                        if (plan.checkoutAttempt) coHit[cur]++;
                        hiCo[cur] = Math.max(hiCo[cur], visitStart);
                        legOver = true;
                        break;
                    }
                    if (ns < 0 || ns === 0 || (doubleOut && ns === 1)) { bust = true; break; }
                    score[cur] = ns; visitPts += hit.points;
                }
                if (bust) { score[cur] = visitStart; visitPts = 0; }
                if (log) log.push({ leg: legNo, player: cur, scoreBefore: visitStart, darts: labels, total: visitPts, bust });
                points[cur] += visitPts;
                if (visitPts === 180) s180[cur]++;
                if (visitPts >= 100) tons[cur]++;
                if (legOver) { legs[cur]++; break; }
                cur = 1 - cur;
            }
            starter = 1 - starter;
        }
        const avg = [0, 1].map((i) => darts[i] ? Math.round(points[i] / darts[i] * 300) / 100 : 0);
        const winner = legs[0] >= legsToWin ? 0 : (legs[1] >= legsToWin ? 1 : (avg[0] >= avg[1] ? 0 : 1));
        const result = {
            winner,
            winnerId: P[winner].id,
            legs: legs.slice(),
            avg,
            s180,
            tons,
            highestCheckout: hiCo,
            checkoutPct: [0, 1].map((i) => atDouble[i] ? Math.round(coHit[i] / atDouble[i] * 1000) / 10 : 0),
            dartsAtDouble: atDouble,
            darts
        };
        if (log) result.visits = log;
        return result;
    }

    DP.AI = {
        profiles,
        getProfile,
        pickOpponent,
        planDart,
        simulateMatch,
        resolveProfile,
        spreadForAverage,
        describeForm,
        warmup,
        resetForms() { forms.clear(); },
        /* Exposé pour l'UI (conseil de route) et les tests. */
        bestTarget(score, dartsLeft, profile, doubleOut) {
            const p = resolveProfile(profile || profiles[profiles.length - 1]);
            const t = getTable(p, doubleOut !== false);
            const i = t.best[clamp(dartsLeft || 3, 1, 3) * (MAX_SCORE + 1) + score];
            return i >= 0 ? TARGETS[i] : null;
        }
    };
})(window.DP);
