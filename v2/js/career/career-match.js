/* DARTS PRO v2 — Pont entre la carrière et le match : Jouer / Temps forts.
   Propriétaire : équipe « Pont match & temps forts ». Voir docs/CARRIERE-TECH.md (section Pont match)
   et docs/CARRIERE.md §6 (Temps forts), §7.1 (XP), §12.2 (profil de visée).

   - 'play'       : match complet via DP.Match.
   - 'highlights' : le match est simulé manche par manche (même IA, même physique que DP.AI) ;
                    on rend la main au joueur sur 1 à 4 situations clés, au « point de bascule ».
                    Le résultat réel remplace la manche simulée ; la suite est resimulée.
   Le pont n'écoute le bus que pendant un match carrière. */
(function (DP) {
    'use strict';

    const DEFAULT_AIM = { stability: 70, focus: 70, clutch: 70 };
    const BIG_FISH = [170, 167, 164, 161, 160];
    const INTEREST = 50;                 // note minimale d'une manche « qui compte »
    const LEG_BANNER_MS = 1700;          // on laisse la bannière « MANCHE » vivre avant la carte

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const gauss = () => (DP.util && DP.util.gauss ? DP.util.gauss() : 0);

    let R = null;                        // le match carrière en cours (null hors match)

    /* ======================================================================
       OUTILS
       ====================================================================== */

    function fin(score, doubleOut) {
        if (!(score > 1)) return false;
        if (DP.Rules && DP.Rules.checkoutRoute) return !!DP.Rules.checkoutRoute(score, doubleOut !== false, 3);
        return score <= 170;
    }
    function oneDart(score, doubleOut) {
        if (doubleOut === false) return score > 0 && score <= 60;
        if (DP.Rules && DP.Rules.isOneDartFinish) return DP.Rules.isOneDartFinish(score, true);
        return score === 50 || (score <= 40 && score % 2 === 0 && score > 0);
    }

    /* 'T20' → { points:60, isDouble:false } (journaux de simulation) */
    function labelHit(label) {
        const l = String(label || '');
        if (l === 'BULL') return { points: 50, isDouble: true };
        if (l === '25') return { points: 25, isDouble: false };
        const m = /^([TDS]?)(\d+)$/.exec(l);
        if (!m) return { points: 0, isDouble: false };
        const n = +m[2];
        if (m[1] === 'T') return { points: n * 3, isDouble: false };
        if (m[1] === 'D') return { points: n * 2, isDouble: true };
        return { points: n, isDouble: false };
    }

    function careerSave() {
        try { return DP.Career && DP.Career.get ? DP.Career.get() : null; } catch (err) { return null; }
    }

    function shortName(name) {
        const parts = String(name || 'Adversaire').trim().split(/\s+/);
        return parts.length > 1 ? parts[parts.length - 1] : parts[0];
    }

    function playerName(save) {
        const p = save && save.player;
        if (!p) return (DP.Settings && DP.Settings.get('playerName')) || 'Joueur';
        const full = [p.firstName, p.lastName].filter(Boolean).join(' ');
        if (full && full.length <= 16) return full;
        if (p.lastName) return (p.firstName ? p.firstName.charAt(0) + '. ' : '') + p.lastName;
        return full || p.nickname || 'Joueur';
    }

    /* ---------- Profil de visée (repli si DP.Career.buildAimProfile n'existe pas) ---------- */
    function fallbackAimProfile(save, view) {
        const p = save && save.player;
        const s = (p && p.skills) || {};
        const sk = (k) => (isFinite(s[k]) ? +s[k] : 45);
        const me = view && view.players ? view.players[view.currentPlayer] : null;
        const opp = view && view.players ? view.players[1 - view.currentPlayer] : null;
        if (!me) return Object.assign({}, DEFAULT_AIM);
        const score = me.score;
        let stability = score > 170 ? sk('scoring')
            : score > 100 ? (sk('scoring') + sk('doubles')) / 2
                : sk('doubles');
        const form = p && isFinite(p.form) ? p.form : 60;
        const conf = p && isFinite(p.confidence) ? p.confidence : 50;
        const legsPlayed = me.legs + (opp ? opp.legs : 0);
        stability += form >= 80 ? 3 : form <= 40 ? -5 : 0;
        stability -= Math.max(0, legsPlayed - 6) * (1 - sk('stamina') / 120) * 0.8;
        const clutch = sk('nerve') + (conf - 50) * 0.12;
        return { stability: clamp(stability, 0, 100), focus: clamp(sk('rhythm'), 0, 100), clutch: clamp(clutch, 0, 100) };
    }

    function applyAimProfile() {
        if (!DP.Aim || !DP.Aim.setProfile || !DP.Match) return;
        const view = DP.Match.getView();
        let prof = null;
        try {
            if (DP.Career && typeof DP.Career.buildAimProfile === 'function') prof = DP.Career.buildAimProfile(view);
        } catch (err) { console.warn('[CareerMatch] buildAimProfile', err); }
        if (!prof || typeof prof !== 'object') prof = fallbackAimProfile(careerSave(), view);
        DP.Aim.setProfile(prof);
    }

    /* ---------- Niveau prouvé (§6.3) : profil DP.AI du joueur pour la simulation ---------- */
    const STYLE_MAP = { scorer: 'scoreur', finisher: 'finisseur', metronome: 'régulier', iceman: 'régulier' };

    function provenProfile(save) {
        try {
            if (DP.Career && typeof DP.Career.getProvenProfile === 'function') {
                const pp = DP.Career.getProvenProfile();
                if (pp && isFinite(pp.avg)) return pp;
            }
        } catch (err) { console.warn('[CareerMatch] getProvenProfile', err); }
        const p = (save && save.player) || {};
        const s = p.skills || {};
        const sk = (k) => (isFinite(s[k]) ? +s[k] : 45);
        let avg = 16 + 0.9 * (0.65 * sk('scoring') + 0.35 * sk('doubles'));
        let co = 8 + 0.4 * sk('doubles');
        const last = (p.provenStats && Array.isArray(p.provenStats.lastMatches) ? p.provenStats.lastMatches : [])
            .filter((m) => m && isFinite(m.avg) && m.avg > 0).slice(-10);
        if (last.length) {
            let w = 0, a = 0, h = 0, t = 0;
            last.forEach((m, i) => {
                const k = 1 + i * 0.15;
                w += k; a += m.avg * k;
                h += (m.dblHit || 0) * k; t += (m.dblThrown || 0) * k;
            });
            avg = 0.6 * (a / w) + 0.4 * avg;
            if (t > 0) co = 0.6 * (100 * h / t) + 0.4 * co;
        }
        if (isFinite(p.form)) avg += clamp((p.form - 50) / 50, -1, 1) * 4;
        if (isFinite(p.confidence)) co += clamp((p.confidence - 50) / 50, -1, 1) * 3;
        return {
            id: 'career-player', name: playerName(save),
            avg: clamp(avg, 20, 115), checkoutPct: clamp(co, 5, 55),
            style: STYLE_MAP[p.style] || 'régulier',
            clutch: isFinite(s.nerve) ? +s.nerve : undefined
        };
    }

    function resolveAI(p) {
        try { return DP.AI && DP.AI.resolveProfile ? DP.AI.resolveProfile(p) : p; } catch (err) { return p; }
    }

    /* ======================================================================
       SIMULATION MANCHE PAR MANCHE (même moteur que DP.AI.simulateMatch)
       ====================================================================== */

    /* Simule une manche à partir d'un état ; renvoie { visits, winner }.
       st = { scores:[a,b], current, legs:[a,b], legNo } ; visites au format du journal de simulateMatch. */
    function simLeg(P, form, st, fmt) {
        const scores = st.scores.slice();
        const visits = [];
        let cur = st.current;
        for (let guard = 0; guard < 300; guard++) {
            const visitStart = scores[cur];
            const labels = [];
            let total = 0, bust = false, done = false;
            for (let d = 0; d < 3; d++) {
                const matchDart = st.legs[cur] === fmt.legsToWin - 1 && oneDart(scores[cur], fmt.doubleOut);
                const plan = DP.AI.planDart({
                    mode: 'x01', score: scores[cur], dartsLeft: 3 - d, doubleOut: fmt.doubleOut,
                    profile: P[cur], form: form[cur], matchDart,
                    modeData: { opponentScore: scores[1 - cur], legs: st.legs.slice(), legsToWin: fmt.legsToWin, myIndex: cur, matchDart }
                });
                const hit = DP.Rules.evaluateHit(plan.landing.x, plan.landing.y);
                labels.push(hit.label);
                const ns = scores[cur] - hit.points;
                if (ns === 0 && (!fmt.doubleOut || hit.isDouble)) { scores[cur] = 0; total += hit.points; done = true; break; }
                if (ns < 0 || ns === 0 || (fmt.doubleOut && ns === 1)) { bust = true; break; }
                scores[cur] = ns; total += hit.points;
            }
            if (bust) { scores[cur] = visitStart; total = 0; }
            visits.push({ leg: st.legNo, player: cur, scoreBefore: visitStart, darts: labels, total, bust });
            if (done) return { visits, winner: cur };
            cur = 1 - cur;
        }
        // Garde-fou (jamais atteint en pratique) : le plus bas score l'emporte
        return { visits, winner: scores[0] <= scores[1] ? 0 : 1 };
    }

    /* Simule toutes les manches restantes. Renvoie [{ legNo, legsBefore, starter, visits, winner }]. */
    function simulateRest(run) {
        const out = [];
        const legs = run.legs.slice();
        let starter = run.nextStarter;
        let legNo = run.legNo;
        const S0 = run.fmt.startScore;
        while (legs[0] < run.fmt.legsToWin && legs[1] < run.fmt.legsToWin && out.length < 40) {
            const r = simLeg(run.P, run.form, { scores: [S0, S0], current: starter, legs: legs.slice(), legNo }, run.fmt);
            out.push({ legNo, legsBefore: legs.slice(), starter, visits: r.visits, winner: r.winner });
            legs[r.winner]++;
            legNo++;
            starter = 1 - starter;
        }
        return out;
    }

    /* Première simulation : DP.AI.simulateMatch({ log:true }) découpé en manches (repli : simulateRest). */
    function initialSim(run) {
        let res = null;
        try {
            res = DP.AI.simulateMatch(run.P[0], run.P[1], {
                legsToWin: run.fmt.legsToWin, startScore: run.fmt.startScore, doubleOut: run.fmt.doubleOut, log: true
            });
        } catch (err) { console.warn('[CareerMatch] simulateMatch', err); }
        if (!res || !Array.isArray(res.visits) || !res.visits.length) {
            run.nextStarter = Math.random() < 0.5 ? 0 : 1;
            return simulateRest(run);
        }
        const byLeg = new Map();
        res.visits.forEach((v) => {
            if (!byLeg.has(v.leg)) byLeg.set(v.leg, []);
            byLeg.get(v.leg).push(v);
        });
        const out = [];
        const legs = [0, 0];
        Array.from(byLeg.keys()).sort((a, b) => a - b).forEach((n, i) => {
            const vs = byLeg.get(n);
            const last = vs[vs.length - 1];
            const after = last.bust ? last.scoreBefore : last.scoreBefore - last.total;
            if (after !== 0) return; // manche incomplète (garde-fou de simulateMatch)
            out.push({ legNo: i + 1, legsBefore: legs.slice(), starter: vs[0].player, visits: vs, winner: last.player });
            legs[last.player]++;
        });
        if (!out.length || Math.max(legs[0], legs[1]) < run.fmt.legsToWin) {
            run.nextStarter = Math.random() < 0.5 ? 0 : 1;
            return simulateRest(run);
        }
        run.nextStarter = out[0].starter;
        return out;
    }

    /* ======================================================================
       CHOIX DES TEMPS FORTS
       ====================================================================== */

    /* Analyse une manche simulée : type de temps fort, point de bascule, note d'intérêt. */
    function analyzeLeg(L, fmt, idx, count) {
        const ltw = fmt.legsToWin;
        const S0 = fmt.startScore;
        const [a, b] = L.legsBefore;
        const hill0 = a === ltw - 1, hill1 = b === ltw - 1;
        const decider = ltw > 1 && hill0 && hill1;
        const isLast = idx === count - 1;
        const scores = [S0, S0];
        const darts = [0, 0];
        let tp = null, lastHuman = null, bigFish = null;
        L.visits.forEach((v, i) => {
            if (v.player === 0) {
                const snap = { visitIndex: i, scores: scores.slice(), current: 0, darts: darts.slice() };
                lastHuman = snap;
                // Point de bascule : première volée du joueur où l'un des deux est passé sous 170
                if (!tp && (scores[0] <= 170 || scores[1] <= 170)) tp = snap;
                if (!bigFish && BIG_FISH.includes(scores[0])) bigFish = snap;
            }
            scores[v.player] = v.bust ? v.scoreBefore : v.scoreBefore - v.total;
            darts[v.player] += v.darts.length;
        });
        if (!tp) tp = lastHuman;
        const loserLeft = scores[1 - L.winner];
        const humanChance = tp && tp.scores[0] <= 170 && fin(tp.scores[0], fmt.doubleOut);

        let type = 'leg', score = 10;
        if (decider) {
            type = 'belle'; score = 100;
            tp = { visitIndex: 0, scores: [S0, S0], current: L.starter, darts: [0, 0] };
        } else if (hill0 && humanChance) {
            type = 'match-dart'; score = 85 + (L.winner === 1 ? 10 : 0);
        } else if (hill1 && L.winner === 1) {
            type = 'save'; score = 70 + (humanChance ? 10 : 0);
        } else if (bigFish) {
            type = 'bigfish'; score = 60; tp = bigFish;
        } else if (loserLeft <= 80 && humanChance) {
            type = 'checkout'; score = 40 + (80 - loserLeft) / 4;
        } else if (L.starter === 1 && L.winner === 0) {
            type = 'break'; score = 30;
        }
        if (count > 1) score += 15 * idx / (count - 1);
        if (Math.abs(a - b) <= 1) score += 8;
        if (isLast && (loserLeft <= 100 || type === 'save' || type === 'match-dart')) score += 25;
        return { leg: L, idx, type, score: Math.round(score), tp, isLast, loserLeft };
    }

    function maxMoments(ltw) { return ltw <= 1 ? 1 : ltw <= 2 ? 2 : ltw <= 4 ? 3 : 4; }

    /* Nombre de temps forts annoncés pour ce match (1 à 4). */
    function planCount(legsSim, fmt) {
        const an = legsSim.map((L, i) => analyzeLeg(L, fmt, i, legsSim.length));
        const interesting = an.filter((x) => x.score >= INTEREST).length;
        if (!interesting) return 1;
        const min = fmt.legsToWin >= 4 ? 3 : fmt.legsToWin >= 2 ? 2 : 1;
        let n = clamp(interesting, min, maxMoments(fmt.legsToWin));
        if (an.some((x) => x.type === 'belle') && fmt.legsToWin <= 3) n = Math.min(n, 2); // la belle se joue en entier
        return Math.min(n, legsSim.length);
    }

    /* Prochain temps fort à jouer dans la simulation restante, ou null. */
    function pickNext(legsSim, fmt, budget) {
        if (budget <= 0 || !legsSim.length) return null;
        const an = legsSim.map((L, i) => analyzeLeg(L, fmt, i, legsSim.length));
        // Les `budget` manches les plus importantes ; on joue la plus proche (la suite sera resimulée)
        const top = an.slice().sort((x, y) => y.score - x.score).slice(0, budget);
        return top.sort((x, y) => x.idx - y.idx)[0];
    }

    /* ======================================================================
       STATISTIQUES (joué / simulé)
       ====================================================================== */

    function newAcc() {
        return {
            visits: 0, darts: 0, points: 0, s180: 0, tons: 0, ton40s: 0, highestCheckout: 0,
            dbl: { hit: 0, thrown: 0, pressureHit: 0 }, matchDarts: { hit: 0, thrown: 0 },
            decidersWon: 0, breaks: 0, breaksOnFinish: 0,
            releases: { perfect: 0, good: 0, ok: 0, bad: 0 },
            legsPlayed: 0, legsWon: 0, first9Points: 0, first9Darts: 0, checkouts100: 0
        };
    }

    /* Une volée. hits = [{ points, isDouble }] ; ctx = { pi, scoreBefore, oppScore, legs:[a,b], legDarts }. */
    function addVisit(acc, hits, bust, ctx, fmt) {
        const ltw = fmt.legsToWin;
        const decider = ltw > 1 && ctx.legs[0] === ltw - 1 && ctx.legs[1] === ltw - 1;
        const onHill = ctx.legs[ctx.pi] === ltw - 1;
        const oppOnFinish = ctx.oppScore <= 60 && fin(ctx.oppScore, fmt.doubleOut);
        let s = ctx.scoreBefore, total = 0, finished = false;
        for (let k = 0; k < hits.length; k++) {
            const h = hits[k];
            const before = s;
            const od = oneDart(before, fmt.doubleOut);
            const md = od && onHill;
            if (od) acc.dbl.thrown++;
            if (md) acc.matchDarts.thrown++;
            const ns = before - h.points;
            if (ns === 0 && (!fmt.doubleOut || h.isDouble)) {
                finished = true;
                if (od) {
                    acc.dbl.hit++;
                    if (md || decider || oppOnFinish) acc.dbl.pressureHit++;
                }
                if (md) acc.matchDarts.hit++;
                total += h.points;
                break;
            }
            if (ns < 0 || ns === 0 || (fmt.doubleOut && ns === 1)) break;
            s = ns; total += h.points;
        }
        if (bust) total = 0;
        acc.visits++;
        acc.darts += hits.length;
        acc.points += total;
        if (ctx.legDarts < 9) {
            acc.first9Points += total;
            acc.first9Darts += Math.min(hits.length, 9 - ctx.legDarts);
        }
        if (total === 180) acc.s180++;
        else if (total >= 140) acc.ton40s++;
        else if (total >= 100) acc.tons++;
        if (finished) {
            acc.highestCheckout = Math.max(acc.highestCheckout, ctx.scoreBefore);
            if (ctx.scoreBefore >= 100) acc.checkouts100++;
        }
        return finished;
    }

    /* Fin de manche, du point de vue du joueur (index 0). */
    function addLeg(acc, L, fmt) {
        const ltw = fmt.legsToWin;
        acc.legsPlayed++;
        if (L.winner !== 0) return;
        acc.legsWon++;
        if (ltw > 1 && L.legsBefore[0] === ltw - 1 && L.legsBefore[1] === ltw - 1) acc.decidersWon++;
        if (L.starter === 1) acc.breaks++;
        if (L.oppLeft <= 60 && fin(L.oppLeft, fmt.doubleOut)) acc.breaksOnFinish++;
    }

    function finalize(acc) {
        return {
            visits: acc.visits, darts: acc.darts, points: acc.points,
            s180: acc.s180, tons: acc.tons, ton40s: acc.ton40s, highestCheckout: acc.highestCheckout,
            dbl: Object.assign({}, acc.dbl), matchDarts: Object.assign({}, acc.matchDarts),
            decidersWon: acc.decidersWon, breaks: acc.breaks, breaksOnFinish: acc.breaksOnFinish,
            releases: Object.assign({}, acc.releases),
            legsPlayed: acc.legsPlayed, legsWon: acc.legsWon, checkouts100: acc.checkouts100,
            avg: acc.darts ? Math.round(acc.points / acc.darts * 300) / 100 : 0,
            first9avg: acc.first9Darts ? Math.round(acc.first9Points / acc.first9Darts * 300) / 100 : 0
        };
    }

    function mergeAcc(a, b) {
        const m = newAcc();
        ['visits', 'darts', 'points', 's180', 'tons', 'ton40s', 'decidersWon', 'breaks', 'breaksOnFinish',
            'legsPlayed', 'legsWon', 'first9Points', 'first9Darts', 'checkouts100'].forEach((k) => { m[k] = a[k] + b[k]; });
        m.highestCheckout = Math.max(a.highestCheckout, b.highestCheckout);
        ['hit', 'thrown', 'pressureHit'].forEach((k) => { m.dbl[k] = a.dbl[k] + b.dbl[k]; });
        ['hit', 'thrown'].forEach((k) => { m.matchDarts[k] = a.matchDarts[k] + b.matchDarts[k]; });
        ['perfect', 'good', 'ok', 'bad'].forEach((k) => { m.releases[k] = a.releases[k] + b.releases[k]; });
        return m;
    }

    /* Rejoue des volées simulées (journal) dans les accumulateurs. st = état de la manche (modifié). */
    function feedSimVisits(run, visits, st) {
        visits.forEach((v) => {
            const pi = v.player;
            const hits = v.darts.map(labelHit);
            const ctx = { pi, scoreBefore: v.scoreBefore, oppScore: st.scores[1 - pi], legs: st.legsBefore, legDarts: st.darts[pi] };
            addVisit(pi === 0 ? run.acc.sim : run.acc.opp, hits, v.bust, ctx, run.fmt);
            st.scores[pi] = v.bust ? v.scoreBefore : v.scoreBefore - v.total;
            st.darts[pi] += v.darts.length;
            st.visits.push(Object.assign({ source: 'sim' }, v));
        });
    }

    /* Valide une manche entièrement simulée. */
    function commitSimLeg(run, L) {
        const S0 = run.fmt.startScore;
        const st = { legNo: L.legNo, legsBefore: L.legsBefore.slice(), starter: L.starter, scores: [S0, S0], darts: [0, 0], visits: [] };
        feedSimVisits(run, L.visits, st);
        closeLeg(run, st, L.winner, 'sim');
    }

    function closeLeg(run, st, winner, source) {
        const L = {
            legNo: st.legNo, legsBefore: st.legsBefore, starter: st.starter, winner,
            oppLeft: st.scores[1], meLeft: st.scores[0], source,
            checkout: 0, visits: st.visits
        };
        const lastWin = st.visits.filter((v) => v.player === winner).pop();
        if (lastWin) L.checkout = lastWin.scoreBefore;
        addLeg(source === 'sim' ? run.acc.sim : run.acc.played, L, run.fmt);
        run.legLog.push(L);
        run.legs[winner]++;
        run.legNo = st.legNo + 1;
        run.nextStarter = 1 - st.starter;
        run.trail = Math.max(run.trail, run.legs[1] - run.legs[0]);
        return L;
    }

    /* ======================================================================
       BUS (uniquement pendant un match carrière)
       ====================================================================== */

    function subscribe() {
        const on = (evt, fn) => R.offs.push(DP.bus.on(evt, fn));
        on('turn:start', onTurnStart);
        on('visit:end', onVisitEnd);
        on('leg:won', onLegWon);
        on('match:won', onMatchWon);
        on('aim:release', onRelease);
        on('match:abandon', onExternalAbandon);
    }
    function unsubscribe(run) {
        (run.offs || []).forEach((off) => { try { off(); } catch (err) { /* ignore */ } });
        run.offs = [];
    }

    function viewNow() { return DP.Match && DP.Match.getView ? DP.Match.getView() : null; }

    function ensureLeg() {
        if (R.leg) return R.leg;
        const v = viewNow();
        const S0 = R.fmt.startScore;
        R.leg = {
            legNo: R.legNo, legsBefore: v ? v.players.map((p) => p.legs) : R.legs.slice(),
            starter: v && isFinite(v.legStarter) ? v.legStarter : R.nextStarter,
            scores: [S0, S0], darts: [0, 0], visits: [], humanDarts: 0
        };
        return R.leg;
    }

    function onTurnStart(e) {
        if (!R) return;
        if (!R.seg) {
            // Entre deux temps forts, DP.Match ne doit pas repartir (ex. reprise depuis l'écran pause)
            if (R.mode === 'highlights' && DP.Match && DP.Match.pause) DP.Match.pause();
            return;
        }
        ensureLeg();
        if (e && !e.isAI) applyAimProfile();
    }

    function onRelease(e) {
        if (!R || !R.seg || !e) return;
        const q = e.quality;
        if (R.acc.played.releases[q] !== undefined) R.acc.played.releases[q]++;
    }

    function onVisitEnd(e) {
        if (!R || !R.seg || !e) return;
        const v = viewNow();
        if (!v || !v.players || !v.players[e.playerIndex]) return;
        const pi = e.playerIndex;
        const leg = ensureLeg();
        const after = v.players[pi].score;
        const scoreBefore = e.bust ? after : after + (e.total || 0);
        const hits = (e.darts || []).map((h) => ({ points: h.points || 0, isDouble: !!h.isDouble, label: h.label }));
        const ctx = { pi, scoreBefore, oppScore: v.players[1 - pi].score, legs: v.players.map((p) => p.legs), legDarts: leg.darts[pi] };
        addVisit(pi === 0 ? R.acc.played : R.acc.opp, hits, !!e.bust, ctx, R.fmt);
        leg.scores[pi] = after;
        leg.scores[1 - pi] = v.players[1 - pi].score;
        leg.darts[pi] += hits.length;
        if (pi === 0) leg.humanDarts += hits.length;
        leg.visits.push({ leg: leg.legNo, player: pi, scoreBefore, darts: hits.map((h) => h.label), total: e.bust ? 0 : (e.total || 0), bust: !!e.bust, source: 'played' });
    }

    function onLegWon(e) {
        if (!R || !R.seg || !e) return;
        const leg = ensureLeg();
        const winner = e.playerIndex;
        leg.scores[winner] = 0;
        const L = closeLeg(R, leg, winner, leg.humanDarts > 0 ? 'played' : 'sim');
        R.leg = null;
        if (R.mode === 'highlights') {
            const seg = R.seg;
            seg.result = { won: winner === 0, leg: L };
            R.keyMoments.push({
                type: seg.cand.type, start: seg.cand.tp.scores[0], oppStart: seg.cand.tp.scores[1],
                leg: L.legNo, success: winner === 0, played: true
            });
            if (R.legs[0] >= R.fmt.legsToWin || R.legs[1] >= R.fmt.legsToWin) return; // match:won suivra
            // Manche terminée mais pas le match : on fige DP.Match, puis on enchaîne
            if (DP.Match && DP.Match.pause) DP.Match.pause();
            R.seg = null;
            later(() => { if (R) advance(); }, LEG_BANNER_MS);
        }
    }

    function onMatchWon() {
        if (!R || !R.seg) return;
        R.seg = null;
        R.matchOverInDP = true;
        finish(false);
    }

    function onExternalAbandon() {
        if (!R || R.selfAbandon) return;
        R.matchOverInDP = true;
        abandon();
    }

    /* Minuteries propres au pont (annulées à la fin). */
    function later(fn, ms) {
        const run = R;
        const id = setTimeout(() => {
            if (run) run.timers.delete(id);
            if (R === run) fn();
        }, ms);
        if (run) run.timers.add(id);
        return id;
    }

    /* ======================================================================
       DÉROULÉ
       ====================================================================== */

    function matchConfig(initial) {
        const cfg = {
            mode: 'x01', startScore: R.fmt.startScore, doubleOut: R.fmt.doubleOut, legsToWin: R.fmt.legsToWin,
            startingPlayer: R.nextStarter,
            players: [
                { name: R.names[0], isAI: false, country: R.ids[0].country, style: R.ids[0].style },
                { name: R.names[1], isAI: true, profile: R.P[1], country: R.ids[1].country, style: R.ids[1].style }
            ]
        };
        if (initial) cfg.initial = initial;
        return cfg;
    }

    function startPlay() {
        R.nextStarter = Math.random() < 0.5 ? 0 : 1;
        R.seg = { cand: null };
        R.leg = null;
        DP.Match.start(matchConfig(null));
    }

    /* Avance le mode Temps forts : valide les manches simulées jusqu'au prochain temps fort,
       montre la carte de transition, attend next(), puis lance DP.Match au point de bascule. */
    function advance() {
        const run = R;
        const over = () => run.legs[0] >= run.fmt.legsToWin || run.legs[1] >= run.fmt.legsToWin;
        let cand = null;
        if (!over()) {
            // Après un temps fort joué : on resimule la suite à partir du nouveau score
            if (!run.sim || run.simStale) run.sim = simulateRest(run);
            run.simStale = true;
            cand = pickNext(run.sim, run.fmt, run.total - run.done);
            const stop = cand ? cand.idx : run.sim.length;
            for (let i = 0; i < stop; i++) commitSimLeg(run, run.sim[i]);
        }
        const recap = recapSince(run, run.cardLegIndex);
        run.cardLegIndex = run.legLog.length;
        if (!cand) {
            run.total = run.done;
            showCard({
                kind: 'outro', index: run.done, total: run.total,
                title: 'Fin du match',
                text: recap || 'Le match est terminé.',
                scoreLine: scoreLine(run)
            }, () => finish(false));
            return;
        }
        run.done++;
        const L = cand.leg;
        const st = { legNo: L.legNo, legsBefore: L.legsBefore.slice(), starter: L.starter, scores: [run.fmt.startScore, run.fmt.startScore], darts: [0, 0], visits: [], humanDarts: 0 };
        // Les volées simulées avant le point de bascule restent simulées
        feedSimVisits(run, L.visits.slice(0, cand.tp.visitIndex), st);
        const card = momentCard(run, cand, recap);
        showCard(card, () => {
            run.seg = { cand };
            run.leg = st;
            run.leg.humanDarts = 0;
            DP.Match.start(matchConfig({
                scores: cand.tp.scores.slice(), legs: L.legsBefore.slice(),
                currentPlayer: cand.tp.current, startingPlayer: L.starter
            }));
        });
    }

    function showCard(card, onNext) {
        R.waiting = onNext;
        R.card = card;
        DP.bus.emit('career:highlight', card);
    }

    const TYPE_TITLES = {
        'match-dart': 'Fléchette de match', save: 'Sauver sa peau', belle: 'La belle',
        checkout: 'Checkout décisif', bigfish: 'Big Fish', 'break': 'Break', leg: 'Manche clé'
    };

    function scoreLine(run) {
        return 'Toi ' + run.legs[0] + ' – ' + run.legs[1] + ' ' + run.opp;
    }

    function recapSince(run, from) {
        const legs = run.legLog.slice(from).filter((L) => L.source === 'sim');
        if (!legs.length) return '';
        const w = legs.filter((L) => L.winner === 0).length;
        const l = legs.length - w;
        const n = legs.length;
        let txt = n === 1 ? 'Manche simulée : ' : n + ' manches simulées : ';
        if (w && l) txt += w + ' pour toi, ' + l + ' pour ' + run.opp + '.';
        else if (w) txt += (n === 1 ? 'tu la gagnes.' : 'tu les gagnes toutes.');
        else txt += run.opp + (n === 1 ? ' la gagne.' : ' les gagne toutes.');
        return txt;
    }

    function momentCard(run, cand, recap) {
        const s = cand.tp.scores, o = run.opp, n = cand.leg.legNo;
        const ltw = run.fmt.legsToWin;
        let situ;
        switch (cand.type) {
            case 'belle':
                situ = 'Manche décisive, tout se joue à ' + run.fmt.startScore + '. ' +
                    (cand.leg.starter === 0 ? 'Tu as le lancer.' : o + ' a le lancer.');
                break;
            case 'match-dart':
                situ = 'Tu es à ' + s[0] + ' pour le match. ' + o + ' est à ' + s[1] + '.';
                break;
            case 'save':
                situ = o + ' est à ' + s[1] + ' pour le match. Tu es à ' + s[0] + ' : marque, ou finis maintenant.';
                break;
            case 'bigfish':
                situ = 'Tu es à ' + s[0] + '. Le grand checkout est possible. ' + o + ' est à ' + s[1] + '.';
                break;
            case 'break':
                situ = o + ' avait le lancer. Tu es à ' + s[0] + ', il est à ' + s[1] + ' : prends-lui sa manche.';
                break;
            case 'checkout':
                situ = 'Manche ' + n + ', serrée. Tu es à ' + s[0] + ', ' + o + ' à ' + s[1] + '.';
                break;
            default:
                situ = 'Manche ' + n + '. Tu es à ' + s[0] + ', ' + o + ' à ' + s[1] + '.';
        }
        const lead = run.legs[0] === run.legs[1] ? 'Égalité.' : (run.legs[0] > run.legs[1] ? 'Tu mènes.' : o + ' mène.');
        return {
            kind: 'moment', type: cand.type, index: run.done, total: run.total,
            title: cand.type === 'leg'
                ? (s[0] <= s[1] ? 'Garder la main' : 'Reprendre la main')
                : (TYPE_TITLES[cand.type] || 'Temps fort'),
            text: [recap, lead + ' ' + situ].filter(Boolean).join(' '),
            scoreLine: scoreLine(run),
            leg: n, legsToWin: ltw, scores: s.slice()
        };
    }

    /* ======================================================================
       FIN DE MATCH
       ====================================================================== */

    function buildRecord(abandoned) {
        const run = R;
        const save = careerSave();
        const clock = (save && save.clock) || {};
        let ev = null;
        try { ev = DP.Career && DP.Career.getEventView ? DP.Career.getEventView() : null; } catch (err) { ev = null; }
        const event = (ev && ev.event) || (save && save.activeEvent) || {};
        const legs = run.legs.slice();
        if (abandoned) legs[1] = run.fmt.legsToWin;
        const played = finalize(run.acc.played);
        const all = finalize(mergeAcc(run.acc.played, run.acc.sim));
        const opp = finalize(run.acc.opp);
        const won = !abandoned && legs[0] >= run.fmt.legsToWin;
        const km = run.keyMoments.slice();
        if (all.matchDarts.thrown > all.matchDarts.hit) km.push({ type: 'match-darts-missed', count: all.matchDarts.thrown - all.matchDarts.hit, played: played.matchDarts.thrown > played.matchDarts.hit });
        if (all.highestCheckout >= 100) km.push({ type: 'high-checkout', value: all.highestCheckout, played: played.highestCheckout === all.highestCheckout });
        if (won && run.trail >= 3) km.push({ type: 'comeback', value: run.trail });
        if (all.s180) km.push({ type: 's180', count: all.s180, played: played.s180 });
        const s = run.setup;
        return {
            matchId: s.matchId || null,
            season: clock.season || null, week: clock.week || null,
            eventId: event.id || s.eventId || null, eventName: event.name || s.eventName || null,
            round: s.round || null,
            oppId: (s.opponent && s.opponent.id) || null, oppName: run.names[1],
            isRival: !!(s.opponent && s.opponent.isRival),
            stake: s.stake || null,
            mode: run.mode, abandoned: !!abandoned,
            won, legs, legsToWin: run.fmt.legsToWin,
            // Match entier (joué + simulé) : pour l'affichage et la presse
            avg: all.avg, first9avg: all.first9avg,
            dbl: { hit: all.dbl.hit, thrown: all.dbl.thrown },
            s180: all.s180, tons: all.tons + all.ton40s + all.s180, highestCheckout: all.highestCheckout,
            oppAvg: opp.avg, oppStats: { avg: opp.avg, s180: opp.s180, highestCheckout: opp.highestCheckout, dbl: opp.dbl },
            keyMoments: km,
            // Fléchettes RÉELLEMENT lancées (XP, niveau prouvé). En 'play' = le match entier.
            stats: played,
            // Match entier, même forme que stats (simulé inclus)
            matchStats: all,
            playedDarts: played.darts, simulatedDarts: all.darts - played.darts,
            highlights: run.mode === 'highlights' ? { total: run.total, played: run.done } : null,
            legLog: run.legLog.map((L) => ({ leg: L.legNo, starter: L.starter, winner: L.winner, source: L.source, checkout: L.checkout, loserLeft: L.winner === 0 ? L.oppLeft : L.meLeft })),
            xpGained: null
        };
    }

    function fallbackPost(rec) {
        return {
            won: rec.won, legs: rec.legs, opponentName: rec.oppName, avg: rec.avg,
            doubles: rec.dbl, highestCheckout: rec.highestCheckout, s180: rec.s180,
            bars: [], money: 0, rankBefore: null, rankAfter: null, confidenceDelta: 0, formDelta: 0,
            interview: null, headline: null, eventDone: true, eliminated: !rec.won, title: false
        };
    }

    function finish(abandoned) {
        if (!R || R.finishing) return;
        const run = R;
        run.finishing = true;
        run.timers.forEach((id) => clearTimeout(id));
        run.timers.clear();
        unsubscribe(run);
        const record = buildRecord(abandoned);
        if (!run.matchOverInDP && DP.Match && DP.Match.abandon) {
            run.selfAbandon = true;
            try { DP.Match.abandon(); } catch (err) { /* ignore */ }
        }
        if (DP.Aim && DP.Aim.setProfile) DP.Aim.setProfile(DEFAULT_AIM);
        if (DP.HUD && typeof DP.HUD.setContext === 'function') {
            try { DP.HUD.setContext(null); } catch (err) { /* ignore */ }
        }
        R = null;
        DP.bus.emit('career:match-end', { record });
        let post = null;
        try {
            if (DP.Career && typeof DP.Career.resolvePlayerMatch === 'function') post = DP.Career.resolvePlayerMatch(record);
        } catch (err) { console.warn('[CareerMatch] resolvePlayerMatch', err); }
        DP.bus.emit('career:postmatch', { post: post || fallbackPost(record), record });
    }

    /* ======================================================================
       API
       ====================================================================== */

    function start(setup, mode) {
        if (!setup || !DP.Match || !DP.Match.start) return false;
        if (R) abandon();
        if (mode === 'sim') {
            let post = null;
            try { post = DP.Career && DP.Career.simulatePlayerMatch ? DP.Career.simulatePlayerMatch() : null; } catch (err) { console.warn('[CareerMatch] simulatePlayerMatch', err); }
            if (post) DP.bus.emit('career:postmatch', { post, record: null });
            return !!post;
        }
        const canSim = !!(DP.AI && DP.AI.planDart && DP.Rules && DP.Rules.evaluateHit);
        const m = mode === 'highlights' && canSim ? 'highlights' : 'play';
        const save = careerSave();
        const fmt = {
            legsToWin: clamp((setup.legsToWin | 0) || 3, 1, 11),
            startScore: [301, 501, 701].includes(+setup.startScore) ? +setup.startScore : 501,
            doubleOut: setup.doubleOut !== false
        };
        const opp = setup.opponent || {};
        const oppProfile = resolveAI(setup.aiProfile || { avg: opp.avg || 55, checkoutPct: opp.checkoutPct, style: 'régulier', name: opp.name });
        const formSd = 0.05;
        R = {
            setup, mode: m, fmt,
            names: [playerName(save), opp.name || oppProfile.name || 'Adversaire'],
            ids: [
                { country: (save && save.player && save.player.country) || null, style: (save && save.player && save.player.style) || null },
                { country: opp.country || null, style: opp.style || (setup.aiProfile && setup.aiProfile.style) || null }
            ],
            opp: shortName(opp.name || oppProfile.name),
            P: [resolveAI(provenProfile(save)), oppProfile],
            form: [Math.exp(gauss() * formSd - formSd * formSd / 2), Math.exp(gauss() * formSd - formSd * formSd / 2)],
            legs: [0, 0], legNo: 1, nextStarter: 0, trail: 0,
            acc: { played: newAcc(), sim: newAcc(), opp: newAcc() },
            legLog: [], keyMoments: [],
            seg: null, leg: null, sim: null, simStale: false,
            total: 0, done: 0, cardLegIndex: 0,
            waiting: null, card: null, timers: new Set(), offs: [],
            selfAbandon: false, matchOverInDP: false, finishing: false
        };
        subscribe();
        if (DP.HUD && typeof DP.HUD.setContext === 'function') {
            let ev = null;
            try { ev = DP.Career && DP.Career.getEventView ? DP.Career.getEventView() : null; } catch (err) { ev = null; }
            try {
                DP.HUD.setContext({
                    eventName: (ev && ev.event && ev.event.name) || setup.eventName || 'Carrière',
                    round: setup.round || '', stake: setup.stake || ''
                });
            } catch (err) { console.warn('[CareerMatch] HUD.setContext', err); }
        }
        DP.bus.emit('career:match-start', { setup, mode: m });
        if (m === 'play') {
            startPlay();
        } else {
            R.sim = initialSim(R);
            R.total = planCount(R.sim, fmt);
            R.simStale = false;
            const run = R;
            // Différé : l'UI a le temps d'afficher l'écran de match avant la première carte
            later(() => { if (R === run) advance(); }, 0);
        }
        return true;
    }

    function next() {
        if (!R || !R.waiting) return false;
        const fn = R.waiting;
        R.waiting = null;
        R.card = null;
        fn();
        return true;
    }

    /* Abandon = défaite enregistrée. */
    function abandon() {
        if (!R || R.finishing) return false;
        R.seg = null;
        finish(true);
        return true;
    }

    DP.CareerMatch = {
        start,
        next,
        abandon,
        isActive: () => !!R,
        getState: () => (R ? {
            mode: R.mode, legs: R.legs.slice(), legsToWin: R.fmt.legsToWin,
            phase: R.waiting ? 'card' : R.seg ? 'playing' : 'between',
            card: R.card, index: R.done, total: R.total
        } : null),
        /* Pour les tests (aucun effet de bord). */
        _test: { analyzeLeg, planCount, pickNext, simulateRest, labelHit, provenProfile, fallbackAimProfile }
    };
})(window.DP);
