/* DARTS PRO v2 — Machine d'états du match : seule source de vérité du jeu.
   Propriétaire : équipe gameplay. Voir ARCHITECTURE.md (événements, getView).
   Modes : x01 (301/501), cricket, atc (tour de l'horloge), practice (entraînement libre). */
(function (DP) {
    'use strict';
    const U = DP.util;
    const C = DP.Const;

    const MODE_LABELS = { x01: 'X01', cricket: 'Cricket', atc: "Tour de l'horloge", practice: 'Entraînement' };
    const HUMAN_COLORS = ['#38bdf8', '#f59e0b', '#a78bfa', '#34d399'];
    const AI_COLORS = ['#f43f5e', '#fb923c', '#22d3ee', '#e879f9'];
    const CRICKET_ROUND_LIMIT = 20;

    /* Rythme (ms) : rapide mais lisible. */
    const T = {
        flightMin: 320, flightMax: 450,
        legDartFlight: 600, matchDartFlight: 950,
        visitPause: 700, bigVisitPause: 1150, bustPause: 1050,
        legPause: 2100, matchPause: 1300,
        aiThinkMin: 280, aiThinkMax: 1500, aiFirstDart: 350
    };

    /* ---------- Minuteries pausables ---------- */
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const timers = new Set();
    function arm(t) {
        t.due = now() + t.remaining;
        t.id = setTimeout(() => { timers.delete(t); t.fn(); }, t.remaining);
    }
    function later(fn, ms) {
        const t = { fn, remaining: Math.max(0, ms), id: null, due: 0 };
        timers.add(t);
        if (!S || !S.paused) arm(t);
        return t;
    }
    function clearTimers() {
        timers.forEach((t) => clearTimeout(t.id));
        timers.clear();
    }

    /* ---------- État ---------- */
    let cfg = null;   // configuration normalisée
    let S = null;     // état du match en cours
    let bannerSeq = 0;

    const emit = (evt, payload) => DP.bus.emit(evt, payload);
    const changed = () => emit('state:changed', { view: getView() });
    const moment = (type, playerIndex, text, value) => emit('moment', { type, playerIndex, text, value });

    function setBanner(text, kind, sub) {
        S.banner = { id: ++bannerSeq, text, kind: kind || 'info', sub: sub || '' };
    }

    function normalizeConfig(c) {
        const src = c || {};
        const mode = MODE_LABELS[src.mode] ? src.mode : 'x01';
        let players = Array.isArray(src.players) && src.players.length ? src.players.slice(0, 4) : [{ name: 'Joueur 1' }];
        if (mode === 'practice') players = [players.find((p) => !p.isAI) || players[0]];
        return {
            mode,
            startScore: [301, 501, 701].includes(+src.startScore) ? +src.startScore : 501,
            doubleOut: src.doubleOut !== false,
            legsToWin: Math.max(1, Math.min(11, (src.legsToWin | 0) || 3)),
            startingPlayer: (src.startingPlayer | 0) % players.length,
            players: players.map((p, i) => ({
                name: p.name || (p.isAI ? 'IA' : 'Joueur ' + (i + 1)),
                isAI: !!p.isAI,
                aiProfileId: p.aiProfileId || null,
                profile: p.profile && typeof p.profile === 'object' ? p.profile : null,
                country: p.country || null,
                style: p.style || null
            })),
            initial: src.initial && typeof src.initial === 'object' ? src.initial : null
        };
    }

    function findAIProfile(id) {
        const list = DP.AI && Array.isArray(DP.AI.profiles) ? DP.AI.profiles : [];
        return list.find((p) => p.id === id) || list[0] || null;
    }

    function newStats() {
        return {
            points: 0, darts: 0, s180: 0, tons: 0, ton40s: 0, highestCheckout: 0,
            doublesHit: 0, doublesThrown: 0, first9Points: 0, first9Darts: 0,
            bestLeg: 0, marks: 0, hits: 0, legsWon: 0,
            rings: { triple: 0, double: 0, single: 0, bull: 0, 'outer-bull': 0, miss: 0, bounce: 0 },
            t20: 0, bestVisit: 0
        };
    }

    function newModeData(mode) {
        if (mode === 'cricket') {
            const marks = {};
            C.CRICKET_NUMBERS.forEach((n) => { marks[n] = 0; });
            return { marks, points: 0 };
        }
        if (mode === 'atc') return { index: 0, target: 1, targetLabel: '1', targetCode: '1', progress: 0, total: C.ATC_SEQUENCE.length };
        if (mode === 'practice') return { visits: 0, totalPoints: 0, bestVisit: 0 };
        return null;
    }

    /* ---------- Cycle du match ---------- */

    function start(config) {
        clearTimers();
        cfg = normalizeConfig(config);
        let aiCount = 0, humanCount = 0;
        S = {
            phase: 'aiming',
            paused: false,
            players: cfg.players.map((p) => {
                const profile = p.isAI ? (p.profile || findAIProfile(p.aiProfileId)) : null;
                const color = p.isAI ? (profile && profile.color) || AI_COLORS[aiCount++ % AI_COLORS.length]
                    : HUMAN_COLORS[humanCount++ % HUMAN_COLORS.length];
                return {
                    name: p.isAI && profile && !p.name ? profile.name : p.name,
                    isAI: p.isAI,
                    profile,
                    country: p.country || (profile && (profile.countryCode || profile.country)) || null,
                    style: p.style || (profile && profile.style) || null,
                    color,
                    legs: 0,
                    score: 0,
                    legDarts: 0,
                    lastVisit: null,
                    stats: newStats(),
                    modeData: null
                };
            }),
            current: cfg.startingPlayer,
            matchStarter: cfg.startingPlayer,
            legStarter: cfg.startingPlayer,
            legNumber: 0,
            round: 1,
            visit: [],
            visitStartScore: 0,
            visitMarks: 0,
            banner: null,
            winner: -1,
            aiAim: null,
            situation: { kind: 'none', level: 0 },
            pendingInitial: null
        };
        applyInitial(cfg.initial);
        emit('match:start', { view: getView() });
        startLeg();
    }

    /* Démarrage depuis un état en cours (carrière, « Temps forts ») :
       initial = { scores:[a,b], legs:[a,b], currentPlayer, startingPlayer } — tout est optionnel.
       startingPlayer = joueur qui a commencé la manche en cours (l'alternance continue ensuite). */
    function applyInitial(init) {
        if (!init) return;
        const n = S.players.length;
        const okIndex = (i) => Number.isInteger(i) && i >= 0 && i < n;
        if (Array.isArray(init.legs)) {
            S.players.forEach((p, i) => {
                const l = init.legs[i] | 0;
                p.legs = U.clamp(l, 0, cfg.legsToWin - 1);
            });
        }
        const played = S.players.reduce((a, p) => a + p.legs, 0);
        const legStarter = okIndex(init.startingPlayer) ? init.startingPlayer : S.matchStarter;
        // On recule le compteur pour que startLeg() retombe sur la manche en cours
        S.legNumber = played;
        S.matchStarter = (((legStarter - played) % n) + n) % n;
        S.pendingInitial = {
            scores: Array.isArray(init.scores) ? init.scores.slice(0, n) : null,
            currentPlayer: okIndex(init.currentPlayer) ? init.currentPlayer : null
        };
    }

    function startLeg() {
        S.legNumber++;
        S.legStarter = (S.matchStarter + S.legNumber - 1) % S.players.length;
        S.current = S.legStarter;
        S.round = 1;
        S.players.forEach((p) => {
            p.score = cfg.mode === 'x01' ? cfg.startScore : 0;
            p.legDarts = 0;
            p.lastVisit = null;
            p.modeData = newModeData(cfg.mode);
        });
        const init = S.pendingInitial;
        if (init) {
            S.pendingInitial = null;
            if (init.scores && cfg.mode === 'x01') {
                S.players.forEach((p, i) => {
                    const v = init.scores[i];
                    if (Number.isInteger(v) && v >= 2 && v <= cfg.startScore) p.score = v;
                });
            }
            if (init.currentPlayer !== null) S.current = init.currentPlayer;
        }
        startVisit();
    }

    function startVisit() {
        const p = S.players[S.current];
        S.visit = [];
        S.visitStartScore = p.score;
        S.visitMarks = 0;
        S.aiAim = null;
        if (S.banner && S.banner.kind !== 'match-dart') S.banner = null;
        S.phase = p.isAI ? 'ai-turn' : 'aiming';
        emit('turn:start', { playerIndex: S.current, isAI: p.isAI });
        prepareDart();
        changed();
        if (p.isAI) later(aiStep, T.aiFirstDart);
    }

    /* Avant chaque fléchette : situation de pression et moments associés. */
    function prepareDart() {
        const sit = situation(S.current);
        S.situation = sit;
        const p = S.players[S.current];
        if (sit.kind === 'match-dart') {
            setBanner('FLÉCHETTE DE MATCH', 'match-dart', p.name);
            moment('match-dart', S.current, 'Fléchette de match pour ' + p.name, sit.value);
        } else if (sit.kind === 'leg-dart') {
            moment('leg-dart', S.current, 'Fléchette de manche', sit.value);
            if (S.banner && S.banner.kind === 'match-dart') S.banner = null;
        } else if (S.banner && S.banner.kind === 'match-dart') {
            S.banner = null;
        }
        // Neuf fléchettes parfaites encore possibles (501 uniquement)
        if (cfg.mode === 'x01' && cfg.startScore === 501 && p.legDarts >= 6 && p.legDarts <= 8 &&
            DP.Rules.minDartsToFinish(p.score, cfg.doubleOut) <= 9 - p.legDarts) {
            moment('nine-darter-alive', S.current, 'Le neuf fléchettes est en vie !', p.legDarts);
        }
    }

    /* Peut-on gagner la manche / le match avec la prochaine fléchette ? */
    function situation(pi) {
        const p = S.players[pi];
        const dartsLeft = 3 - S.visit.length;
        const winsMatch = p.legs >= cfg.legsToWin - 1;
        const decider = S.players.length > 1 && cfg.legsToWin > 1 && S.players.every((q) => q.legs === cfg.legsToWin - 1);
        let finishNow = false, checkout = false;
        if (cfg.mode === 'x01') {
            finishNow = DP.Rules.isOneDartFinish(p.score, cfg.doubleOut);
            checkout = !!DP.Rules.checkoutRoute(p.score, cfg.doubleOut, dartsLeft);
        } else if (cfg.mode === 'atc') {
            finishNow = p.modeData.target === 25;
        } else if (cfg.mode === 'cricket') {
            const md = p.modeData;
            const open = C.CRICKET_NUMBERS.filter((n) => md.marks[n] < 3);
            const oppMax = Math.max(0, ...S.players.filter((q) => q !== p).map((q) => q.modeData.points));
            if (open.length === 1) {
                const need = 3 - md.marks[open[0]];
                finishNow = need <= (open[0] === 25 ? 2 : 3) && md.points >= oppMax;
            }
        }
        if (cfg.mode === 'practice') return { kind: 'none', level: 0, value: 0 };
        if (finishNow) {
            return winsMatch
                ? { kind: 'match-dart', level: 1, value: p.score }
                : { kind: 'leg-dart', level: decider ? 0.75 : 0.6, value: p.score };
        }
        if (checkout) return { kind: 'checkout', level: decider ? 0.45 : 0.3, value: p.score };
        return { kind: 'none', level: decider ? 0.15 : 0, value: 0 };
    }

    /* ---------- Lancer ---------- */

    /* Point d'entrée public (joueur humain via DP.Aim). */
    function throwDart(pt) {
        if (!canHumanThrow() || !pt || !isFinite(pt.x) || !isFinite(pt.y)) return false;
        doThrow(pt);
        return true;
    }

    function doThrow(pt) {
        const pi = S.current;
        const dartIndex = S.visit.length;
        const hit = DP.Rules.evaluateHit(pt.x, pt.y);
        const kind = S.situation.kind;
        const durationMs = kind === 'match-dart' ? T.matchDartFlight
            : kind === 'leg-dart' ? T.legDartFlight
                : Math.round(U.rand(T.flightMin, T.flightMax));
        S.phase = 'flying';
        emit('dart:thrown', { playerIndex: pi, dartIndex, target: { x: pt.x, y: pt.y }, durationMs, slowMo: kind === 'match-dart' });
        changed();
        later(() => land(pi, dartIndex, pt, hit), durationMs);
    }

    function land(pi, dartIndex, pt, hit) {
        const p = S.players[pi];
        const st = p.stats;
        const sitBefore = S.situation;
        const scoreBefore = p.score;
        p.legDarts++;
        st.rings[hit.ring] = (st.rings[hit.ring] || 0) + 1;
        if (hit.label === 'T20') st.t20++;
        S.visit.push(hit);

        let result = { bust: false, finished: false, checkout: 0 };
        if (cfg.mode === 'x01') result = landX01(p, hit);
        else if (cfg.mode === 'cricket') result = landCricket(p, hit);
        else if (cfg.mode === 'atc') result = landATC(p, hit);
        else landPractice(p, hit);

        emit('dart:landed', {
            playerIndex: pi, dartIndex, x: pt.x, y: pt.y, hit,
            bust: result.bust, checkout: result.finished ? (result.checkout || true) : false
        });

        // Moments de la fléchette
        if (hit.ring === 'bull') moment('bull', pi, 'BULL !', 50);
        else if (hit.label === 'T20') moment('triple20', pi, 'T20', 60);
        else if (hit.ring === 'miss') moment('miss-board', pi, 'Hors cible', 0);
        else if (hit.ring === 'bounce') moment('bounce-out', pi, 'Rebond !', 0);

        // Double de finition manqué de peu (hors fléchette de match, qui a son propre traitement)
        if (cfg.mode === 'x01' && sitBefore.kind === 'leg-dart' && !result.finished) {
            const route = DP.Rules.checkoutRoute(scoreBefore, cfg.doubleOut, 1);
            const tp = route ? DP.Rules.targetPoint(route) : null;
            if (tp && Math.hypot(pt.x - tp.x, pt.y - tp.y) < 0.13) {
                moment('double-missed', pi, route + ' manqué de peu', scoreBefore);
            }
        }

        if (result.bust) {
            setBanner('BUST', 'bust', p.name);
            moment('bust', pi, 'BUST !', S.visitStartScore);
            endVisit(true);
        } else if (result.finished) {
            endVisit(false, true);
            winLeg(pi, result.checkout);
        } else if (S.visit.length >= 3) {
            endVisit(false);
        } else {
            S.phase = p.isAI ? 'ai-turn' : 'aiming';
            prepareDart();
            changed();
            if (p.isAI) aiStep();
        }
    }

    function landX01(p, hit) {
        const st = p.stats;
        const before = p.score;
        if (cfg.doubleOut && DP.Rules.isOneDartFinish(before, true)) st.doublesThrown++;
        const r = DP.Rules.x01Apply(before, hit, cfg.doubleOut);
        if (r.bust) {
            p.score = S.visitStartScore;
            return { bust: true, finished: false };
        }
        p.score = r.remaining;
        if (r.finished) {
            if (cfg.doubleOut) st.doublesHit++;
            st.highestCheckout = Math.max(st.highestCheckout, S.visitStartScore);
            return { bust: false, finished: true, checkout: S.visitStartScore };
        }
        return { bust: false, finished: false };
    }

    function landCricket(p, hit) {
        const md = p.modeData;
        const n = hit.number;
        if (hit.multiplier > 0 && md.marks[n] !== undefined) {
            const cur = md.marks[n];
            const closing = Math.min(hit.multiplier, 3 - cur);
            const extra = hit.multiplier - closing;
            md.marks[n] = Math.min(3, cur + hit.multiplier);
            const others = S.players.filter((q) => q !== p);
            const canScore = others.length > 0 && others.some((q) => q.modeData.marks[n] < 3);
            let counted = closing;
            if (extra > 0 && canScore) {
                md.points += extra * n;
                counted += extra;
            }
            p.stats.marks += counted;
            S.visitMarks += counted;
            if (cur < 3 && md.marks[n] === 3) moment('closed', S.current, (n === 25 ? 'Bull' : n) + ' fermé', n);
        }
        p.score = md.points;
        const allClosed = C.CRICKET_NUMBERS.every((k) => md.marks[k] >= 3);
        const oppMax = Math.max(0, ...S.players.filter((q) => q !== p).map((q) => q.modeData.points));
        return { bust: false, finished: allClosed && md.points >= oppMax };
    }

    function landATC(p, hit) {
        const md = p.modeData;
        const seq = C.ATC_SEQUENCE;
        let finished = false;
        if (md.target === 25) {
            if (hit.ring === 'bull' || hit.ring === 'outer-bull') {
                md.index = seq.length;
                finished = true;
            }
        } else if (hit.number === md.target && hit.multiplier > 0) {
            md.index = Math.min(seq.length - 1, md.index + hit.multiplier);
            p.stats.hits++;
        }
        if (finished) p.stats.hits++;
        md.progress = md.index;
        md.target = seq[Math.min(md.index, seq.length - 1)];
        md.targetLabel = md.target === 25 ? 'BULL' : String(md.target);
        md.targetCode = md.target === 25 ? '25' : String(md.target);
        p.score = seq.length - md.index;
        return { bust: false, finished };
    }

    function landPractice(p, hit) {
        p.modeData.totalPoints += hit.points;
        p.score = p.modeData.totalPoints;
    }

    /* ---------- Fin de volée / manche / match ---------- */

    function endVisit(bust, legWon) {
        const pi = S.current;
        const p = S.players[pi];
        const st = p.stats;
        const darts = S.visit.slice();
        const raw = darts.reduce((a, h) => a + h.points, 0);
        const total = bust ? 0 : raw;
        const dartsBefore = p.legDarts - darts.length;

        st.darts += darts.length;
        if (cfg.mode === 'x01' || cfg.mode === 'practice') {
            st.points += total;
            if (dartsBefore < 9) {
                st.first9Points += total;
                st.first9Darts += Math.min(darts.length, 9 - dartsBefore);
            }
            st.bestVisit = Math.max(st.bestVisit, total);
            if (total === 180) { st.s180++; moment('180', pi, 'CENT QUATRE-VINGTS !', 180); setBanner('180 !', '180', p.name); }
            else if (total >= 140) { st.ton40s++; moment('ton40', pi, total + ' !', total); }
            else if (total >= 100) { st.tons++; moment('ton', pi, total + ' !', total); }
        }
        if (cfg.mode === 'practice') {
            p.modeData.visits++;
            p.modeData.bestVisit = Math.max(p.modeData.bestVisit, total);
        }
        const visitValue = cfg.mode === 'cricket' ? S.visitMarks : total;
        p.lastVisit = { total: visitValue, darts: darts.map((h) => h.label), bust };

        emit('visit:end', { playerIndex: pi, darts, total: visitValue, bust });
        if (legWon) return;

        S.phase = 'visit-end';
        changed();
        const pause = bust ? T.bustPause : total >= 140 ? T.bigVisitPause : T.visitPause;
        later(nextTurn, pause);
    }

    function nextTurn() {
        S.current = (S.current + 1) % S.players.length;
        if (S.current === S.legStarter) S.round++;
        if (cfg.mode === 'cricket' && S.players.length > 1 && S.round > CRICKET_ROUND_LIMIT) {
            winLeg(cricketLeader(), 0);
            return;
        }
        startVisit();
    }

    /* Limite de tours au cricket : le meilleur score l'emporte, puis le plus de marques fermées. */
    function cricketLeader() {
        let best = 0;
        const closedMarks = (q) => C.CRICKET_NUMBERS.reduce((a, n) => a + q.modeData.marks[n], 0);
        S.players.forEach((q, i) => {
            const b = S.players[best];
            if (q.modeData.points > b.modeData.points ||
                (q.modeData.points === b.modeData.points && closedMarks(q) > closedMarks(b))) best = i;
        });
        return best;
    }

    function winLeg(pi, checkout) {
        const p = S.players[pi];
        p.legs++;
        p.stats.legsWon++;
        if (!p.stats.bestLeg || p.legDarts < p.stats.bestLeg) p.stats.bestLeg = p.legDarts;
        emit('leg:won', { playerIndex: pi, legs: S.players.map((q) => q.legs), legsToWin: cfg.legsToWin, checkout: checkout || 0, darts: p.legDarts });
        if (checkout) {
            if (checkout >= 100) moment('high-checkout', pi, 'Checkout ' + checkout + ' !', checkout);
            else moment('checkout', pi, 'Checkout ' + checkout, checkout);
        }
        if (p.legs >= cfg.legsToWin) {
            S.winner = pi;
            S.phase = 'match-over';
            setBanner('VICTOIRE', 'match', p.name + (checkout ? ' — checkout ' + checkout : ''));
            changed();
            later(() => emit('match:won', { winnerIndex: pi, view: getView() }), T.matchPause);
        } else {
            S.phase = 'leg-over';
            setBanner('MANCHE ' + p.name.toUpperCase(), 'leg', S.players.map((q) => q.legs).join(' - '));
            changed();
            later(startLeg, T.legPause);
        }
    }

    /* ---------- IA ---------- */

    function aiContext(pi) {
        const p = S.players[pi];
        const others = S.players.filter((q) => q !== p);
        const legs = S.players.map((q) => q.legs);
        const matchDart = S.situation.kind === 'match-dart';
        let modeData = p.modeData ? JSON.parse(JSON.stringify(p.modeData)) : {};
        if (cfg.mode === 'x01') {
            modeData = { legs, legsToWin: cfg.legsToWin, myIndex: pi, matchDart,
                opponentScore: others.length ? Math.min(...others.map((q) => q.score)) : null };
        } else if (cfg.mode === 'cricket') {
            modeData.opponents = others.map((q) => ({ marks: Object.assign({}, q.modeData.marks), points: q.modeData.points }));
            // Adversaire principal (le mieux placé) au format attendu par DP.AI
            const lead = others.slice().sort((x, y) => y.modeData.points - x.modeData.points)[0];
            modeData.opponentMarks = lead ? Object.assign({}, lead.modeData.marks) : {};
            modeData.opponentPoints = lead ? lead.modeData.points : 0;
        } else if (cfg.mode === 'atc') {
            modeData.multiplierAdvances = true;
        }
        return {
            mode: cfg.mode,
            score: p.score,
            dartsLeft: 3 - S.visit.length,
            doubleOut: cfg.doubleOut,
            profile: p.profile,
            modeData,
            pressure: S.situation.level,
            situation: S.situation.kind,
            matchDart,
            visit: S.visit.slice(),
            legDartsThrown: p.legDarts,
            startScore: cfg.startScore,
            visitTotal: S.visit.reduce((a, h) => a + h.points, 0),
            visitStartScore: S.visitStartScore,
            legs: p.legs,
            playerIndex: pi,
            legsToWin: cfg.legsToWin,
            opponentScores: others.map((q) => q.score)
        };
    }

    function aiStep() {
        if (!S || S.phase !== 'ai-turn') return;
        const pi = S.current;
        const ctx = aiContext(pi);
        let plan = null;
        if (DP.AI && typeof DP.AI.planDart === 'function') {
            try { plan = DP.AI.planDart(ctx); } catch (err) { console.warn('[match] DP.AI.planDart', err); }
        }
        if (!plan || !plan.landing || !isFinite(plan.landing.x) || !isFinite(plan.landing.y)) plan = fallbackPlan(ctx);
        S.aiAim = { x: plan.aim ? plan.aim.x : plan.landing.x, y: plan.aim ? plan.aim.y : plan.landing.y, code: plan.code || '' };
        emit('ai:aim', { playerIndex: pi, aim: S.aiAim, code: plan.code || '' });
        changed();
        const think = U.clamp(+plan.thinkMs || 600, T.aiThinkMin, T.aiThinkMax);
        later(() => {
            if (S && S.phase === 'ai-turn' && S.current === pi) doThrow(plan.landing);
        }, think);
    }

    /* Repli si DP.AI est absent : cible simple et dispersion fixe. */
    function fallbackPlan(ctx) {
        let code = 'T20';
        if (ctx.mode === 'x01') {
            const route = DP.Rules.checkoutRoute(ctx.score, ctx.doubleOut, ctx.dartsLeft);
            if (route) code = DP.Rules.routeDarts(route)[0];
            else if (ctx.score <= 60) code = ctx.score > 40 ? String(Math.min(20, ctx.score - 40)) : (ctx.score % 2 ? '1' : 'D' + ctx.score / 2);
        } else if (ctx.mode === 'cricket') {
            const md = ctx.modeData;
            const n = C.CRICKET_NUMBERS.find((k) => md.marks[k] < 3) ||
                C.CRICKET_NUMBERS.find((k) => md.opponents.some((o) => o.marks[k] < 3)) || 25;
            code = n === 25 ? '25' : 'T' + n;
        } else if (ctx.mode === 'atc') {
            code = ctx.modeData.targetCode;
        }
        const aim = DP.Rules.targetPoint(code);
        let level = ctx.profile && isFinite(ctx.profile.level) ? +ctx.profile.level : 60;
        if (level <= 10) level *= 10; // échelle 1..10 des profils DP.AI
        const spread = U.lerp(0.09, 0.045, U.clamp(level / 100, 0, 1));
        return { aim, code, landing: DP.Rules.scatter(aim, spread), thinkMs: U.rand(450, 800) };
    }

    /* ---------- Contrôle ---------- */

    function pause() {
        if (!S || S.paused || S.phase === 'match-over') return;
        S.paused = true;
        timers.forEach((t) => { clearTimeout(t.id); t.remaining = Math.max(0, t.due - now()); });
        changed();
    }

    function resume() {
        if (!S || !S.paused) return;
        S.paused = false;
        timers.forEach(arm);
        changed();
    }

    function abandon() {
        clearTimers();
        if (!S) return;
        S = null;
        emit('match:abandon', {});
        emit('state:changed', { view: getView() });
    }

    function rematch() {
        if (!cfg) return;
        const next = Object.assign({}, cfg, {
            startingPlayer: ((S ? S.matchStarter : cfg.startingPlayer) + 1) % cfg.players.length,
            initial: null // une revanche repart toujours de zéro
        });
        start(next);
    }

    function canHumanThrow() {
        return !!S && !S.paused && S.phase === 'aiming' && !S.players[S.current].isAI;
    }

    /* Pression sur la fléchette en cours (lue par DP.Aim). */
    function getPressure() {
        if (!S) return { kind: 'none', level: 0 };
        return { kind: S.situation.kind, level: S.situation.level };
    }

    /* ---------- Vue ---------- */

    function playerView(p, i) {
        const st = p.stats;
        const active = !!S && i === S.current && S.phase !== 'match-over';
        const dartsLeft = active ? 3 - S.visit.length : 3;
        const average = st.darts ? Math.round((st.points / st.darts) * 3 * 100) / 100 : 0;
        const first9avg = st.first9Darts ? Math.round((st.first9Points / st.first9Darts) * 3 * 100) / 100 : 0;
        return {
            name: p.name,
            isAI: p.isAI,
            aiProfileId: p.profile ? p.profile.id : null,
            country: p.country || null,
            style: p.style || null,
            color: p.color,
            score: p.score,
            legs: p.legs,
            average,
            dartsThrown: st.darts + (active ? S.visit.length : 0),
            lastVisit: p.lastVisit,
            checkout: cfg.mode === 'x01' ? DP.Rules.checkoutRoute(p.score, cfg.doubleOut, dartsLeft) : null,
            isActive: active,
            stats: {
                s180: st.s180, tons: st.tons, ton40s: st.ton40s,
                highestCheckout: st.highestCheckout,
                doublesHit: st.doublesHit, doublesThrown: st.doublesThrown,
                doublePct: st.doublesThrown ? Math.round((st.doublesHit / st.doublesThrown) * 1000) / 10 : 0,
                first9avg, average, bestLeg: st.bestLeg, bestVisit: st.bestVisit,
                marks: st.marks, mpr: st.darts ? Math.round((st.marks / st.darts) * 3 * 100) / 100 : 0,
                hitRate: st.darts ? Math.round((st.hits / st.darts) * 1000) / 10 : 0,
                t20Rate: st.darts ? Math.round((st.t20 / st.darts) * 1000) / 10 : 0,
                rings: Object.assign({}, st.rings)
            },
            modeData: p.modeData ? JSON.parse(JSON.stringify(p.modeData)) : null
        };
    }

    function getView() {
        if (!S) {
            return {
                mode: cfg ? cfg.mode : null, modeLabel: cfg ? MODE_LABELS[cfg.mode] : '', phase: 'idle',
                paused: false, legsToWin: 0, currentPlayer: -1, winner: -1, players: [], visit: [],
                visitTotal: 0, dartsLeft: 0, banner: null, checkout: null, pressure: { kind: 'none', level: 0 }
            };
        }
        const players = S.players.map(playerView);
        const cur = players[S.current];
        let modeLabel = MODE_LABELS[cfg.mode];
        if (cfg.mode === 'x01') modeLabel = cfg.startScore + (cfg.doubleOut ? ' · Double out' : ' · Simple out');
        return {
            mode: cfg.mode,
            modeLabel,
            phase: S.phase,
            paused: S.paused,
            startScore: cfg.startScore,
            doubleOut: cfg.doubleOut,
            legsToWin: cfg.legsToWin,
            legNumber: S.legNumber,
            legStarter: S.legStarter,
            round: S.round,
            roundLimit: cfg.mode === 'cricket' && S.players.length > 1 ? CRICKET_ROUND_LIMIT : 0,
            currentPlayer: S.current,
            winner: S.winner,
            players,
            visit: S.visit.slice(),
            visitTotal: S.visit.reduce((a, h) => a + h.points, 0),
            dartsLeft: 3 - S.visit.length,
            checkout: cur ? cur.checkout : null,
            pressure: { kind: S.situation.kind, level: S.situation.level },
            aiAim: S.aiAim,
            banner: S.banner
        };
    }

    DP.Match = {
        start,
        throwDart,
        getView,
        pause,
        resume,
        abandon,
        rematch,
        canHumanThrow,
        getPressure,
        isRunning: () => !!S && S.phase !== 'match-over',
        MODE_LABELS,
        TIMING: T
    };
})(window.DP);
