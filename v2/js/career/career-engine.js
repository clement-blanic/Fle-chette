/* DARTS PRO v2 — Carrière : moteur (DP.Career).
   Propriétaire : Moteur carrière. Contrat : docs/CARRIERE-TECH.md (jalon 1), design : docs/CARRIERE.md.
   Seule source de vérité de la sauvegarde. Émet `career:changed` à chaque modification.
   - Monde (pros nommés + joueurs générés), ledger de prize money et OoM sur 2 saisons glissantes.
   - Tableaux à têtes de série ; autres matchs du tableau du joueur simulés avec DP.AI.simulateMatch ;
     événements sans le joueur simulés par un modèle statistique rapide (calibré sur DP.AI).
   - Actes : prologue → acte 1 → École → saison pro ou Challenge → saisons suivantes. */
(function (DP) {
    'use strict';
    if (!DP) return;

    const SKILL_IDS = ['scoring', 'doubles', 'rhythm', 'nerve', 'stamina'];
    const OOM_TIERS = { serie: true, europa: true, world: true };
    const AI_STYLES = ['scoreur', 'finisseur', 'régulier', 'irrégulier', 'nerveux', 'showman'];
    const PERSONALITIES = ['cold', 'showman', 'gentleman', 'brash'];
    const PALETTE = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#94a3b8'];

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r1 = (v) => Math.round(v * 10) / 10;
    function Data() { return DP.CareerData || {}; }
    function emit(evt, payload) { if (DP.bus && typeof DP.bus.emit === 'function') DP.bus.emit(evt, payload); }
    function story() { return DP.CareerStory || null; }
    function callStory(fn) {
        const st = story();
        if (!st || typeof st[fn] !== 'function') return undefined;
        try { return st[fn].apply(st, Array.prototype.slice.call(arguments, 1)); } catch (err) { console.warn('[carrière] CareerStory.' + fn, err); return undefined; }
    }
    function fmtMoney(n) {
        const v = Math.round(n || 0);
        const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        return (v < 0 ? '−' : '') + s + ' €';
    }

    /* ======================================================================
       ÉTAT + RNG déterministe (mulberry32, état stocké dans la sauvegarde)
       ====================================================================== */
    let S = null;
    let creatingFlag = false;
    let oomCache = null;
    function dirty() { oomCache = null; }

    function rnd() {
        if (!S) return Math.random();
        let t = (S.rng = (S.rng + 0x6D2B79F5) | 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const rr = (a, b) => a + rnd() * (b - a);
    const ri = (a, b) => Math.floor(rr(a, b + 1));
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    function gauss() {
        let u = 0, v = 0;
        while (u === 0) u = rnd();
        while (v === 0) v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return arr;
    }

    /* ======================================================================
       CONTENU (DP.CareerContent) + replis internes minimaux
       ====================================================================== */
    const FB = {
        countries: [
            { code: 'FR', name: 'France', color: '#2b59c3' }, { code: 'BE', name: 'Belgique', color: '#e8b10e' },
            { code: 'NL', name: 'Pays-Bas', color: '#f26a1b' }, { code: 'DE', name: 'Allemagne', color: '#d32f2f' },
            { code: 'GB', name: 'Royaume-Uni', color: '#1e3a8a' }, { code: 'IE', name: 'Irlande', color: '#16a34a' },
            { code: 'ES', name: 'Espagne', color: '#c2410c' }, { code: 'AT', name: 'Autriche', color: '#b91c1c' }
        ],
        styles: [
            { id: 'scorer', label: 'Scoreur', desc: 'Tu cognes le T20 sans relâche.', skills: { scoring: 50, doubles: 38, rhythm: 44, nerve: 40, stamina: 42 } },
            { id: 'finisher', label: 'Finisseur', desc: 'Moyenne modeste, mais tu trouves le double.', skills: { scoring: 41, doubles: 50, rhythm: 42, nerve: 44, stamina: 38 } },
            { id: 'metronome', label: 'Métronome', desc: 'Même geste, volée après volée.', skills: { scoring: 44, doubles: 42, rhythm: 50, nerve: 40, stamina: 46 } },
            { id: 'iceman', label: 'Glaçon', desc: 'Rien ne te fait trembler.', skills: { scoring: 43, doubles: 44, rhythm: 40, nerve: 50, stamina: 40 } }
        ],
        origins: [
            { id: 'pub_kid', label: 'Enfant du bar', desc: 'Tu as grandi derrière le comptoir du Zinc.', skillBonus: { rhythm: 2 }, money: 150, fame: 3 },
            { id: 'junior', label: 'Ancien espoir junior', desc: 'Un titre régional chez les jeunes, puis plus rien.', skillBonus: { scoring: 2, doubles: 2 }, money: 80, fame: 6 },
            { id: 'late', label: 'Reconversion', desc: 'Un boulot, des économies, et l’envie de tout tenter.', skillBonus: { nerve: 3 }, money: 280, fame: 0 }
        ],
        pros: [
            { id: 'karim', firstName: 'Karim', lastName: 'Belkadi', nickname: 'Le Chat', country: 'FR', age: 24, style: 'showman', avg: 52, checkoutPct: 20, clutch: 50, tier: 'amateur', personality: 'brash', color: '#f97316', bio: 'Ton ancien coéquipier du Zinc. Il veut tout, tout de suite.' },
            { id: 'rourke', firstName: 'Declan', lastName: 'Rourke', nickname: 'L’Horloger', country: 'IE', age: 34, style: 'régulier', avg: 101, checkoutPct: 43, clutch: 82, tier: 'pro', personality: 'cold', color: '#ef4444', bio: 'Numéro un mondial. Rien ne dépasse.' },
            { id: 'vos', firstName: 'Jurre', lastName: 'Vos', nickname: 'Le Moulin', country: 'NL', age: 29, style: 'scoreur', avg: 98, checkoutPct: 39, clutch: 70, tier: 'pro', personality: 'showman', color: '#f26a1b', bio: 'Des 180 en rafale.' },
            { id: 'haddad', firstName: 'Samir', lastName: 'Haddad', nickname: 'Le Sniper', country: 'FR', age: 27, style: 'finisseur', avg: 94, checkoutPct: 42, clutch: 74, tier: 'pro', personality: 'gentleman', color: '#3b82f6', bio: 'Le meilleur Français du circuit.' },
            { id: 'brandt', firstName: 'Lukas', lastName: 'Brandt', nickname: 'Le Bulldozer', country: 'DE', age: 31, style: 'scoreur', avg: 92, checkoutPct: 36, clutch: 60, tier: 'pro', personality: 'brash', color: '#d32f2f', bio: 'Puissant, parfois brouillon.' },
            { id: 'mcallister', firstName: 'Gordon', lastName: 'McAllister', nickname: 'Le Vieux Lion', country: 'GB', age: 44, style: 'régulier', avg: 90, checkoutPct: 40, clutch: 80, tier: 'pro', personality: 'gentleman', color: '#94a3b8', bio: 'Trois fois champion du monde. Le déclin approche.' },
            { id: 'okafor', firstName: 'Tunde', lastName: 'Okafor', nickname: 'Le Tonnerre', country: 'GB', age: 22, style: 'irrégulier', avg: 88, checkoutPct: 33, clutch: 55, tier: 'pro', personality: 'showman', color: '#a855f7', bio: 'Le prodige que tout le monde attend.' },
            { id: 'lindgren', firstName: 'Elin', lastName: 'Lindgren', nickname: 'L’Aurore', country: 'DE', age: 26, style: 'finisseur', avg: 76, checkoutPct: 34, clutch: 66, tier: 'challenge', personality: 'cold', color: '#14b8a6', bio: 'Elle frappe à la porte du circuit.' },
            { id: 'pereira', firstName: 'Rui', lastName: 'Pereira', nickname: 'Le Phare', country: 'ES', age: 33, style: 'régulier', avg: 72, checkoutPct: 30, clutch: 58, tier: 'challenge', personality: 'gentleman', color: '#eab308', bio: 'Ex-pro qui veut revenir.' },
            { id: 'dumont', firstName: 'Gilles', lastName: 'Dumont', nickname: 'Gigi', country: 'FR', age: 47, style: 'régulier', avg: 47, checkoutPct: 17, clutch: 45, tier: 'amateur', personality: 'gentleman', color: '#22c55e', bio: 'Capitaine de l’équipe du Zinc.' },
            { id: 'leroux', firstName: 'Nadia', lastName: 'Leroux', nickname: 'La Pointe', country: 'FR', age: 35, style: 'finisseur', avg: 58, checkoutPct: 26, clutch: 55, tier: 'amateur', personality: 'cold', color: '#ec4899', bio: 'Reine des opens de la région.' }
        ],
        namePools: {
            FR: { first: ['Julien', 'Thomas', 'Kevin', 'Nicolas', 'Mathieu', 'Sébastien', 'Yann', 'Ludovic', 'Fabien', 'Jérôme', 'Sarah', 'Camille', 'Romain', 'Anthony', 'Mickaël'], last: ['Lefebvre', 'Dufour', 'Caron', 'Delattre', 'Fournier', 'Vasseur', 'Lemaire', 'Hennebert', 'Morel', 'Leclercq', 'Duhamel', 'Carpentier', 'Boucher', 'Lecomte', 'Desmet'] },
            BE: { first: ['Dries', 'Wout', 'Kenny', 'Stijn', 'Jens', 'Pieter', 'Bart'], last: ['Van Damme', 'Peeters', 'Claes', 'Wouters', 'Maes', 'De Smedt', 'Janssens'] },
            NL: { first: ['Danny', 'Niels', 'Ruud', 'Jeroen', 'Sem', 'Thijs', 'Bram'], last: ['de Groot', 'Bakker', 'Visser', 'Smit', 'Mulder', 'van Dijk', 'Kok'] },
            DE: { first: ['Florian', 'Tobias', 'Jonas', 'Max', 'Kai', 'Lena', 'Sven'], last: ['Schulte', 'Becker', 'Hoffmann', 'Krüger', 'Vogt', 'Lange', 'Hartmann'] },
            GB: { first: ['Callum', 'Liam', 'Ryan', 'Jamie', 'Dean', 'Craig', 'Lewis', 'Ollie', 'Shaun'], last: ['Hollis', 'Pratt', 'Whitmore', 'Barker', 'Rudd', 'Ashworth', 'Kemp', 'Thorne', 'Gill'] },
            IE: { first: ['Cian', 'Darragh', 'Eoin', 'Niall'], last: ['Gallagher', 'Kinsella', 'Doherty', 'Brennan'] }
        },
        cast: { mentor: { name: 'Le Prof' }, rival: { proId: 'karim' }, barOwner: { name: 'Martine' } }
    };

    function content() {
        const c = DP.CareerContent || {};
        const arr = (a, f) => (Array.isArray(a) && a.length ? a : f);
        return {
            countries: arr(c.countries, FB.countries),
            styles: arr(c.styles, FB.styles),
            origins: arr(c.origins, FB.origins),
            pros: arr(c.pros, FB.pros),
            namePools: (c.namePools && Object.keys(c.namePools).length) ? c.namePools : FB.namePools,
            cast: c.cast || FB.cast
        };
    }
    function rivalId() {
        const cast = content().cast || {};
        return (cast.rival && cast.rival.proId) || 'karim';
    }

    /* ======================================================================
       NIVEAU DU JOUEUR : théorique, prouvé (§6.3), note globale
       ====================================================================== */
    function naturalCo(avg) { return clamp(18 + (avg - 53) * 0.55, 4, 55); }
    /* Moyenne théorique : table de DP.Aim (humain au timing « moyen-bon ») si disponible. */
    function aimExpected(skills, forDoubles) {
        if (!DP.Aim || typeof DP.Aim.expectedStats !== 'function') return null;
        const stability = forDoubles ? skills.doubles : 0.7 * skills.scoring + 0.3 * skills.doubles;
        try {
            const r = DP.Aim.expectedStats({ stability, focus: skills.rhythm, clutch: skills.nerve }, 50);
            return r && isFinite(r.avg) ? r : null;
        } catch (err) { return null; }
    }
    function baseOf(skills) {
        const w = Data().theory.avgWeights;
        return skills.scoring * w.scoring + skills.rhythm * w.rhythm + skills.doubles * w.doubles + skills.stamina * w.stamina;
    }
    function theoAvg(skills) {
        const e = aimExpected(skills, false);
        if (e) return e.avg;
        const T = Data().theory;
        return T.avgAt40 + (baseOf(skills) - 40) * T.avgPerPoint;
    }
    function theoCheckout(skills) {
        const e = aimExpected(skills, true);
        if (e && isFinite(e.checkoutPct)) return clamp(e.checkoutPct, 3, 60);
        const T = Data().theory;
        return clamp(naturalCo(theoAvg(skills)) + (skills.doubles - baseOf(skills)) * T.coDoublesMul + (skills.nerve - 50) * T.coNerveMul, 5, 55);
    }
    function rating(skills) {
        const w = Data().skillWeights;
        let s = 0;
        SKILL_IDS.forEach((k) => { s += (skills[k] || 0) * (w[k] || 0); });
        return Math.round(s);
    }
    function realStats() {
        const P = Data().proven;
        const list = (S.player.provenStats && S.player.provenStats.lastMatches) || [];
        if (!list.length) return null;
        let wSum = 0, aSum = 0, hit = 0, thrown = 0, w = 1;
        for (let i = list.length - 1; i >= 0; i--) {     // plus récent en dernier
            const m = list[i];
            aSum += m.avg * w; wSum += w;
            hit += (m.dblHit || 0) * w; thrown += (m.dblThrown || 0) * w;
            w *= P.decay;
        }
        return { avg: aSum / wSum, co: thrown > 0 ? hit / thrown * 100 : null, n: list.length };
    }
    /* Niveau prouvé : 0.6 × réel + 0.4 × théorique, + Forme / Confiance. */
    function provenLevel() {
        const P = Data().proven;
        const sk = S.player.skills;
        const tA = theoAvg(sk), tC = theoCheckout(sk);
        const real = realStats();
        let avg = tA, co = tC;
        if (real) {
            const wReal = P.realWeight * Math.min(1, real.n / P.historyFull);
            avg = wReal * real.avg + (1 - wReal) * tA;
            if (real.co !== null) co = wReal * real.co + (1 - wReal) * tC;
        }
        avg += (S.player.form - 50) / 50 * P.formAvg;
        co += (S.player.confidence - 50) / 50 * P.confCo;
        return { avg: clamp(avg, 20, 115), checkoutPct: clamp(co, 3, 60), theoAvg: tA, theoCo: tC, realAvg: real ? real.avg : null, realCo: real ? real.co : null };
    }
    function playerClutch() {
        const p = S.player;
        return clamp(p.skills.nerve + (p.confidence - 50) * 0.12, 0, 100);
    }

    /* ======================================================================
       PROFILS DP.AI (quantifiés pour réutiliser les tables de décision de l'IA)
       ====================================================================== */
    function snapDm(dm) { return dm < 0.93 ? 0.85 : dm > 1.07 ? 1.15 : 1; }
    function simProfile(person, exact) {
        if (!DP.AI || typeof DP.AI.resolveProfile !== 'function') return null;
        const step = exact ? 1 : 3;
        const avg = clamp(Math.round(person.avg / step) * step, 20, 112);
        const base = DP.AI.resolveProfile({ id: 'career_' + person.id, avg, checkoutPct: person.checkoutPct, style: person.style, clutch: person.clutch });
        return Object.assign({}, base, { doubleMul: snapDm(base.doubleMul), clutch: person.clutch });
    }
    function playerPerson() {
        const pl = provenLevel();
        return {
            id: 'player', firstName: S.player.firstName, lastName: S.player.lastName, nickname: S.player.nickname,
            country: S.player.country, avg: pl.avg, checkoutPct: pl.checkoutPct,
            style: Data().playerAiStyle[S.player.style] || 'régulier', clutch: playerClutch(), tier: S.player.status.tier
        };
    }
    function opponentAiProfile(o) {
        if (!DP.AI || typeof DP.AI.resolveProfile !== 'function') return null;
        return DP.AI.resolveProfile({
            id: 'career_' + o.id, name: o.firstName + ' ' + o.lastName, nickname: o.nickname || '',
            country: o.country, countryCode: o.country, avg: o.avg, checkoutPct: o.checkoutPct,
            style: o.style, clutch: o.clutch, color: o.color, bio: proBio(o)
        });
    }

    /* ======================================================================
       MONDE
       ====================================================================== */
    function byId(id) {
        if (id === 'player') return playerPerson();
        if (!S.world._idx || S.world._idxN !== S.world.pros.length) {
            S.world._idx = {};
            S.world.pros.forEach((p) => { S.world._idx[p.id] = p; });
            S.world._idxN = S.world.pros.length;
        }
        return S.world._idx[id] || null;
    }
    function nameOf(id) {
        const p = byId(id);
        if (!p) return '—';
        return p.firstName + ' ' + p.lastName;
    }
    function proBio(p) {
        if (!p) return '';
        if (p.bio) return p.bio;
        const seed = content().pros.find((x) => x && x.id === p.id);
        return (seed && seed.bio) || '';
    }
    function hasCard(p) { return !!(p && p.card); }

    function namePoolKeys() { return Object.keys(content().namePools); }
    function genName(country) {
        const pools = content().namePools;
        const pool = pools[country] || pools[pick(Object.keys(pools))];
        return { first: pick(pool.first || ['Alex']), last: pick(pool.last || ['Martin']) };
    }
    function levelDraw(range, skew) {
        return range[0] + (range[1] - range[0]) * Math.pow(rnd(), skew || 1);
    }
    function genPlayer(tier, avg, opts) {
        const o = opts || {};
        const keys = namePoolKeys();
        const home = S.player ? S.player.country : 'FR';
        let country = o.country;
        if (!country) country = (tier === 'bar' || tier === 'amateur') ? (keys.indexOf(home) >= 0 && rnd() < 0.8 ? home : pick(keys)) : pick(keys);
        const nm = genName(country);
        S.world.genCount = (S.world.genCount || 0) + 1;
        const age = o.age || ri(19, 44);
        return {
            id: 'g' + S.world.genCount, firstName: nm.first, lastName: nm.last, nickname: '',
            country, age, style: pick(AI_STYLES), avg: r1(avg),
            checkoutPct: r1(clamp(naturalCo(avg) + gauss() * 3.5, 4, 55)),
            clutch: Math.round(clamp(30 + (avg - 40) * 0.6 + gauss() * 10, 10, 95)),
            tier, personality: pick(PERSONALITIES), color: pick(PALETTE), bio: '',
            potential: r1(avg + (age < 25 ? rr(4, 16) : age < 30 ? rr(0, 6) : 0)),
            card: null, generated: true
        };
    }
    function seedToPlayer(seed) {
        let tier = seed.tier === 'pro' ? 'pro' : seed.tier === 'challenge' ? 'challenge' : (seed.avg < 50 ? 'bar' : 'amateur');
        if (seed.id === rivalId()) tier = 'bar';
        const age = seed.age || 28;
        return {
            id: seed.id, firstName: seed.firstName, lastName: seed.lastName, nickname: seed.nickname || '',
            country: seed.country || 'FR', age, style: AI_STYLES.indexOf(seed.style) >= 0 ? seed.style : 'régulier',
            avg: seed.avg || 60, checkoutPct: typeof seed.checkoutPct === 'number' ? seed.checkoutPct : r1(naturalCo(seed.avg || 60)),
            clutch: typeof seed.clutch === 'number' ? seed.clutch : 55, tier,
            personality: seed.personality || 'gentleman', color: seed.color || pick(PALETTE), bio: '',   // bio relue dans le contenu (proBio)
            potential: (seed.avg || 60) + (age < 25 ? 10 : age < 30 ? 4 : 0),
            card: null, generated: false
        };
    }
    function buildWorld() {
        const W = Data().world;
        const c = content();
        const pros = [];
        const seen = {};
        c.pros.forEach((sd) => { if (sd && sd.id && !seen[sd.id]) { seen[sd.id] = true; pros.push(seedToPlayer(sd)); } });
        if (!seen[rivalId()]) {
            const fbK = FB.pros.find((p) => p.id === 'karim');
            pros.push(seedToPlayer(Object.assign({}, fbK, { id: rivalId() })));
        }
        S.world.pros = pros;
        const count = (t) => pros.filter((p) => p.tier === t).length;
        const L = W.levels;
        const fill = (tier, n, range, skew) => { for (let i = count(tier); i < n; i++) pros.push(genPlayer(tier, levelDraw(range, skew))); };
        fill('pro', W.counts.pro, L.pro, 1.7);
        fill('challenge', W.counts.challenge, L.challenge, 1.2);
        fill('amateur', W.counts.amateur, L.regional, 1.1);
        fill('bar', W.counts.bar, L.bar, 1);
        /* Cartes : expiration fin de saison 1 ou 2 */
        pros.forEach((p) => { if (p.tier === 'pro') p.card = { since: 0, expires: rnd() < 0.5 ? 1 : 2 }; });
        dirtyIdx();
    }
    function dirtyIdx() { if (S && S.world) { S.world._idx = null; S.world._idxN = -1; } }

    /* ======================================================================
       LEDGER / OoM (2 saisons glissantes, édition par édition)
       ====================================================================== */
    function ledgerAdd(playerId, eventId, season, prize, tier) {
        if (!prize) return;
        /* forme compacte : [playerId, eventId, season, prize, tier] */
        S.ledger.push([playerId, eventId, season, prize, tier]);
        dirty();
    }
    function oomSeason() { return S.clock.season; }
    function playedKeys() {
        const pk = S.world.played || (S.world.played = { season: S.clock.season, keys: [] });
        if (pk.season !== S.clock.season) { pk.season = S.clock.season; pk.keys = []; }
        return pk.keys;
    }
    function computeOoM() {
        if (oomCache) return oomCache;
        const cur = oomSeason();
        const played = {};
        playedKeys().forEach((k) => { played[k] = true; });
        const money = {};
        S.ledger.forEach((e) => {
            if (!OOM_TIERS[e[4]]) return;
            const keep = e[2] === cur || e[2] === cur - 1 || (e[2] === cur - 2 && !played[e[1]]);
            if (keep) money[e[0]] = (money[e[0]] || 0) + e[3];
        });
        const ids = Object.keys(money).filter((id) => money[id] > 0);
        ids.sort((a, b) => money[b] - money[a] || (a < b ? -1 : 1));
        const rank = {};
        ids.forEach((id, i) => { rank[id] = i + 1; });
        oomCache = { money, ids, rank };
        return oomCache;
    }
    function oomRank(id) { return computeOoM().rank[id] || null; }
    function oomMoney(id) { return computeOoM().money[id] || 0; }
    function challengeTable() {
        const cur = S.clock.season;
        const money = {};
        S.ledger.forEach((e) => { if (e[4] === 'challenge' && e[2] === cur) money[e[0]] = (money[e[0]] || 0) + e[3]; });
        const ids = Object.keys(money).sort((a, b) => money[b] - money[a] || (a < b ? -1 : 1));
        const rank = {};
        ids.forEach((id, i) => { rank[id] = i + 1; });
        return { money, ids, rank };
    }
    function schoolTable() {
        const sc = S.school || { points: {}, dayWinners: [] };
        const ids = Object.keys(sc.points).sort((a, b) => sc.points[b] - sc.points[a] || (a < b ? -1 : 1));
        const rank = {};
        ids.forEach((id, i) => { rank[id] = i + 1; });
        return { points: sc.points, ids, rank, dayWinners: sc.dayWinners || [] };
    }
    /* Rang « carte » à l'École : vainqueurs de journée exclus du classement à points. */
    function schoolCardRank(id) {
        const t = schoolTable();
        if (t.dayWinners.indexOf(id) >= 0) return 0;
        const others = t.ids.filter((x) => t.dayWinners.indexOf(x) < 0);
        const i = others.indexOf(id);
        return i >= 0 ? i + 1 : null;
    }
    function trimLedger() {
        const cur = S.clock.season;
        S.ledger = S.ledger.filter((e) => e[2] >= cur - 2);
        dirty();
    }

    /* ======================================================================
       TABLEAUX
       ====================================================================== */
    function seedOrder(n) {
        let order = [1];
        while (order.length < n) {
            const m = order.length * 2 + 1;
            const next = [];
            order.forEach((s) => { next.push(s, m - s); });
            order = next;
        }
        return order;
    }
    function bracketSlots(seededIds, size) {
        return seedOrder(size).map((s) => (s <= seededIds.length ? seededIds[s - 1] : null));
    }
    function nextPow2(n) { let p = 1; while (p < n) p *= 2; return p; }
    function roundNamesFor(size, rounds) {
        const names = Data().roundNames[size];
        if (names && names.length === rounds) return names.slice();
        const out = [];
        for (let i = 0; i < rounds; i++) {
            const left = rounds - i;
            out.push(left === 1 ? 'Finale' : left === 2 ? 'Demi-finales' : left === 3 ? 'Quarts de finale' : (i + 1) + 'e tour');
        }
        return out;
    }

    /* Simulation statistique rapide (événements sans le joueur, amorce). */
    function fastMatch(aId, bId, legsToWin) {
        const F = Data().fastSim;
        const a = byId(aId), b = byId(bId);
        const fa = a.avg + gauss() * F.formSd, fb = b.avg + gauss() * F.formSd;
        const p = 1 / (1 + Math.exp(-(fa - fb) / F.legScale));
        const legs = [0, 0];
        while (legs[0] < legsToWin && legs[1] < legsToWin) legs[rnd() < p ? 0 : 1]++;
        return { winner: legs[0] > legs[1] ? 0 : 1, legs };
    }
    /* Match IA contre IA avec DP.AI (tableau du joueur). */
    function aiMatch(aId, bId, legsToWin) {
        if (!DP.AI || typeof DP.AI.simulateMatch !== 'function') return fastMatch(aId, bId, legsToWin);
        const pa = simProfile(byId(aId)), pb = simProfile(byId(bId));
        try {
            const r = DP.AI.simulateMatch(pa, pb, { legsToWin, startScore: 501 });
            return { winner: r.winner, legs: r.legs };
        } catch (err) { return fastMatch(aId, bId, legsToWin); }
    }
    /* Simule tout un tableau d'un coup (sans le joueur). Renvoie { out:{id:tourPerdu}, winner } */
    function fastBracket(seededIds, legs) {
        const size = nextPow2(seededIds.length);
        let slots = bracketSlots(seededIds, size);
        const out = {};
        for (let r = 0; r < legs.length && slots.length > 1; r++) {
            const next = [];
            for (let i = 0; i < slots.length; i += 2) {
                const a = slots[i], b = slots[i + 1];
                if (a && b) {
                    const m = fastMatch(a, b, legs[r]);
                    next.push(m.winner === 0 ? a : b);
                    out[m.winner === 0 ? b : a] = r;
                } else next.push(a || b);
            }
            slots = next;
        }
        const winner = slots[0];
        out[winner] = legs.length;
        return { out, winner };
    }

    /* ---------- Sélection des participants ---------- */
    function pool(filter) { return S.world.pros.filter(filter); }
    function byOoM(a, b) {
        const ra = oomRank(a.id) || 9999, rb = oomRank(b.id) || 9999;
        return ra - rb || b.avg - a.avg;
    }
    function noisySort(list, sd) {
        return list.map((p) => ({ p, k: p.avg + gauss() * (sd || 4) })).sort((a, b) => b.k - a.k).map((x) => x.p);
    }
    function idsOf(list) { return list.map((p) => p.id); }
    /* Insère le joueur à sa place de tête de série (selon son classement), en retirant le dernier. */
    function withPlayer(ids, playerKey, size) {
        const out = ids.filter((id) => id !== 'player').slice(0, size - 1);
        let pos = out.length;
        if (playerKey !== null && playerKey !== undefined) pos = clamp(playerKey, 0, out.length);
        out.splice(pos, 0, 'player');
        return out;
    }
    function fieldFor(tplId, includePlayer) {
        const tpl = Data().events[tplId];
        const n = tpl.field;
        const rid = rivalId();
        let ids;
        switch (tplId) {
            case 'regional_open':
            case 'regional_major': {
                /* tirage au hasard parmi les amateurs de la région (les meilleurs n'y sont pas tous) */
                const ams = shuffle(pool((p) => p.tier === 'amateur' || (p.tier === 'bar' && p.avg >= 44)));
                ids = idsOf(ams).slice(0, n);
                const k = byId(rid);
                if (k && (k.tier === 'amateur' || k.tier === 'bar') && ids.indexOf(rid) < 0 && rnd() < 0.6) ids[ids.length - 1] = rid;
                ids = idsOf(noisySort(ids.map(byId), 3));
                if (includePlayer) ids = withPlayer(ids, null, n);
                ids = reseedWithPlayer(ids, 3);
                break;
            }
            case 'school_day': {
                ids = schoolEntrants(includePlayer);
                break;
            }
            case 'challenge': {
                const ct = challengeTable();
                let list = pool((p) => p.tier === 'challenge' && !p.card);
                list.sort((a, b) => (ct.rank[a.id] || 999) - (ct.rank[b.id] || 999) || b.avg - a.avg);
                if (list.length < n) list = list.concat(noisySort(pool((p) => p.tier === 'amateur'), 3).slice(0, n - list.length));
                ids = idsOf(list).slice(0, n);
                if (includePlayer) {
                    const pr = ct.rank.player ? ct.rank.player - 1 : ids.length;
                    ids = withPlayer(ids, pr, n);
                }
                break;
            }
            case 'serie': {
                /* top 48 de l'OoM + des titulaires de carte moins bien classés tirés au sort (tous ne voyagent pas) */
                const list = pool((p) => hasCard(p)).sort(byOoM);
                const top = idsOf(list).slice(0, 48);
                const others = shuffle(idsOf(list).slice(48)).slice(0, n - 48);
                ids = top.concat(idsOf(others.map(byId).sort(byOoM)));
                if (includePlayer) { const pr = oomRank('player'); ids = withPlayer(ids, pr ? pr - 1 : null, n); }
                break;
            }
            case 'world': {
                const ranked = computeOoM().ids.filter((id) => id === 'player' ? includePlayer : !!byId(id));
                ids = ranked.slice(0, tpl.oomSpots);
                const ct = challengeTable();
                const ch = ct.ids.filter((id) => id !== 'player' && ids.indexOf(id) < 0 && byId(id)).slice(0, tpl.challengeSpots);
                ids = ids.concat(ch);
                if (ids.length < n) ids = ids.concat(idsOf(pool((p) => hasCard(p) && ids.indexOf(p.id) < 0).sort(byOoM)).slice(0, n - ids.length));
                ids = ids.slice(0, n);
                break;
            }
            default:
                ids = idsOf(pool((p) => hasCard(p)).sort(byOoM)).slice(0, n);
        }
        return ids;
    }
    /* Pour les tableaux amateurs : le joueur est tête de série selon son niveau prouvé. */
    function reseedWithPlayer(ids, sd) {
        if (ids.indexOf('player') < 0) return ids;
        const keyed = ids.map((id) => ({ id, k: byId(id).avg + gauss() * sd }));
        keyed.sort((a, b) => b.k - a.k);
        return keyed.map((x) => x.id);
    }
    function schoolEntrants(includePlayer) {
        const sc = S.school;
        if (sc && sc.season === S.clock.season && sc.entrants && sc.entrants.length) {
            const base = sc.entrants.filter((id) => id !== 'player');
            const ids = idsOf(noisySort(base.map(byId).filter(Boolean), 6));
            return includePlayer ? reseedWithPlayer(withPlayer(ids, null, 64), 6) : ids.slice(0, 64);
        }
        return buildSchoolEntrants(includePlayer);
    }
    function buildSchoolEntrants(includePlayer) {
        const rid = rivalId();
        const SD = Data().status;
        /* Inscrits : quelques ex-pros, une partie du Challenge (tirée au hasard), le reste des meilleurs amateurs */
        const exPros = shuffle(pool((p) => p.tier === 'challenge' && p.exPro && !p.card));
        const ch = shuffle(pool((p) => p.tier === 'challenge' && !p.card && !p.exPro));
        const am = noisySort(pool((p) => p.tier === 'amateur' && p.avg >= 48), 9);
        let ids = idsOf(exPros).slice(0, SD.schoolExPros || 8);
        ids = ids.concat(idsOf(ch).filter((id) => ids.indexOf(id) < 0).slice(0, SD.schoolChallengers || 20));
        ids = ids.concat(idsOf(am).filter((id) => ids.indexOf(id) < 0));
        const k = byId(rid);
        if (k && !k.card && ids.indexOf(rid) < 0) ids.splice(Math.min(ids.length, 20), 0, rid);
        ids = ids.slice(0, includePlayer ? 63 : 64);
        if (includePlayer) ids.push('player');
        return ids;
    }

    /* ======================================================================
       CRÉATION
       ====================================================================== */
    function newSave(form) {
        const D = Data();
        const c = content();
        const f = form || {};
        const style = c.styles.find((s) => s.id === f.style) || c.styles[0];
        const origin = c.origins.find((o) => o.id === f.origin) || c.origins[0];
        const skills = {};
        SKILL_IDS.forEach((k) => {
            const base = (style.skills && typeof style.skills[k] === 'number') ? style.skills[k] : 40;
            const bonus = (origin.skillBonus && typeof origin.skillBonus[k] === 'number') ? origin.skillBonus[k] : 0;
            skills[k] = clamp(Math.round(base + bonus), 1, 99);
        });
        const skillXp = {};
        SKILL_IDS.forEach((k) => { skillXp[k] = 0; });
        const seed = (typeof f.seed === 'number' ? f.seed : Math.floor(Math.random() * 2147483647)) | 0;
        S = {
            version: D.VERSION,
            seed,
            rng: seed,
            createdAt: Date.now(),
            settings: { seasonLength: 'short' },
            clock: { season: 0, week: 1, act: 0, phase: 'prologue', block: 'prologue' },
            player: {
                id: 'player',
                firstName: String(f.firstName || 'Alex').trim() || 'Alex',
                lastName: String(f.lastName || 'Mercier').trim() || 'Mercier',
                nickname: String(f.nickname || '').trim(),
                country: f.country || 'FR',
                age: f.age || 21, startAge: f.age || 21,
                style: style.id, origin: origin.id,
                skills, skillXp,
                form: D.gauges.form.start, confidence: D.gauges.confidence.start,
                fame: origin.fame || 0, image: 0,
                money: origin.money || 0, debt: 0,
                moneyLog: [],
                status: { tier: 'amateur', card: null },
                provenStats: { lastMatches: [] },
                trainedWeek: null
            },
            world: { pros: [], genCount: 0, played: { season: 0, keys: [] }, ran: {} },
            ledger: [],
            school: null,
            calendar: null,
            activeEvent: null,
            pendingChapter: null,
            seenChapters: [],
            lastWeek: null,
            story: { rival: { proId: rivalId(), intensity: 20, h2h: { w: 0, l: 0 }, memories: [], status: 'active' }, flags: {}, inbox: [], feed: [], mentor: { trust: 50 } },
            history: { matches: [], titles: [], seasons: [], events: [], records: { bestAvg: 0, highestCheckout: 0, s180: 0, nineDarters: 0, matches: 0, wins: 0 } }
        };
        buildWorld();
        seedWorldHistory();
        startBlock('prologue');
        S.player.rankPrev = null;
        return S;
    }

    /* Amorce : prize money fictif mais cohérent pour les 2 saisons précédentes. */
    function seedWorldHistory() {
        const D = Data();
        const seasons = D.world.seedSeasons || 2;
        const saved = S.clock.season;
        for (let k = seasons - 1; k >= 0; k--) {
            const season = -k;
            S.clock.season = season;     // pour que les classements utilisent la bonne fenêtre
            D.calendars.pro.forEach((w) => {
                if (!w.tpl) return;
                const tpl = D.events[w.tpl];
                let ids;
                if (w.tpl === 'world') ids = idsOf(noisySort(pool((p) => hasCard(p)), 6)).slice(0, tpl.field);
                else ids = idsOf(noisySort(pool((p) => hasCard(p)), 6)).slice(0, tpl.field);
                const res = fastBracket(ids, tpl.legs);
                Object.keys(res.out).forEach((id) => ledgerAdd(id, w.key, season, tpl.prize[res.out[id]] || 0, tpl.tier));
            });
            /* Challenge : quelques gains pour un classement crédible (non utilisés pour l'OoM) */
        }
        S.clock.season = saved;
        dirty();
    }

    /* ======================================================================
       BLOCS / CALENDRIER / CHAPITRES
       ====================================================================== */
    const BLOCK_TITLES = { prologue: 'Prologue — Ligue du jeudi', act1: 'Acte 1 — La Route', school: 'École Atlas', pro: 'Saison pro', challenge: 'Saison Challenge' };
    function weekInfo(w, block) {
        const D = Data();
        const tpl = w.tpl ? D.events[w.tpl] : null;
        const info = { key: w.key, tpl: w.tpl, idx: w.idx, kind: tpl ? (tpl.kind === 'league' ? 'league' : (w.tpl === 'school_day' ? 'school' : 'event')) : 'free', name: 'Semaine libre', city: '', venue: '', tier: tpl ? tpl.tier : null, tv: !!(tpl && tpl.tv) };
        if (!tpl) return info;
        const V = D.venues;
        if (w.tpl === 'regional_open') { const v = V.regional[(w.idx || 0) % V.regional.length]; info.name = v.name; info.city = v.city; info.venue = v.venue; }
        else if (w.tpl === 'regional_major') { info.name = V.regionalMajor.name; info.city = V.regionalMajor.city; info.venue = V.regionalMajor.venue; }
        else if (w.tpl === 'school_day') { info.name = 'École Atlas — Journée ' + w.idx; info.city = V.school.city; info.venue = V.school.venue; }
        else if (w.tpl === 'serie') { info.name = 'Série Atlas ' + w.idx; info.city = V.serie[(w.idx - 1) % V.serie.length]; }
        else if (w.tpl === 'challenge') { info.name = 'Atlas Challenge ' + w.idx; info.city = V.challenge[(w.idx - 1) % V.challenge.length]; }
        else if (w.tpl === 'europa') { const v = V.europa[(w.idx || 0) % V.europa.length]; info.name = v.name; info.city = v.city; }
        else if (w.tpl === 'world') { info.name = tpl.name; info.city = tpl.city; info.venue = tpl.venue; }
        else if (w.tpl === 'bar_league') { info.name = 'Ligue du jeudi'; info.city = tpl.city; }
        else if (w.tpl === 'league_night') { info.name = 'Soirée de ligue n°' + w.idx; info.city = tpl.city; }
        info.country = (tpl.tier === 'bar') ? (S && S.player ? S.player.country : null) : ((V.cityCountry || {})[info.city] || null);
        return info;
    }
    function startBlock(block) {
        const D = Data();
        const weeks = (D.calendars[block] || []).map((w, i) => Object.assign({ week: i + 1, status: 'future', result: null, entered: false }, weekInfo(w, block)));
        S.calendar = { season: S.clock.season, block, title: BLOCK_TITLES[block] || '', weeks };
        S.clock.block = block;
        S.clock.phase = block;
        S.clock.week = 1;
        if (block === 'prologue') S.clock.act = 0;
        else if (block === 'act1') S.clock.act = 1;
        else if (block === 'school') S.clock.act = 2;
        else if (block === 'challenge') S.clock.act = 2;
        else if (block === 'pro') S.clock.act = (S.player.status.card && S.player.status.card.renewed) ? 4 : 3;
        if (block === 'school') {
            S.school = { season: S.clock.season, points: {}, dayWinners: [], days: 0, registered: false, paid: false, entrants: buildSchoolEntrants(false), cardsAwarded: false };
        }
        if (block === 'pro' || block === 'challenge') {
            S.world.ran = { season: S.clock.season, pro: 0, challenge: 0 };
        }
        let ch = block;
        if (block === 'pro' && S.clock.act === 4) ch = 'scene';
        else if (block === 'pro' && S.player.status.card && S.player.status.card.since < S.clock.season) ch = 'seasonStart';
        if (block === 'challenge' && S.history.schools && S.history.schools.length && !S.history.schools[S.history.schools.length - 1].card) queueChapter('schoolFail');
        queueChapter(ch);
        if (S.calendar.weeks[0]) S.calendar.weeks[0].status = 'current';
        weekStart();
    }
    /* Chapitres : file d'attente (un écran à la fois, ackChapter() passe au suivant).
       Texte fourni par DP.CareerStory.getChapter(id, save) s'il existe, sinon repli DP.CareerData.chapters. */
    const REPEATABLE_CHAPTERS = { challenge: 1, school: 1, schoolFail: 1, cardLost: 1, seasonStart: 1, scene: 0 };
    function storyChapter(id) {
        const st = story();
        if (!st || typeof st.getChapter !== 'function') return null;
        try { return st.getChapter(id, S) || null; } catch (err) { return null; }
    }
    function queueChapter(id) {
        const c = Data().chapters[id];
        const sc = storyChapter(id);
        if (!c && !sc) return;
        const key = id + (REPEATABLE_CHAPTERS[id] ? '_' + S.clock.season : '');
        if (S.seenChapters.indexOf(key) >= 0) return;
        S.seenChapters.push(key);
        const act = c ? c.act : S.clock.act;
        const item = { id, act, title: (sc && sc.title) || (c && c.title) || '', text: c ? c.text : '' };
        S.chapterQueue = S.chapterQueue || [];
        S.chapterQueue.push(item);
        S.pendingChapter = S.chapterQueue[0];
    }
    function chapterView() {
        const q = S.chapterQueue || (S.pendingChapter ? [S.pendingChapter] : []);
        const it = q[0];
        if (!it) return null;
        const sc = storyChapter(it.id);
        if (sc) {
            const body = Array.isArray(sc.body) ? sc.body : [];
            return { act: it.act, id: it.id, title: sc.title || it.title, kicker: sc.kicker || '', body, objective: sc.objective || '', text: body.join('\n\n') || it.text || '' };
        }
        return { act: it.act, id: it.id, title: it.title, kicker: '', body: it.text ? [it.text] : [], objective: '', text: it.text || '' };
    }
    function ackChapter() {
        S.chapterQueue = S.chapterQueue || [];
        S.chapterQueue.shift();
        S.pendingChapter = S.chapterQueue[0] || null;
    }
    function curWeek() { return S.calendar && S.calendar.weeks[S.clock.week - 1] || null; }

    function weekStart() {
        S.player.rankPrev = oomRank('player');
        S.lastWeek = { season: S.clock.season, block: S.clock.block, week: S.clock.week };
        if (!creatingFlag) callStory('onWeekStart', S);
    }

    /* ======================================================================
       ÉLIGIBILITÉ / COÛTS
       ====================================================================== */
    function eventCosts(w) {
        const D = Data();
        const tpl = w.tpl ? D.events[w.tpl] : null;
        if (!tpl) return { total: 0, lines: [] };
        const lines = [];
        let total = 0;
        if (w.tpl === 'school_day') {
            if (!S.school || !S.school.paid) {
                lines.push({ label: 'Inscription à l’École', amount: D.economy.schoolFee });
                lines.push({ label: 'Voyage et hôtel', amount: D.economy.schoolTravel });
                total = D.economy.schoolFee + D.economy.schoolTravel;
            }
        } else {
            if (tpl.travel) { lines.push({ label: 'Voyage', amount: tpl.travel }); total += tpl.travel; }
            if (tpl.fee) { lines.push({ label: 'Inscription', amount: tpl.fee }); total += tpl.fee; }
        }
        return { total, lines };
    }
    function eligibility(w) {
        if (!w || !w.tpl) return { ok: false, reason: 'Pas d’événement cette semaine.' };
        const st = S.player.status;
        const D = Data();
        const costs = eventCosts(w);
        const res = { ok: true, reason: '', costs, loan: false, qualifier: false };
        if (w.tpl === 'serie' && !st.card) return { ok: false, reason: 'Carte Atlas requise.', costs };
        if (w.tpl === 'europa') {
            if (!st.card) return { ok: false, reason: 'Carte Atlas requise.', costs };
            const r = oomRank('player');
            if (!r || r > D.events.europa.directEntries) res.qualifier = true;
        }
        if (w.tpl === 'world') {
            const r = oomRank('player');
            if (!r || r > D.events.world.oomSpots) return { ok: false, reason: 'Non qualifié : top ' + D.events.world.oomSpots + ' de l’OoM requis' + (r ? ' (tu es #' + r + ').' : '.'), costs };
        }
        if (w.tpl === 'challenge' && st.card) return { ok: false, reason: 'Réservé aux joueurs sans carte.', costs };
        if (w.tpl === 'school_day' && S.school && S.school.days > 0 && !S.school.registered) return { ok: false, reason: 'Tu n’es pas inscrit à l’École cette année.', costs };
        if (costs.total > S.player.money) {
            const debtOk = w.tpl !== 'school_day' && (D.economy.allowDebtTiers || []).indexOf(st.tier) >= 0;
            if (w.tpl === 'school_day' && !S.story.flags.loanUsed) {
                res.loan = true;
                res.reason = 'Il te manque ' + fmtMoney(costs.total - S.player.money) + ' : la patronne du bar t’avance la différence.';
            } else if (!debtOk) {
                return { ok: false, reason: 'Il te manque ' + fmtMoney(costs.total - S.player.money) + '.', costs };
            }
        }
        return res;
    }

    /* ======================================================================
       ÉVÉNEMENTS : entrée, déroulement, fin
       ====================================================================== */
    function credit(amount, label) {
        if (!amount) return;
        const p = S.player;
        let a = amount;
        if (a > 0 && p.debt > 0) {
            const repay = Math.min(p.debt, Math.ceil(a * Data().economy.debtRepayShare));
            p.debt -= repay;
            a -= repay;
            p.moneyLog.push({ season: S.clock.season, week: S.clock.week, label: 'Remboursement de l’avance', amount: -repay });
            p.money += 0;
            if (repay) p.moneyLog[p.moneyLog.length - 1].amount = -repay;
        }
        p.money += a;
        p.moneyLog.push({ season: S.clock.season, week: S.clock.week, label, amount: a });
        if (p.moneyLog.length > 40) p.moneyLog.splice(0, p.moneyLog.length - 40);
    }
    function pay(amount, label) {
        if (!amount) return;
        S.player.money -= amount;
        S.player.moneyLog.push({ season: S.clock.season, week: S.clock.week, label, amount: -amount });
    }

    function enterEvent() {
        const w = curWeek();
        const el = eligibility(w);
        if (!el.ok) return { ok: false, reason: el.reason };
        const D = Data();
        const tpl = D.events[w.tpl];
        /* Paiement */
        if (el.costs.total > 0) {
            if (el.loan) {
                const missing = el.costs.total - S.player.money;
                S.player.money += missing;
                S.player.debt += missing;
                S.story.flags.loanUsed = true;
                S.player.moneyLog.push({ season: S.clock.season, week: S.clock.week, label: 'Avance de la patronne', amount: missing });
            }
            el.costs.lines.forEach((l) => pay(l.amount, l.label + ' — ' + w.name));
        }
        if (w.tpl === 'school_day') { S.school.paid = true; S.school.registered = true; }
        const travelKind = tpl.travelKind || 'local';
        S.player.form = clamp(S.player.form - (D.gauges.form.travel[travelKind] || 0), 0, 100);
        w.entered = true;
        const run = {
            id: S.clock.season + '_' + w.key, key: w.key, tpl: w.tpl, name: w.name, tier: tpl.tier, kind: tpl.kind,
            city: w.city, venue: w.venue || '', country: w.country || null, tv: !!tpl.tv, season: S.clock.season, block: S.clock.block, week: S.clock.week,
            legs: tpl.legs.slice(), path: [], done: false, eliminated: false, title: false, prizeTotal: 0, prizeCredited: false
        };
        if (tpl.kind === 'league') {
            run.roundNames = tpl.rounds.slice();
            run.opponents = leagueOpponents(w);
            run.roundIndex = 0;
            run.field = tpl.field;
            run.wins = 0;
        } else {
            setupKnockout(run, w, tpl, el.qualifier);
        }
        S.activeEvent = run;
        if (run.kind === 'knockout') skipByes(run);
        return { ok: true, event: run };
    }
    function leagueOpponents(w) {
        const rid = rivalId();
        const bar = pool((p) => p.tier === 'bar' && p.id !== rid);
        shuffle(bar);
        const opp = bar.slice(0, 2).map((p) => p.id);
        if (w.tpl === 'bar_league') opp[1] = rid;
        else if (w.idx === 3 && byId(rid) && byId(rid).tier === 'bar') opp[1] = rid;
        return opp;
    }
    function setupKnockout(run, w, tpl, qualifier) {
        let ids;
        if (w.tpl === 'europa') {
            const direct = tpl.directEntries;
            const ranked = pool((p) => hasCard(p)).sort(byOoM);
            const pr = oomRank('player');
            const directIds = idsOf(ranked).slice(0, direct);
            if (!qualifier) { directIds.pop(); directIds.splice(clamp(pr - 1, 0, directIds.length), 0, 'player'); }
            const rest = shuffle(idsOf(ranked).filter((id) => directIds.indexOf(id) < 0));
            let quals = rest.slice(0, tpl.field - direct);
            if (qualifier) {
                const qOpp = rest[tpl.field - direct] || quals[quals.length - 1];
                run.qualifier = { oppId: qOpp, done: false, legsToWin: tpl.qualifierLegs, result: null };
                quals = quals.slice(0, tpl.field - direct - 1);
                run.pendingQualSlot = true;
            }
            ids = directIds.concat(idsOf(quals.map(byId).sort(byOoM)));
            if (qualifier) ids.push('player');  // place provisoire (remplacée si défaite en qualification)
        } else {
            ids = fieldFor(w.tpl, true);
        }
        run.field = ids.length;
        run.size = nextPow2(ids.length);
        run.slots = bracketSlots(ids, run.size);
        run.roundNames = roundNamesFor(run.size, tpl.legs.length);
        run.roundIndex = 0;
        run.prize = (tpl.prize || []).slice();
        run.points = tpl.points ? tpl.points.slice() : null;
        run.out = {};
        run.results = [];
        run.seedOf = {};
        ids.forEach((id, i) => { run.seedOf[id] = i + 1; });
        run.prizeSecured = run.qualifier ? 0 : (run.prize[0] || 0);
    }
    function playerPairIndex(run) {
        const i = run.slots.indexOf('player');
        return i < 0 ? -1 : i - (i % 2);
    }
    function playerOpponentId(run) {
        if (run.done || run.eliminated) return null;
        if (run.kind === 'league') return run.opponents[run.roundIndex] || null;
        if (run.qualifier && !run.qualifier.done) return run.qualifier.oppId;
        const i = run.slots.indexOf('player');
        if (i < 0) return null;
        return run.slots[i % 2 === 0 ? i + 1 : i - 1];
    }
    /* Joue les autres matchs du tour courant et prépare le suivant. */
    function advanceRound(run, playerWon, playerLegs) {
        const r = run.roundIndex;
        const legsToWin = run.legs[r];
        const next = [];
        const res = [];
        for (let i = 0; i < run.slots.length; i += 2) {
            const a = run.slots[i], b = run.slots[i + 1];
            let w;
            if (a === 'player' || b === 'player') {
                const pIsA = a === 'player';
                const pWon = playerWon === null ? true : playerWon;
                w = pWon ? 'player' : (pIsA ? b : a);
                if (a && b) {
                    run.out[pWon ? (pIsA ? b : a) : 'player'] = r;
                    res.push({ a, b, w, legs: playerLegs ? (pIsA ? playerLegs : [playerLegs[1], playerLegs[0]]) : null });
                }
            } else if (a && b) {
                const m = run.playerIn === false ? fastMatch(a, b, legsToWin) : aiMatch(a, b, legsToWin);
                w = m.winner === 0 ? a : b;
                run.out[w === a ? b : a] = r;
                res.push({ a, b, w, legs: m.legs });
            } else {
                w = a || b;
            }
            next.push(w);
        }
        run.results.push(res);
        run.slots = next;
        run.roundIndex++;
        if (run.slots.length === 1 || run.roundIndex >= run.legs.length) {
            run.winnerId = run.slots[0];
            run.out[run.winnerId] = run.legs.length;
            run.complete = true;
        }
    }
    /* Exemptions : si le joueur n'a pas d'adversaire, il passe le tour. */
    function skipByes(run) {
        let guard = 0;
        while (!run.complete && !run.eliminated && guard++ < 10) {
            if (run.qualifier && !run.qualifier.done) return;
            const opp = playerOpponentId(run);
            if (opp !== null) return;
            if (run.slots.indexOf('player') < 0) return;
            run.path.push({ round: run.roundNames[run.roundIndex], oppId: null, oppName: 'Exempté', result: 'W', legs: [0, 0], mode: 'bye' });
            advanceRound(run, true, null);
            if (!run.complete) run.prizeSecured = run.prize[run.roundIndex] || run.prizeSecured;
        }
        if (run.complete && run.winnerId === 'player') { run.done = true; run.title = true; }
    }
    /* Termine les tours restants (le joueur est éliminé ou l'événement est fini). */
    function completeBracket(run) {
        let guard = 0;
        while (!run.complete && guard++ < 12) advanceRound(run, null, null);
    }
    function finishEvent(run) {
        const D = Data();
        const tpl = D.events[run.tpl];
        if (run.finished) return;
        run.finished = true;
        if (run.kind === 'league') {
            /* rien de plus : les gains sont versés match par match */
        } else {
            if (run.qualifier && !run.qualifier.done) {
                /* abandon avant la qualification : son adversaire prend la place */
                const i = run.slots.indexOf('player');
                if (i >= 0) run.slots[i] = run.qualifier.oppId;
                run.qualifier.done = true; run.eliminated = true;
            }
            if (!run.done && !run.eliminated && run.slots.indexOf('player') >= 0) {
                /* le joueur quitte un tableau en cours : forfait au tour courant */
                advanceRound(run, false, null);
                run.eliminated = true;
            }
            completeBracket(run);
            applyOutcome(run.tpl, run.key, run.out, run.winnerId, run.points, true);
            const w = curWeek();
            if (w && w.key === run.key) w.result = resultLabel(run);
            if (run.winnerId && run.winnerId !== 'player' && !story()) pushFeed(nameOf(run.winnerId) + ' remporte ' + run.name + '.', 'world');
        }
        markPlayed(run.key, run.block);
        S.history.events.push({ season: run.season, week: run.week, key: run.key, name: run.name, tier: run.tier, result: resultLabel(run), prize: run.prizeTotal });
        if (S.history.events.length > 120) S.history.events.splice(0, S.history.events.length - 120);
    }
    function resultLabel(run) {
        if (run.kind === 'league') return run.wins + ' victoire' + (run.wins > 1 ? 's' : '') + ' sur ' + run.opponents.length;
        if (run.winnerId === 'player' || run.title) return 'Vainqueur';
        if (run.qualifier && run.qualifier.result === 'L') return 'Battu en qualification';
        const last = run.path.filter((p) => p.result === 'L').pop();
        if (last) return 'Éliminé : ' + last.round;
        return run.path.length ? 'Forfait' : '—';
    }
    /* Distribue gains / points d'un tableau terminé (joueur compris si présent). */
    function applyOutcome(tplId, key, out, winnerId, points, withPlayer) {
        const tpl = Data().events[tplId];
        const season = S.clock.season;
        Object.keys(out).forEach((id) => {
            const rIdx = out[id];
            if (tplId === 'school_day') {
                const pts = (points || tpl.points)[rIdx] || 0;
                S.school.points[id] = (S.school.points[id] || 0) + pts;
                return;
            }
            const prize = (tpl.prize || [])[rIdx] || 0;
            if (id === 'player') {
                if (!withPlayer) return;
                return;   // le joueur est payé au moment où son parcours se termine (playerRunOver)
            }
            ledgerAdd(id, key, season, prize, tpl.tier);
        });
        if (tplId === 'school_day') {
            S.school.days++;
            if (winnerId) S.school.dayWinners.push(winnerId);
        }
    }
    function markPlayed(key, block) {
        const keys = playedKeys();
        if (keys.indexOf(key) < 0) keys.push(key);
        dirty();
    }
    function pushFeed(text, kind) {
        S.story.feed.push({ season: S.clock.season, week: S.clock.week, text, kind: kind || 'world' });
        if (S.story.feed.length > 60) S.story.feed.splice(0, S.story.feed.length - 60);
    }

    /* Simulation d'une semaine du monde sans le joueur (statistique rapide). */
    function worldEvent(w) {
        if (!w || !w.tpl) return;
        if (playedKeys().indexOf(w.key) >= 0) return;
        const tpl = Data().events[w.tpl];
        if (tpl.kind === 'league' || w.tpl === 'regional_open' || w.tpl === 'regional_major') { markPlayed(w.key); return; }
        const ids = fieldFor(w.tpl, false);
        if (ids.length < 2) { markPlayed(w.key); return; }
        const res = fastBracket(ids, tpl.legs);
        applyOutcome(w.tpl, w.key, res.out, res.winner, null, false);
        markPlayed(w.key);
        if (!story() && w.tpl !== 'school_day' && (tpl.tier === 'europa' || tpl.tier === 'world' || rnd() < 0.5)) pushFeed(nameOf(res.winner) + ' remporte ' + w.name + '.', 'world');
    }
    /* Calendriers parallèles : pendant la saison du joueur, l'autre circuit avance aussi. */
    function runParallelWorld(uptoFraction, includeCurrent) {
        const D = Data();
        const block = S.clock.block;
        if (block !== 'pro' && block !== 'challenge') return;
        ['pro', 'challenge'].forEach((cal) => {
            const weeks = D.calendars[cal];
            let upto;
            if (cal === block) upto = S.clock.week - (includeCurrent ? 0 : 1);
            else upto = Math.floor(uptoFraction * weeks.length + 1e-9);
            for (let i = 0; i < upto && i < weeks.length; i++) {
                const w = weeks[i];
                if (!w.tpl) continue;
                if (playedKeys().indexOf(w.key) >= 0) continue;
                worldEvent(Object.assign({}, w, weekInfo(w, cal)));
            }
        });
    }

    /* ======================================================================
       XP (§7.1) à partir du MatchRecord
       ====================================================================== */
    function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
    function computeXp(record) {
        const X = Data().xp;
        const st = record.stats || {};
        const xp = { scoring: 0, doubles: 0, rhythm: 0, nerve: 0, stamina: 0 };
        const why = { scoring: [], doubles: [], rhythm: [], nerve: [], stamina: [] };
        if (record.mode === 'sim') return { xp, why };
        const avg = num(st.avg || record.avg);
        const visits = num(st.visits);
        const v60 = typeof st.visits60 === 'number' ? st.visits60 : Math.round(visits * clamp((avg - 30) / 80, 0, 0.9));
        const tons = num(st.tons);
        const t40 = num(st.ton40s);
        const s180 = num(st.s180);
        xp.scoring = v60 * X.scoring.visit60 + tons * X.scoring.ton + t40 * X.scoring.ton40 + s180 * X.scoring.s180;
        if (tons) why.scoring.push(tons + ' ton' + (tons > 1 ? 's' : ''));
        if (t40) why.scoring.push(t40 + ' × 140+');
        if (s180) why.scoring.push(s180 + ' × 180');
        if (!why.scoring.length && v60) why.scoring.push(v60 + ' volées à 60+');
        const dbl = st.dbl || {};
        const dHit = num(dbl.hit), dThr = num(dbl.thrown), dPr = num(dbl.pressureHit);
        xp.doubles = dHit * X.doubles.hit + dThr * X.doubles.thrown + dPr * X.doubles.hit * (X.doubles.pressureMul - 1);
        if (dThr) why.doubles.push(dHit + ' double' + (dHit > 1 ? 's' : '') + ' sur ' + dThr + (dPr ? ', dont ' + dPr + ' sous pression' : ''));
        const rel = st.releases || {};
        xp.rhythm = num(rel.perfect) * X.rhythm.perfect + num(rel.good) * X.rhythm.good;
        if (num(rel.perfect)) why.rhythm.push(rel.perfect + ' lâchers parfaits');
        const md = st.matchDarts || {};
        const brk = Math.min(num(st.breaks), X.nerve.brkCap);
        xp.nerve = num(md.hit) * X.nerve.matchDart + num(st.decidersWon) * X.nerve.decider + brk * X.nerve.brk;
        if (num(md.hit)) why.nerve.push('match dart converti');
        if (num(st.decidersWon)) why.nerve.push('belle gagnée');
        if (brk) why.nerve.push(brk + ' break' + (brk > 1 ? 's' : ''));
        const legsPlayed = num(st.legsPlayed);
        xp.stamina = Math.max(0, legsPlayed - 6) * X.stamina.legBeyond6 + (st.secondHalfBetter ? X.stamina.secondHalf : 0);
        if (legsPlayed > 6) why.stamina.push(legsPlayed + ' legs joués');
        const scale = typeof X.matchScale === 'number' ? X.matchScale : 1;
        SKILL_IDS.forEach((k) => { xp[k] = Math.round(xp[k] * scale); });
        return { xp, why };
    }
    function applyXp(xpMap) {
        const X = Data().xp;
        const p = S.player;
        const changes = {};
        SKILL_IDS.forEach((k) => {
            const gain = xpMap[k] || 0;
            const from = p.skills[k], xpFrom = p.skillXp[k];
            let v = from, xp = xpFrom + gain;
            while (v < X.max && xp >= X.costFor(v)) { xp -= X.costFor(v); v++; }
            if (v >= X.max) xp = 0;
            p.skills[k] = v; p.skillXp[k] = xp;
            changes[k] = { from, to: v, xpFrom, xpTo: xp, gain, xpMax: X.costFor(v) };
        });
        return changes;
    }
    function skillLabel(id) {
        const s = (Data().skills || []).find((x) => x.id === id);
        return s ? s.label : id;
    }

    /* ======================================================================
       MATCH DU JOUEUR
       ====================================================================== */
    function currentStake(run, round) {
        const D = Data();
        if (run.kind === 'league') {
            if (run.tpl === 'bar_league') return 'Gagne ta place dans l’équipe du Zinc.';
            return 'Victoire = ' + fmtMoney(D.events[run.tpl].winPrize) + ' pour la caisse de l’École.';
        }
        if (run.qualifier && !run.qualifier.done) return 'Match de qualification : la victoire t’ouvre le tableau.';
        const last = run.roundIndex === run.legs.length - 1;
        if (run.tpl === 'school_day') {
            if (last) return 'Victoire = carte pro Atlas.';
            const pts = run.points ? run.points[run.roundIndex + 1] : 0;
            return 'Une victoire te garantit ' + pts + ' points au classement de l’École.';
        }
        if (last) return 'Finale : ' + fmtMoney(run.prize[run.prize.length - 1]) + ' au vainqueur.';
        const nextP = run.prize[run.roundIndex + 1] || 0;
        return 'Une victoire te garantit ' + fmtMoney(nextP) + '.';
    }
    function h2h(oppId) {
        const out = { w: 0, l: 0 };
        S.history.matches.forEach((m) => { if (m.oppId === oppId) { if (m.won) out.w++; else out.l++; } });
        return out;
    }
    function suggestMode(run, opp, isRival) {
        if (run.kind === 'league' && run.tpl === 'bar_league') return 'play';
        const last = run.kind === 'knockout' && run.roundIndex === run.legs.length - 1 && !(run.qualifier && !run.qualifier.done);
        if (last || isRival) return 'play';
        if (run.qualifier && !run.qualifier.done) return 'play';
        if (run.tv && !S.story.flags['tv_' + S.clock.season]) return 'play';
        const me = provenLevel().avg;
        if (opp && opp.avg < me - 12) return 'sim';
        return 'highlights';
    }
    function matchSetup(run) {
        const oppId = playerOpponentId(run);
        if (!oppId) return null;
        const o = byId(oppId);
        if (!o) return null;
        const isRival = oppId === rivalId();
        const qual = run.qualifier && !run.qualifier.done;
        const round = run.kind === 'league' ? run.roundNames[run.roundIndex] : (qual ? 'Qualification' : run.roundNames[run.roundIndex]);
        const legsToWin = qual ? run.qualifier.legsToWin : run.legs[run.roundIndex];
        let quote = null;
        if (isRival) quote = callStory('getRivalQuote', S) || null;
        return {
            matchId: run.id + ':' + (qual ? 'q' : run.roundIndex),
            round, legsToWin, startScore: 501, doubleOut: true,
            eventName: run.name,
            opponent: {
                id: o.id, name: o.firstName + ' ' + o.lastName, nickname: o.nickname || '', country: o.country, style: o.style,
                rank: oomRank(o.id), avg: r1(o.avg), checkoutPct: r1(o.checkoutPct), isRival, quote
            },
            h2h: h2h(oppId),
            stake: currentStake(run, round),
            suggestedMode: suggestMode(run, o, isRival),
            aiProfile: opponentAiProfile(o)
        };
    }

    function recordMatch(record, run, oppId, won, legs, mode) {
        const st = record.stats || {};
        const m = {
            season: S.clock.season, week: S.clock.week, eventId: run.key, eventName: run.name, round: record.round || '',
            oppId, mode, won, legs: legs.slice(), avg: r1(num(record.avg || st.avg)),
            dbl: { hit: num((st.dbl || record.dbl || {}).hit), thrown: num((st.dbl || record.dbl || {}).thrown) },
            s180: num(st.s180 !== undefined ? st.s180 : record.s180),
            highestCheckout: num(st.highestCheckout !== undefined ? st.highestCheckout : record.highestCheckout)
        };
        S.history.matches.push(m);
        if (S.history.matches.length > 200) S.history.matches.splice(0, S.history.matches.length - 200);
        const rec = S.history.records;
        rec.matches++; if (won) rec.wins++;
        if (mode !== 'sim') {
            if (m.avg > rec.bestAvg) rec.bestAvg = m.avg;
            if (m.highestCheckout > rec.highestCheckout) rec.highestCheckout = m.highestCheckout;
            rec.s180 += m.s180;
            const ps = S.player.provenStats;
            /* niveau prouvé : fléchettes réellement jouées (record.stats), sinon le match */
            const sd = st.dbl || {};
            const pAvg = num(st.avg) && num(st.darts) !== 0 ? num(st.avg) : m.avg;
            const pThr = sd.thrown !== undefined ? num(sd.thrown) : m.dbl.thrown;
            const pHit = sd.hit !== undefined ? num(sd.hit) : m.dbl.hit;
            if (pAvg > 0) ps.lastMatches.push({ avg: r1(pAvg), dblHit: pHit, dblThrown: pThr, played: mode === 'play' });
            const keep = Data().proven.keep;
            if (ps.lastMatches.length > keep) ps.lastMatches.splice(0, ps.lastMatches.length - keep);
        }
        return m;
    }

    /* École : ce match donne-t-il la carte (journée gagnée, ou top 8 final assuré) ou l'École est-elle ratée ? */
    function schoolOutlook(run, title) {
        const sc = S.school;
        if (!sc) return null;
        const already = sc.dayWinners.indexOf('player') >= 0;
        if (title && !already) return { cardWon: true, failed: false };
        if (!(run.eliminated || run.done)) return null;
        const lastDay = sc.days >= 3;       // la journée en cours est la 4e
        if (!lastDay || already) return null;
        completeBracket(run);               // les autres matchs de la journée se jouent maintenant
        const pts = Object.assign({}, sc.points);
        Object.keys(run.out).forEach((id) => { pts[id] = (pts[id] || 0) + ((run.points || [])[run.out[id]] || 0); });
        const winners = sc.dayWinners.concat(run.winnerId ? [run.winnerId] : []);
        const order = Object.keys(pts).filter((id) => winners.indexOf(id) < 0).sort((a, b) => pts[b] - pts[a] || (a < b ? -1 : 1));
        const inTop = order.indexOf('player') >= 0 && order.indexOf('player') < Data().status.schoolRankCards;
        return inTop ? { cardWon: true, failed: false } : { cardWon: false, failed: true };
    }

    /* Applique le résultat d'un match du joueur → PostMatch */
    function resolvePlayerMatch(record) {
        if (!S || !S.activeEvent) return null;
        const run = S.activeEvent;
        const oppId = playerOpponentId(run);
        if (!oppId) return null;
        const D = Data();
        const rec = record || {};
        const mode = rec.mode === 'play' || rec.mode === 'highlights' ? rec.mode : 'sim';
        let legs = Array.isArray(rec.legs) ? [num(rec.legs[0]), num(rec.legs[1])] : [0, 0];
        const won = typeof rec.won === 'boolean' ? rec.won : legs[0] > legs[1];
        const opp = byId(oppId);
        const isRival = oppId === rivalId();
        const qual = !!(run.qualifier && !run.qualifier.done);
        const roundName = run.kind === 'league' ? run.roundNames[run.roundIndex] : (qual ? 'Qualification' : run.roundNames[run.roundIndex]);
        const isFinal = run.kind === 'knockout' && !qual && run.roundIndex === run.legs.length - 1;
        const rankBefore = oomRank('player');
        const formBefore = S.player.form, confBefore = S.player.confidence;
        const moneyBefore = S.player.money;
        rec.round = rec.round || roundName;
        rec.oppId = rec.oppId || oppId;
        rec.season = S.clock.season; rec.week = S.clock.week; rec.eventId = run.key;

        /* 1. Historique, niveau prouvé, XP */
        recordMatch(rec, run, oppId, won, legs, mode);
        const xpRes = computeXp(Object.assign({}, rec, { mode }));
        const changes = applyXp(xpRes.xp);

        /* 2. Forme / Confiance */
        const G = D.gauges;
        const legsPlayed = legs[0] + legs[1] || (run.legs[run.roundIndex] || 3) * 1.6;
        S.player.form = clamp(S.player.form - legsPlayed * G.form.perLegPlayed, 0, 100);
        const me = provenLevel().avg;
        let dc;
        if (won) dc = G.confidence.win + (opp.avg > me + 6 ? G.confidence.winUpset : 0) + (isFinal ? G.confidence.title : 0);
        else dc = G.confidence.loss + (Math.abs(legs[0] - legs[1]) <= 1 ? G.confidence.closeLoss : 0) + (isFinal ? G.confidence.final : 0);
        if (isRival) dc += won ? 2 : -2;
        S.player.confidence = clamp(S.player.confidence + dc, 0, 100);
        if (run.tv) S.story.flags['tv_' + S.clock.season] = true;

        /* 3. Parcours dans l'événement */
        const pathEntry = { round: roundName, oppId, oppName: opp.firstName + ' ' + opp.lastName, result: won ? 'W' : 'L', legs: legs.slice(), mode };
        run.path.push(pathEntry);
        let moneyNow = 0;
        let title = false;
        if (run.kind === 'league') {
            const tpl = D.events[run.tpl];
            if (won) { run.wins++; moneyNow += tpl.winPrize || 0; }
            run.roundIndex++;
            if (run.roundIndex >= run.opponents.length) {
                run.done = true;
                if (tpl.showPrize) moneyNow += tpl.showPrize;
            }
            if (moneyNow) credit(moneyNow, run.name);
            run.prizeTotal += moneyNow;
        } else if (qual) {
            run.qualifier.done = true;
            run.qualifier.result = won ? 'W' : 'L';
            if (!won) {
                const i = run.slots.indexOf('player');
                if (i >= 0) run.slots[i] = oppId;
                run.eliminated = true;
                run.prizeSecured = 0;
            } else {
                run.prizeSecured = run.prize[0] || 0;
                skipByes(run);
            }
        } else {
            advanceRound(run, won, legs);
            if (!won) {
                run.eliminated = true;
            } else if (run.complete) {
                run.done = true; title = true; run.title = true;
            } else {
                run.prizeSecured = run.prize[run.roundIndex] || run.prizeSecured;
                skipByes(run);
                if (run.title) title = true;
            }
            if (run.eliminated || run.done) moneyNow = playerRunOver(run);
        }

        /* 4. Fin de parcours : titres, renommée */
        if (title) {
            S.history.titles.push({ eventId: run.key, name: run.name, season: S.clock.season, tier: run.tier });
            S.player.fame = clamp(S.player.fame + ({ regional: 2, school: 4, challenge: 3, serie: 5, europa: 8, world: 20 }[run.tier] || 1), 0, 100);
            pushFeed(fullPlayerName() + ' remporte ' + run.name + ' !', 'player');
        }

        /* 5. Narration (carte gagnée / École ratée : signalés à CareerStory) */
        const school = run.tpl === 'school_day' ? schoolOutlook(run, title) : null;
        const ctx = {
            event: { id: run.id, key: run.key, name: run.name, tier: run.tier, tv: run.tv, city: run.city || '', country: run.country || null },
            cardWon: !!(school && school.cardWon), schoolFailed: !!(school && school.failed),
            round: roundName, isFinal, isRival, opponent: { id: oppId, name: opp.firstName + ' ' + opp.lastName },
            title, eliminated: !!run.eliminated, done: !!run.done, stake: currentStake(run, roundName), mode
        };
        if (isRival) {
            const rv = S.story.rival;
            if (rv && rv.h2h && !story()) { if (won) rv.h2h.w++; else rv.h2h.l++; }
        }
        const sr = callStory('onMatchResolved', S, rec, ctx) || {};
        if (isRival && !story() && S.story.rival) S.story.rival.intensity = clamp((S.story.rival.intensity || 0) + 8, 0, 100);

        /* 6. Barres d'XP (2-3) */
        const order = SKILL_IDS.filter((k) => changes[k].gain > 0).sort((a, b) => changes[b].gain - changes[a].gain).slice(0, 3);
        const bars = order.map((k) => ({
            skill: k, label: skillLabel(k), from: changes[k].from, to: changes[k].to,
            xpFrom: changes[k].xpFrom, xpTo: changes[k].xpTo, xpMax: changes[k].xpMax, gain: changes[k].gain,
            reason: (xpRes.why[k] || []).join(' · ') || ('+' + changes[k].gain + ' XP')
        }));

        const st = rec.stats || {};
        const dbl = st.dbl || rec.dbl || {};
        const post = {
            won, legs: legs.slice(), opponentName: opp.firstName + ' ' + opp.lastName,
            avg: r1(num(rec.avg || st.avg)),
            doubles: { hit: num(dbl.hit), thrown: num(dbl.thrown) },
            highestCheckout: num(st.highestCheckout !== undefined ? st.highestCheckout : rec.highestCheckout),
            s180: num(st.s180 !== undefined ? st.s180 : rec.s180),
            bars,
            money: run.kind === 'league' ? moneyNow : (S.player.money - moneyBefore),
            prizeSecured: run.prizeSecured || 0,
            rankBefore, rankAfter: oomRank('player'),
            confidenceDelta: Math.round(S.player.confidence - confBefore),
            formDelta: Math.round(S.player.form - formBefore),
            interview: sr.interview || null,
            headline: sr.headline || defaultHeadline(won, opp, legs, title, run),
            eventDone: !!(run.done || run.eliminated),
            eliminated: !!run.eliminated,
            title,
            mode
        };
        S.lastPost = { matchId: rec.matchId || null, post };
        persist('match');
        return post;
    }
    function fullPlayerName() { return S.player.firstName + ' ' + S.player.lastName; }
    function defaultHeadline(won, opp, legs, title, run) {
        const who = S.player.lastName;
        if (title) return who + ' remporte ' + run.name + ' !';
        return won ? who + ' bat ' + opp.lastName + ' ' + legs[0] + '-' + legs[1]
            : opp.lastName + ' sort ' + who + ' ' + legs[1] + '-' + legs[0];
    }
    /* Le parcours du joueur est terminé : gains, ledger, points d'École. */
    function playerRunOver(run) {
        if (run.prizeCredited) return 0;
        run.prizeCredited = true;
        const tpl = Data().events[run.tpl];
        let rIdx;
        if (run.title || run.winnerId === 'player') rIdx = run.legs.length;
        else rIdx = typeof run.out.player === 'number' ? run.out.player : run.roundIndex;
        const prize = run.qualifier && run.qualifier.result === 'L' ? 0 : ((run.prize || [])[rIdx] || 0);
        run.prizeTotal = prize;
        if (prize) {
            credit(prize, run.name);
            ledgerAdd('player', run.key, S.clock.season, prize, tpl.tier);
        }
        if (run.tpl === 'school_day' && !(run.qualifier && run.qualifier.result === 'L')) {
            /* les points de l'École du joueur sont comptés à la fin de la journée (applyOutcome) */
        }
        return prize;
    }

    /* Niveau prouvé → MatchRecord simulé (aucune XP). */
    function simulatePlayerMatch() {
        if (!S || !S.activeEvent) return null;
        const run = S.activeEvent;
        const setup = matchSetup(run);
        if (!setup) return null;
        const me = playerPerson();
        const opp = byId(setup.opponent.id);
        let r;
        if (DP.AI && typeof DP.AI.simulateMatch === 'function') {
            try { r = DP.AI.simulateMatch(simProfile(me, true), simProfile(opp), { legsToWin: setup.legsToWin, startScore: 501 }); } catch (err) { r = null; }
        }
        if (!r) {
            const m = fastMatch('player', opp.id, setup.legsToWin);
            r = { winner: m.winner, legs: m.legs, avg: [r1(me.avg), r1(opp.avg)], s180: [0, 0], highestCheckout: [0, 0], dartsAtDouble: [0, 0], checkoutPct: [0, 0], tons: [0, 0] };
        }
        const thrown = num(r.dartsAtDouble && r.dartsAtDouble[0]);
        const record = {
            matchId: setup.matchId, season: S.clock.season, week: S.clock.week, eventId: run.key, round: setup.round,
            oppId: opp.id, mode: 'sim', won: r.winner === 0, legs: r.legs.slice(), avg: r.avg[0],
            dbl: { hit: r.legs[0], thrown: Math.max(thrown, r.legs[0]) },
            s180: num(r.s180 && r.s180[0]), tons: num(r.tons && r.tons[0]),
            highestCheckout: num(r.highestCheckout && r.highestCheckout[0]), keyMoments: [],
            stats: { avg: r.avg[0], s180: num(r.s180 && r.s180[0]), tons: num(r.tons && r.tons[0]), highestCheckout: num(r.highestCheckout && r.highestCheckout[0]),
                dbl: { hit: r.legs[0], thrown: Math.max(thrown, r.legs[0]), pressureHit: 0 }, legsPlayed: r.legs[0] + r.legs[1] }
        };
        return resolvePlayerMatch(record);
    }

    function leaveEvent() {
        if (!S || !S.activeEvent) return false;
        const run = S.activeEvent;
        if (run.kind === 'knockout' && !run.prizeCredited) {
            if (!run.done && !run.eliminated) {
                /* abandon en cours de route : défaite au tour actuel */
                if (run.qualifier && !run.qualifier.done) { run.qualifier.done = true; run.qualifier.result = 'L'; const i = run.slots.indexOf('player'); if (i >= 0) run.slots[i] = run.qualifier.oppId; }
                else if (run.slots.indexOf('player') >= 0) advanceRound(run, false, null);
                run.eliminated = true;
            }
            playerRunOver(run);
        }
        finishEvent(run);
        S.activeEvent = null;
        advanceWeek();
        persist('leave');
        return true;
    }

    /* ======================================================================
       SEMAINES / BLOCS / SAISONS
       ====================================================================== */
    function advanceWeek() {
        const D = Data();
        const w = curWeek();
        if (w) {
            if (w.tpl && !w.entered) {
                if (w.tpl === 'school_day') worldEvent(w);
                w.result = w.result || (w.tpl ? 'Absent' : null);
            }
            w.status = 'past';
        }
        /* monde parallèle */
        if (S.clock.block === 'pro' || S.clock.block === 'challenge') {
            const len = S.calendar.weeks.length;
            runParallelWorld(S.clock.week / len, true);
        }
        /* jauges */
        const G = D.gauges;
        const played = w && w.entered;
        if (!played) S.player.form = clamp(S.player.form + G.form.weeklyRecovery * 0.5, 0, 100);
        S.player.form = clamp(S.player.form + G.form.weeklyRecovery + S.player.skills.stamina * G.form.staminaRecovery, 0, 100);
        const c = S.player.confidence;
        S.player.confidence = clamp(c + (c < 50 ? Math.min(G.confidence.weeklyDrift, 50 - c) : -Math.min(G.confidence.weeklyDrift, c - 50)), 0, 100);
        /* semaine suivante */
        S.clock.week++;
        if (S.clock.week > S.calendar.weeks.length) { endBlock(); return; }
        const nw = curWeek();
        if (nw) nw.status = 'current';
        weekStart();
    }

    function endBlock() {
        const block = S.clock.block;
        if (block === 'prologue') { startBlock('act1'); return; }
        if (block === 'act1') {
            /* le rival progresse avant l'École */
            const k = byId(rivalId());
            if (k && !k.card) { k.avg = r1(k.avg + rr(3, 6)); k.checkoutPct = r1(clamp(naturalCo(k.avg) + 1, 4, 55)); k.tier = 'amateur'; }
            startBlock('school');
            return;
        }
        if (block === 'school') { finishSchool(); return; }
        /* fin de saison pro / Challenge */
        runParallelWorld(1, true);
        S.clock.phase = 'season-end';
        S.clock.week = S.calendar.weeks.length;
        S.seasonEnd = buildSeasonEnd();
        weekStart();
    }

    /* Si le monde manque de titulaires de carte, les suivants du classement de l'École en reçoivent une. */
    function topUpCards(since) {
        const D = Data();
        const target = D.status.proPoolTarget || 84;
        let count = S.world.pros.filter((p) => p.card).length + (S.player.status.card ? 1 : 0);
        if (count >= target) return;
        const t = schoolTable();
        const extra = t.ids.filter((id) => id !== 'player' && byId(id) && !byId(id).card)
            .concat(idsOf(pool((p) => !p.card && p.tier === 'challenge').sort((a, b) => b.avg - a.avg)));
        for (let i = 0; i < extra.length && count < target; i++) {
            const p = byId(extra[i]);
            if (!p || p.card) continue;
            p.tier = 'pro'; p.card = { since, expires: since + D.status.cardSeasons - 1 }; p.exPro = false;
            count++;
        }
    }
    function finishSchool() {
        const D = Data();
        const sc = S.school;
        const cards = [];
        sc.dayWinners.forEach((id) => { if (cards.indexOf(id) < 0) cards.push(id); });
        const t = schoolTable();
        t.ids.filter((id) => cards.indexOf(id) < 0).slice(0, D.status.schoolRankCards).forEach((id) => cards.push(id));
        sc.cards = cards.slice();
        sc.cardsAwarded = true;
        const mainSeason = S.clock.season === 0 ? 1 : S.clock.season;
        cards.forEach((id) => {
            if (id === 'player') {
                S.player.status = { tier: 'pro', card: { since: mainSeason, expires: mainSeason + D.status.cardSeasons - 1 } };
                S.history.titles.push({ eventId: 'school_card', name: 'Carte Atlas (École)', season: S.clock.season, tier: 'card' });
                pushFeed(fullPlayerName() + ' décroche sa carte Atlas à l’École !', 'player');
            } else {
                const p = byId(id);
                if (p) { p.tier = 'pro'; p.card = { since: mainSeason, expires: mainSeason + D.status.cardSeasons - 1 }; p.exPro = false; }
            }
        });
        S.history.schools = S.history.schools || [];
        S.history.schools.push({ season: S.clock.season, rank: t.rank.player || null, points: t.points.player || 0, card: cards.indexOf('player') >= 0, registered: !!sc.registered, provenAtSchool: r1(provenLevel().avg), fieldAvg: r1((sc.entrants || []).map(byId).filter(Boolean).reduce((x, p) => x + p.avg, 0) / Math.max(1, (sc.entrants || []).length)) });
        if (cards.indexOf(rivalId()) >= 0) pushFeed(nameOf(rivalId()) + ' décroche aussi sa carte à l’École.', 'rival');
        dirtyIdx();
        if (cards.indexOf('player') < 0) S.player.status = { tier: 'challenge', card: null };
        topUpCards(mainSeason);
        if (S.clock.season === 0) { S.clock.season = 1; trimLedger(); }
        startBlock(S.player.status.card ? 'pro' : 'challenge');
    }

    function buildSeasonEnd() {
        const rank = oomRank('player');
        const ct = challengeTable();
        const st = S.player.status;
        const D = Data();
        const res = { season: S.clock.season, block: S.clock.block, oomRank: rank, oomMoney: oomMoney('player'), challengeRank: ct.rank.player || null, challengeMoney: ct.money.player || 0, outcome: '', cardChange: null };
        if (S.clock.block === 'pro') {
            if (st.card && st.card.expires <= S.clock.season) {
                if (rank && rank <= D.status.keepCardRank) { res.cardChange = 'renewed'; res.outcome = 'Carte conservée : tu termines #' + rank + ' de l’OoM.'; }
                else { res.cardChange = 'lost'; res.outcome = 'Carte perdue : #' + (rank || '—') + ' de l’OoM (top ' + D.status.keepCardRank + ' requis). Retour à l’École.'; }
            } else if (st.card) res.outcome = 'Tu termines #' + (rank || '—') + ' de l’OoM. Carte valable jusqu’à la fin de la saison ' + st.card.expires + ' : il faudra alors être top ' + D.status.keepCardRank + '.';
            else res.outcome = 'Tu termines #' + (rank || '—') + ' de l’OoM.';
        } else {
            const cr = ct.rank.player;
            if (cr && cr <= D.status.challengeCards) { res.cardChange = 'won'; res.outcome = 'Top ' + D.status.challengeCards + ' du Challenge : carte Atlas décrochée !'; }
            else res.outcome = 'Classement Challenge : #' + (cr || '—') + '. Nouvelle tentative à l’École.';
        }
        return res;
    }

    function rollSeason() {
        const D = Data();
        const season = S.clock.season;
        const oom = computeOoM();
        const ct = challengeTable();
        const end = S.seasonEnd || buildSeasonEnd();
        const titlesThis = S.history.titles.filter((t) => t.season === season && t.tier !== 'card').length;
        const real = realStats();
        S.history.seasons.push({ season, block: S.clock.block, oomRank: oom.rank.player || null, oomMoney: oom.money.player || 0, challengeRank: ct.rank.player || null, money: S.player.money, titles: titlesThis, avg: real ? r1(real.avg) : null, skills: Object.assign({}, S.player.skills), outcome: end.outcome });

        /* Cartes du monde */
        const keepRank = D.status.keepCardRank;
        const expiring = [];
        S.world.pros.forEach((p) => {
            if (!p.card || p.card.expires > season) return;
            const r = oom.rank[p.id];
            if (r && r <= keepRank) { p.card.expires = season + D.status.cardSeasons; p.card.renewed = true; }
            else expiring.push(p);
        });
        expiring.forEach((p) => { p.card = null; p.tier = 'challenge'; p.exPro = true; });
        /* Joueur */
        const st = S.player.status;
        if (st.card && st.card.expires <= season) {
            const r = oom.rank.player;
            if (r && r <= keepRank) { st.card.expires = season + D.status.cardSeasons; st.card.renewed = true; }
            else { S.player.status = { tier: 'challenge', card: null, lostCard: season }; }
        }
        /* Top 2 Challenge → carte */
        const top = ct.ids.slice(0, D.status.challengeCards);
        top.forEach((id) => {
            if (id === 'player') { S.player.status = { tier: 'pro', card: { since: season + 1, expires: season + D.status.cardSeasons } }; }
            else { const p = byId(id); if (p && !p.card) { p.tier = 'pro'; p.card = { since: season + 1, expires: season + D.status.cardSeasons }; p.exPro = false; } }
        });
        /* Évolution du monde */
        evolveWorld();
        S.clock.season = season + 1;
        S.seasonEnd = null;
        trimLedger();
        playedKeys();
        dirty();
        S.player.age++;
        /* École : réelle si le joueur n'a pas de carte, sinon simulée pour le monde */
        if (S.player.status.card) {
            fastSchool();
            startBlock('pro');
        } else {
            if (S.player.status.tier !== 'challenge') S.player.status.tier = 'challenge';
            startBlock('school');
        }
    }
    function fastSchool() {
        const D = Data();
        S.school = { season: S.clock.season, points: {}, dayWinners: [], days: 0, registered: false, paid: false, entrants: buildSchoolEntrants(false), cardsAwarded: false };
        const tpl = D.events.school_day;
        for (let d = 0; d < 4; d++) {
            const ids = idsOf(noisySort(S.school.entrants.map(byId).filter(Boolean), 6));
            const res = fastBracket(ids, tpl.legs);
            applyOutcome('school_day', 'school_' + (d + 1), res.out, res.winner, null, false);
        }
        const cards = [];
        S.school.dayWinners.forEach((id) => { if (cards.indexOf(id) < 0) cards.push(id); });
        schoolTable().ids.filter((id) => cards.indexOf(id) < 0).slice(0, D.status.schoolRankCards).forEach((id) => cards.push(id));
        cards.forEach((id) => { const p = byId(id); if (p) { p.tier = 'pro'; p.card = { since: S.clock.season, expires: S.clock.season + D.status.cardSeasons - 1 }; p.exPro = false; } });
        S.school.cards = cards;
        S.school.cardsAwarded = true;
        topUpCards(S.clock.season);
    }
    function evolveWorld() {
        const D = Data();
        const PR = D.world.progression;
        const rid = rivalId();
        S.world.pros.forEach((p) => {
            p.age++;
            if (p.id === rid) {
                const me = provenLevel().avg;
                const gain = rr(PR.karimGain[0], PR.karimGain[1]);
                p.avg = r1(clamp(Math.max(p.avg + gain * 0.5, Math.min(p.avg + gain, me + rr(-2, 4))), 30, 104));
            } else if (p.age <= PR.youngAge && p.avg < p.potential) {
                p.avg = r1(Math.min(p.potential, p.avg + rr(PR.youngGain[0], PR.youngGain[1])));
            } else if (p.age >= PR.oldAge) {
                p.avg = r1(p.avg - rr(PR.oldLoss[0], PR.oldLoss[1]));
            }
            p.avg = r1(clamp(p.avg + gauss() * PR.noise * 0.5, 25, 108));
            p.checkoutPct = r1(clamp(p.checkoutPct + (naturalCo(p.avg) - p.checkoutPct) * 0.2 + gauss(), 4, 55));
        });
        /* Retraites (hors rival et joueurs du contenu de moins de 46 ans) */
        S.world.pros = S.world.pros.filter((p) => !(p.id !== rid && p.age >= 46 && !p.card && rnd() < 0.35));
        /* Statuts sans carte selon le niveau */
        S.world.pros.forEach((p) => {
            if (p.card || p.id === rid) return;
            if (p.tier === 'amateur' && p.avg >= 64) p.tier = 'challenge';
            else if (p.tier === 'challenge' && p.avg < 56 && !p.exPro) p.tier = 'amateur';
        });
        /* Renouvellement des réservoirs */
        const W = D.world;
        const count = (t) => S.world.pros.filter((p) => p.tier === t && !p.card).length;
        for (let i = count('challenge'); i < W.counts.challenge; i++) S.world.pros.push(genPlayer('challenge', levelDraw(W.levels.challenge, 1.4), { age: ri(18, 26) }));
        for (let i = count('amateur'); i < W.counts.amateur; i++) S.world.pros.push(genPlayer('amateur', levelDraw(W.levels.regional, 1.1)));
        for (let i = count('bar'); i < W.counts.bar; i++) S.world.pros.push(genPlayer('bar', levelDraw(W.levels.bar, 1)));
        dirtyIdx();
    }

    /* ======================================================================
       ACTIONS DE SEMAINE
       ====================================================================== */
    function doAction(id, arg) {
        if (!S) return { ok: false, reason: 'Aucune carrière.' };
        const D = Data();
        if (S.clock.phase === 'season-end') {
            if (id !== 'continue') return { ok: false, reason: 'La saison est terminée.' };
            rollSeason();
            persist('season');
            return { ok: true, text: 'Saison ' + S.clock.season + ' : c’est reparti.' };
        }
        if (S.activeEvent) {
            if (id === 'go') return { ok: true, event: S.activeEvent };
            return { ok: false, reason: 'Termine d’abord ton tournoi en cours.' };
        }
        const w = curWeek();
        if (id === 'go') {
            const r = enterEvent();
            persist('enter');
            return r;
        }
        if (id === 'train') {
            const skill = SKILL_IDS.indexOf(arg) >= 0 ? arg : SKILL_IDS.slice().sort((a, b) => S.player.skills[a] - S.player.skills[b])[0];
            const before = S.player.skills[skill];
            const ch = applyXp({ [skill]: D.xp.training });
            S.player.form = clamp(S.player.form + D.gauges.form.train, 0, 100);
            S.player.lastTraining = { season: S.clock.season, week: S.clock.week, skill, xp: D.xp.training, from: before, to: S.player.skills[skill] };
            advanceWeek();
            persist('train');
            const up = ch[skill].to > before ? ' (' + before + ' → ' + ch[skill].to + ')' : '';
            return { ok: true, text: 'Entraînement ' + skillLabel(skill) + ' : +' + D.xp.training + ' XP' + up + ' · Forme ' + D.gauges.form.train, training: { skill, label: skillLabel(skill), xp: D.xp.training, from: before, to: ch[skill].to, xpTo: ch[skill].xpTo, xpMax: ch[skill].xpMax } };
        }
        if (id === 'rest') {
            const f0 = S.player.form;
            S.player.form = clamp(S.player.form + D.gauges.form.rest, 0, 100);
            const gain = Math.round(S.player.form - f0);
            advanceWeek();
            persist('rest');
            return { ok: true, text: 'Repos : Forme +' + gain };
        }
        if (id === 'continue') {
            const skipped = w && w.tpl ? w.name : null;
            advanceWeek();
            persist('continue');
            return { ok: true, text: skipped ? 'Tu fais l’impasse sur ' + skipped + '.' : 'Semaine libre : tu récupères.' };
        }
        return { ok: false, reason: 'Action inconnue.' };
    }

    /* ======================================================================
       VUES : hub, événement, calendrier, classements, fiche
       ====================================================================== */
    function tierLabel() {
        const st = S.player.status;
        if (st.card) return 'Carte Atlas (jusqu’à la saison ' + st.card.expires + ')';
        if (S.clock.block === 'school') return 'Candidat à l’École';
        if (st.tier === 'challenge') return 'Circuit Challenge';
        return 'Amateur';
    }
    function headerView() {
        const p = S.player;
        let rankLabel = 'OoM', rank = oomRank('player'), rankDelta = 0;
        if (S.clock.block === 'school') { rankLabel = 'École'; rank = schoolTable().rank.player || null; }
        else if (S.clock.block === 'challenge') { rankLabel = 'Challenge'; rank = challengeTable().rank.player || null; }
        else if (S.clock.block === 'prologue' || S.clock.block === 'act1') { rankLabel = 'Amateur'; rank = null; }
        if (rankLabel === 'OoM' && rank && p.rankPrev) rankDelta = p.rankPrev - rank;
        return {
            name: p.firstName + ' ' + p.lastName, nickname: p.nickname, country: p.country,
            rankLabel, rank, rankDelta, money: p.money, debt: p.debt || 0,
            form: Math.round(p.form), confidence: Math.round(p.confidence), tierLabel: tierLabel(),
            season: S.clock.season, week: S.clock.week, block: S.clock.block
        };
    }
    function weekStake(w, el) {
        const D = Data();
        const st = S.player.status;
        const block = S.clock.block;
        if (block === 'prologue') return 'Gagne ta place dans l’équipe du Zinc.';
        if (block === 'act1') {
            const need = D.economy.schoolFee + D.economy.schoolTravel - S.player.money;
            return need > 0 ? 'Il te manque ' + fmtMoney(need) + ' pour l’École Atlas (inscription + voyage).' : 'Tu as de quoi payer l’École. Continue à gagner en confiance.';
        }
        if (block === 'school') {
            const r = schoolCardRank('player');
            if (r === 0) return 'Ta carte est en poche. Joue libéré.';
            return 'Gagne la journée = carte. Classement de l’École : ' + (r ? '#' + r + ' (top 8 = carte)' : 'pas encore de points') + '.';
        }
        if (block === 'challenge') {
            const ct = challengeTable();
            const r = ct.rank.player;
            const second = ct.ids.filter((id) => id !== 'player')[1];
            const gap = second ? (ct.money[second] || 0) - (ct.money.player || 0) : 0;
            return r && r <= 2 ? 'Tu es #' + r + ' du Challenge : top 2 = carte.' : 'Top 2 du Challenge = carte.' + (gap > 0 ? ' Il te manque ' + fmtMoney(gap) + '.' : '');
        }
        /* pro */
        const r = oomRank('player');
        if (st.card && st.card.expires === S.clock.season) {
            const ids = computeOoM().ids;
            const cut = ids[D.status.keepCardRank - 1];
            const need = cut ? oomMoney(cut) - oomMoney('player') : 0;
            if (!r || r > D.status.keepCardRank) return 'Carte en danger : il te faut ' + fmtMoney(Math.max(0, need)) + ' pour rentrer dans le top ' + D.status.keepCardRank + '.';
        }
        if (w && w.tpl) {
            const defended = S.ledger.filter((e) => e[0] === 'player' && e[1] === w.key && e[2] === S.clock.season - 2).reduce((s, e) => s + e[3], 0);
            if (defended > 0) return 'Tu défends ' + fmtMoney(defended) + ' gagnés ici il y a 2 ans.';
            if (w.tpl === 'europa' && el && el.qualifier) return 'Un match de qualification pour entrer dans le tableau.';
            if (w.tpl === 'world') return el && el.ok ? 'Le Mondial. La plus grande scène.' : 'Le Mondial : top ' + D.events.world.oomSpots + ' de l’OoM requis.';
            if (w.tv && !S.story.flags['tv_' + S.clock.season]) return 'Ta première soirée télévisée de la saison.';
            const first = !S.history.events.some((e) => e.tier === w.tier);
            if (first) return 'Ta première ' + (w.tier === 'serie' ? 'Série Atlas' : w.name) + '.';
        }
        return r ? 'Tu es #' + r + ' de l’Ordre du Mérite.' : 'Pas encore classé à l’Ordre du Mérite : chaque euro compte.';
    }
    function objectiveView() {
        const D = Data();
        const block = S.clock.block;
        const p = S.player;
        if (block === 'prologue') {
            const run = S.activeEvent;
            const wins = run && run.kind === 'league' ? run.wins : 0;
            return { label: 'Gagne ta place dans l’équipe', progress: clamp(wins / 2, 0, 1), detail: wins + ' victoire' + (wins > 1 ? 's' : '') + ' sur 2 matchs' };
        }
        if (block === 'act1') {
            const need = D.economy.schoolFee + D.economy.schoolTravel;
            return { label: 'Qualifie-toi pour l’École Atlas', progress: clamp(p.money / need, 0, 1), detail: fmtMoney(p.money) + ' / ' + fmtMoney(need) + (S.story.flags.loanUsed ? '' : ' · la patronne peut avancer le reste') };
        }
        if (block === 'school') {
            const r = schoolCardRank('player');
            if (r === 0) return { label: 'Décroche ta carte', progress: 1, detail: 'Journée gagnée : carte en poche !' };
            return { label: 'Décroche ta carte', progress: r ? clamp(1 - (r - 1) / 32, 0, 1) : 0, detail: (r ? '#' + r + ' au classement de l’École' : 'Pas encore de points') + ' · top 8 ou une journée gagnée' };
        }
        if (block === 'challenge') {
            const ct = challengeTable();
            const r = ct.rank.player;
            return { label: 'Top 2 du circuit Challenge', progress: r ? clamp(1 - (r - 2) / 30, 0, 1) : 0, detail: (r ? '#' + r : 'Non classé') + ' · ' + fmtMoney(ct.money.player || 0) };
        }
        const r = oomRank('player');
        const keep = D.status.keepCardRank;
        const ids = computeOoM().ids;
        const cut = ids[keep - 1];
        const need = cut ? Math.max(0, oomMoney(cut) - oomMoney('player')) : 0;
        if (r && r <= keep) {
            const t32 = ids[31];
            const need32 = t32 ? Math.max(0, oomMoney(t32) - oomMoney('player')) : 0;
            if (r <= 32) return { label: 'Viser le top 16', progress: clamp(1 - (r - 16) / 16, 0, 1), detail: '#' + r + ' de l’OoM' };
            return { label: 'Entrer dans le top 32', progress: clamp(1 - (r - 32) / 32, 0, 1), detail: '#' + r + ' → top 32 · il manque ' + fmtMoney(need32) };
        }
        return { label: 'Garder ta carte : top ' + keep + ' à la fin de la saison ' + (p.status.card ? p.status.card.expires : S.clock.season), progress: r ? clamp(1 - (r - keep) / 100, 0, 1) : 0, detail: (r ? '#' + r : 'Non classé') + ' → top ' + keep + ' · il manque ' + fmtMoney(need) };
    }
    function nextView() {
        const D = Data();
        if (S.clock.phase === 'season-end') {
            const se = S.seasonEnd || buildSeasonEnd();
            return {
                kind: 'season-end', title: 'Fin de la saison ' + S.clock.season, subtitle: se.outcome,
                stake: se.outcome, costs: [], summary: Object.assign({ text: se.outcome }, se),
                actions: [{ id: 'continue', label: 'Saison suivante', primary: true, disabled: false, reason: '' }]
            };
        }
        const run = S.activeEvent;
        if (run) {
            const opp = playerOpponentId(run);
            const sub = run.done || run.eliminated ? 'Ton parcours est terminé.' : (opp ? 'Prochain match : ' + (run.kind === 'league' ? run.roundNames[run.roundIndex] : (run.qualifier && !run.qualifier.done ? 'Qualification' : run.roundNames[run.roundIndex])) + ' contre ' + nameOf(opp) : '');
            return {
                kind: run.tpl === 'school_day' ? 'school' : 'event', title: run.name, subtitle: sub, stake: currentStake(run), costs: [],
                actions: [{ id: 'go', label: run.done || run.eliminated ? 'Voir le tournoi' : 'Reprendre le tournoi', primary: true, disabled: false, reason: '' }]
            };
        }
        const w = curWeek();
        const trainAct = { id: 'train', label: 'S’entraîner', primary: false, disabled: false, reason: '' };
        const restAct = { id: 'rest', label: 'Se reposer', primary: false, disabled: false, reason: '' };
        if (!w || !w.tpl) {
            return {
                kind: 'free', title: 'Semaine ' + S.clock.week + ' — semaine libre', subtitle: 'Pas de tournoi cette semaine.', stake: weekStake(w, null), costs: [],
                actions: [Object.assign({}, trainAct, { primary: true }), restAct, { id: 'continue', label: 'Semaine suivante', primary: false, disabled: false, reason: '' }]
            };
        }
        const el = eligibility(w);
        const tpl = D.events[w.tpl];
        const costs = (el.costs ? el.costs.lines : []).map((l) => l.label + ' ' + fmtMoney(l.amount));
        const legsTxt = tpl.kind === 'league' ? '2 matchs · premier à ' + tpl.legs[0] + ' legs' : tpl.field + ' joueurs · premier à ' + tpl.legs[0] + ' legs, finale premier à ' + tpl.legs[tpl.legs.length - 1];
        const subtitle = [w.city, legsTxt].filter(Boolean).join(' · ');
        if (!el.ok) {
            return {
                kind: 'free', title: 'Semaine ' + S.clock.week + ' — ' + w.name, subtitle: el.reason, stake: weekStake(w, el), costs,
                actions: [Object.assign({}, trainAct, { primary: true }), restAct, { id: 'continue', label: 'Semaine suivante', primary: false, disabled: false, reason: '' }]
            };
        }
        const goLabel = tpl.kind === 'league' ? 'Jouer la soirée' : w.tpl === 'school_day' ? (S.school && S.school.registered ? 'Jouer la journée' : 'S’inscrire à l’École') : 'Partir au tournoi';
        const formCost = (D.gauges.form.travel[tpl.travelKind] || 0);
        if (formCost) costs.push('Forme −' + formCost);
        return {
            kind: w.tpl === 'school_day' ? 'school' : 'event',
            title: 'Semaine ' + S.clock.week + ' — ' + w.name,
            subtitle, stake: weekStake(w, el), costs, loan: !!el.loan, loanText: el.loan ? el.reason : '',
            actions: [
                { id: 'go', label: goLabel, primary: true, disabled: false, reason: el.loan ? el.reason : '' },
                Object.assign({}, trainAct, { label: 'S’entraîner (sauter le tournoi)' }),
                Object.assign({}, restAct, { label: 'Se reposer (sauter le tournoi)' })
            ]
        };
    }
    function upcomingView() {
        const out = [];
        if (!S.calendar) return out;
        for (let i = S.clock.week; i < S.calendar.weeks.length && out.length < 3; i++) {
            const w = S.calendar.weeks[i];
            let note = '';
            if (w.tpl === 'world') { const r = oomRank('player'); note = r && r <= Data().events.world.oomSpots ? 'Qualifié' : 'Top ' + Data().events.world.oomSpots + ' requis'; }
            else if (w.tpl === 'europa') { const r = oomRank('player'); note = r && r <= Data().events.europa.directEntries ? 'Entrée directe' : 'Qualification'; }
            else if (w.tpl) { const c = eventCosts(w).total; note = c ? 'Frais ' + fmtMoney(c) : ''; }
            out.push({ week: w.week, title: w.name, note });
        }
        return out;
    }
    function getHub() {
        if (!S) return null;
        const inbox = S.story.inbox || [];
        const unreadList = inbox.filter((m) => !m.read);
        const msg = unreadList.length ? unreadList[unreadList.length - 1] : null;
        return {
            header: headerView(),
            chapter: chapterView(),
            next: nextView(),
            objective: objectiveView(),
            message: msg,
            unread: unreadList.length,
            upcoming: upcomingView(),
            feed: (S.story.feed || []).slice(-3).reverse(),
            lastTraining: S.player.lastTraining || null
        };
    }

    function getEventView() {
        if (!S || !S.activeEvent) return null;
        const run = S.activeEvent;
        const rounds = run.kind === 'league' ? run.roundNames.slice() : ((run.qualifier ? ['Qualification'] : []).concat(run.roundNames));
        const roundIndex = run.kind === 'league' ? run.roundIndex : (run.qualifier ? (run.qualifier.done ? run.roundIndex + 1 : 0) : run.roundIndex);
        const path = run.path.map((p) => ({ round: p.round, oppId: p.oppId, oppName: p.oppName, result: p.result, legs: p.legs, mode: p.mode }));
        const opp = playerOpponentId(run);
        if (opp && !run.done && !run.eliminated) {
            path.push({ round: rounds[roundIndex], oppId: opp, oppName: nameOf(opp), result: null, legs: [0, 0], mode: null });
        }
        let nextPrize = null;
        if (run.kind === 'knockout' && !run.done && !run.eliminated) nextPrize = run.qualifier && !run.qualifier.done ? (run.prize[0] || 0) : (run.prize[run.roundIndex + 1] || null);
        return {
            event: { id: run.id, name: run.name, tier: run.tier, city: run.city, field: run.field, tv: run.tv },
            roundIndex, rounds, path,
            next: run.done || run.eliminated ? null : matchSetup(run),
            done: !!(run.done || run.eliminated), eliminated: !!run.eliminated,
            prizeSecured: run.kind === 'league' ? run.prizeTotal : (run.prizeSecured || 0), nextPrize,
            title: !!run.title,
            schoolPoints: run.tpl === 'school_day' ? (run.points ? run.points[run.roundIndex] || 0 : 0) : undefined
        };
    }

    function getCalendar() {
        if (!S || !S.calendar) return null;
        return {
            season: S.clock.season, block: S.clock.block, title: S.calendar.title,
            weeks: S.calendar.weeks.map((w) => {
                const el = w.status !== 'past' && w.tpl ? eligibility(w) : null;
                return {
                    week: w.week, title: w.name, kind: w.kind, tier: w.tier, city: w.city, tv: w.tv,
                    status: w.status, current: w.week === S.clock.week && S.clock.phase !== 'season-end',
                    result: w.result, entered: !!w.entered,
                    note: el ? (el.ok ? (el.qualifier ? 'Qualification' : (eventCosts(w).total ? 'Frais ' + fmtMoney(eventCosts(w).total) : '')) : el.reason) : ''
                };
            })
        };
    }

    function rowFor(id, rank, value, extra) {
        const p = byId(id);
        if (!p) return null;
        return Object.assign({
            rank, id, name: p.firstName + ' ' + p.lastName, nickname: p.nickname || '', country: p.country, style: id === 'player' ? S.player.style : p.style,
            value, isPlayer: id === 'player', isRival: id === rivalId(), avg: r1(p.avg)
        }, extra || {});
    }
    function getRankings(opts) {
        if (!S) return null;
        const o = opts || {};
        const list = o.list || (S.clock.block === 'school' ? 'school' : S.clock.block === 'challenge' ? 'challenge' : 'oom');
        let ids, valueOf, title, cutoff, unit;
        if (list === 'school') {
            const t = schoolTable();
            const winners = t.dayWinners;
            ids = winners.filter((id, i) => winners.indexOf(id) === i).concat(t.ids.filter((id) => winners.indexOf(id) < 0));
            if (ids.indexOf('player') < 0 && S.school && S.school.registered) ids.push('player');
            valueOf = (id) => t.points[id] || 0; title = 'Classement de l’École'; cutoff = winners.length + Data().status.schoolRankCards; unit = 'pts';
        } else if (list === 'challenge') {
            const t = challengeTable();
            ids = t.ids.slice(); valueOf = (id) => t.money[id] || 0; title = 'Ordre du Mérite Challenge'; cutoff = Data().status.challengeCards; unit = '€';
        } else {
            const t = computeOoM();
            ids = t.ids.slice(); valueOf = (id) => t.money[id] || 0; title = 'Ordre du Mérite'; cutoff = Data().status.keepCardRank; unit = '€';
        }
        const all = ids.map((id, i) => rowFor(id, i + 1, valueOf(id), list === 'school' ? { dayWinner: (S.school && S.school.dayWinners || []).indexOf(id) >= 0 } : null)).filter(Boolean);
        const pIdx = all.findIndex((r) => r.isPlayer);
        let rows;
        if (o.around === 'player' && pIdx >= 0) rows = all.slice(Math.max(0, pIdx - 5), pIdx + 6);
        else if (typeof o.around === 'number') rows = all.slice(Math.max(0, o.around - 6), o.around + 5);
        else rows = all.slice(0, o.limit || 100);
        if (pIdx < 0 && o.around === 'player') {
            if (!o.limit && o.around === 'player') rows = all.slice(0, 10);
            rows.push({ rank: null, id: 'player', name: fullPlayerName(), nickname: S.player.nickname, country: S.player.country, style: S.player.style, value: 0, isPlayer: true, isRival: false, label: 'Non classé', note: 'Non classé' });
        }
        const cutoffLabel = list === 'school' ? 'Vainqueurs de journée + top ' + Data().status.schoolRankCards + ' : carte' : list === 'challenge' ? 'Top ' + cutoff + ' : carte Atlas' : 'Top ' + cutoff + ' : carte conservée';
        return { list, title, unit, cutoff, cutoffLabel, total: all.length, playerRank: pIdx >= 0 ? pIdx + 1 : null, rows };
    }

    function getPlayerSheet() {
        if (!S) return null;
        const p = S.player;
        const D = Data();
        const c = content();
        const pl = provenLevel();
        const style = c.styles.find((s) => s.id === p.style) || {};
        const origin = c.origins.find((x) => x.id === p.origin) || {};
        const rec = S.history.records;
        return {
            name: p.firstName + ' ' + p.lastName, firstName: p.firstName, lastName: p.lastName, nickname: p.nickname,
            country: p.country, age: p.age, style: p.style, styleLabel: style.label || p.style, origin: p.origin, originLabel: origin.label || p.origin,
            rating: rating(p.skills),
            skills: SKILL_IDS.map((k) => ({ id: k, label: skillLabel(k), value: p.skills[k], xp: Math.round(p.skillXp[k]), xpMax: D.xp.costFor(p.skills[k]), desc: ((D.skills || []).find((s) => s.id === k) || {}).desc || '' })),
            realAvg: pl.realAvg !== null ? r1(pl.realAvg) : null,
            realCheckoutPct: pl.realCo !== null ? r1(pl.realCo) : null,
            provenAvg: r1(pl.avg), provenCheckoutPct: r1(pl.checkoutPct), theoAvg: r1(pl.theoAvg),
            form: Math.round(p.form), confidence: Math.round(p.confidence), fame: p.fame, image: p.image,
            money: p.money, debt: p.debt || 0, moneyLog: p.moneyLog.slice(-10).reverse(),
            status: { tier: p.status.tier, card: p.status.card, label: tierLabel() },
            oomRank: oomRank('player'), oomMoney: oomMoney('player'),
            records: { bestAvg: rec.bestAvg, highestCheckout: rec.highestCheckout, s180: rec.s180, matches: rec.matches, wins: rec.wins },
            titles: S.history.titles.slice(),
            seasons: S.history.seasons.slice(),
            recentMatches: S.history.matches.slice(-10).reverse().map((m) => Object.assign({}, m, { oppName: nameOf(m.oppId) }))
        };
    }

    /* ======================================================================
       PROFIL DE VISÉE (§12.2, sans badges)
       ====================================================================== */
    function buildAimProfile(view) {
        const def = { stability: 70, focus: 70, clutch: 70 };
        if (!S) return def;
        const p = S.player, s = p.skills;
        let me = null, opp = null;
        if (view && Array.isArray(view.players) && view.players.length) {
            let idx = view.players.findIndex((x) => x && !x.isAI);
            if (idx < 0) idx = typeof view.currentPlayer === 'number' ? view.currentPlayer : 0;
            me = view.players[idx];
            opp = view.players[1 - idx] || null;
        }
        const score = me && typeof me.score === 'number' ? me.score : 501;
        let stability = score > 170 ? s.scoring : score > 100 ? (s.scoring + s.doubles) / 2 : s.doubles;
        const legsPlayed = (me ? num(me.legs) : 0) + (opp ? num(opp.legs) : 0);
        stability += p.form >= 80 ? 3 : p.form <= 40 ? -5 : 0;
        stability -= Math.max(0, legsPlayed - 6) * (1 - s.stamina / 120) * 0.8 * (p.form <= 40 ? 2 : 1);
        let clutch = s.nerve + (p.confidence - 50) * 0.12;
        const run = S.activeEvent;
        if (run && playerOpponentId(run) === rivalId()) {
            const inten = (S.story.rival && S.story.rival.intensity) || 0;
            clutch -= clamp((inten - 50) / 25, 0, 2);
        }
        return { stability: Math.round(clamp(stability, 0, 100)), focus: Math.round(clamp(s.rhythm, 0, 100)), clutch: Math.round(clamp(clutch, 0, 100)) };
    }

    /* ======================================================================
       SAUVEGARDE
       ====================================================================== */
    function key() { return Data().SAVE_KEY || 'dp2.career.slot1'; }
    function storage() { try { return window.localStorage || null; } catch (err) { return null; } }
    function serialize() {
        return JSON.stringify(S, (k, v) => (k === '_idx' || k === '_idxN') ? undefined : v);
    }
    function save() {
        if (!S) return false;
        const ls = storage();
        if (!ls) return false;
        try { ls.setItem(key(), serialize()); return true; } catch (err) { console.warn('[carrière] sauvegarde impossible', err); return false; }
    }
    function persist(reason) {
        save();
        emit('career:changed', { reason: reason || 'update' });
    }
    function migrate(data) {
        if (!data || typeof data !== 'object') return null;
        if (data.version === Data().VERSION) return data;
        return null;   // versions futures : migrations ici
    }
    function load() {
        const ls = storage();
        if (!ls) return false;
        let raw = null;
        try { raw = ls.getItem(key()); } catch (err) { raw = null; }
        if (!raw) return false;
        let data = null;
        try { data = migrate(JSON.parse(raw)); } catch (err) { data = null; }
        if (!data) return false;
        S = data;
        oomCache = null;
        dirtyIdx();
        emit('career:changed', { reason: 'load' });
        return true;
    }
    function exists() {
        if (S) return true;
        const ls = storage();
        try { return !!(ls && ls.getItem(key())); } catch (err) { return false; }
    }
    function reset() {
        const ls = storage();
        try { if (ls) ls.removeItem(key()); } catch (err) { /* ignore */ }
        S = null;
        oomCache = null;
        emit('career:changed', { reason: 'reset' });
        return true;
    }
    function create(form) {
        creatingFlag = true;
        try { newSave(form); } finally { creatingFlag = false; }
        if (!story()) fallbackWelcome();
        callStory('onCareerCreated', S);
        callStory('onWeekStart', S);
        persist('create');
        return S;
    }
    function fallbackWelcome() {
        const cast = content().cast || {};
        const owner = (cast.barOwner && cast.barOwner.name) || 'La patronne';
        const mentor = (cast.mentor && cast.mentor.name) || 'Le Prof';
        S.story.inbox.push({ id: 'm_welcome', from: 'bar', title: 'Jeudi, 20 h', body: owner + ' : « Ce soir, tu joues pour garder ta place dans l’équipe. Karim est en forme, méfie-toi. »', week: 1, season: 0, read: false });
        S.story.inbox.push({ id: 'm_mentor', from: 'mentor', title: 'Au comptoir', body: mentor + ' : « Je t’ai vu lancer. Il y a quelque chose. L’École Atlas, ça te dit quelque chose ? »', week: 1, season: 0, read: false });
    }
    function ensure() { if (!S && exists()) load(); return S; }

    DP.Career = {
        exists,
        load,
        save() { const ok = save(); emit('career:changed', { reason: 'save' }); return ok; },
        reset,
        create,
        get() { return ensure(); },
        getHub() { ensure(); return getHub(); },
        doAction(id, arg) { ensure(); return doAction(id, arg); },
        ackChapter() { if (!ensure()) return; ackChapter(); persist('chapter'); },
        markMessageRead(id) {
            if (!ensure()) return;
            const m = (S.story.inbox || []).find((x) => x.id === id);
            if (m && !m.read) { m.read = true; persist('message'); }
        },
        getEventView() { ensure(); return getEventView(); },
        resolvePlayerMatch(record) { ensure(); return resolvePlayerMatch(record); },
        simulatePlayerMatch() { ensure(); return simulatePlayerMatch(); },
        leaveEvent() { ensure(); return leaveEvent(); },
        getCalendar() { ensure(); return getCalendar(); },
        getRankings(opts) { ensure(); return getRankings(opts); },
        getPlayerSheet() { ensure(); return getPlayerSheet(); },
        buildAimProfile(view) { ensure(); return buildAimProfile(view); },
        /* Extras (hors contrat, utiles à l'UI / au pont) */
        applyInterviewChoice(interviewId, choiceId) {
            if (!ensure()) return null;
            const txt = callStory('applyInterviewChoice', S, interviewId, choiceId);
            persist('interview');
            return txt || null;
        },
        getLastPostMatch() { return S && S.lastPost ? S.lastPost.post : null; },
        getProvenLevel() { return ensure() ? provenLevel() : null; },
        /* Niveau prouvé (§6.3) pour le pont match (Temps forts) */
        getProvenProfile() {
            if (!ensure()) return null;
            const pl = provenLevel();
            return { avg: r1(pl.avg), checkoutPct: r1(pl.checkoutPct), style: Data().playerAiStyle[S.player.style] || 'régulier', clutch: Math.round(playerClutch()) };
        },
        getPlayerAiProfile() { return ensure() ? simProfile(playerPerson(), true) : null; },
        persist(reason) { if (S) persist(reason); },
        formatMoney: fmtMoney
    };
})(window.DP);
