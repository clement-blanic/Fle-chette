/* DARTS PRO v2 — Pack de voix enregistrées (voix d'arbitre du joueur).
   Propriétaire : équipe Son. Voir ARCHITECTURE.md.

   - Catalogue des phrases et fragments à enregistrer (groupés, priorisés).
   - Recomposition des nombres en français (0–180) à partir d'un petit jeu de fragments,
     avec priorité aux nombres enregistrés en entier.
   - Stockage persistant dans IndexedDB (PCM 16 bits mono), export / import en un fichier.
   - Traitement « voix d'arbitre » hors ligne : suppression des silences, transposition plus
     grave sans changer le tempo (rééchantillonnage + WSOLA), EQ, saturation de sono,
     compression. La réverbe de grande salle est appliquée en direct par DP.Audio
     (pour que les fragments enchaînés partagent la même queue de réverbération).

   Aucune dépendance à DP.Audio : les AudioBuffer produits sont lus par DP.Audio.
*/
(function (DP) {
    'use strict';
    if (!DP) return;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const bus = DP.bus || { emit() {}, on() { return () => {}; } };

    /* ------------------------------------------------------------------ */
    /* Catalogue                                                           */
    /* ------------------------------------------------------------------ */
    const UNIT_WORDS = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
        'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];

    const GROUPS = [
        {
            id: 'essentiel', label: 'Essentiel',
            hint: 'Les annonces principales. Enregistrez-les en premier.',
            items: [
                { id: 'game-on', text: 'Game on !', hint: 'Début du match. Franc et sonore.' },
                { id: 's180', text: 'Cent… quatre-vingts !', hint: 'Étirez le « cent », puis lâchez tout sur « quatre-vingts ».' },
                { id: 'no-score', text: 'Pas de score.', hint: 'Volée à zéro. Ton neutre, un peu déçu.' },
                { id: 'bust', text: 'Bust !', hint: 'Score dépassé. Court et sec.' },
                { id: 'leg', text: 'Game shot, et la manche !', hint: 'Manche gagnée.' },
                { id: 'match', text: 'Game shot… et le match !', hint: 'Balle de match réussie : le moment le plus fort.' },
                { id: 'nine', text: 'Le neuf fléchettes est toujours en vie !', hint: 'Six fléchettes parfaites d’affilée.' },
                { id: 'require', text: 'Il vous faut…', hint: 'Ton suspendu : le nombre est enchaîné juste après.' }
            ]
        },
        {
            id: 'nombres', label: 'Nombres',
            hint: 'Ces 28 fragments suffisent à dire n’importe quel score de 1 à 180. Ton d’annonce, sans pause avant ni après.',
            items: [
                { id: 'n100', text: 'cent', hint: '100, et le début de 101 à 179.' },
                { id: 'n20', text: 'vingt', hint: '20, 21 à 29, 120…' },
                { id: 'n30', text: 'trente' },
                { id: 'n40', text: 'quarante' },
                { id: 'n50', text: 'cinquante' },
                { id: 'n60', text: 'soixante', hint: 'Sert aussi pour 70 à 79 (soixante-dix…).' },
                { id: 'n80', text: 'quatre-vingt', hint: 'Sert aussi pour 81 à 99.' }
            ].concat(UNIT_WORDS.slice(1).map((w, i) => ({ id: 'n' + (i + 1), text: w })))
                .concat([
                    { id: 'et-un', text: 'et un', hint: 'Pour 21, 31, 41, 51, 61.' },
                    { id: 'et-onze', text: 'et onze', hint: 'Pour 71 (soixante et onze).' }
                ])
        },
        {
            id: 'finesse', label: 'Finesse',
            hint: 'Facultatif : rend certaines annonces plus naturelles.',
            items: [
                { id: 'n20l', text: 'vingt-… (avec le « t »)', hint: 'Dites « vingt-deux » mais arrêtez-vous avant « deux » : on doit entendre « vint ». Utilisé pour 21 à 29.', optional: true },
                { id: 'checkout-at', text: 'Finition à…', hint: 'Annoncé après une finition de 100 ou plus, suivi du nombre.', optional: true }
            ]
        },
        {
            id: 'entiers', label: 'Scores entiers',
            hint: 'Facultatif : les scores les plus fréquents, dits d’un seul souffle. Ils remplacent la recomposition.',
            items: [26, 41, 45, 81, 85, 95, 100, 121, 140, 170].map((n) => ({
                id: 'f' + n, text: frNumber(n), hint: n === 100 ? 'La « ton ».' : (n === 26 ? 'Le classique 20, 5, 1.' : ''), optional: true
            }))
        }
    ];

    const ITEMS = [];
    const ITEM_BY_ID = {};
    GROUPS.forEach((g) => g.items.forEach((it) => {
        it.group = g.id;
        ITEMS.push(it);
        ITEM_BY_ID[it.id] = it;
    }));

    /* Nombre en toutes lettres (pour l'affichage). */
    function frNumber(n) {
        n = Math.round(n);
        if (n >= 100) { const r = n - 100; return r ? 'cent ' + frNumber(r) : 'cent'; }
        if (n < 20) return UNIT_WORDS[n] || 'zéro';
        const t = Math.floor(n / 10), u = n % 10;
        const TENS = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };
        if (t === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + UNIT_WORDS[10 + u];
        if (t === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + UNIT_WORDS[u];
        if (t === 9) return 'quatre-vingt-' + UNIT_WORDS[10 + u];
        if (u === 0) return TENS[t];
        if (u === 1) return TENS[t] + ' et un';
        return TENS[t] + '-' + UNIT_WORDS[u];
    }

    /* ------------------------------------------------------------------ */
    /* Recomposition (logique pure)                                        */
    /* ------------------------------------------------------------------ */
    /* Une séquence = liste de pas { alts:[ids par préférence], join }.
       join : 'start' (premier), 'tight' (dans un même nombre), 'phrase' (après une phrase), 'pause' (nouvelle phrase). */
    function below100Steps(n) {
        if (n <= 0) return null;
        if (n < 20) return [['n' + n]];
        const t = Math.floor(n / 10), u = n % 10;
        if (t <= 6) {
            const head = t === 2 ? (u ? ['n20l', 'n20'] : ['n20']) : ['n' + t * 10];
            if (!u) return [head];
            return [head, u === 1 ? ['et-un'] : ['n' + u]];
        }
        if (t === 7) { const r = n - 60; return [['n60'], r === 11 ? ['et-onze'] : ['n' + r]]; }
        const r = n - 80;
        return r ? [['n80'], ['n' + r]] : [['n80']];
    }

    /* Candidats pour dire n, du plus naturel au plus recomposé. */
    function numberCandidates(n) {
        n = Math.round(n);
        if (!(n >= 1 && n <= 199)) return [];
        const out = [[['f' + n]]];
        if (n >= 100) {
            const r = n - 100;
            if (r === 0) out.push([['n100']]);
            else {
                out.push([['n100'], ['f' + r]]);
                out.push([['n100']].concat(below100Steps(r)));
            }
        } else {
            out.push(below100Steps(n));
        }
        return out;
    }

    /* Choisit les fragments de n parmi ceux disponibles → [ids] ou null. */
    function pickNumber(n, has) {
        const cands = numberCandidates(n);
        for (let c = 0; c < cands.length; c++) {
            const ids = [];
            let ok = true;
            for (let s = 0; s < cands[c].length && ok; s++) {
                const id = cands[c][s].find((x) => has(x));
                if (id) ids.push(id); else ok = false;
            }
            if (ok) return ids;
        }
        return null;
    }

    /* Fragments manquants pour n (pour l'aide du studio) : on vise la recomposition. */
    function missingForNumber(n, has) {
        const cands = numberCandidates(n);
        const base = cands[cands.length - 1] || [];
        const miss = [];
        base.forEach((alts) => { if (!alts.some((x) => has(x))) miss.push(alts[alts.length - 1]); });
        return miss;
    }

    /* Plan d'une annonce de l'arbitre → { steps:[{id, join}], missing:[ids] }.
       steps est null s'il manque un fragment obligatoire (le jeu repasse alors à la synthèse vocale).
       Les noms des joueurs ne sont jamais enregistrés : ils sont omis. */
    function compose(key, args, has) {
        args = args || [];
        const steps = [];
        const missing = [];
        const need = (id, join) => { if (has(id)) steps.push({ id, join }); else missing.push(id); };
        const num = (n, join) => {
            const ids = pickNumber(n, has);
            if (!ids) { missingForNumber(n, has).forEach((m) => missing.push(m)); return false; }
            ids.forEach((id, i) => steps.push({ id, join: i === 0 ? join : 'tight' }));
            return true;
        };
        switch (key) {
            case 'gameOn': need('game-on', 'start'); break;
            case 'bust': need('bust', 'start'); break;
            case 'nine': need('nine', 'start'); break;
            case 'match': need('match', 'start'); break;
            case 'score': {
                const n = Math.round(Number(args[0]) || 0);
                if (n === 180) need('s180', 'start');
                else if (n <= 0) need('no-score', 'start');
                else num(n, 'start');
                break;
            }
            case 'require': {
                const n = Math.round(Number(args[1]) || 0);
                need('require', 'start');
                if (n > 0) num(n, 'phrase'); else missing.push('n1');
                break;
            }
            case 'leg': {
                need('leg', 'start');
                const co = Math.round(Number(args[1]) || 0);
                // Partie facultative : « Finition à cent vingt ! » seulement si tout est enregistré
                if (!missing.length && co >= 100 && has('checkout-at') && pickNumber(co, has)) {
                    steps.push({ id: 'checkout-at', join: 'pause' });
                    num(co, 'phrase');
                }
                break;
            }
            default: missing.push('?');
        }
        return { steps: missing.length ? null : steps, missing };
    }

    /* ------------------------------------------------------------------ */
    /* Traitement du signal (pur, testable)                                */
    /* ------------------------------------------------------------------ */
    /* Coupe les silences de début/fin, retire le continu, fondus courts, normalise. */
    function trimSilence(src, sr) {
        const len = src.length;
        if (!len) return null;
        let mean = 0;
        for (let i = 0; i < len; i++) mean += src[i];
        mean /= len;
        const win = Math.max(1, Math.round(sr * 0.01));
        const nWin = Math.ceil(len / win);
        const rms = new Float32Array(nWin);
        let maxR = 0;
        for (let w = 0; w < nWin; w++) {
            let s = 0, c = 0;
            for (let i = w * win; i < Math.min(len, (w + 1) * win); i++) { const v = src[i] - mean; s += v * v; c++; }
            rms[w] = Math.sqrt(s / (c || 1));
            if (rms[w] > maxR) maxR = rms[w];
        }
        if (maxR < 0.004) return null; // rien entendu
        const thr = Math.max(maxR * 0.035, 0.0025);
        let first = -1, last = -1;
        for (let w = 0; w < nWin; w++) if (rms[w] >= thr) { if (first < 0) first = w; last = w; }
        if (first < 0) return null;
        const start = Math.max(0, first * win - Math.round(sr * 0.025));
        const end = Math.min(len, (last + 1) * win + Math.round(sr * 0.06));
        const out = new Float32Array(end - start);
        let peak = 0;
        for (let i = 0; i < out.length; i++) { out[i] = src[start + i] - mean; peak = Math.max(peak, Math.abs(out[i])); }
        const fi = Math.min(out.length, Math.round(sr * 0.008));
        const fo = Math.min(out.length, Math.round(sr * 0.035));
        for (let i = 0; i < fi; i++) out[i] *= i / fi;
        for (let i = 0; i < fo; i++) out[out.length - 1 - i] *= i / fo;
        if (peak > 0) { const k = 0.9 / peak; for (let i = 0; i < out.length; i++) out[i] *= k; }
        return out;
    }

    /* Rééchantillonnage linéaire : out[i] = x[i * ratio]. */
    function resample(x, ratio) {
        const outLen = Math.max(1, Math.floor((x.length - 1) / ratio));
        const out = new Float32Array(outLen);
        for (let i = 0; i < outLen; i++) {
            const p = i * ratio, j = Math.floor(p), f = p - j;
            const a = x[j], b = j + 1 < x.length ? x[j + 1] : a;
            out[i] = a + (b - a) * f;
        }
        return out;
    }

    /* WSOLA : change la durée sans changer la hauteur. alpha = longueur sortie / entrée. */
    function wsola(x, sr, alpha) {
        const N = 2 * Math.round(sr * 0.015);  // fenêtre ~30 ms
        const Hs = N / 2;
        const Ha = Hs / alpha;
        const tol = Math.round(sr * 0.008);
        const outLen = Math.max(1, Math.round(x.length * alpha));
        const out = new Float32Array(outLen + N);
        const norm = new Float32Array(outLen + N);
        const win = new Float32Array(N);
        for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
        const at = (i) => (i >= 0 && i < x.length ? x[i] : 0);
        let prev = 0;
        for (let k = 0; k * Hs < outLen; k++) {
            const nominal = Math.round(k * Ha);
            let best = nominal;
            if (k > 0) {
                const natural = prev + Hs;
                let bestC = -Infinity;
                for (let d = -tol; d <= tol; d += 2) {
                    const cand = nominal + d;
                    if (cand < 0) continue;
                    let c = 0;
                    for (let i = 0; i < N; i += 3) c += at(cand + i) * at(natural + i);
                    if (c > bestC) { bestC = c; best = cand; }
                }
            }
            const o = k * Hs;
            for (let i = 0; i < N; i++) {
                out[o + i] += at(best + i) * win[i];
                norm[o + i] += win[i];
            }
            prev = best;
        }
        const res = new Float32Array(outLen);
        for (let i = 0; i < outLen; i++) res[i] = norm[i] > 1e-3 ? out[i] / norm[i] : 0;
        return res;
    }

    /* Transposition sans changer le tempo (semitones < 0 : plus grave). */
    function pitchShift(x, sr, semitones) {
        if (!semitones || Math.abs(semitones) < 0.05 || x.length < sr * 0.05) return x;
        const ratio = Math.pow(2, semitones / 12);    // < 1 pour descendre
        const slowed = resample(x, ratio);             // plus grave et plus long
        return wsola(slowed, sr, x.length / slowed.length);
    }

    /* ------------------------------------------------------------------ */
    /* Réglages de l'effet                                                 */
    /* ------------------------------------------------------------------ */
    const FX_DEFAULT = { grave: 45, salle: 50, micro: 60 };

    function getFx() {
        let v = null;
        try { v = DP.Settings && DP.Settings.get('voiceFx'); } catch (e) { v = null; }
        const o = Object.assign({}, FX_DEFAULT, v && typeof v === 'object' ? v : {});
        ['grave', 'salle', 'micro'].forEach((k) => { o[k] = clamp(Math.round(Number(o[k]) || 0), 0, 100); });
        return o;
    }

    function setFx(partial) {
        const o = Object.assign(getFx(), partial || {});
        try { if (DP.Settings) DP.Settings.set('voiceFx', { grave: o.grave, salle: o.salle, micro: o.micro }); } catch (e) { /* ignore */ }
        return o;
    }

    /* Paramètres du traitement hors ligne (dépend de Grave et Micro). */
    function offlineParams(fx) {
        const g = fx.grave / 100, m = fx.micro / 100;
        return {
            semitones: -4.5 * g,
            warmth: 1 + 4 * g,
            presence: 1 + 6 * m,
            drive: 1 + 3.2 * m,
            threshold: -16 - 14 * m,
            ratio: 2.5 + 6 * m,
            lowpass: 11000 - 3500 * m
        };
    }

    /* Paramètres en direct (dépend de Salle) : lus par DP.Audio. */
    function liveParams(fx) {
        const s = (fx || getFx()).salle / 100;
        return {
            dry: 1 - 0.25 * s,
            wet: 0.05 + 0.5 * s,
            predelay: 0.018 + 0.03 * s,
            slap: 0.16 * s,
            slapTime: 0.11 + 0.06 * s
        };
    }

    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;

    function shaperCurve(drive) {
        const n = 2048, c = new Float32Array(n), t = Math.tanh(drive);
        for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(drive * x) / t; }
        return c;
    }

    function finalize(d, sr) {
        let peak = 0;
        for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
        const k = peak > 0 ? 0.89 / peak : 1;
        const fo = Math.min(d.length, Math.round(sr * 0.02));
        for (let i = 0; i < d.length; i++) d[i] *= k;
        for (let i = 0; i < fo; i++) d[d.length - 1 - i] *= i / fo;
    }

    function makeBuffer(data, sr) {
        if (OAC) {
            try {
                const oc = new OAC(1, Math.max(1, data.length), sr);
                const b = oc.createBuffer(1, Math.max(1, data.length), sr);
                b.getChannelData(0).set(data);
                return b;
            } catch (e) { /* tombe plus bas */ }
        }
        if (typeof window.AudioBuffer === 'function') {
            const b = new window.AudioBuffer({ length: Math.max(1, data.length), numberOfChannels: 1, sampleRate: sr });
            b.getChannelData(0).set(data);
            return b;
        }
        return null;
    }

    /* Voix brute → voix d'arbitre (sans la réverbe, ajoutée en direct). */
    function processClip(raw, sr, fx) {
        const p = offlineParams(fx || getFx());
        const shifted = pitchShift(raw, sr, p.semitones);
        if (!OAC) { const d = Float32Array.from(shifted); finalize(d, sr); return Promise.resolve(makeBuffer(d, sr)); }
        const len = shifted.length + Math.round(sr * 0.03);
        let oc;
        try { oc = new OAC(1, len, sr); } catch (e) { return Promise.resolve(makeBuffer(shifted, sr)); }
        const src = oc.createBufferSource();
        const inBuf = oc.createBuffer(1, shifted.length, sr);
        inBuf.getChannelData(0).set(shifted);
        src.buffer = inBuf;
        const bq = (type, f, q, g) => {
            const n = oc.createBiquadFilter();
            n.type = type; n.frequency.value = f;
            if (q !== undefined) n.Q.value = q;
            if (g !== undefined) n.gain.value = g;
            return n;
        };
        const hp = bq('highpass', 90, 0.75);
        const hp2 = bq('highpass', 90, 0.75);               // 24 dB/oct sous 90 Hz
        const warm = bq('peaking', 200, 0.9, p.warmth);
        const mud = bq('peaking', 480, 1.1, -2.5);
        const pres = bq('peaking', 3000, 0.9, p.presence);
        const lp = bq('lowpass', p.lowpass, 0.6);
        const pre = oc.createGain(); pre.gain.value = 0.9;
        const sh = oc.createWaveShaper(); sh.curve = shaperCurve(p.drive); sh.oversample = '2x';
        const comp = oc.createDynamicsCompressor();
        comp.threshold.value = p.threshold;
        comp.knee.value = 8;
        comp.ratio.value = p.ratio;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;
        src.connect(hp); hp.connect(hp2); hp2.connect(warm); warm.connect(mud); mud.connect(pres);
        pres.connect(lp); lp.connect(pre); pre.connect(sh); sh.connect(comp); comp.connect(oc.destination);
        src.start(0);
        return oc.startRendering().then((buf) => {
            finalize(buf.getChannelData(0), sr);
            return buf;
        });
    }

    /* ------------------------------------------------------------------ */
    /* Stockage IndexedDB                                                  */
    /* ------------------------------------------------------------------ */
    const DB_NAME = 'dp2-voice';
    const STORE = 'clips';
    let dbPromise = null;

    function openDb() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise((resolve, reject) => {
            if (!window.indexedDB) { reject(new Error('IndexedDB indisponible')); return; }
            let req;
            try { req = window.indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error || new Error('IndexedDB'));
        });
        dbPromise.catch(() => { dbPromise = null; });
        return dbPromise;
    }

    function dbDo(mode, fn) {
        return openDb().then((db) => new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, mode);
            const store = tx.objectStore(STORE);
            let result;
            const r = fn(store);
            if (r) r.onsuccess = () => { result = r.result; };
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('transaction annulée'));
        }));
    }

    function toInt16(f) {
        const o = new Int16Array(f.length);
        for (let i = 0; i < f.length; i++) o[i] = Math.round(clamp(f[i], -1, 1) * 32767);
        return o;
    }
    function toFloat(i16) {
        const o = new Float32Array(i16.length);
        for (let i = 0; i < i16.length; i++) o[i] = i16[i] / 32767;
        return o;
    }

    /* ------------------------------------------------------------------ */
    /* Cache mémoire + traitement en tâche de fond                         */
    /* ------------------------------------------------------------------ */
    const raw = new Map();    // id → { sr, data: Float32Array, at }
    const proc = new Map();   // id → AudioBuffer traité
    let loaded = null;
    let fxKey = '';
    let queue = [];
    let working = false;

    function keyOf(fx) { return fx.grave + '/' + fx.micro; }

    function enqueue(ids) {
        ids.forEach((id) => { if (queue.indexOf(id) < 0) queue.push(id); });
        if (!working) pump();
    }

    function pump() {
        const id = queue.shift();
        if (!id) { working = false; bus.emit('voice:processed', {}); return; }
        working = true;
        const r = raw.get(id);
        if (!r) { pump(); return; }
        const fx = getFx();
        processClip(r.data, r.sr, fx).then((buf) => {
            if (raw.get(id) === r && buf) proc.set(id, buf);
        }).catch((e) => {
            console.warn('[voix] traitement', id, e);
        }).then(() => setTimeout(pump, 0));
    }

    function load() {
        if (loaded) return loaded;
        loaded = dbDo('readonly', (s) => s.getAll()).then((rows) => {
            (rows || []).forEach((row) => {
                if (!row || !ITEM_BY_ID[row.id] || !row.pcm) return;
                raw.set(row.id, { sr: row.sr, data: toFloat(row.pcm), at: row.at || 0 });
            });
            fxKey = keyOf(getFx());
            enqueue(orderedIds(Array.from(raw.keys())));
            bus.emit('voice:changed', { id: null });
            return raw.size;
        }).catch((e) => {
            console.warn('[voix] chargement du pack', e);
            return 0;
        });
        return loaded;
    }

    function orderedIds(ids) {
        return ids.sort((a, b) => ITEMS.indexOf(ITEM_BY_ID[a]) - ITEMS.indexOf(ITEM_BY_ID[b]));
    }

    let fxTimer = 0;
    bus.on('settings:changed', (p) => {
        if (!p || p.key !== 'voiceFx') return;
        clearTimeout(fxTimer);
        fxTimer = setTimeout(() => {
            const k = keyOf(getFx());
            if (k === fxKey) return;
            fxKey = k;
            enqueue(orderedIds(Array.from(raw.keys())));
        }, 250);
    });

    /* ------------------------------------------------------------------ */
    /* Export / import                                                     */
    /* ------------------------------------------------------------------ */
    function bytesToB64(u8) {
        let s = '';
        const CH = 0x8000;
        for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
        return btoa(s);
    }
    function b64ToBytes(b64) {
        const s = atob(b64);
        const u8 = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
        return u8;
    }

    /* ------------------------------------------------------------------ */
    /* API publique                                                        */
    /* ------------------------------------------------------------------ */
    const hasProcessed = (id) => proc.has(id);
    const hasRaw = (id) => raw.has(id);

    const API = {
        groups: GROUPS,
        items: ITEMS,
        item: (id) => ITEM_BY_ID[id] || null,
        frNumber,
        FX_DEFAULT,

        load,
        isSupported() { return !!window.indexedDB; },
        has: hasRaw,
        isReady: hasProcessed,
        isBusy: () => working,
        count(groupId) {
            let n = 0, total = 0;
            ITEMS.forEach((it) => { if (!groupId || it.group === groupId) { total++; if (raw.has(it.id)) n++; } });
            return { recorded: n, total };
        },

        /* Logique pure (testable sans navigateur) */
        compose,
        numberCandidates,
        pickNumber,
        trimSilence,
        pitchShift,

        /* Effet */
        getFx,
        setFx,
        liveParams,
        offlineParams,
        processClip,

        /* Annonce prête à jouer : [{ buffer, join, id }] ou null (→ synthèse vocale). */
        plan(key, args) {
            const c = compose(key, args, hasProcessed);
            if (!c.steps || !c.steps.length) return null;
            return c.steps.map((s) => ({ id: s.id, join: s.join, buffer: proc.get(s.id) }));
        },
        /* Pour le studio : fragments choisis / manquants d'après ce qui est enregistré. */
        describe(key, args) { return compose(key, args, hasRaw); },

        getBuffer(id) { return proc.get(id) || null; },
        getRawBuffer(id) { const r = raw.get(id); return r ? makeBuffer(r.data, r.sr) : null; },

        /* Enregistre une prise (Float32 mono). Résout { ok, reason, duration }. */
        save(id, data, sr) {
            if (!ITEM_BY_ID[id]) return Promise.resolve({ ok: false, reason: 'inconnu' });
            const t = trimSilence(data, sr);
            if (!t || t.length < sr * 0.08) return Promise.resolve({ ok: false, reason: 'silence' });
            if (t.length > sr * 8) return Promise.resolve({ ok: false, reason: 'long' });
            const row = { id, sr, pcm: toInt16(t), at: Date.now() };
            return dbDo('readwrite', (s) => s.put(row)).then(() => {
                const entry = { sr, data: toFloat(row.pcm), at: row.at };
                raw.set(id, entry);
                proc.delete(id);
                return processClip(entry.data, sr, getFx()).then((buf) => {
                    if (raw.get(id) === entry && buf) proc.set(id, buf);
                }).catch((e) => console.warn('[voix] traitement', id, e)).then(() => {
                    bus.emit('voice:changed', { id });
                    return { ok: true, duration: t.length / sr };
                });
            });
        },

        remove(id) {
            return dbDo('readwrite', (s) => s.delete(id)).then(() => {
                raw.delete(id); proc.delete(id);
                bus.emit('voice:changed', { id });
            });
        },

        clear() {
            return dbDo('readwrite', (s) => s.clear()).then(() => {
                raw.clear(); proc.clear(); queue = [];
                bus.emit('voice:changed', { id: null });
            });
        },

        /* Fichier unique (JSON, PCM 16 bits en base64). */
        exportPack() {
            const clips = [];
            orderedIds(Array.from(raw.keys())).forEach((id) => {
                const r = raw.get(id);
                const i16 = toInt16(r.data);
                clips.push({ id, sr: r.sr, at: r.at, pcm: bytesToB64(new Uint8Array(i16.buffer)) });
            });
            const doc = { format: 'darts-pro-voix', version: 1, fx: getFx(), clips };
            return new Blob([JSON.stringify(doc)], { type: 'application/json' });
        },

        /* Importe un pack (texte JSON). Résout le nombre d'éléments importés. */
        importPack(text) {
            let doc;
            try { doc = JSON.parse(text); } catch (e) { return Promise.reject(new Error('Fichier illisible.')); }
            if (!doc || doc.format !== 'darts-pro-voix' || !Array.isArray(doc.clips)) {
                return Promise.reject(new Error('Ce fichier n’est pas un pack de voix Darts Pro.'));
            }
            const rows = [];
            doc.clips.forEach((c) => {
                if (!c || !ITEM_BY_ID[c.id] || typeof c.pcm !== 'string') return;
                const sr = Number(c.sr);
                if (!(sr >= 8000 && sr <= 192000)) return;
                try {
                    const u8 = b64ToBytes(c.pcm);
                    const i16 = new Int16Array(u8.buffer, 0, Math.floor(u8.length / 2));
                    if (i16.length) rows.push({ id: c.id, sr, pcm: new Int16Array(i16), at: Number(c.at) || Date.now() });
                } catch (e) { /* élément ignoré */ }
            });
            if (!rows.length) return Promise.reject(new Error('Aucun enregistrement utilisable dans ce fichier.'));
            return dbDo('readwrite', (s) => { rows.forEach((r) => s.put(r)); return null; }).then(() => {
                rows.forEach((r) => { raw.set(r.id, { sr: r.sr, data: toFloat(r.pcm), at: r.at }); proc.delete(r.id); });
                if (doc.fx && typeof doc.fx === 'object') setFx(doc.fx);
                enqueue(orderedIds(rows.map((r) => r.id)));
                bus.emit('voice:changed', { id: null });
                return rows.length;
            });
        }
    };

    DP.VoicePack = API;

    // Chargement discret après le démarrage (aucun geste requis pour IndexedDB ni le rendu hors ligne)
    if (typeof document !== 'undefined' && document.addEventListener) {
        const later = () => setTimeout(load, 800);
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later);
        else later();
    }
})(window.DP);
