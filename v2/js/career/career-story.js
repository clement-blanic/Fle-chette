/* =========================================================================
   DARTS PRO v2 — Carrière : narration (DP.CareerStory)
   Équipe Contenu & narration. Voir docs/CARRIERE-TECH.md (contrat jalon 1).

   Le moteur appelle ces fonctions si DP.CareerStory existe :
     onCareerCreated(save)
     onWeekStart(save)                    → 0-1 message (inbox) + 0-2 lignes (feed)
     onMatchResolved(save, record, ctx)   → { interview, headline }
     getRivalQuote(save)                  → réplique du rival (cite un vrai souvenir)
     applyInterviewChoice(save, interviewId, choiceId) → texte de retombée
   Extras : getChapter(key, save), getOpponentQuote(save, proId), getRivalry(save), fill(tpl, vars).

   Tout l'état narratif vit dans la sauvegarde :
     save.story.rival   { proId, intensity, status, h2h, streak, memories[] }
     save.story.mentor  { trust, challenge }
     save.story.flags   { ... }
     save.story.inbox   Message[]  (ordre chronologique : le plus récent en dernier)
     save.story.feed    { season, week, text, kind }[] (idem)
     save.story.memo    mémoire anti-répétition, interviews en attente, promesses...
   Code défensif : tout champ manquant reçoit une valeur par défaut.

   ctx (facultatif, tout est déduit si absent) :
     { event:{ id, name, tier, city, country, tv }, round, isFinal, title, eventDone, eliminated,
       opponent:{ id, name, rank, avg, isRival }, playerRank, playerAvg, legsToWin,
       cardWon, schoolFailed }
   ========================================================================= */
(function (DP) {
    'use strict';
    if (!DP) return;

    /* =====================================================================
       OUTILS
       ===================================================================== */
    const RECENT_MAX = 14;
    const INBOX_MAX = 80;
    const FEED_MAX = 100;
    const MEMORY_MAX = 18;

    function content() { return DP.CareerContent || {}; }
    function data() { return DP.CareerData || {}; }
    function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function arr(v) { return Array.isArray(v) ? v : []; }
    function obj(v) { return v && typeof v === 'object' ? v : {}; }

    function hash(str) {
        let h = 2166136261 >>> 0;
        const s = String(str);
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
        return h >>> 0;
    }
    function mulberry(a) {
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    /* RNG déterministe par sauvegarde (rejouable), avancé à chaque tirage. */
    function rng(save) {
        const m = memo(save);
        m.tick = num(m.tick, 0) + 1;
        return mulberry(hash((save && save.seed != null ? save.seed : 'dp2') + ':' + m.tick))();
    }
    function chance(save, p) { return rng(save) < p; }

    function plural(n, one, many) { return n + ' ' + (Math.abs(n) >= 2 ? many : one); }
    function fmtMoney(v) {
        const n = Math.round(num(v, 0));
        return String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €';
    }
    function fmt1(v) { return (Math.round(num(v, 0) * 10) / 10).toFixed(1).replace('.', ','); }

    /* Gabarits « {var} » : on ne choisit que des variantes dont toutes les variables existent. */
    const VAR_RE = /\{(\w+)\}/g;
    function hasVar(vars, k) { return vars && vars[k] != null && vars[k] !== ''; }
    function canFill(tpl, vars) {
        let ok = true;
        String(tpl).replace(VAR_RE, (m, k) => { if (!hasVar(vars, k)) ok = false; return m; });
        return ok;
    }
    const ELIDE_RE = /\b(de|De|que|Que) (?=[AEIOUYÉÈÊÀÂÎÏÔÛ])/g;
    function fill(tpl, vars) {
        const s = String(tpl == null ? '' : tpl).replace(VAR_RE, (m, k) => (hasVar(vars, k) ? String(vars[k]) : m));
        return s.replace(ELIDE_RE, (m, w) => w.slice(0, -1) + '\u2019');
    }
    function capFirst(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

    /* Articles devant un nom d'événement : « l'Open », « la Série », « le Grand Open ». */
    const FEM_WORDS = ['série', 'école', 'ligue', 'soirée', 'coupe', 'finale', 'nuit', 'journée', 'grande'];
    function articles(name) {
        const n = String(name || '').trim();
        if (!n) return null;
        const first = n.split(/\s+/)[0].toLowerCase();
        if (/^[aeiouyéèêàâîïôûh]/i.test(first)) return { the: 'l’' + n, of: 'de l’' + n, at: 'à l’' + n };
        if (FEM_WORDS.indexOf(first) >= 0) return { the: 'la ' + n, of: 'de la ' + n, at: 'à la ' + n };
        return { the: 'le ' + n, of: 'du ' + n, at: 'au ' + n };
    }

    /* =====================================================================
       ÉTAT NARRATIF (création paresseuse, défensive)
       ===================================================================== */
    function story(save) {
        if (!save.story || typeof save.story !== 'object') save.story = {};
        const s = save.story;
        if (!s.flags || typeof s.flags !== 'object') s.flags = {};
        if (!Array.isArray(s.inbox)) s.inbox = [];
        if (!Array.isArray(s.feed)) s.feed = [];
        if (!s.mentor || typeof s.mentor !== 'object') s.mentor = { trust: 50, challenge: null };
        rivalOf(save);
        return s;
    }
    function memo(save) {
        if (!save.story || typeof save.story !== 'object') save.story = {};
        const s = save.story;
        if (!s.memo || typeof s.memo !== 'object') s.memo = {};
        const m = s.memo;
        if (!m.recent || typeof m.recent !== 'object') m.recent = {};
        if (!m.lastText || typeof m.lastText !== 'object') m.lastText = {};
        if (!m.mentorTopics || typeof m.mentorTopics !== 'object') m.mentorTopics = {};
        if (!m.pending || typeof m.pending !== 'object') m.pending = {};
        if (!Array.isArray(m.promises)) m.promises = [];
        if (!m.reported || typeof m.reported !== 'object') m.reported = {};
        if (!m.best || typeof m.best !== 'object') m.best = {};
        if (!m.tones || typeof m.tones !== 'object') m.tones = { humble: 0, neutral: 0, showman: 0 };
        m.tick = num(m.tick, 0);
        m.matchCount = num(m.matchCount, 0);
        m.itvCount = num(m.itvCount, 0);
        return m;
    }
    function rivalOf(save) {
        const s = save.story || (save.story = {});
        const cast = obj(content().cast);
        const rc = obj(cast.rival);
        if (!s.rival || typeof s.rival !== 'object') s.rival = {};
        const r = s.rival;
        if (!r.proId) r.proId = rc.proId || 'karim';
        r.intensity = clamp(num(r.intensity, num(rc.startIntensity, 12)), 0, 100);
        if (!r.status) r.status = 'friend';           // 'friend' | 'active' | 'resolved'
        if (!r.origin) r.origin = rc.origin || 'ex-teammate';
        if (!r.h2h || typeof r.h2h !== 'object') r.h2h = { w: 0, l: 0 };
        r.h2h.w = num(r.h2h.w, 0); r.h2h.l = num(r.h2h.l, 0);
        r.streak = num(r.streak, 0);                  // >0 : victoires de suite du joueur ; <0 : défaites
        if (!Array.isArray(r.memories)) r.memories = [];
        return r;
    }

    function clockOf(save) {
        const c = obj(save && save.clock);
        const season = num(c.season, 0), week = num(c.week, 0);
        const m = save && save.story && save.story.memo;
        const idx = m && typeof m.weekCount === 'number' ? m.weekCount : season * 100 + week;
        return { season, week, act: num(c.act, 0), phase: c.phase || c.block || '', block: c.block || c.phase || '', idx };
    }
    function tierOf(save) { return String(obj(obj(save.player).status).tier || 'amateur'); }
    function phaseOf(save) {
        const c = clockOf(save);
        const t = tierOf(save);
        const ph = String(c.phase).toLowerCase();
        if (t === 'pro') return 'pro';
        if (t === 'challenge' || ph.indexOf('challenge') >= 0) return 'challenge';
        if (c.act === 0 || ph.indexOf('prolog') >= 0) return 'prologue';
        if (c.act === 2 || ph.indexOf('school') >= 0 || ph.indexOf('ecole') >= 0 || t === 'school') return 'school';
        if (c.act >= 3) return 'pro';
        return 'route';
    }

    /* ---------- Personnes ---------- */
    function contentPro(id) {
        const list = arr(content().pros);
        return list.find((p) => p.id === id) || null;
    }
    function findPro(save, id) {
        if (!id) return null;
        const world = arr(obj(save.world).pros);
        const w = world.find((p) => p && (p.id === id || p.id === 'pro_' + id || ('pro_' + p.id) === id));
        const c = contentPro(id) || contentPro(String(id).replace(/^pro_/, ''));
        if (w && c) return Object.assign({}, c, w);
        return w || c || null;
    }
    function fullName(p) {
        if (!p) return null;
        if (p.firstName || p.lastName) return ((p.firstName || '') + ' ' + (p.lastName || '')).trim();
        return p.name || null;
    }
    function roleId(role) {
        const cast = obj(content().cast);
        return obj(cast[role]).proId || null;
    }
    function rivalName(save) {
        const p = findPro(save, rivalOf(save).proId);
        return (p && p.firstName) || 'Karim';
    }
    function rivalFull(save) {
        return fullName(findPro(save, rivalOf(save).proId)) || 'Karim Haddad';
    }
    function barInfo() {
        const b = obj(obj(content().cast).barOwner);
        return { owner: b.firstName || 'Nadia', name: b.barName || 'Au Zinc', short: b.barShort || 'le Zinc' };
    }

    /* Variables communes à tous les gabarits. */
    /* Le vrai n°1 (OoM) si le classement existe, sinon le n°1 du casting. */
    function currentN1(save) {
        const r = oomRanks(save);
        const lead = r.order.filter((id) => id !== 'player')[0];
        return r.order.length >= 10 && lead ? lead : roleId('number1');
    }
    function inWorld(save, id) {
        const world = arr(obj(save.world).pros);
        if (!world.length) return true;
        return world.some((p) => p && (p.id === id || p.id === 'pro_' + id));
    }
    function baseVars(save) {
        const p = obj(save.player);
        const c = clockOf(save);
        const country = (content().getCountry && content().getCountry(p.country)) || null;
        const bar = barInfo();
        const fee = num(obj(data().economy).schoolFee, 450);
        const n1 = findPro(save, currentN1(save));
        const legend = findPro(save, roleId('legend'));
        const prodigy = findPro(save, roleId('prodigy'));
        const champ = findPro(save, roleId('champion'));
        const v = {
            first: p.firstName || 'toi',
            last: p.lastName || '',
            full: ((p.firstName || '') + ' ' + (p.lastName || '')).trim() || p.firstName || null,
            nick: p.nickname || null,
            country: country ? country.name : null,
            home: country ? country.homeCity : null,
            bar: bar.name, barShort: bar.short, owner: bar.owner,
            fee: fmtMoney(fee), feeN: fee,
            money: fmtMoney(p.money),
            season: c.season, week: c.week,
            rival: rivalName(save), rivalFull: rivalFull(save),
            n1: fullName(n1), n1Last: n1 && n1.lastName, n1Nick: n1 && n1.nickname,
            legend: fullName(legend), legendLast: legend && legend.lastName,
            prodigy: fullName(prodigy), prodigyLast: prodigy && prodigy.lastName, prodigyNick: prodigy && prodigy.nickname,
            champ: fullName(champ), champLast: champ && champ.lastName,
            mentor: 'le Prof'
        };
        if (!v.full) v.full = v.first;
        v.nickOrFirst = v.nick ? '« ' + v.nick + ' »' : v.first;
        return v;
    }

    /* ---------- Choix de texte sans répétition ---------- */
    function pickText(save, channel, key, variants, vars) {
        const m = memo(save);
        const recent = Array.isArray(m.recent[channel]) ? m.recent[channel] : (m.recent[channel] = []);
        const list = arr(variants).map((t, i) => ({ t, k: key + '#' + i })).filter((o) => canFill(o.t, vars));
        if (!list.length) return null;
        let pool = list.filter((o) => recent.indexOf(o.k) < 0);
        if (!pool.length) {
            /* toutes déjà vues : on reprend la plus ancienne */
            pool = list.slice().sort((a, b) => recent.lastIndexOf(a.k) - recent.lastIndexOf(b.k)).slice(0, 1);
        }
        let o = pool[Math.floor(rng(save) * pool.length)];
        let text = fill(o.t, vars);
        if (text === m.lastText[channel] && list.length > 1) {
            const alt = list.filter((x) => fill(x.t, vars) !== text);
            if (alt.length) { o = alt[Math.floor(rng(save) * alt.length)]; text = fill(o.t, vars); }
        }
        recent.push(o.k);
        while (recent.length > RECENT_MAX) recent.shift();
        m.lastText[channel] = text;
        return text;
    }
    /* Choisit un groupe (clé) parmi plusieurs, en évitant les groupes récents. */
    function pickKey(save, channel, keys) {
        const m = memo(save);
        const recent = Array.isArray(m.recent[channel]) ? m.recent[channel] : (m.recent[channel] = []);
        const fresh = keys.filter((k) => recent.indexOf(k) < 0);
        const pool = fresh.length ? fresh : keys.slice().sort((a, b) => recent.lastIndexOf(a) - recent.lastIndexOf(b)).slice(0, 1);
        const k = pool[Math.floor(rng(save) * pool.length)];
        recent.push(k);
        while (recent.length > 8) recent.shift();
        return k;
    }

    /* ---------- Boîte de réception / fil ---------- */
    function pushMessage(save, from, title, body) {
        if (!body) return null;
        const s = story(save);
        const m = memo(save);
        const c = clockOf(save);
        const last = s.inbox[s.inbox.length - 1];
        if (last && last.body === body) return null;
        const msg = { id: 'msg_' + c.season + '_' + c.week + '_' + (m.tick + 1) + '_' + s.inbox.length, from, title: title || '', body, week: c.week, season: c.season, read: false };
        m.tick++;
        s.inbox.push(msg);
        if (s.inbox.length > INBOX_MAX) {
            const i = s.inbox.findIndex((x) => x.read);
            s.inbox.splice(i >= 0 ? i : 0, 1);
        }
        return msg;
    }
    /* N'ajoute pas un fait déjà présent dans les dernières lignes (le moteur en publie aussi). */
    function feedHas(save, words) {
        const w = arr(words).filter(Boolean).map((x) => String(x).toLowerCase());
        if (!w.length) return false;
        return arr(obj(save.story).feed).slice(-8).some((f) => {
            const tx = String(f && f.text || '').toLowerCase();
            return w.every((x) => tx.indexOf(x) >= 0);
        });
    }
    function pushFeed(save, text, kind, dedupeWords) {
        if (!text) return false;
        if (dedupeWords && feedHas(save, dedupeWords)) return false;
        const s = story(save);
        const c = clockOf(save);
        const last = s.feed[s.feed.length - 1];
        if (last && last.text === text) return false;
        s.feed.push({ season: c.season, week: c.week, text, kind: kind || 'world' });
        if (s.feed.length > FEED_MAX) s.feed.splice(0, s.feed.length - FEED_MAX);
        return true;
    }

    /* =====================================================================
       STATISTIQUES RÉELLES (history.matches)
       ===================================================================== */
    function matchesOf(save) { return arr(obj(save.history).matches).filter((r) => r && typeof r === 'object'); }
    function recDbl(r) {
        const d = obj(r.dbl && typeof r.dbl === 'object' ? r.dbl : obj(r.stats).dbl);
        return { hit: num(d.hit, 0), thrown: num(d.thrown, 0), pressureHit: num(d.pressureHit, 0) };
    }
    function recMD(r) { const d = obj(obj(r.stats).matchDarts); return { hit: num(d.hit, 0), thrown: num(d.thrown, 0) }; }
    function recAvg(r) { return num(r.avg, num(obj(r.stats).avg, null)); }
    function recHC(r) { return num(r.highestCheckout, num(obj(r.stats).highestCheckout, 0)); }
    function rec180(r) { return num(r.s180, num(obj(r.stats).s180, 0)); }

    function statsOf(list) {
        const st = { n: list.length, wins: 0, avg: null, dblHit: 0, dblThrown: 0, dblPct: null, mdHit: 0, mdThrown: 0,
            s180: 0, hc: 0, f9: null, bad: 0, releases: 0, losingStreak: 0, winningStreak: 0 };
        let aSum = 0, aN = 0, fSum = 0, fN = 0;
        list.forEach((r) => {
            if (r.won) st.wins++;
            const a = recAvg(r); if (a != null) { aSum += a; aN++; }
            const d = recDbl(r); st.dblHit += d.hit; st.dblThrown += d.thrown;
            const md = recMD(r); st.mdHit += md.hit; st.mdThrown += md.thrown;
            st.s180 += rec180(r);
            st.hc = Math.max(st.hc, recHC(r));
            const f9 = num(obj(r.stats).first9avg, null); if (f9 != null) { fSum += f9; fN++; }
            const rel = obj(obj(r.stats).releases);
            st.bad += num(rel.bad, 0);
            st.releases += num(rel.perfect, 0) + num(rel.good, 0) + num(rel.ok, 0) + num(rel.bad, 0);
        });
        if (aN) st.avg = aSum / aN;
        if (fN) st.f9 = fSum / fN;
        if (st.dblThrown > 0) st.dblPct = Math.round(100 * st.dblHit / st.dblThrown);
        for (let i = list.length - 1; i >= 0; i--) { if (list[i].won) break; st.losingStreak++; }
        for (let i = list.length - 1; i >= 0; i--) { if (!list[i].won) break; st.winningStreak++; }
        return st;
    }

    /* =====================================================================
       LE MENTOR — « Le Prof » commente tes vraies stats, sans radoter
       ===================================================================== */
    const MENTOR_TOPICS = [
        { id: 'dbl-low', cool: 4, prio: 7,
          when: (st) => st.dblThrown >= 10 && st.dblPct < 30,
          title: ['Tes doubles', 'Le carnet du Prof'],
          obs: ['{dblPct} % aux doubles sur tes {nMatches}. {dblHit} sur {dblThrown}. Je l’ai écrit deux fois pour être sûr.',
                'J’ai fait le compte de tes {nMatches} : {dblHit} doubles rentrés sur {dblThrown} tentés. {dblPct} %. Tu laisses des legs entiers sur la table.',
                '{dblPct} % aux doubles, {first}. À ce niveau, ça ne passe pas.'],
          again: ['Je me répète, et je déteste me répéter : {dblPct} % aux doubles sur tes {nMatches}. C’est toujours le même chantier.',
                  'Les doubles, encore. {dblHit} sur {dblThrown}. J’ai une page entière de mon carnet qui ne parle que de ça.',
                  'Tu sais ce que je vais te dire. Je vais te le dire quand même : {dblPct} %.'],
          dir: ['Cette semaine, tu prends le D16 et tu ne le lâches plus. Cent fléchettes par jour, pas une de moins.',
                'Arrête de changer de double quand tu rates. Choisis-en un, apprends-le par cœur.',
                'Entraîne les Doubles. Pas les 180 : les doubles. Les 180, c’est pour la photo.'] },
        { id: 'dbl-good', cool: 6, prio: 4,
          when: (st) => st.dblThrown >= 10 && st.dblPct >= 40,
          title: ['Bon signe', 'Le carnet du Prof'],
          obs: ['{dblPct} % aux doubles sur tes {nMatches}. Je n’ai pas grand-chose à corriger, et ça m’agace un peu.',
                '{dblHit} doubles sur {dblThrown}. Tu finis comme quelqu’un qui a déjà joué des finales.'],
          dir: ['Maintenant, il faut arriver plus souvent sur un finish. Travaille ton scoring.',
                'Ne change rien sur les doubles. Le reste, on en reparle.'] },
        { id: 'dbl-progress', cool: 5, prio: 6,
          when: (st, save, m) => st.dblThrown >= 10 && num(m.lastDblPct, null) != null && st.dblPct - m.lastDblPct >= 6,
          title: ['Progrès', 'Tu vois ?'],
          obs: ['Tu passes de {prevDblPct} % à {dblPct} % aux doubles. Je ne dis pas que je te l’avais dit. Mais je te l’avais dit.',
                'De {prevDblPct} à {dblPct} % aux doubles en quelques semaines. Les heures au garage paient.'],
          dir: ['Garde la même routine. On ne touche pas à ce qui marche.', 'Ne te relâche pas, c’est maintenant que ça se joue.'] },
        { id: 'avg-up', cool: 5, prio: 5,
          when: (st, save, m) => st.avg != null && num(m.lastAvg, null) != null && st.avg - m.lastAvg >= 4,
          title: ['Ta moyenne', 'Ça monte'],
          obs: ['{avg} de moyenne sur tes {nMatches}, contre {prevAvg} avant. Ton bras a compris quelque chose.',
                'Ta moyenne grimpe : {prevAvg}, puis {avg}. Je commence à acheter des pages en plus pour mon carnet.'],
          dir: ['Méfie-toi : quand la moyenne monte, on oublie les doubles. Pas toi.', 'Continue de jouer tes matchs en entier quand c’est possible : ta moyenne réelle te suit partout.'] },
        { id: 'avg-down', cool: 5, prio: 6,
          when: (st, save, m) => st.avg != null && num(m.lastAvg, null) != null && m.lastAvg - st.avg >= 4,
          title: ['Ta moyenne', 'Petit coup de mou'],
          obs: ['{avg} de moyenne sur tes {nMatches}. Il y a peu, tu tournais à {prevAvg}. Quelque chose a changé.',
                'De {prevAvg} à {avg}. Ce n’est pas la cible qui a bougé, {first}.'],
          again: ['La moyenne baisse encore : {avg}. Ce n’est plus un accident, c’est une tendance.', '{avg} de moyenne. Je préférerais te parler d’autre chose, crois-moi.'],
          dir: ['Repose-toi si la fatigue s’installe. Sinon, retourne au T20 et compte tes volées.', 'Une semaine d’entraînement Scoring, et on en reparle.'] },
        { id: 'md-missed', cool: 6, prio: 8,
          when: (st) => st.mdThrown - st.mdHit >= 4,
          title: ['Les match darts', 'Le moment de vérité'],
          obs: ['{mdMissed} match darts ratés sur tes {nMatches}. Le match est fini, {first}, mais toi tu ne le sais pas encore.',
                'Tu as eu {mdThrown} fléchettes pour gagner tes derniers matchs. Tu en as converti {mdHit}. On va parler de ta tête.',
                'Sur tes {nMatches}, {mdMissed} match darts à côté. Le bras va bien. C’est le reste qui tremble.'],
          again: ['Encore {mdMissed} match darts à côté sur tes {nMatches}. On en a déjà parlé. On va en reparler tant qu’il le faudra.',
                  'Les match darts, toujours. {mdHit} sur {mdThrown}. Je ne t’en veux pas : je t’en parlerai jusqu’à ce que ça change.',
                  'Je ne vais pas te refaire le discours sur les match darts. Tu le connais. Les chiffres aussi : {mdMissed} ratés.'],
          dir: ['Quand tu as un match dart, respire, regarde le double, et lance comme au premier leg.',
                'Travaille le Sang-froid : finish sous pression, chrono, public imaginaire. Je ferai le public.'] },
        { id: 'f9-fade', cool: 6, prio: 5,
          when: (st) => st.f9 != null && st.avg != null && st.f9 - st.avg >= 9,
          title: ['Tes départs', 'Le carnet du Prof'],
          obs: ['{f9} sur tes neuf premières fléchettes, {avg} sur le match. Tu démarres comme un pro et tu finis comme au comptoir.',
                'Neuf premières fléchettes à {f9} de moyenne. Ensuite ? {avg}. Tu t’endors en route.'],
          again: ['Toujours le même scénario : {f9} au départ, {avg} à l’arrivée. Tes fins de match me coûtent des cheveux.'],
          dir: ['L’Endurance, ça se travaille aussi : joue des matchs longs, même à l’entraînement.', 'Ton problème n’est pas le bras. C’est la concentration après le 4e leg.'] },
        { id: 'release-bad', cool: 6, prio: 5,
          when: (st) => st.releases >= 40 && st.bad / st.releases >= 0.25,
          title: ['Ton lâcher', 'Le rythme'],
          obs: ['Un lâcher sur quatre est raté sur tes derniers matchs. Ton bras est pressé, ta main ne suit pas.',
                'Trop de lâchers ratés ces derniers temps. Tu tires avant d’avoir fini ton geste.'],
          again: ['Ton lâcher, encore. Tu tires toujours trop tôt. Je te le redis parce que ça ne change pas.'],
          dir: ['Entraîne le Rythme. Même geste, même tempo, cent fois.', 'Ralentis. Personne ne t’a jamais donné de point pour avoir lancé vite.'] },
        { id: 'tons', cool: 6, prio: 3,
          when: (st) => st.s180 >= 4,
          title: ['Les 180', 'Le spectacle'],
          obs: ['{s180} fois 180 sur tes {nMatches}. Le public aime ça. Moi, j’aime les doubles.',
                '{s180} maximums récemment. Joli. Combien de legs gagnés grâce à eux ? Moins que tu ne crois.'],
          dir: ['Le scoring est là. Maintenant, apprends à finir.', 'Garde ce bras-là et soigne ta fin de leg.'] },
        { id: 'losing', cool: 4, prio: 8,
          when: (st) => st.losingStreak >= 3,
          title: ['Mauvaise passe', 'Tête haute'],
          obs: ['{losingStreak} défaites de suite. Je sais ce que ça fait, j’en ai connu sept un hiver.',
                'Trois défaites, quatre peut-être. Ça arrive à tout le monde, même à {n1Last}.'],
          again: ['Encore une série noire. {losingStreak} défaites. On est déjà passés par là ensemble, on en est sortis.'],
          dir: ['On ne change pas tout. On change une seule chose : cette semaine, ce sont les doubles.', 'Repose-toi un peu. Une tête fatiguée rate plus que le bras.'] },
        { id: 'winning', cool: 5, prio: 4,
          when: (st) => st.winningStreak >= 4,
          title: ['Belle série', 'Attention'],
          obs: ['{winningStreak} victoires d’affilée. Profite, mais ne lis pas les journaux.', '{winningStreak} victoires de suite. Les autres commencent à regarder ta moyenne.'],
          dir: ['Les autres vont t’étudier maintenant. Garde un temps d’avance : travaille ce qui te manque.', 'Reste humble à l’entraînement. Le reste, tu peux le dire aux journalistes.'] },
        { id: 'form-low', cool: 3, prio: 9,
          when: (st, save) => num(obj(save.player).form, 80) <= 40,
          title: ['Repos', 'Ton corps parle'],
          obs: ['Tu as une tête de lendemain de finale, et tu n’en as pas joué. Tu es à bout.', 'Ta Forme est au plus bas. Le bras ne ment pas : tes dernières volées tremblaient.'],
          dir: ['Cette semaine, repos. C’est un ordre, pas un conseil.', 'Saute un entraînement. Dors. Mange. On reprendra après.'] },
        { id: 'conf-low', cool: 4, prio: 7,
          when: (st, save) => num(obj(save.player).confidence, 50) <= 30,
          title: ['Confiance', 'Un mot'],
          obs: ['J’ai observé ton lancer cette semaine. Tu doutes avant même de viser.', 'Tu regardes le tableau des scores plus que la cible. Mauvais signe.'],
          dir: ['Rappelle-toi le jeudi où tu as battu tout le bar. C’était toi, ça. Ça l’est encore.', 'Un bon finish, un seul, et ça repart. Je te connais.'] },
        { id: 'conf-high', cool: 6, prio: 3,
          when: (st, save) => num(obj(save.player).confidence, 50) >= 85,
          title: ['Attention', 'Les pieds sur terre'],
          obs: ['Tu marches dans le hall comme si tu avais déjà gagné le Mondial. Moi aussi, à ton âge. Je l’ai perdu.', 'La confiance, c’est bien. L’arrogance, ça coûte des doubles.'],
          dir: ['Garde la tête froide, et le bras chaud.', 'Joue chaque match comme si c’était le premier tour de l’École.'] },
        { id: 'rival', cool: 6, prio: 5,
          when: (st, save) => rivalOf(save).status === 'active' && rivalOf(save).intensity >= 55,
          title: ['À propos de {rival}', 'Ton rival'],
          obs: ['{rival} parle beaucoup de toi en ce moment. Il te fait de la publicité, remarque.', 'Je vois bien que {rival} t’occupe la tête. Le jour où tu le joues, tu ne joues pas lui : tu joues la cible.'],
          dir: ['Ne réponds pas dans la presse. Réponds au pas de tir.', 'Concentre-toi sur ton jeu. Lui, il se concentre sur toi : c’est son problème.'] },
        { id: 'school-soon', cool: 8, prio: 6,
          when: (st, save) => phaseOf(save) === 'route' && clockOf(save).week >= 5,
          title: ['L’École approche', 'Préparation'],
          obs: ['L’École arrive vite. Là-bas, personne ne te laissera trois fléchettes de plus sur un double.', 'Dans quelques semaines, tu seras dans un hall de soixante-quatre cibles. Le silence, c’est ça le plus dur.'],
          dir: ['Garde de l’argent pour l’inscription et de l’énergie pour les quatre journées.', 'Joue les opens à fond, mais arrive frais. L’École, c’est quatre jours d’affilée.'] },
        { id: 'idle', cool: 3, prio: 1,
          when: () => true,
          title: ['Le carnet du Prof', 'Un mot du Prof', 'Pensée du jour'],
          obs: ['« Le double, c’est la seule partie de la cible qui ne pardonne pas. Le reste, c’est de la décoration. »',
                'Il y a trente ans, j’ai perdu une demi-finale de Mondial sur un D8. Je pense encore à ce D8.',
                'On ne devient pas bon en gagnant. On devient bon en comprenant pourquoi on a perdu.',
                'Les grands joueurs ne sont pas ceux qui lancent le mieux. Ce sont ceux qui lancent pareil à 4-4 qu’à 0-0.',
                'Personne ne se souvient de ta moyenne au 2e tour. Tout le monde se souvient d’un match dart raté en finale.',
                'J’ai regardé {n1Last} à la télé. Il ne fait rien de spectaculaire. Il fait juste tout, tout le temps.'],
          dir: ['Choisis une compétence cette semaine, et tiens-t’y.', 'Viens au Zinc jeudi, j’ai un exercice pour toi.', 'Écris tes doubles dans un carnet. Tu verras ce que tu ne vois pas.',
                'Et dors. Les champions dorment.'] }
    ];

    function mentorMessage(save) {
        const m = memo(save);
        const c = clockOf(save);
        const all = matchesOf(save);
        const recent = all.slice(-3);
        const st = statsOf(recent);
        const wide = statsOf(all.slice(-6));
        const vars = Object.assign(baseVars(save), {
            nMatches: st.n >= 2 ? plural(st.n, 'dernier match', 'derniers matchs') : null,
            dblPct: st.dblPct, dblHit: st.dblHit, dblThrown: st.dblThrown,
            prevDblPct: m.lastDblPct, avg: st.avg != null ? fmt1(st.avg) : null, prevAvg: m.lastAvg != null ? fmt1(m.lastAvg) : null,
            mdMissed: st.mdThrown - st.mdHit, mdThrown: st.mdThrown, mdHit: st.mdHit, s180: st.s180,
            f9: st.f9 != null ? fmt1(st.f9) : null, losingStreak: wide.losingStreak, winningStreak: wide.winningStreak
        });
        if (!m.topicCount || typeof m.topicCount !== 'object') m.topicCount = {};
        const candidates = MENTOR_TOPICS.filter((t) => {
            const last = m.mentorTopics[t.id];
            const said = num(m.topicCount[t.id], 0);
            if (last != null && c.idx - last < t.cool + 2 * Math.min(4, said)) return false;
            const needStats = t.id !== 'idle' && t.id !== 'form-low' && t.id !== 'conf-low' && t.id !== 'conf-high' && t.id !== 'rival' && t.id !== 'school-soon';
            if (needStats && st.n < 2) return false;
            const s = (t.id === 'losing' || t.id === 'winning') ? wide : st;
            try { return !!t.when(s, save, m); } catch (e) { return false; }
        }).sort((a, b) => b.prio - a.prio);
        let topic = null, obs = null;
        for (let i = 0; i < candidates.length && !obs; i++) {
            topic = candidates[i];
            const said = num(m.topicCount[topic.id], 0);
            if (said >= 1 && topic.again) obs = pickText(save, 'mentor', 'mentor.' + topic.id + '.a', topic.again, vars);
            if (!obs) obs = pickText(save, 'mentor', 'mentor.' + topic.id + '.o', topic.obs, vars);
        }
        if (!obs) return null;
        const dir = pickText(save, 'mentor-dir', 'mentor.' + topic.id + '.d', topic.dir, vars);
        const title = pickText(save, 'mentor-title', 'mentor.' + topic.id + '.t', topic.title, vars) || 'Le Prof';
        m.mentorTopics[topic.id] = c.idx;
        m.topicCount[topic.id] = num(m.topicCount[topic.id], 0) + 1;
        if (st.n >= 2) {
            if (st.dblThrown >= 10) m.lastDblPct = st.dblPct;
            if (st.avg != null) m.lastAvg = Math.round(st.avg * 10) / 10;
        }
        m.lastMentorIdx = c.idx;
        return pushMessage(save, 'mentor', title, obs + (dir ? '\n\n' + dir : ''));
    }

    /* ---------- Défis du mentor (basés sur les vraies stats) ---------- */
    function challengeMetric(stat, st) {
        if (stat === 'dblPct') return st.dblPct;
        if (stat === 'avg') return st.avg != null ? Math.round(st.avg * 10) / 10 : null;
        if (stat === 's180') return st.s180;
        return null;
    }
    function maybeSetChallenge(save) {
        const s = story(save);
        const c = clockOf(save);
        const ph = phaseOf(save);
        if (s.mentor.challenge || ph === 'prologue' || ph === 'school') return null;
        const m = memo(save);
        if (m.lastChallengeIdx != null && c.idx - m.lastChallengeIdx < 6) return null;
        const st = statsOf(matchesOf(save).slice(-4));
        if (st.n < 3) return null;
        const options = [];
        if (st.dblThrown >= 12) options.push({ stat: 'dblPct', target: Math.max(22, Math.min(55, st.dblPct + 5)), label: '{target} % aux doubles', base: st.dblPct });
        if (st.avg != null) options.push({ stat: 'avg', target: Math.round(st.avg + 3), label: '{target} de moyenne', base: Math.round(st.avg) });
        options.push({ stat: 's180', target: Math.max(3, st.s180 + 1), label: '{target} fois 180', base: st.s180 });
        const weakDbl = st.dblThrown >= 12 && st.dblPct < 35;
        const choice = weakDbl ? options[0] : options[Math.floor(rng(save) * options.length)];
        const ch = { stat: choice.stat, target: choice.target, base: choice.base, from: c.idx, deadline: c.idx + 4, fromMatch: m.matchCount,
            label: fill(choice.label, { target: choice.target }) };
        s.mentor.challenge = ch;
        m.lastChallengeIdx = c.idx;
        const vars = Object.assign(baseVars(save), { goal: ch.label, base: choice.stat === 'dblPct' ? choice.base + ' %' : String(choice.base) });
        const body = pickText(save, 'mentor-ch', 'mentor.ch.set', [
            'Un défi, {first}. Sur tes matchs des quatre prochaines semaines, je veux {goal}. Tu es à {base} en ce moment. Ce n’est pas impossible. C’est juste difficile.',
            'J’ai noté un objectif dans mon carnet : {goal} sur les quatre prochaines semaines. Si tu y arrives, je te paie un café. Un vrai.',
            'Nouveau défi : {goal} d’ici un mois. Pas pour moi. Pour toi.'
        ], vars);
        return pushMessage(save, 'mentor', 'Défi du Prof', body);
    }
    function checkChallenge(save) {
        const s = story(save);
        const ch = s.mentor.challenge;
        if (!ch) return null;
        const c = clockOf(save);
        const nSince = Math.max(0, memo(save).matchCount - num(ch.fromMatch, memo(save).matchCount));
        const since = nSince > 0 ? matchesOf(save).slice(-nSince) : [];
        const st = statsOf(since);
        const val = challengeMetric(ch.stat, st);
        const enough = st.n >= 2 && (ch.stat !== 'dblPct' || st.dblThrown >= 12);
        const done = enough && val != null && val >= ch.target;
        const late = c.idx > ch.deadline;
        if (!done && !late) return null;
        const p = obj(save.player);
        const vars = Object.assign(baseVars(save), { goal: ch.label, val: ch.stat === 'dblPct' ? val + ' %' : (val != null ? String(val) : null) });
        s.mentor.challenge = null;
        if (done) {
            p.confidence = clamp(num(p.confidence, 50) + 4, 0, 100);
            s.mentor.trust = clamp(num(s.mentor.trust, 50) + 6, 0, 100);
            s.flags.mentorChallengesWon = num(s.flags.mentorChallengesWon, 0) + 1;
            return pushMessage(save, 'mentor', 'Défi réussi', pickText(save, 'mentor-ch', 'mentor.ch.ok', [
                'Défi réussi : {goal}, tu es à {val}. J’ai barré la ligne dans mon carnet. C’est rare que je barre des lignes.',
                '{val}. L’objectif était {goal}. Tu vois que tu m’écoutes, parfois.',
                'Objectif atteint. Je ne vais pas te faire de compliment, tu vas prendre la grosse tête. Mais c’est bien.'
            ], vars));
        }
        s.mentor.trust = clamp(num(s.mentor.trust, 50) - 2, 0, 100);
        return pushMessage(save, 'mentor', 'Défi manqué', pickText(save, 'mentor-ch', 'mentor.ch.ko', [
            'Le délai est passé. {goal}, tu n’y es pas : {val}. Ce n’est pas grave. Ce qui serait grave, c’est de ne pas savoir pourquoi.',
            'Défi raté. Je ne suis pas fâché. Je note, c’est tout. Tu sais que je note tout.',
            'Pas cette fois pour l’objectif. On recommencera, avec un chiffre un peu moins ambitieux. Ou pas.'
        ], vars) || 'Défi raté. On recommencera.');
    }

    /* =====================================================================
       LE RIVAL — Karim, ex-coéquipier du bar
       ===================================================================== */
    function memText(m) {
        /* courtes descriptions de lieu pour les gabarits */
        if (m.city) return 'à ' + m.city;
        const a = articles(m.event);
        return a ? a.at : null;
    }
    function memVars(save, mem) {
        const v = baseVars(save);
        const a = articles(mem.event);
        return Object.assign(v, {
            at: memText(mem), city: mem.city || null, event: mem.event || null, theEvent: a ? a.the : null, atEvent: a ? a.at : null,
            count: mem.count || null, mdText: mem.count ? plural(mem.count, 'match dart', 'match darts') : null,
            score: mem.score || null, value: mem.value || null, oppName: mem.oppName || null, quote: mem.quote || null,
            round: mem.round ? String(mem.round).toLowerCase() : null
        });
    }
    const RIVAL_MEMORY_QUOTES = {
        'match-darts-missed': [
            '{at}, tu as laissé passer {mdText}. Avec moi, tu n’en auras pas autant.',
            'Tu te souviens de tes {mdText} ratés {at} ? Moi oui. J’ai même la vidéo.',
            '{mdText} ratés {at}... Au Zinc, on t’aurait fait payer une tournée par fléchette.'
        ],
        'final-lost': [
            'La finale {ofEvent}, tu t’en souviens ? Moi oui. Il te manque toujours le dernier pas.',
            'Une finale perdue {at}, et voilà que tu te prends pour un cador. Les finalistes, on les oublie.'
        ],
        'rival-win': [
            '{score} {at}. Je peux te le refaire quand tu veux.',
            'La dernière fois, {at}, c’était {score} pour moi. Rien n’a changé depuis.',
            'Tu te rappelles {at} ? Moi, je me le rappelle tous les matins.'
        ],
        'rival-loss': [
            '{at}, c’était un accident. Ce soir, on remet les compteurs à zéro.',
            'Tu m’as eu {at}, {score}. Profite, c’était la dernière fois.',
            'Le {score} {at}, je l’ai encore en travers. Ce soir je le recrache.'
        ],
        'big-checkout': [
            'Ton {value} {at}, tout le monde en parle au Zinc. Moi je dis : coup de chance.',
            'Un {value} {at} et tu crois que c’est gagné ? Il en faudra d’autres.'
        ],
        'title': [
            'Un titre {at} et ça y est, tu signes des autographes ?',
            'Bravo pour {theEvent}, sincèrement. Bon, maintenant, rends la grosse tête au vestiaire.'
        ],
        'whitewash-loss': [
            '{score} contre {oppName} {at}... Même Gérard aurait pris un leg.',
            'Un {score} {at}. J’ai coupé la télé du Zinc par pitié.'
        ],
        'interview': [
            '« {quote} » : c’est toi qui as dit ça ? On va voir sur la cible.',
            'J’ai lu ton interview. « {quote} ». Tu as encadré la phrase, j’espère ? Parce que ce soir, elle va vieillir vite.'
        ],
        'card-won': [
            'Toi avec une carte, et moi toujours au Zinc le jeudi. Profite, ça ne durera pas.',
            'La carte, c’était ma place. Tu le sais, je le sais.'
        ],
        'upset-loss': [
            'Perdre contre {oppName} {at}... Moi, je ne perds pas contre ce genre de joueur.',
            '{oppName} t’a sorti du tableau {at}. Je dis ça, je dis rien.'
        ]
    };
    const RIVAL_BAND_QUOTES = {
        friend: [
            'Que le meilleur gagne. Et ce sera moi, évidemment.',
            'On se connaît trop pour se faire des politesses. Je vais te faire mal, gentiment.',
            'Le perdant paie la tournée au Zinc. Tu peux déjà préparer ton porte-monnaie.',
            'Comme au bon vieux temps, sauf que cette fois, je compte les points pour de vrai.'
        ],
        tense: [
            'Tout le monde te trouve formidable. Ce soir, je vais leur montrer qui avait le talent au Zinc.',
            'Je ne t’ai rien demandé. Je veux juste gagner ce match-là.',
            'On était coéquipiers. Maintenant, on est sur la même cible. Ça change tout.',
            'Tu as changé depuis que tu passes à la télé. Moi, pas.'
        ],
        hostile: [
            'Je ne te serre pas la main avant. Après, on verra qui a envie de serrer quoi.',
            'Ce match, je l’ai joué cent fois dans ma tête. Tu perds à chaque fois.',
            'Tu n’as plus d’amis au Zinc, {first}. Tu as des spectateurs.',
            'Tu parles beaucoup aux journalistes. Ce soir, la cible va te répondre.'
        ],
        resolved: [
            'On a assez réglé nos comptes. Ce soir, c’est juste du beau jeu.',
            'Tu as gagné mon respect. Pas ce match. Juste mon respect.',
            'Allez, comme au Zinc. Le meilleur gagne, et l’autre paie la tournée.'
        ]
    };
    function rivalBand(r) {
        if (r.status === 'resolved') return 'resolved';
        if (r.intensity >= 65) return 'hostile';
        if (r.intensity >= 32 || r.status === 'active') return 'tense';
        return 'friend';
    }
    function addMemory(save, mem) {
        const r = rivalOf(save);
        const c = clockOf(save);
        const m = memo(save);
        mem.id = 'mem' + (num(m.memSeq, 0) + 1);
        m.memSeq = num(m.memSeq, 0) + 1;
        if (mem.season == null) mem.season = c.season;
        if (mem.week == null) mem.week = c.week;
        r.memories.push(mem);
        if (r.memories.length > MEMORY_MAX) {
            /* on garde les souvenirs de face-à-face plus longtemps */
            const i = r.memories.findIndex((x) => x.type !== 'rival-win' && x.type !== 'rival-loss');
            r.memories.splice(i >= 0 ? i : 0, 1);
        }
        return mem;
    }

    /* Réplique stable jusqu'au prochain match (la vue d'événement peut être recalculée souvent). */
    function cached(save, slot, compute) {
        const m = memo(save);
        if (!m.quoteCache || typeof m.quoteCache !== 'object') m.quoteCache = {};
        const key = num(m.weekCount, 0) + '|' + m.matchCount;
        const hit = m.quoteCache[slot];
        if (hit && hit.key === key && hit.text) return hit.text;
        const text = compute();
        m.quoteCache[slot] = { key, text };
        const slots = Object.keys(m.quoteCache);
        if (slots.length > 6) slots.filter((k) => m.quoteCache[k].key !== key).forEach((k) => delete m.quoteCache[k]);
        return text;
    }
    function getRivalQuote(save) {
        if (!save || typeof save !== 'object') return 'Que le meilleur gagne.';
        story(save);
        return cached(save, 'rival', () => rivalQuoteNow(save));
    }
    function rivalQuoteNow(save) {
        const r = rivalOf(save);
        const m = memo(save);
        const band = rivalBand(r);
        const quoted = Array.isArray(m.quotedMem) ? m.quotedMem : (m.quotedMem = []);
        /* 2 fois sur 3, un vrai souvenir (le plus récent pas encore cité) */
        const mems = r.memories.slice().reverse().filter((x) => RIVAL_MEMORY_QUOTES[x.type] && quoted.indexOf(x.id) < 0);
        if (mems.length && (band !== 'resolved') && rng(save) < 0.7) {
            const pickFrom = mems.slice(0, 3);
            for (let i = 0; i < pickFrom.length; i++) {
                const mem = pickFrom[Math.floor(rng(save) * pickFrom.length)];
                const vars = memVars(save, mem);
                const a = articles(mem.event);
                if (a) vars.ofEvent = a.of;
                const t = pickText(save, 'rival-quote', 'rq.' + mem.type, RIVAL_MEMORY_QUOTES[mem.type], vars);
                if (t) {
                    quoted.push(mem.id);
                    while (quoted.length > 8) quoted.shift();
                    return t;
                }
            }
        }
        return pickText(save, 'rival-quote', 'rq.band.' + band, RIVAL_BAND_QUOTES[band], baseVars(save)) || 'Que le meilleur gagne.';
    }

    /* Message hebdomadaire du rival (boîte de réception). */
    const RIVAL_MESSAGES = {
        friend: [
            ['Jeudi ?', 'Tu viens jeudi au Zinc ? Josiane a encore battu Gérard, il boude. On a besoin de toi pour l’ambiance.'],
            ['Entraînement', 'Je me suis acheté de nouvelles fléchettes, 23 grammes. Viens voir, je mets des 140 à la pelle. Bon, à l’entraînement.'],
            ['Pari', 'Je te parie une tournée que je fais une meilleure moyenne que toi ce mois-ci. Tope là ?'],
            ['Nouvelles du bar', 'Nadia a mis ta photo au-dessus de la caisse. Moi j’ai demandé la mienne. Elle a ri. Je ne sais pas comment le prendre.'],
            ['Salut', 'J’ai vu ton dernier match. Pas mal. Enfin, pour toi. Je rigole. Enfin, à moitié.']
        ],
        tense: [
            ['Ça va, la vedette ?', 'Tu ne réponds plus beaucoup au téléphone depuis que tu joues loin. Pas grave. On se croisera sur un tableau.'],
            ['Tu as vu ?', 'Ma moyenne de la semaine : {rivalAvg}. Je dis ça pour info. Juste pour info.'],
            ['Le Zinc', 'Au Zinc, on regarde tes matchs. Moi aussi. Pas pour les mêmes raisons que les autres.'],
            ['Message', 'Tout le monde parle de toi. Un jour, ils parleront de moi. Et ce jour-là, tu seras en face.']
        ],
        hostile: [
            ['—', 'Je ne vais pas faire semblant. J’ai coché toutes tes dates dans mon agenda. Je veux être sur ton chemin.'],
            ['Pour info', 'Les journalistes m’ont demandé ce que je pensais de toi. J’ai dit « pas grand-chose ». C’est passé à la télé.'],
            ['Souvenir', '{memoryLine}'],
            ['À bientôt', 'Profite de ta semaine. La prochaine fois qu’on se croise, je ne te ferai aucun cadeau.']
        ],
        resolved: [
            ['Respect', 'On s’est assez cherchés. Je voulais juste te dire : bien joué, pour de vrai.'],
            ['Jeudi ?', 'Jeudi au Zinc, comme avant ? Sans tableau, sans caméra. Juste pour le plaisir.'],
            ['Un conseil', 'J’ai joué contre {n1Last} la semaine dernière. Il attaque le D16 même quand il a le D20. Je te le dis, c’est cadeau.'],
            ['Nouvelles', 'Nadia m’a engueulé parce que je ne t’appelle jamais. Voilà, je t’appelle. Enfin, je t’écris. C’est pareil.'],
            ['Entraînement ?', 'Je m’entraîne au Zinc mardi. Si tu passes, je te mets une raclée amicale.'],
            ['Bravo', 'Vu ton dernier match. Rien à dire. Enfin si : tu as encore cette manie de souffler avant le double. Je dis ça...']
        ]
    };
    function rivalMessage(save) {
        const r = rivalOf(save);
        const band = rivalBand(r);
        const rp = findPro(save, r.proId);
        const vars = baseVars(save);
        vars.rivalAvg = rp && rp.avg ? fmt1(rp.avg + (rng(save) * 4 - 1)) : null;
        const mems = r.memories.filter((x) => RIVAL_MEMORY_QUOTES[x.type]);
        if (mems.length) {
            const mem = mems[mems.length - 1];
            const mv = memVars(save, mem);
            const a = articles(mem.event); if (a) mv.ofEvent = a.of;
            vars.memoryLine = pickText(save, 'rival-memline', 'rm.' + mem.type, RIVAL_MEMORY_QUOTES[mem.type], mv);
        }
        const list = RIVAL_MESSAGES[band].filter((x) => canFill(x[1], vars));
        if (!list.length) return null;
        const keys = list.map((x, i) => band + i);
        const k = pickKey(save, 'rival-msg', keys);
        const item = list[keys.indexOf(k)];
        const m = memo(save);
        if (m.lastText['rival-msg'] === item[1]) return null;
        m.lastText['rival-msg'] = item[1];
        return pushMessage(save, 'rival', fill(item[0], vars), fill(item[1], vars));
    }

    /* =====================================================================
       LA PATRONNE DU BAR — surtout pendant le prologue et l'acte 1
       ===================================================================== */
    const BAR_CASUAL = [
        ['Nouvelles du Zinc', 'Josiane a fait un 140 jeudi. Elle a demandé qu’on l’écrive au tableau. C’est fait, en rouge.'],
        ['Nouvelles du Zinc', 'Gérard dit qu’il arrête les fléchettes. Il l’a dit en 2009, en 2014 et la semaine dernière.'],
        ['Le Lion Rouge', 'Kevin, du Lion Rouge, est venu jeudi « en ami ». Il a regardé ta moyenne au tableau et il est reparti tout pâle.'],
        ['Soirée quiz', 'Soirée quiz vendredi. Le Prof a gagné, évidemment. Il a même corrigé une question.'],
        ['La cible', 'J’ai changé la cible du fond, l’ancienne avait plus de trous que de bois. Tu viendras l’inaugurer ?'],
        ['Un mot', 'Le Prof ne parle que de toi au comptoir. Enfin, il ne parle pas beaucoup. Mais quand il parle, c’est de toi.'],
        ['{rival}', '{rival} s’entraîne tous les soirs depuis que tu fais des opens. Je ne l’avais jamais vu comme ça.'],
        ['Le tableau', 'Les habitués ont lancé des paris sur ton prochain tournoi. J’ai interdit les paris. Ils parient quand même.']
    ];
    const BAR_PRO = [
        ['Le Zinc te regarde', 'On a regardé ton match sur la petite télé. Gérard a renversé son verre au dernier double. Tout le bar a crié.'],
        ['Fierté', 'Un client m’a demandé si c’était vraiment ici que tu avais commencé. Je lui ai montré la marque au sol, devant la cible.'],
        ['Jeudi', 'L’équipe a gagné jeudi sans toi. Ils ont dédié la victoire au « pro de la maison ». Ça m’a fait rire et pleurer.'],
        ['Petite nouvelle', 'J’ai encadré la page du journal avec ta photo. Elle est un peu floue, mais c’est toi.'],
        ['Pense à nous', 'N’oublie pas de dormir et de manger. Et d’appeler {rival} un de ces jours. Il fait le fier, mais il demande de tes nouvelles.']
    ];
    function barMessage(save, urgentOnly) {
        const s = story(save);
        const ph = phaseOf(save);
        const c = clockOf(save);
        const p = obj(save.player);
        const vars = baseVars(save);
        const fee = vars.feeN;
        const money = num(p.money, 0);
        if (ph === 'route') {
            const missing = fee - money;
            vars.missing = fmtMoney(Math.max(0, missing));
            if (c.week >= 5 && missing > 0 && !s.flags.barLoanOffered) {
                s.flags.barLoanOffered = true;
                return pushMessage(save, 'bar', 'Pour l’École', pickText(save, 'bar', 'bar.loan', [
                    'Il te manque encore {missing} pour l’École, je le vois bien. Si au bout du compte ça ne passe pas, je t’avance l’inscription. Une fois. Tu me rembourseras avec ta première victoire.',
                    'J’ai fait les comptes de la caisse. Si tu n’as pas les {fee} de l’École à temps, je les avance. Une seule fois, et tu ne le dis pas à Gérard.'
                ], vars));
            }
            if (money >= fee && !s.flags.barFeeReady) {
                s.flags.barFeeReady = true;
                return pushMessage(save, 'bar', 'Les {fee}'.replace('{fee}', vars.fee), pickText(save, 'bar', 'bar.ready', [
                    'Ça y est, tu as l’argent de l’École. Ne le dépense pas en ailettes fluo, je te connais.',
                    'Tu as tes {fee}. Range-les loin. Très loin. Et viens fêter ça jeudi, c’est la maison qui offre (un verre, pas deux).'
                ], vars));
            }
            if (!urgentOnly && missing > 0 && rng(save) < 0.5 && (memo(save).lastFundIdx == null || c.idx - memo(save).lastFundIdx >= 3)) {
                memo(save).lastFundIdx = c.idx;
                return pushMessage(save, 'bar', 'La cagnotte', pickText(save, 'bar', 'bar.fund', [
                    'Où en est la cagnotte de l’École ? Il te manque {missing}, si mes calculs sont bons. Le Prof dit qu’ils le sont.',
                    'Les habitués ont mis un bocal sur le comptoir « pour l’École ». Il y a 14 € et un bouton. Il te manque encore {missing}, courage.',
                    'Encore {missing} à trouver pour l’École. Les opens paient peu, mais ils paient. Va les chercher.'
                ], vars));
            }
        }
        if (urgentOnly) return null;
        const pool = (ph === 'pro' || ph === 'challenge') ? BAR_PRO : BAR_CASUAL;
        const list = pool.filter((x) => canFill(x[1], vars));
        const keys = list.map((x, i) => (pool === BAR_PRO ? 'p' : 'c') + i);
        if (!keys.length) return null;
        const k = pickKey(save, 'bar-msg', keys);
        const item = list[keys.indexOf(k)];
        return pushMessage(save, 'bar', fill(item[0], vars), fill(item[1], vars));
    }

    /* =====================================================================
       FIL D'ACTU DU CIRCUIT — titres réels des IA (ledger) + vie du circuit
       ===================================================================== */
    function eventNameOf(save, eventId) {
        if (!eventId) return null;
        const weeks = arr(obj(save.calendar).weeks);
        for (let i = 0; i < weeks.length; i++) {
            const w = weeks[i];
            if (!w || typeof w !== 'object') continue;
            const ids = [w.key, w.eventId, w.id, obj(w.event).id];
            if (ids.indexOf(eventId) >= 0) {
                const name = w.name || w.title || obj(w.event).name;
                if (name) return { name, city: w.city || obj(w.event).city || null };
            }
        }
        /* repli : même nommage que le calendrier du moteur */
        const D = data();
        const ev = obj(D.events), V = obj(D.venues);
        const base = String(eventId).replace(/_\d+$/, '');
        const n = parseInt((String(eventId).match(/_(\d+)$/) || [])[1], 10);
        if (base === 'serie' && n) return { name: 'Série Atlas ' + n, city: arr(V.serie).length ? V.serie[(n - 1) % V.serie.length] : null };
        if (base === 'challenge' && n) return { name: 'Atlas Challenge ' + n, city: arr(V.challenge).length ? V.challenge[(n - 1) % V.challenge.length] : null };
        if (base === 'europa' && n && arr(V.europa).length) { const v = V.europa[(n - 1) % V.europa.length]; return { name: v.name, city: v.city }; }
        const tpl = ev[base];
        if (tpl && tpl.name) return { name: tpl.name + (n ? ' ' + n : ''), city: tpl.city || null };
        return null;
    }
    /* Le moteur stocke le ledger sous forme compacte [playerId, eventId, season, prize, tier]. */
    function ledgerEntries(save) {
        return arr(save.ledger).map((e) => {
            if (Array.isArray(e)) return { playerId: e[0], eventId: e[1], season: e[2], prize: e[3], tier: e[4] };
            return e && typeof e === 'object' ? e : null;
        }).filter(Boolean);
    }
    function ledgerTitles(save) {
        const c = clockOf(save);
        const ledger = ledgerEntries(save);
        const m = memo(save);
        const active = obj(save.activeEvent);
        const activeIds = [active.id, active.eventId, active.key, obj(active.event).id].filter(Boolean);
        const groups = {};
        ledger.forEach((e) => {
            if (!e || e.season !== c.season || !e.eventId) return;
            const k = e.season + '|' + e.eventId;
            (groups[k] || (groups[k] = [])).push(e);
        });
        const out = [];
        Object.keys(groups).forEach((k) => {
            if (m.reported[k]) return;
            const g = groups[k];
            const id = g[0].eventId;
            if (activeIds.indexOf(id) >= 0) return;
            if (g.length < 2) return;
            const sorted = g.slice().sort((a, b) => num(b.prize, 0) - num(a.prize, 0));
            if (num(sorted[0].prize, 0) <= num(sorted[1].prize, 0)) { m.reported[k] = 1; return; }
            out.push({ key: k, eventId: id, winnerId: sorted[0].playerId, runnerId: sorted[1].playerId, prize: sorted[0].prize, week: num(g[0].week, 0) });
        });
        return out.sort((a, b) => b.week - a.week);
    }
    function markAllLedgerReported(save) {
        const m = memo(save);
        ledgerEntries(save).forEach((e) => { if (e.eventId) m.reported[e.season + '|' + e.eventId] = 1; });
    }
    function pruneReported(save) {
        const m = memo(save);
        const c = clockOf(save);
        const keys = Object.keys(m.reported);
        if (keys.length < 400) return;
        keys.forEach((k) => { if (parseInt(k, 10) < c.season - 1) delete m.reported[k]; });
    }
    /* OoM simplifié (2 saisons glissantes) pour citer des faits de classement. */
    function oomRanks(save) {
        const c = clockOf(save);
        const sums = {};
        ledgerEntries(save).forEach((e) => {
            if (!e.playerId) return;
            if (num(e.season, -99) < c.season - 1) return;
            sums[e.playerId] = num(sums[e.playerId], 0) + num(e.prize, 0);
        });
        const order = Object.keys(sums).sort((a, b) => sums[b] - sums[a]);
        return { order, sums };
    }

    const FEED_TITLE_TPL = [
        '{winner} remporte {theEvent} en dominant {runner} en finale.',
        '{theEvent} pour {winner}, vainqueur de {runner} en finale.',
        'Victoire de {winner} {atEvent}. {runnerLast} s’incline en finale.',
        '{winnerLast} s’offre {theEvent} face à {runnerLast}.'
    ];
    const FEED_RIVAL_TPL = [
        '{rivalFull} remporte {theEvent} et le fait savoir sur les réseaux.',
        '{theEvent} pour {rivalFull} ! Au Zinc, on a sorti le champagne... et des questions.'
    ];
    const FEED_GOSSIP = {
        local: [
            'Ligue du jeudi : le Lion Rouge s’impose 5-3 face au Bar des Sports. Fabrice Lenoir conteste encore le dernier leg.',
            'Mélanie Rousset annonce qu’elle tentera l’École Atlas cette année.',
            'Thierry « Le Sanglier » Vasseur promet que sa cinquième École sera la bonne.',
            'Opens régionaux : les inscriptions explosent, certaines salles affichent complet.',
            'Yohann Pradel, le kiné, reprend la compétition après une blessure au poignet.',
            'Au Zinc, Josiane Morel a battu le record du bar au Tour de l’Horloge. Elle a 67 ans.',
            'Rachid Bensaïd publie sa moyenne au centième sur le tableau du Bar des Sports. Personne ne lui a demandé.',
            'Ludo « la Fusée » Carrel enchaîne trois opens en trois week-ends. Sa voiture, moins.'
        ],
        circuit: [
            '{prodigy} refuse une interview : « Je parlerai quand j’aurai le trophée. »',
            '{legend} annonce qu’il jouera « au moins une saison de plus ». La salle des joueurs soupire.',
            'Ignacio Berrocal promet une nouvelle entrée en scène « encore plus rouge ».',
            'Joost Hagedoorn : « Le titre mondial avant 30 ans, c’est toujours d’actualité. »',
            'Charlotte Ashby répond sèchement à un journaliste : « Je suis joueuse. Point. »',
            'Ewan MacTavish travaille avec un préparateur mental depuis l’hiver.',
            'Les commentateurs d’Atlas TV comptent les matchs sans 180 de Rourke cette saison : zéro.',
            'Kobus Venter dément les rumeurs de retraite : « Les rhinocéros ne prennent pas leur retraite. »',
            'Lenny « Disco » Moreau a changé de chorégraphie. Les puristes ne voient pas la différence.',
            'La salle des joueurs se plaint de l’éclairage à la Série. Brandtner, lui, ne remarque rien.',
            'La salle des joueurs réclame des chaises plus confortables. Personne ne les écoute.',
            'Atlas TV annonce une nouvelle caméra au ralenti « pour voir les doubles trembler ».'
        ]
    };
    /* joueurs cités par les ragots : on ne parle pas d'un retraité */
    const GOSSIP_NEEDS = { 'Ignacio Berrocal': 'berrocal', 'Joost Hagedoorn': 'hagedoorn', 'Charlotte Ashby': 'ashby', 'Ewan MacTavish': 'mactavish',
        'Rourke': 'rourke', 'Kobus Venter': 'venter', 'Lenny « Disco » Moreau': 'moreau', 'Brandtner': 'brandtner',
        'Mélanie Rousset': 'rousset', 'Thierry « Le Sanglier » Vasseur': 'vasseur', 'Yohann Pradel': 'pradel', 'Josiane Morel': 'josiane',
        'Rachid Bensaïd': 'bensaid', 'Ludo « la Fusée » Carrel': 'carrel', 'Fabrice Lenoir': 'lenoir' };

    function circuitFeed(save, max) {
        const ph = phaseOf(save);
        let added = 0;
        const c = clockOf(save);
        const m = memo(save);
        /* 1) titres réels tirés du ledger */
        const titles = ledgerTitles(save);
        titles.forEach((t) => {
            m.reported[t.key] = 1;
            if (added >= max) return;
            if (t.winnerId === 'player') return;
            const w = findPro(save, t.winnerId);
            const ru = t.runnerId === 'player' ? null : findPro(save, t.runnerId);
            const info = eventNameOf(save, t.eventId);
            const a = info ? articles(info.name) : null;
            if (!w || !a) return;
            const vars = Object.assign(baseVars(save), {
                winner: fullName(w), winnerLast: w.lastName, runner: ru ? fullName(ru) : (t.runnerId === 'player' ? baseVars(save).full : null),
                runnerLast: ru ? ru.lastName : null, theEvent: a.the, atEvent: a.at
            });
            const isRival = t.winnerId === rivalOf(save).proId;
            if (feedHas(save, [w.lastName, info.name])) return;   // déjà annoncé par le moteur
            const text = isRival
                ? pickText(save, 'feed', 'feed.rivaltitle', FEED_RIVAL_TPL, vars)
                : pickText(save, 'feed', 'feed.title', FEED_TITLE_TPL, vars);
            if (text && pushFeed(save, capFirst(text), isRival ? 'rival' : 'world')) added++;
            if (isRival && text) {
                const r = rivalOf(save);
                r.intensity = clamp(r.intensity + 3, 0, 100);
            }
        });
        if (added >= max) return added;

        /* 2) le rival change de statut (carte, Challenge) */
        const rp = findPro(save, rivalOf(save).proId);
        const RANKT = { bar: 0, amateur: 1, school: 1, challenge: 2, pro: 3 };
        if (rp && rp.tier && m.rivalTier && rp.tier !== m.rivalTier && (rp.tier === 'pro' || rp.tier === 'challenge')) {
            const vars = baseVars(save);
            const up = num(RANKT[rp.tier], 0) > num(RANKT[m.rivalTier], 0);
            const tpl = rp.tier === 'pro' ? ['{rivalFull} décroche sa carte Atlas. Le Zinc compte désormais deux pros.', 'Carte pro pour {rivalFull} ! « Je l’avais dit », lâche-t-il.']
                : up ? ['{rivalFull} s’engage sur le circuit Challenge.', '{rivalFull} quitte la ligue du jeudi pour le Challenge.']
                    : ['{rivalFull} perd sa carte et repart sur le Challenge.'];
            const rpLast = rp.lastName || 'Haddad';
            if (pushFeed(save, pickText(save, 'feed', 'feed.rivaltier.' + rp.tier + (up ? '' : '.down'), tpl, vars), 'rival', rp.tier === 'pro' ? [rpLast, 'carte'] : null)) added++;
            const r = rivalOf(save);
            r.intensity = clamp(r.intensity + 6, 0, 100);
            if (r.status === 'friend' && rp.tier === tierOf(save)) r.status = 'active';
        }
        if (rp && rp.tier) m.rivalTier = rp.tier;
        if (added >= max) return added;

        /* 3) fait de classement (seulement avec un vrai ledger) */
        if ((ph === 'pro' || ph === 'challenge') && rng(save) < 0.25) {
            const r = oomRanks(save);
            if (r.order.length >= 10) {
                const lead = findPro(save, r.order[0]);
                const second = findPro(save, r.order[1]);
                const gap = r.sums[r.order[0]] - r.sums[r.order[1]];
                const pIdx = r.order.indexOf('player');
                const vars = Object.assign(baseVars(save), {
                    leader: fullName(lead), leaderLast: lead && lead.lastName, second: fullName(second), gap: gap > 0 ? fmtMoney(gap) : null,
                    pRank: pIdx >= 0 ? pIdx + 1 : null
                });
                const tpl = [
                    'Ordre du Mérite : {leader} compte {gap} d’avance sur {second}.',
                    '{leaderLast} toujours n°1 mondial, {gap} devant {second}.'
                ];
                if (pushFeed(save, pickText(save, 'feed', 'feed.oom', tpl, vars), 'world')) added++;
            }
        }
        if (added >= max) return added;

        /* 4) vie du circuit / du bar (une semaine sur deux environ) */
        if (rng(save) < 0.5) {
            const pool = (ph === 'prologue' || ph === 'route') ? 'local' : 'circuit';
            const gv = baseVars(save);
            const prod = findPro(save, roleId('prodigy'));
            if (!prod || num(prod.age, 99) > 21 || !inWorld(save, prod.id)) gv.prodigy = null;
            const leg = findPro(save, roleId('legend'));
            if (!leg || !inWorld(save, leg.id)) gv.legend = null;
            const list = FEED_GOSSIP[pool].filter((line) => Object.keys(GOSSIP_NEEDS).every((nm) => line.indexOf(nm) < 0 || inWorld(save, GOSSIP_NEEDS[nm])));
            const t = pickText(save, 'feed-gossip', 'gossip.' + pool, list, gv);
            if (t && pushFeed(save, t, pool === 'local' ? 'local' : 'world')) added++;
        }
        m.lastFeedIdx = c.idx;
        return added;
    }

    /* =====================================================================
       PRESSE (Léa Morin) — promesses, rappels
       ===================================================================== */
    function pressMessage(save) {
        const m = memo(save);
        const c = clockOf(save);
        if (m.lastPressIdx != null && c.idx - m.lastPressIdx < 6) return null;
        const broken = m.promises.find((p) => p.status === 'broken' && !p.reminded && c.idx - num(p.brokenIdx, p.idx) <= 2);
        if (broken) {
            m.lastPressIdx = c.idx;
            broken.reminded = true;
            const vars = Object.assign(baseVars(save), { quote: String(broken.quote).replace(/[.!]+$/, '') });
            return pushMessage(save, 'press', 'Atlas TV', pickText(save, 'press', 'press.broken', [
                'Léa Morin (Atlas TV) a ressorti votre phrase : « {quote} ». Elle n’a rien ajouté. Elle n’en avait pas besoin.',
                'Dans son émission, Léa Morin rappelle votre déclaration : « {quote} ». Les réseaux s’en donnent à cœur joie.'
            ], vars));
        }
        return null;
    }

    /* =====================================================================
       TRANSITIONS DE STATUT (carte gagnée, perdue, Challenge)
       ===================================================================== */
    function checkTier(save) {
        const m = memo(save);
        const s = story(save);
        const tier = tierOf(save);
        const prev = m.lastTier;
        m.lastTier = tier;
        if (!prev || prev === tier) return null;
        const vars = baseVars(save);
        const r = rivalOf(save);
        const rp = findPro(save, r.proId);
        if (tier === 'pro') {
            s.flags.cardWon = true;
            if (!rp || rp.tier !== 'pro') {
                r.intensity = clamp(r.intensity + 14, 0, 100);
                if (r.status === 'friend') r.status = 'active';
                addMemory(save, { type: 'card-won' });
            }
            const pl = obj(save.player).lastName;
            if (!feedHas(save, [pl, 'carte'])) pushFeed(save, pickText(save, 'feed', 'feed.card', ['{full} décroche sa carte Atlas.', 'Carte pro pour {full}, qui jouait encore au Zinc il y a quelques mois.', 'Le circuit Atlas accueille {full}.'], vars), 'player');
            return pushMessage(save, 'bar', 'TU ES PRO', pickText(save, 'bar', 'bar.card', [
                'Le Zinc est en folie. Gérard pleure, Josiane a sorti la bouteille du fond. Je suis fière de toi. Ne change pas trop.',
                'Une carte pro ! J’ai accroché ta photo au-dessus de la cible. Le Prof a dit « c’est un début ». Venant de lui, c’est un poème.'
            ], vars));
        }
        if (tier === 'challenge' && prev === 'pro') {
            pushFeed(save, pickText(save, 'feed', 'feed.cardlost', ['{full} perd sa carte Atlas et repart sur le Challenge.', 'Fin de carte pour {full}, hors du top 64.'], vars), 'player');
            r.intensity = clamp(r.intensity - 5, 0, 100);
            return pushMessage(save, 'mentor', 'On recommence', pickText(save, 'mentor', 'mentor.cardlost', [
                'La carte est partie. Toi, tu es toujours là. On regarde les chiffres demain, aujourd’hui tu as le droit d’être triste.',
                'J’ai perdu ma carte deux fois. La deuxième fois, je l’ai récupérée plus vite. Toi aussi.'
            ], vars));
        }
        if (tier === 'challenge') {
            return pushMessage(save, 'mentor', 'Le Challenge', pickText(save, 'mentor', 'mentor.challenge', [
                'Pas de carte cette fois. Le Challenge, c’est douze semaines et deux places. Je veux te voir dans les deux premiers, pas dans les dix.',
                'L’École t’a dit non. Le Challenge peut te dire oui. Les doubles, {first}. Toujours les doubles.'
            ], vars));
        }
        return null;
    }

    /* =====================================================================
       HOOK : CRÉATION DE CARRIÈRE
       ===================================================================== */
    function onCareerCreated(save) {
        if (!save || typeof save !== 'object') return;
        const s = story(save);
        const m = memo(save);
        const r = rivalOf(save);
        r.intensity = num(obj(obj(content().cast).rival).startIntensity, 12);
        r.status = 'friend';
        m.lastTier = tierOf(save);
        const rp = findPro(save, r.proId);
        if (rp && rp.tier) m.rivalTier = rp.tier;
        markAllLedgerReported(save);
        s.flags.created = true;
        m.lastMentorIdx = clockOf(save).idx;
        m.lastFrom = 'mentor';
        const vars = baseVars(save);
        const origin = String(obj(save.player).origin || '');
        const style = String(obj(save.player).style || '');

        const barBody = origin === 'pub_kid'
            ? pickText(save, 'bar', 'bar.hello.kid', [
                '{first}, tu as grandi devant cette cible, alors pas de chichis : jeudi, tu joues pour l’équipe. Karim, Josiane et Gérard t’attendent. Gagne tes deux matchs et la place est à toi.',
                'Depuis le temps que tu traînes au Zinc, il était temps. Jeudi, ligue. Deux matchs. Montre à Karim que toutes ces années au fond de la salle ont servi.'
            ], vars)
            : origin === 'club'
                ? pickText(save, 'bar', 'bar.hello.club', [
                    'Il paraît que tu viens du club, avec les beaux gestes et les séances chronométrées. Ici, c’est le Zinc : bruit, bière, et Gérard qui parle pendant que tu vises. Jeudi, deux matchs de ligue. Bienvenue.'
                ], vars)
                : pickText(save, 'bar', 'bar.hello.self', [
                    'Karim m’a dit que tu t’entraînais dans ton garage, sans personne depuis des mois. Viens jeudi, on a une place dans l’équipe si tu gagnes tes deux matchs. Et sors un peu de ce garage.'
                ], vars);
        pushMessage(save, 'bar', 'Bienvenue au Zinc', barBody);

        const styleLine = {
            scorer: 'Tu cognes le T20 comme un sourd. Bien. Les doubles, en revanche...',
            finisher: 'Tu finis mieux que tu ne marques. C’est rare. Ça vaut de l’or plus tard.',
            metronome: 'Ton geste est régulier. Ennuyeux, même. C’est un compliment.',
            iceman: 'Rien ne te fait trembler. On verra ça devant soixante-quatre cibles.'
        }[style] || 'Ton geste a quelque chose. Je ne sais pas encore quoi.';
        pushMessage(save, 'mentor', 'Un inconnu au comptoir', 'Je m’appelle Gérard Lemoine. Au Zinc, on m’appelle le Prof. J’ai observé ton lancer. ' + styleLine +
            '\n\nGagne tes matchs de jeudi. Après, si tu veux, on parlera de l’École Atlas.');
        pushFeed(save, pickText(save, 'feed', 'feed.start', [
            'Reprise de la Ligue du jeudi : le Zinc aligne une nouvelle recrue, {full}.',
            'Ligue du jeudi : {full} rejoint l’équipe du Zinc.'
        ], vars), 'local');
    }

    /* =====================================================================
       HOOK : DÉBUT DE SEMAINE
       ===================================================================== */
    function onWeekStart(save) {
        if (!save || typeof save !== 'object') return;
        story(save);
        const m = memo(save);
        const c = clockOf(save);
        const ph = phaseOf(save);
        const r = rivalOf(save);
        const wkKey = c.season + '|' + c.block + '|' + c.week;
        if (m.lastWeekKey === wkKey) return;          // une seule fois par semaine
        m.lastWeekKey = wkKey;
        m.weekCount = num(m.weekCount, 0) + 1;
        c.idx = m.weekCount;
        pruneReported(save);

        /* lente retombée de la rivalité si on ne se croise plus */
        if (r.status !== 'friend' && r.intensity > 30 && (m.lastRivalMatchIdx == null || c.idx - m.lastRivalMatchIdx > 4)) {
            r.intensity = clamp(r.intensity - (r.intensity > 60 ? 2 : 1), 0, 100);
        }
        /* fin des promesses trop anciennes */
        m.promises = m.promises.filter((p) => p.status === 'open' ? c.idx - p.idx <= 12 : c.idx - p.idx <= 20);

        /* ----- 0 ou 1 message, par priorité ----- */
        let msg = checkTier(save) || checkChallenge(save);
        if (!msg && (ph === 'route' || ph === 'prologue')) msg = barMessage(save, true);
        if (!msg) msg = pressMessage(save);
        if (!msg) {
            const lastMentor = m.lastMentorIdx;
            const mentorDue = lastMentor == null || c.idx - lastMentor >= 2;
            const rivalP = r.status === 'resolved' ? 0.12 : r.status === 'friend' ? 0.18 : 0.18 + r.intensity / 220;
            const lastFrom = m.lastFrom;
            const order = [];
            const rivalWants = chance(save, rivalP) && lastFrom !== 'rival' && ph !== 'prologue';
            if (rivalWants && r.intensity >= 45) order.push('rival');
            if (mentorDue && lastFrom !== 'mentor') order.push('mentor');
            if (rivalWants && r.intensity < 45) order.push('rival');
            if ((ph === 'route' || (chance(save, 0.2))) && lastFrom !== 'bar') order.push('bar');
            if (mentorDue) order.push('mentor');
            if (ph !== 'prologue' && !mentorDue && chance(save, 0.35)) order.push('challenge');
            for (let i = 0; i < order.length && !msg; i++) {
                const k = order[i];
                if (k === 'mentor') msg = mentorMessage(save);
                else if (k === 'rival') msg = rivalMessage(save);
                else if (k === 'bar') msg = barMessage(save, false);
                else if (k === 'challenge') msg = maybeSetChallenge(save);
            }
        }
        if (msg) m.lastFrom = msg.from;

        /* ----- 0 à 2 lignes de fil d'actu ----- */
        circuitFeed(save, 2);
    }

    /* =====================================================================
       INTERVIEWS — 3 tons, effets réels, aucun choix optimal partout
       effets : [confiance, notoriété, image(+ showman / − gentleman), intensité du rival]
       ===================================================================== */
    function FX(a) { return { confidence: a[0], fame: a[1], image: a[2], rivalIntensity: a[3] }; }
    const ITV = {
        'card-won': { prio: 10, ctx: 'Carte Atlas obtenue',
            q: ['Vous venez de décrocher votre carte Atlas. Qu’est-ce qui vous passe par la tête ?',
                'Il y a quelques mois, vous jouiez la ligue du jeudi {atBar}. Aujourd’hui, vous êtes pro. Comment on digère ça ?',
                'Une carte pour deux saisons : quel est votre objectif maintenant ?'],
            humble: ['Je pense à Nadia, au Prof, aux habitués du Zinc. Sans eux, je ne serais pas là.', 'Une carte, c’est un droit de jouer, pas un résultat. Je n’ai encore rien prouvé.'],
            neutral: ['J’ai travaillé pour ça. L’objectif, c’est de la garder, et vite.', 'Je suis à ma place. Maintenant, je veux grimper au classement.'],
            showman: ['Le circuit vient de récupérer quelqu’un qui va faire du bruit. Préparez-vous.', 'Deux saisons ? Il ne m’en faudra pas autant pour faire peur au top 16.'],
            fx: { humble: [3, 2, -6, -3], neutral: [6, 3, 0, 2], showman: [4, 7, 9, 8] },
            promise: { neutral: 'Je veux garder ma carte, et vite.', showman: 'Il ne me faudra pas deux saisons pour faire peur au top 16.' } },
        'title-first': { prio: 9.5, ctx: 'Premier titre — {event}',
            q: ['Premier titre de votre carrière ! Racontez-nous ce dernier double.', 'Votre premier trophée, {atEvent}. Vous allez dormir avec ?', '{score} en finale contre {oppLast}. À quel moment avez-vous cru à la victoire ?'],
            humble: ['Honnêtement ? J’ai fermé les yeux et j’ai prié. J’ai eu un peu de réussite.', 'Je le dédie au Zinc. Ils m’ont vu rater mille doubles avant celui-là.'],
            neutral: ['J’y ai cru dès le premier leg. Je savais que j’avais le niveau.', 'C’est le premier. Ce ne sera pas le dernier.'],
            showman: ['Le trophée dort à côté de moi ce soir, et la semaine prochaine, il aura un petit frère.', 'Retenez la date. C’est le début de quelque chose.'],
            fx: { humble: [4, 2, -7, -2], neutral: [7, 4, 0, 2], showman: [5, 8, 10, 6] },
            promise: { neutral: 'Ce ne sera pas le dernier titre.', showman: 'Le trophée aura un petit frère la semaine prochaine.' } },
        'title': { prio: 9, ctx: 'Vainqueur — {event}',
            q: ['Victoire {atEvent} ! Qu’est-ce qui a fait la différence contre {oppLast} ?', 'Encore un titre. Vous commencez à prendre l’habitude ?', '{score} en finale : un match {closeWord}. Comment l’avez-vous vécu ?'],
            humble: ['{oppLast} m’a poussé jusqu’au bout. Je prends, et je ne fais pas le malin.', 'J’ai eu les bons doubles au bon moment. Ça aurait pu tourner autrement.'],
            neutral: ['J’ai joué mon jeu du début à la fin. Le niveau de jeu me plaît.', 'Je savais que j’étais en forme. Le résultat suit.'],
            showman: ['Je l’avais dit à mon entourage : ce tournoi était pour moi.', 'Les autres peuvent prendre des notes. Je ne compte pas m’arrêter.'],
            fx: { humble: [3, 2, -6, -1], neutral: [6, 3, 0, 1], showman: [4, 7, 9, 5] },
            promise: { neutral: 'Je suis en forme, les résultats vont suivre.', showman: 'Je ne compte pas m’arrêter là.' } },
        'local-title': { prio: 9, ctx: 'Vainqueur — {event}', reporter: 'le correspondant de L’Écho du Bassin',
            q: ['Pour L’Écho du Bassin : quel effet ça fait de gagner {theEvent} ?', 'On dit que vous visez l’École Atlas. Cette victoire, c’est un tremplin ?', 'Tout le Zinc était là ce soir, on dirait. Un mot pour eux ?'],
            humble: ['Ça fait plaisir, mais c’est un open régional. L’École, c’est un autre monde.', 'Merci au Zinc, à Nadia, au Prof. Je n’ai rien fait sans eux.'],
            neutral: ['C’est une étape. L’objectif, c’est l’École, et je m’en rapproche.', 'Ça rapporte des sous pour l’École, c’est surtout ça qui compte.'],
            showman: ['Les opens régionaux, c’est fini pour moi. Rendez-vous à l’École, et après sur le circuit.', 'Écrivez bien mon nom dans le journal. Vous allez le réécrire souvent.'],
            fx: { humble: [3, 1, -5, -2], neutral: [5, 2, 0, 1], showman: [3, 5, 8, 5] },
            promise: { neutral: 'L’École, je m’en rapproche.', showman: 'Les opens régionaux, c’est fini pour moi.' } },
        'final-lost': { prio: 8, ctx: 'Finaliste — {event}',
            q: ['Défaite en finale face à {opp}. Qu’est-ce qui a manqué ?', '{score} en finale : il ne restait qu’une marche. Comment on se relève ?', 'Vous aviez le titre au bout des doigts. Déception ou fierté ?'],
            humble: ['{oppLast} a mieux joué aujourd’hui. Je prends la leçon et je repars.', 'Une finale, c’est déjà énorme pour moi. Je n’ai pas à rougir.'],
            neutral: ['C’est frustrant. J’étais dans le match, il m’a manqué un double au bon moment.', 'Je retiens que j’ai le niveau pour gagner ces tournois. La prochaine finale sera pour moi.'],
            showman: ['Il a eu de la chance sur les derniers legs. Qu’il en profite.', 'Personne ne retient le nom du finaliste ? On reparlera de moi bientôt, croyez-moi.'],
            fx: { humble: [1, 1, -6, -2], neutral: [3, 2, 0, 0], showman: [2, 5, 9, 5] },
            promise: { neutral: 'La prochaine finale sera pour moi.', showman: 'On reparlera de moi bientôt.' } },
        'rival-win': { prio: 8, ctx: 'Victoire contre {rival}',
            q: ['Vous battez {rivalFull}, votre ancien coéquipier. Ça a un goût particulier ?', '{score} contre {rival}. On a senti de l’électricité entre vous, non ?', '{rival} a beaucoup parlé avant ce match. Vous lui répondez quoi ?'],
            humble: ['{rival} reste un ami. Ce soir c’est moi, la prochaine fois ce sera peut-être lui.', 'On a grandi ensemble au Zinc. Je savoure, mais j’ai un pincement pour lui.'],
            neutral: ['C’était un match comme un autre. Enfin... presque. Ça fait du bien de l’avoir gagné.', 'Je connais son jeu par cœur, j’ai joué là-dessus.'],
            showman: ['Il parle beaucoup, {rival}. Ce soir, la cible a répondu à ma place.', 'Qu’il retourne au comptoir, il y a une tournée à payer.'],
            fx: { humble: [2, 1, -6, -8], neutral: [4, 2, 0, 2], showman: [3, 6, 9, 14] } },
        'rival-loss': { prio: 8, ctx: 'Défaite contre {rival}',
            q: ['Défaite contre {rivalFull}. Ça fait plus mal que les autres ?', '{rival} prend le dessus ({score}). Qu’est-ce qui vous a manqué ?', 'Votre ancien coéquipier a eu le dernier mot. Une revanche est déjà dans votre tête ?'],
            humble: ['Il a mieux joué, point. Je lui souhaite le meilleur, sincèrement.', '{rival} mérite sa victoire. On en reparlera autour d’un verre.'],
            neutral: ['Ça pique, oui. Mais on va se recroiser, et je serai prêt.', 'Il m’a manqué deux doubles. {rival}, lui, ne les a pas ratés.'],
            showman: ['Qu’il savoure. Ce n’est pas tous les jours qu’il me bat.', 'Il a gagné une bataille. Pas la guerre.'],
            fx: { humble: [-1, 1, -6, -6], neutral: [2, 2, 0, 3], showman: [1, 5, 9, 12] },
            promise: { neutral: 'On va se recroiser, et ce jour-là, j’aurai la réponse.', showman: 'Il a gagné une bataille, pas la guerre.' } },
        'school-fail': { prio: 8, ctx: 'École Atlas — pas de carte',
            q: ['Pas de carte cette année. Quel est votre état d’esprit ?', 'L’École s’arrête là pour vous. Vous allez revenir ?', 'Qu’est-ce qui a manqué, selon vous, pour décrocher la carte ?'],
            humble: ['Je n’étais pas encore au niveau. Je vais travailler et je reviendrai.', 'D’autres ont été plus forts. Je les félicite.'],
            neutral: ['Le Challenge est une autre route vers la carte. Je vais la prendre.', 'C’est une déception, pas une fin.'],
            showman: ['L’École a raté quelque chose, pas moi. Rendez-vous au Challenge.', 'Gardez une carte au chaud. Je viens la chercher.'],
            fx: { humble: [2, 0, -5, -2], neutral: [4, 1, 0, 0], showman: [3, 4, 8, 4] },
            promise: { neutral: 'Le Challenge est une autre route vers la carte. Je vais la prendre.', showman: 'Gardez une carte au chaud, je viens la chercher.' } },
        'beat-number1': { prio: 7.5, ctx: 'Victoire contre le n°1 mondial',
            q: ['Vous venez de battre {opp}, le n°1 mondial. Vous réalisez ?', '{oppLast} ne perd presque jamais à ce stade. Quel était votre plan ?', '{score} contre le n°1 mondial. Plus rien ne vous fait peur ?'],
            humble: ['Il n’était pas dans son meilleur jour. J’ai juste profité de mes chances.', 'Gagner un match contre lui, ce n’est pas le battre sur une saison. Il reste le patron.'],
            neutral: ['J’ai cru en mon plan du début à la fin. Ce soir, ça a payé.', 'Ça prouve que je peux rivaliser avec n’importe qui.'],
            showman: ['Le n°1 ? Il faudra peut-être revoir le classement.', 'J’avais dit que je n’avais peur de personne. Maintenant vous me croyez.'],
            fx: { humble: [4, 3, -6, 0], neutral: [7, 4, 0, 0], showman: [5, 9, 10, 3] },
            promise: { neutral: 'Je peux rivaliser avec n’importe qui.', showman: 'Il faudra revoir le classement.' } },
        'beat-legend': { prio: 7, ctx: 'Victoire contre {opp}',
            q: ['Vous battez {opp}, cinq fois champion du monde. Qu’est-ce que ça représente ?', 'Il paraît que vous regardiez {oppLast} à la télé quand vous étiez enfant. Et ce soir...', '{oppLast} vous a félicité à la fin. Que vous a-t-il dit ?'],
            humble: ['C’est une légende. J’ai gagné un match, lui a gagné cinq Mondiaux.', 'Il m’a dit « continue ». Je vais l’encadrer.'],
            neutral: ['C’est un grand moment, mais ma tête doit rester dans le tournoi.', 'J’ai respecté sa carrière en jouant mon meilleur jeu.'],
            showman: ['Il y a une génération qui arrive. Ce soir, c’était un passage de témoin.', 'Il m’a dit « continue ». Je compte bien continuer, oui. Sans lui.'],
            fx: { humble: [3, 2, -7, 0], neutral: [5, 3, 0, 0], showman: [4, 8, 10, 2] } },
        'beat-prodigy': { prio: 7, ctx: 'Victoire contre {opp}',
            q: ['{opp} disait que les « vieux » avaient fait leur temps. Vous avez une réponse ?', 'Le prodige est tombé contre vous. Un message à lui faire passer ?', '{oppLast} n’a pas serré la main très longtemps à la fin. Vous l’avez remarqué ?'],
            humble: ['Il a un talent incroyable. Il me battra sûrement plein de fois dans sa carrière.', 'Il a {oppAge} ans. À son âge, je ne savais même pas compter les points.'],
            neutral: ['Je ne joue pas contre un âge, je joue contre un joueur. Ce soir, j’étais meilleur.', 'Il apprendra. On apprend tous.'],
            showman: ['Qu’il retourne sur ses réseaux. Ici, on lance des fléchettes.', 'Les vieux ? Je lui offrirai un calendrier pour qu’il compte mes victoires.'],
            fx: { humble: [3, 2, -6, -1], neutral: [5, 3, 0, 0], showman: [4, 8, 10, 4] } },
        'lost-prodigy': { prio: 6, ctx: 'Défaite contre {opp}',
            q: ['{opp}, {oppAge} ans, vous a sorti ({score}). Il a déclaré que c’était « facile ». Votre réaction ?', 'Défaite contre le prodige. Ça vous inquiète, cette nouvelle génération ?'],
            humble: ['Il a très bien joué. C’est l’avenir, il faut le reconnaître.', 'Facile ? Pour lui, peut-être. Il est très fort, je n’ai pas d’excuse.'],
            neutral: ['Il a mieux joué ce soir. On se recroisera.', 'Je ne m’inquiète pas. Je travaille.'],
            showman: ['Facile ? Qu’il revienne me le dire quand il aura gagné quelque chose.', 'Il a de la chance d’avoir encore de l’acné : ça lui fait une excuse pour la prochaine fois.'],
            fx: { humble: [0, 1, -6, 0], neutral: [2, 2, 0, 0], showman: [1, 6, 10, 3] } },
        'first-tv': { prio: 7, ctx: 'Premier match télévisé',
            q: ['Premier match à la télévision. Les caméras, les projecteurs... impressionnant ?', 'Les téléspectateurs vous découvrent ce soir. Comment vous présenteriez-vous ?', 'Vous avez vu votre visage sur l’écran géant ?'],
            humble: ['J’avais les jambes qui tremblaient. Tenir jusqu’au bout, c’est déjà beaucoup.', 'Je suis quelqu’un qui vient d’un petit bar et qui essaie de bien faire.'],
            neutral: ['On s’habitue vite. J’ai vite oublié les caméras.', 'Je suis là pour jouer, la télé ne change rien.'],
            showman: ['J’adore ça. Mettez-moi sous les projecteurs plus souvent.', 'Retenez mon visage, vous allez le revoir.'],
            fx: { humble: [2, 2, -5, 0], neutral: [4, 3, 0, 0], showman: [3, 8, 9, 2] } },
        'giant-killing': { prio: 6.5, ctx: 'Exploit contre {opp}',
            q: ['Personne ne vous donnait gagnant contre {opp}. Le plus bel exploit de votre carrière ?', '{score} contre {oppLast}. Vous êtes la surprise du tournoi !', 'Sur le papier, il avait {avgGap} points de moyenne de plus que vous. Que s’est-il passé ?'],
            humble: ['Il n’a pas joué son meilleur match. J’ai saisi ma chance.', 'Je ne m’explique pas tout. J’ai eu un très bon jour.'],
            neutral: ['Le papier ne lance pas les fléchettes. J’ai cru en mes chances.', 'Je savais que je pouvais le faire si je restais au contact.'],
            showman: ['Surprise ? Pas pour moi. Pour vous, peut-être.', 'Le papier, vous pouvez le jeter. Moi, je joue sur la cible.'],
            fx: { humble: [3, 2, -6, 0], neutral: [6, 3, 0, 0], showman: [4, 7, 9, 2] },
            promise: { neutral: 'Je peux battre n’importe qui si je reste au contact.', showman: 'Les surprises, ce n’en sont pas pour moi.' } },
        'md-missed-loss': { prio: 6, ctx: 'Défaite — {mdText} manqués',
            q: ['{mdText} pour gagner, et finalement la défaite. Comment l’expliquez-vous ?', 'Vous avez eu le match en main à plusieurs reprises. Qu’est-ce qui se passe dans la tête à ce moment-là ?'],
            humble: ['Je n’ai pas d’explication. J’ai tremblé. Il faut que je travaille ça.', 'C’est entièrement ma faute. {oppLast} a profité de mes erreurs.'],
            neutral: ['Ce sont des choses qui arrivent. Le prochain match dart, je le mets.', 'Je vais revoir ces fléchettes ce soir, puis je les oublierai.'],
            showman: ['Le double était plus petit que d’habitude ce soir, je vous assure.', 'Ça arrive aux meilleurs. Demandez à {n1Last}.'],
            fx: { humble: [-2, 0, -5, 0], neutral: [1, 1, 0, 0], showman: [0, 4, 8, 3] },
            promise: { neutral: 'Le prochain match dart, je le mets.' } },
        'big-checkout': { prio: 5.5, ctx: 'Finish de {hc}',
            q: ['Un finish de {hc} ! Vous l’aviez prévu dès la première fléchette ?', 'Ce {hc}, c’est le moment fort du tournoi. Racontez.', 'Le public s’est levé sur votre {hc}. Vous l’avez entendu ?'],
            humble: ['Les deux premières sont rentrées, la troisième... je ne sais pas comment.', 'Le Prof m’a fait travailler ces routes cent fois. Merci à lui.'],
            neutral: ['Oui, c’était prévu. Je travaille ces finishs à l’entraînement.', 'Je visais exactement ça. C’est bon de voir le travail payer.'],
            showman: ['Je fais ça tous les jours au garage. Ce soir, il y avait juste des témoins.', 'J’ai hésité à le faire au bull pour le spectacle.'],
            fx: { humble: [3, 1, -5, 0], neutral: [5, 2, 0, 0], showman: [4, 6, 8, 2] } },
        'semi-first': { prio: 5.5, ctx: 'Première demi-finale',
            q: ['Première demi-finale de votre carrière. Jusqu’où pouvez-vous aller ?', 'Vous êtes dans le dernier carré {atEvent}. Vous y croyez ?'],
            humble: ['Je prends match par match. C’est déjà énorme.', 'Le dernier carré, c’est un rêve. Je n’ai rien à perdre.'],
            neutral: ['Maintenant que j’y suis, je veux le titre.', 'Je me sens bien. Pourquoi pas moi ?'],
            showman: ['Je n’ai pas fait tout ce chemin pour une demi. Mettez le trophée à mon nom.', 'Le titre. Point final.'],
            fx: { humble: [2, 1, -5, 0], neutral: [4, 2, 0, 0], showman: [3, 6, 8, 2] },
            promise: { neutral: 'Maintenant que j’y suis, je veux le titre.', showman: 'Mettez le trophée à mon nom.' } },
        'comeback': { prio: 5, ctx: 'Victoire à la belle',
            q: ['Une victoire à la belle ! Qu’est-ce qui vous est passé par la tête au moment du dernier leg ?', '{score}, au bout du suspense. Vous avez les nerfs solides ?'],
            humble: ['J’ai eu de la chance qu’il me laisse revenir.', 'J’ai beaucoup tremblé. Ça ne s’est pas vu ? Tant mieux.'],
            neutral: ['Je suis resté dans ma bulle. Ces matchs-là, je les aime.', 'Le Sang-froid, ça se travaille. Ce soir, ça a payé.'],
            showman: ['La belle, c’est mon jardin. Venez me chercher là-bas.', 'Je fais exprès, c’est meilleur pour le spectacle.'],
            fx: { humble: [3, 1, -5, 0], neutral: [5, 2, 0, 0], showman: [4, 6, 8, 2] } },
        'high-avg': { prio: 5, ctx: '{avg} de moyenne',
            q: ['{avg} de moyenne ! C’est votre meilleur match ?', 'Vous avez tourné à {avg} de moyenne. Vous vous sentez intouchable ?'],
            humble: ['Tout est rentré ce soir. Demain, ce sera peut-être différent.', 'C’est un bon chiffre, mais je ne m’emballe pas.'],
            neutral: ['C’est le niveau que je vise. Il faut le tenir dans la durée.', 'Ça montre où je peux aller.'],
            showman: ['Intouchable ? Ce soir, oui. Et demain aussi.', 'Envoyez ce chiffre à {n1Last}, qu’il commence à s’inquiéter.'],
            fx: { humble: [3, 1, -5, 0], neutral: [5, 2, 0, 0], showman: [4, 6, 8, 3] },
            promise: { neutral: 'C’est le niveau que je vise, il faut le tenir.', showman: 'Intouchable ce soir, et demain aussi.' } },
        'upset-loss': { prio: 5, ctx: 'Défaite surprise contre {opp}',
            q: ['Défaite contre {opp}, que tout le monde vous voyait battre. Une explication ?', 'Tout le monde vous donnait gagnant, et vous perdez {score}. Que s’est-il passé ?'],
            humble: ['Il a mieux joué que moi. Je n’ai rien à redire.', 'J’ai peut-être pris ce match à la légère. Erreur de ma part.'],
            neutral: ['Jour sans. Ça arrive, je vais vite passer à autre chose.', 'Je n’étais pas dans mon match. Je vais analyser ça.'],
            showman: ['Il a eu un jour avec, moi un jour sans. Ça ne se reproduira pas.', 'Personne ne se souviendra de ce match. Moi le premier.'],
            fx: { humble: [-1, 0, -5, 0], neutral: [1, 0, 0, 0], showman: [0, 3, 8, 2] },
            promise: { showman: 'Ça ne se reproduira pas.' } },
        'whitewash-win': { prio: 4.5, ctx: 'Victoire {score}',
            q: ['{score} sans laisser un leg. Démonstration ?', 'Votre adversaire n’a pas existé ce soir. C’était si facile ?'],
            humble: ['Le score est sévère. {oppLast} vaut beaucoup mieux que ça.', 'Tout m’a souri. Ça n’arrive pas souvent.'],
            neutral: ['J’ai joué juste, du début à la fin.', 'Je voulais un match propre. C’est fait.'],
            showman: ['Je n’avais pas prévu de rester longtemps ce soir.', 'Facile ? Non. Rapide, oui.'],
            fx: { humble: [3, 1, -6, 0], neutral: [5, 2, 0, 0], showman: [4, 6, 9, 3] } },
        'whitewash-loss': { prio: 4.5, ctx: 'Défaite {score}',
            q: ['{score}, sans un leg. Que retenez-vous de ce match ?', 'Une soirée compliquée contre {opp}. Un souci physique ?'],
            humble: ['Il a tout rentré, je n’avais pas de réponse. Pas d’excuse.', 'Je retiens qu’il me reste beaucoup de travail.'],
            neutral: ['Rien. Je vais l’oublier très vite.', 'Mauvais soir. Je reviendrai plus fort.'],
            showman: ['Je lui ai laissé croire qu’il avait le match en main. La revanche sera drôle.', 'Ce match n’a jamais existé. Question suivante.'],
            fx: { humble: [-2, 0, -5, 0], neutral: [0, 0, 0, 0], showman: [-1, 3, 8, 2] } },
        'home-win': { prio: 4.5, ctx: 'Victoire à domicile',
            q: ['Le public de {country} vous porte ce soir. Vous l’entendez ?', 'Jouer à la maison, c’est un avantage ou une pression ?'],
            humble: ['C’est grâce à eux. Je les remercie du fond du cœur.', 'Une pression, mais une belle pression.'],
            neutral: ['C’est un avantage, je veux en profiter jusqu’au bout.', 'Je me nourris de ce bruit.'],
            showman: ['Qu’ils chantent plus fort. Je vais leur donner des raisons de chanter.', 'Ici, c’est chez moi. Les autres sont des invités.'],
            fx: { humble: [3, 2, -5, 0], neutral: [4, 3, 0, 0], showman: [3, 7, 8, 1] } },
        'first-pro-win': { prio: 6, ctx: 'Première victoire chez les pros',
            q: ['Première victoire sur le circuit Atlas. Un soulagement ?', 'Ça y est, vous avez gagné votre premier match chez les pros. Un mot ?'],
            humble: ['Un énorme soulagement. Je commençais à douter.', 'C’est un petit pas. Mais c’est le mien.'],
            neutral: ['Il fallait lancer la machine. C’est fait.', 'Le premier est toujours le plus dur.'],
            showman: ['Le premier d’une longue liste.', 'Je m’attendais à ce que ça vienne plus tôt, honnêtement.'],
            fx: { humble: [4, 1, -5, 0], neutral: [5, 2, 0, 0], showman: [4, 5, 8, 2] } },
        'world-win': { prio: 7, ctx: 'Championnat du Monde',
            q: ['Une victoire au Championnat du Monde ! Vous rêviez de ce moment ?', 'Le public de Londres a chanté votre nom. Inoubliable ?'],
            humble: ['Je rêvais déjà juste d’y jouer. Alors gagner un match...', 'Je vais me souvenir de ce bruit toute ma vie.'],
            neutral: ['Je viens pour aller loin. Ce n’est que le début.', 'Je profite, puis je me concentre sur le tour suivant.'],
            showman: ['Je reviendrai chaque année, jusqu’à soulever le trophée.', 'Londres, je reviens au prochain tour. Préparez la voix.'],
            fx: { humble: [3, 3, -6, 0], neutral: [5, 4, 0, 0], showman: [4, 9, 9, 2] },
            promise: { neutral: 'Je viens pour aller loin.', showman: 'Je reviendrai chaque année jusqu’à soulever le trophée.' } },
        's180-show': { prio: 4, ctx: '{s180} fois 180',
            q: ['{s180} maximums dans le match ! Le public a adoré. Et vous ?', 'Une pluie de 180 ce soir. C’est votre marque de fabrique ?'],
            humble: ['C’était un bon soir pour le T20. Les doubles, il faut encore les travailler.', 'Ça fait plaisir, mais c’est le dernier double qui compte.'],
            neutral: ['Le scoring, c’est ma base. Je m’appuie dessus.', 'Quand le bras est chaud, il faut en profiter.'],
            showman: ['Ils en veulent ? Je leur en donnerai encore plus.', 'Comptez-les bien, je vais battre ce record.'],
            fx: { humble: [2, 1, -5, 0], neutral: [4, 2, 0, 0], showman: [3, 7, 9, 1] } },
        'lost-number1': { prio: 4.5, ctx: 'Défaite contre le n°1 mondial',
            q: ['Défaite {score} contre {opp}, le n°1 mondial. Qu’avez-vous appris ?', 'Vous avez poussé {oppLast} dans ses retranchements. Frustration ou encouragement ?'],
            humble: ['J’ai pris une leçon. Il fait tout, tout le temps. C’est ça, le très haut niveau.', 'C’est le patron. J’ai beaucoup appris ce soir.'],
            neutral: ['Encouragé. L’écart n’est pas si grand.', 'La prochaine fois, je saurai à quoi m’attendre.'],
            showman: ['Il a eu chaud. Il le sait.', 'Profite de ta place, {n1Last}. Elle est à louer bientôt.'],
            fx: { humble: [1, 1, -6, 0], neutral: [3, 2, 0, 0], showman: [1, 6, 9, 2] },
            promise: { neutral: 'L’écart n’est pas si grand.', showman: 'La place de n°1 est bientôt à louer.' } },
        'promise-broken': { prio: 6.5, ctx: 'La presse se souvient',
            q: ['Il y a quelques semaines, vous disiez : « {promiseQuote} ». Et ce soir, défaite. Que s’est-il passé ?', '« {promiseQuote} » : c’était votre phrase. Vous la regrettez ?'],
            humble: ['J’ai parlé trop vite. Je préfère laisser la cible répondre désormais.', 'Je la regrette, oui. Leçon retenue.'],
            neutral: ['Je le pense toujours. Ça prendra juste un peu plus de temps.', 'Une défaite ne change pas mes objectifs.'],
            showman: ['Je ne regrette rien. Vous verrez bien.', 'Gardez l’enregistrement. Vous le ressortirez quand j’aurai raison.'],
            fx: { humble: [1, 0, -7, -2], neutral: [2, 1, 0, 0], showman: [0, 5, 9, 3] },
            promise: { showman: 'Je ne regrette rien, vous verrez.' } }
    };
    const TONE_LABEL = { humble: 'Humble', neutral: 'Neutre', showman: 'Showman' };
    const TONE_HINTS = {
        humble: ['Le public appréciera ta modestie.', 'Image de gentleman.', 'Tu calmes le jeu.'],
        neutral: ['Tu prends tes responsabilités.', 'On attendra des résultats.', 'Une réponse de pro.'],
        showman: ['Ça va faire parler.', 'Le public adore... ou déteste.', 'Image de showman.']
    };
    const FALLOUT = {
        humble: [
            'Les commentateurs saluent ton attitude. {rival} trouve ça « un peu trop sage ».',
            'Ta réponse passe bien. Le Prof hoche la tête devant sa télé, ce qui chez lui vaut une ovation.',
            'Pas de vague. Les puristes apprécient, les réseaux passent à autre chose.',
            'Nadia partage ton interview sur la page du Zinc avec trois cœurs.'
        ],
        neutral: [
            'Tes mots tournent sur Atlas TV. Maintenant, il faudra les assumer sur la cible.',
            'Réponse de pro. La presse note, la presse se souviendra.',
            'Le Prof t’envoie un seul mot : « Bien. » Puis un deuxième : « Maintenant, prouve-le. »',
            'Une interview propre. Ta confiance en sort renforcée.'
        ],
        showman: [
            'Les réseaux s’enflamment. Certains adorent, d’autres te sifflent déjà.',
            'Ta phrase fait le tour du circuit. {rival} l’a déjà repartagée, avec un commentaire peu aimable.',
            'Le public va s’en souvenir. Pour le meilleur et pour le pire.',
            'Le Prof soupire dans son carnet. Les audiences d’Atlas TV, elles, grimpent.'
        ]
    };
    const HEADLINES = {
        'card-won': ['{full} décroche sa carte Atlas !', 'Du Zinc au circuit : {full} passe pro.'],
        'title-first': ['Premier titre pour {full} {atEvent} !', '{full} s’offre son premier trophée.'],
        'title': ['{full} remporte {theEvent} !', 'Encore un titre pour {full} {atEvent}.'],
        'local-title': ['{full} remporte {theEvent}, cap sur l’École !', 'L’enfant du Zinc gagne {theEvent}.'],
        'final-lost': ['{full} s’incline en finale face à {opp}.', 'Si près du titre : {full} s’incline {atEvent}.'],
        'rival-win': ['Duel du Zinc : {full} prend le dessus sur {rivalFull}.', '{full} bat son ancien coéquipier {rivalFull}.'],
        'rival-loss': ['{rivalFull} fait tomber {full} !', 'Duel du Zinc : {rivalFull} s’impose.'],
        'school-fail': ['Pas de carte pour {full} à l’École.', '{full} repart de l’École sans carte.'],
        'beat-number1': ['ÉNORME : {full} fait tomber {opp} !', 'Le n°1 mondial {oppLast} chute contre {full}.'],
        'beat-legend': ['{full} fait plier la légende {oppLast}.', 'Passage de témoin ? {full} bat {opp}.'],
        'beat-prodigy': ['{full} fait taire {oppLast}.', 'Le prodige {oppLast} tombe contre {full}.'],
        'lost-prodigy': ['{oppLast}, {oppAge} ans, sort {full}.', 'Le prodige {oppLast} sort {full}.'],
        'first-tv': ['Première télé pour {full}.', '{full} découvre les caméras d’Atlas TV.'],
        'giant-killing': ['Exploit signé {full} contre {opp} !', 'La surprise {atEvent} s’appelle {full}.'],
        'md-missed-loss': ['{full} rate {mdText} et s’incline.', 'Cruel : {mdText} manqués pour {full}.'],
        'big-checkout': ['Finish de {hc} pour {full} !', '{full} et son {hc} enflamment la salle.'],
        'semi-first': ['{full} dans le dernier carré {atEvent} !'],
        'comeback': ['{full} gagne à la belle contre {oppLast}.'],
        'high-avg': ['{avg} de moyenne pour {full} !'],
        'upset-loss': ['Surprise : {full} tombe contre {opp}.'],
        'whitewash-win': ['{full} écrase {oppLast} {score}.'],
        'whitewash-loss': ['{oppLast} ne laisse rien à {full} : {score}.'],
        'home-win': ['{full} fait vibrer son public.'],
        'first-pro-win': ['Première victoire sur le circuit pour {full}.'],
        'world-win': ['{full} passe un tour au Championnat du Monde !'],
        's180-show': ['{s180} fois 180 pour {full} !'],
        'lost-number1': ['{opp} sort {full}, mais avec du mal.'],
        'promise-broken': ['Les déclarations de {full} lui reviennent en pleine figure.']
    };

    /* Adversaire féminine : les gabarits parlent de l'adversaire au masculin (« il »). */
    function fem(text) {
        return String(text).replace(/\bIl\b/g, 'Elle').replace(/\bil\b/g, 'elle')
            .replace(/contre lui\b/g, 'contre elle').replace(/pour lui\b/g, 'pour elle');
    }
    function buildInterview(save, key, vars) {
        const def = ITV[key];
        if (!def) return null;
        const m = memo(save);
        const c = clockOf(save);
        const g = vars.oppF ? fem : (s) => s;
        const q0 = pickText(save, 'itv-q', 'itv.' + key, def.q, vars);
        const q = q0 ? g(q0) : q0;
        if (!q) return null;
        const choices = [];
        ['humble', 'neutral', 'showman'].forEach((tone) => {
            const t0 = pickText(save, 'itv-a', 'itv.' + key + '.' + tone, def[tone], vars);
            if (!t0) return;
            const text = g(t0);
            const fx = FX(def.fx[tone]);
            const hints = TONE_HINTS[tone].slice();
            if (fx.rivalIntensity >= 8) hints.unshift(vars.rival + ' va le prendre personnellement.');
            if (fx.rivalIntensity <= -5) hints.unshift('Ça apaise les choses avec ' + vars.rival + '.');
            if (def.promise && def.promise[tone]) hints.push('La presse s’en souviendra.');
            choices.push({ id: tone, label: TONE_LABEL[tone], text, hint: hints[Math.floor(rng(save) * Math.min(2, hints.length))], effects: fx });
        });
        if (choices.length < 3) return null;
        m.itvCount++;
        const id = 'itv_' + c.season + '_' + c.week + '_' + m.itvCount;
        const itv = {
            id, key, context: fill(def.ctx, vars), question: q, choices,
            reporter: def.reporter || ('Léa Morin, ' + (obj(obj(content().cast).journalist).outlet || 'Atlas TV')),
            season: c.season, week: c.week
        };
        /* conservé pour applyInterviewChoice (5 au plus) */
        m.pending[id] = { key, vars: { rival: vars.rival, opp: vars.opp || null, oppId: vars.oppId || null, event: vars.event || null, city: vars.city || null },
            choices: choices.map((ch) => ({ id: ch.id, text: ch.text, effects: ch.effects })), idx: c.idx };
        const ids = Object.keys(m.pending);
        if (ids.length > 5) ids.sort((a, b) => m.pending[a].idx - m.pending[b].idx).slice(0, ids.length - 5).forEach((k) => delete m.pending[k]);
        return itv;
    }

    function applyInterviewChoice(save, interviewId, choiceId) {
        if (!save || typeof save !== 'object') return '';
        story(save);
        const m = memo(save);
        const pend = m.pending[interviewId];
        if (!pend) return '';
        const choice = pend.choices.find((ch) => ch.id === choiceId) || pend.choices.find((ch) => ch.id === 'neutral') || pend.choices[0];
        delete m.pending[interviewId];
        const def = ITV[pend.key] || {};
        const p = save.player || (save.player = {});
        const fx = choice.effects || {};
        p.confidence = clamp(num(p.confidence, 50) + num(fx.confidence, 0), 0, 100);
        p.fame = clamp(num(p.fame, 0) + num(fx.fame, 0), 0, 100);
        p.image = clamp(num(p.image, 0) + num(fx.image, 0), -100, 100);
        const r = rivalOf(save);
        const rf = num(fx.rivalIntensity, 0);
        r.intensity = clamp(r.intensity + (r.status === 'resolved' ? Math.round(rf / 2) : rf), 0, 100);
        if (r.status === 'friend' && r.intensity >= 32) r.status = 'active';
        m.tones[choice.id] = num(m.tones[choice.id], 0) + 1;
        const c = clockOf(save);
        /* une phrase provocante contre le rival devient un souvenir qu'il ressortira */
        if (choice.id === 'showman' && (pend.key === 'rival-win' || pend.key === 'rival-loss' || num(fx.rivalIntensity, 0) >= 8)) {
            addMemory(save, { type: 'interview', tone: 'showman', quote: choice.text });
        }
        /* promesse : la presse s'en souviendra */
        if (def.promise && def.promise[choice.id]) {
            const open = m.promises.filter((pr) => pr.status === 'open');
            if (open.length >= 2) open[0].status = 'expired';
            m.promises.push({ quote: def.promise[choice.id], tone: choice.id, idx: c.idx, season: c.season, week: c.week, status: 'open', key: pend.key });
            if (m.promises.length > 6) m.promises.shift();
        }
        const vars = Object.assign(baseVars(save), { opp: pend.vars.opp });
        return pickText(save, 'fallout', 'fallout.' + choice.id, FALLOUT[choice.id], vars) || '';
    }

    /* =====================================================================
       HOOK : MATCH TERMINÉ
       ===================================================================== */
    function normalizeMatch(save, record, ctx) {
        const rec = obj(record);
        const cx = obj(ctx);
        const ae = obj(save.activeEvent);
        const ev = Object.assign({}, obj(ae.event), obj(cx.event));
        if (!ev.name) ev.name = ae.name || rec.eventName || null;
        if (!ev.city) ev.city = ae.city || rec.city || null;
        if (!ev.tier) ev.tier = ae.tier || rec.tier || null;
        if (!ev.id) ev.id = ae.id || rec.eventId || null;
        if (ev.tv == null) ev.tv = !!(ae.tv || rec.tv);
        if (!ev.name && rec.eventId) { const info = eventNameOf(save, rec.eventId); if (info) { ev.name = info.name; ev.city = ev.city || info.city; } }
        const oppC = obj(cx.opponent);
        const oppId = rec.oppId || oppC.id || null;
        const oppP = findPro(save, oppId);
        const legs = Array.isArray(rec.legs) ? rec.legs : [0, 0];
        const a = num(legs[0], 0), b = num(legs[1], 0);
        const round = String(cx.round || rec.round || '');
        const roundL = round.toLowerCase();
        const isFinal = cx.isFinal != null ? !!cx.isFinal : (/finale/.test(roundL) && !/demi|quart|8e|16e|huiti/.test(roundL));
        const won = !!rec.won;
        const md = recMD(rec);
        const players = matchesOf(save);
        const prev = players.filter((r) => r !== record).slice(-6);
        const pLevel = num(cx.playerAvg, statsOf(prev).avg);
        return {
            rec, won, a, b, score: a + '-' + b, legsToWin: num(cx.legsToWin, Math.max(a, b)),
            ev, round, roundL, isFinal,
            title: cx.title != null ? !!cx.title : (isFinal && won),
            oppId, opp: oppP, oppName: fullName(oppP) || oppC.name || null, oppLast: (oppP && oppP.lastName) || oppC.name || null,
            oppAvg: num(oppC.avg, oppP ? num(oppP.avg, null) : null), oppRank: num(oppC.rank, null), pRank: num(cx.playerRank, null),
            pLevel, avg: recAvg(rec), hc: recHC(rec), s180: rec180(rec), md, mdMissed: Math.max(0, md.thrown - md.hit),
            deciders: num(obj(rec.stats).decidersWon, 0),
            isRival: oppId != null && (oppId === rivalOf(save).proId || !!oppC.isRival || !!cx.isRival),
            cardWon: !!cx.cardWon, schoolFailed: !!cx.schoolFailed
        };
    }

    function onMatchResolved(save, record, ctx) {
        const out = { interview: null, headline: null };
        if (!save || typeof save !== 'object') return out;
        story(save);
        const m = memo(save);
        const s = save.story;
        const c = clockOf(save);
        const ph = phaseOf(save);
        const r = rivalOf(save);
        const x = normalizeMatch(save, record, ctx);
        m.matchCount++;
        const evA = articles(x.ev.name);
        const country = content().getCountry ? content().getCountry(obj(save.player).country) : null;

        /* ---------------- souvenirs ---------------- */
        const memBase = { event: x.ev.name || null, city: x.ev.city || null, round: x.round || null };
        if (!x.won && x.mdMissed >= 2) addMemory(save, Object.assign({ type: 'match-darts-missed', count: x.mdMissed, oppName: x.oppName }, memBase));
        if (!x.won && x.isFinal) addMemory(save, Object.assign({ type: 'final-lost', oppName: x.oppName }, memBase));
        if (x.won && x.hc >= 120) addMemory(save, Object.assign({ type: 'big-checkout', value: x.hc }, memBase));
        if (x.title && ph !== 'prologue') addMemory(save, Object.assign({ type: 'title' }, memBase));
        if (!x.won && x.a === 0 && x.b >= 3) addMemory(save, Object.assign({ type: 'whitewash-loss', score: x.score, oppName: x.oppName }, memBase));
        const upsetLoss = !x.won && !x.isRival && x.oppAvg != null && x.pLevel != null && x.pLevel - x.oppAvg >= 10;
        if (upsetLoss) addMemory(save, Object.assign({ type: 'upset-loss', oppName: x.oppName }, memBase));

        /* ---------------- rivalité ---------------- */
        if (x.isRival) {
            m.lastRivalMatchIdx = c.idx;
            /* score du point de vue de Karim dans ses souvenirs */
            if (x.won) {
                r.h2h.w++; r.streak = r.streak > 0 ? r.streak + 1 : 1;
                r.intensity = clamp(r.intensity + 6 + (x.isFinal ? 5 : 0), 0, 100);
                addMemory(save, Object.assign({ type: 'rival-loss', score: x.b + '-' + x.a }, memBase));
            } else {
                r.h2h.l++; r.streak = r.streak < 0 ? r.streak - 1 : -1;
                r.intensity = clamp(r.intensity + 8 + (x.isFinal ? 6 : 0), 0, 100);
                addMemory(save, Object.assign({ type: 'rival-win', score: x.b + '-' + x.a }, memBase));
            }
            if (r.status === 'friend' && r.intensity >= 25) r.status = 'active';
            if (r.status === 'resolved') {
                r.intensity = clamp(r.intensity - (x.won ? 4 : 5), 0, 100);   // les matchs restent cordiaux...
                if (r.streak <= -2) {                                          // ... sauf s'il te bat deux fois de suite
                    r.status = 'active';
                    r.intensity = 45;
                    pushFeed(save, fill('{rivalFull} relance la rivalité avec {full} : « Le respect, ça se mérite tous les jours. »', baseVars(save)), 'rival');
                }
            }
            /* résolution : 3 victoires de suite (ou finale gagnée contre lui) */
            if (r.status === 'active' && x.won && (r.streak >= 3 || (x.isFinal && r.intensity >= 50))) {
                r.status = 'resolved';
                r.intensity = 20;
                r.resolvedAt = { season: c.season, week: c.week, outcome: r.streak >= 3 ? 'respect' : 'vengeance' };
                pushFeed(save, fill('{rivalFull} reconnaît la supériorité de {full} : « Respect. »', baseVars(save)), 'rival');
            }
        } else if (x.title && ph !== 'prologue') {
            r.intensity = clamp(r.intensity + 3, 0, 100);   // la jalousie monte
        }

        /* ---------------- drapeaux / records ---------------- */
        const firstTitle = x.title && !s.flags.firstTitle && ph !== 'prologue';
        if (x.title && ph !== 'prologue') s.flags.firstTitle = true;
        const firstTv = x.ev.tv && !s.flags.firstTv;
        if (x.ev.tv) s.flags.firstTv = true;
        const isPro = tierOf(save) === 'pro';
        const firstProWin = isPro && x.won && !s.flags.firstProWin && ['serie', 'europa', 'world'].indexOf(String(x.ev.tier)) >= 0;
        if (firstProWin) s.flags.firstProWin = true;
        const semiReached = x.won && /quart/.test(x.roundL) && !s.flags.firstSemi;
        if (semiReached) s.flags.firstSemi = true;
        const bestAvg = num(m.best.avg, 0);
        const highAvg = x.avg != null && x.avg >= Math.max(bestAvg + 3, ph === 'pro' ? 95 : ph === 'route' || ph === 'prologue' ? 70 : 85) && x.won;
        if (x.avg != null && x.avg > bestAvg) m.best.avg = Math.round(x.avg * 10) / 10;
        if (x.hc > num(m.best.hc, 0)) m.best.hc = x.hc;

        /* promesses : tenues ou brisées */
        let brokenPromise = null;
        m.promises.forEach((p) => {
            if (p.status !== 'open' || p.idx === c.idx) return;
            if (x.title) p.status = 'kept';
            else if (!x.won && (x.isFinal || x.isRival || /1er tour|16es/.test(x.roundL))) { p.status = 'broken'; p.brokenIdx = c.idx; brokenPromise = brokenPromise || p; }
        });

        /* tier de carte */
        let cardWon = x.cardWon;
        if (!cardWon && isPro && m.lastTier && m.lastTier !== 'pro') cardWon = true;
        if (cardWon) { m.lastTier = 'pro'; s.flags.cardWon = true; if (!findPro(save, r.proId) || obj(findPro(save, r.proId)).tier !== 'pro') { r.intensity = clamp(r.intensity + 12, 0, 100); if (r.status === 'friend') r.status = 'active'; addMemory(save, { type: 'card-won' }); } }

        /* ---------------- interview ---------------- */
        const n1Id = currentN1(save), legendId = roleId('legend');
        const prodP = findPro(save, roleId('prodigy'));
        const prodigyId = prodP && num(prodP.age, 99) <= 21 ? prodP.id : null;
        const candidates = [];
        const add = (key) => { if (ITV[key]) candidates.push(key); };
        if (ph !== 'prologue') {
            if (cardWon) add('card-won');
            if (x.schoolFailed) add('school-fail');
            if (x.title) add(ph === 'route' ? 'local-title' : (firstTitle ? 'title-first' : 'title'));
            if (x.isRival) add(x.won ? 'rival-win' : 'rival-loss');
            if (!x.won && x.isFinal && !x.isRival) add('final-lost');
            if (ph !== 'route') {
                if (x.won && x.oppId === n1Id) add('beat-number1');
                if (x.won && x.oppId === legendId) add('beat-legend');
                if (x.oppId === prodigyId) add(x.won ? 'beat-prodigy' : 'lost-prodigy');
                if (!x.won && x.oppId === n1Id) add('lost-number1');
                if (firstTv) add('first-tv');
                if (firstProWin) add('first-pro-win');
                if (x.won && String(x.ev.tier) === 'world') add('world-win');
                if (brokenPromise) add('promise-broken');
                const avgGap = x.oppAvg != null && x.pLevel != null ? x.oppAvg - x.pLevel : 0;
                const rankGap = x.oppRank != null && x.pRank != null ? x.pRank - x.oppRank : 0;
                if (x.won && (avgGap >= 12 || rankGap >= 30)) add('giant-killing');
                if (!x.won && x.mdMissed >= 3) add('md-missed-loss');
                if (x.won && x.hc >= 140) add('big-checkout');
                if (semiReached) add('semi-first');
                if (x.won && x.deciders > 0 && x.a - x.b === 1 && x.a >= 4) add('comeback');
                if (highAvg) add('high-avg');
                if (upsetLoss) add('upset-loss');
                if (x.won && x.b === 0 && x.a >= 4) add('whitewash-win');
                if (!x.won && x.a === 0 && x.b >= 4) add('whitewash-loss');
                if (x.won && country && x.ev.country === country.code && /quart|demi|finale/.test(x.roundL)) add('home-win');
                if (x.won && x.s180 >= 5) add('s180-show');
            }
        }
        candidates.sort((k1, k2) => ITV[k2].prio - ITV[k1].prio);
        let chosen = candidates[0] || null;
        if (chosen) {
            const prio = ITV[chosen].prio;
            const sameWeek = m.lastItvIdx === c.idx;
            const lastWeek = m.lastItvIdx != null && c.idx - m.lastItvIdx === 1;
            const consecutive = m.lastItvMatch === m.matchCount - 1;
            if ((sameWeek && prio < 9) || (lastWeek && prio < 8) || (consecutive && prio < 8) || (prio < 6 && rng(save) < 0.5)) chosen = null;
        }
        const vars = Object.assign(baseVars(save), {
            opp: x.oppName, oppLast: x.oppLast, oppId: x.oppId, oppNick: x.opp && x.opp.nickname,
            oppF: !x.isRival && x.opp && x.opp.gender === 'f' ? 1 : null,
            oppAge: x.opp && x.opp.age ? x.opp.age : null,
            event: x.ev.name, city: x.ev.city, theEvent: evA ? evA.the : null, atEvent: evA ? evA.at : (x.ev.city ? 'à ' + x.ev.city : null),
            ofEvent: evA ? evA.of : null, round: x.round ? x.round.toLowerCase() : null,
            score: x.score, avg: x.avg != null ? fmt1(x.avg) : null, hc: x.hc || null, s180: x.s180 || null,
            mdText: x.mdMissed ? plural(x.mdMissed, 'match dart', 'match darts') : null,
            closeWord: Math.abs(x.a - x.b) <= 1 ? 'très serré' : (Math.abs(x.a - x.b) >= 3 ? 'à sens unique' : 'disputé'),
            avgGap: x.oppAvg != null && x.pLevel != null ? Math.round(x.oppAvg - x.pLevel) : null,
            atBar: 'au ' + barInfo().short.replace(/^le /i, ''),
            promiseQuote: brokenPromise ? String(brokenPromise.quote).replace(/[.!]+$/, '') : null
        });
        if (vars.mdText) vars.mdText = capFirst(vars.mdText);
        if (chosen) {
            const itv = buildInterview(save, chosen, vars);
            if (itv) {
                out.interview = itv;
                m.lastItvIdx = c.idx;
                m.lastItvMatch = m.matchCount;
                if (brokenPromise && chosen === 'promise-broken') brokenPromise.reminded = true;
            }
        }

        /* ---------------- titre de presse ---------------- */
        const hKey = chosen || candidates[0] || null;
        if (hKey && HEADLINES[hKey]) {
            const hv = Object.assign({}, vars, { mdText: vars.mdText ? vars.mdText.toLowerCase() : null });
            out.headline = pickText(save, 'headline', 'hl.' + hKey, HEADLINES[hKey], hv);
            if (out.headline && ['card-won', 'beat-number1', 'rival-win', 'rival-loss', 'final-lost', 'giant-killing', 'beat-legend'].indexOf(hKey) >= 0) {
                pushFeed(save, out.headline, 'player', hKey === 'card-won' ? [obj(save.player).lastName, 'carte'] : null);
            }
        } else if (ph === 'prologue' && x.won) {
            out.headline = pickText(save, 'headline', 'hl.prologue', [
                'Le Zinc applaudit sa nouvelle recrue.', 'Victoire au Zinc : {full} fait ses preuves.', 'Ligue du jeudi : {full} s’impose {score}.'
            ], vars);
        }
        return out;
    }

    /* =====================================================================
       EXTRAS : chapitres, citations d'adversaires, état de la rivalité
       ===================================================================== */
    const CHAPTER_ALIAS = { act1: 'route', pro: 'card', 'school-fail': 'schoolFail', school_fail: 'schoolFail', 'card-lost': 'cardLost', season: 'seasonStart' };
    function getChapter(key, save) {
        const chapters = obj(content().chapters);
        const k = chapters[key] ? key : CHAPTER_ALIAS[key];
        const ch = chapters[k];
        if (!ch) return null;
        const vars = save && typeof save === 'object' ? baseVars(save) : { first: 'toi', full: 'toi', fee: '450 €', season: 1 };
        return {
            key: k, kicker: fill(ch.kicker, vars), title: fill(ch.title, vars),
            body: arr(ch.body).map((t) => fill(t, vars)), objective: fill(ch.objective || '', vars)
        };
    }

    const OPP_QUOTES = {
        cold: ['Je ne regarde pas mes adversaires. Je regarde la cible.', 'Un match de plus.', 'Je respecte tout le monde. Je ne crains personne.', 'Pas de commentaire. On verra sur la cible.'],
        showman: ['Ce soir, le public va en avoir pour son argent !', 'J’espère que tu aimes le bruit, parce qu’il va y en avoir.', 'Je mettrai un 180 rien que pour toi.', 'Souris, on est filmés.'],
        gentleman: ['Que le meilleur gagne. Bonne chance.', 'J’ai entendu du bien de toi. J’ai hâte de voir ça.', 'Un plaisir de jouer contre des jeunes qui ont faim.', 'Bon match. Sincèrement.'],
        brash: ['Tu es qui, déjà ?', 'Je vais faire vite, j’ai un dîner.', 'Profite du premier leg, ce sera le seul.', 'Les nouveaux, je les mange au petit-déjeuner.']
    };
    const ROLE_QUOTES = {
        number1: ['Je ne connais pas ton nom. Ce n’est pas un manque de respect. C’est juste que je ne regarde pas le classement en dessous de moi.', 'Chaque match est le même : je joue la cible.'],
        legend: ['J’ai joué contre ton mentor, il y a trente ans. Il ratait déjà ses D8.', 'Je suis vieux, pas fini. Garde ça en tête.'],
        prodigy: ['Mon fil d’actu dit que tu existes. Je vérifierai ce soir.', 'Ils disent que je suis l’avenir. Toi, tu es quoi ? Le passé ?'],
        champion: ['Le titre ne me protège pas. Je dois le mériter à chaque match.', 'Montre-moi ce que tu as. Je suis curieux.']
    };
    function getOpponentQuote(save, proId) {
        if (!save || typeof save !== 'object') return null;
        story(save);
        if (proId && proId === rivalOf(save).proId) return getRivalQuote(save);
        const p = findPro(save, proId);
        if (!p) return null;
        return cached(save, 'opp:' + proId, () => opponentQuoteNow(save, p));
    }
    function opponentQuoteNow(save, p) {
        const vars = baseVars(save);
        const roleOk = p.role === 'number1' ? currentN1(save) === p.id
            : p.role === 'prodigy' ? num(p.age, 99) <= 21
                : p.role === 'champion' ? clockOf(save).season <= 1 : !!p.role;
        if (roleOk && ROLE_QUOTES[p.role] && rng(save) < 0.7) {
            const t = pickText(save, 'opp-quote', 'oq.role.' + p.role, ROLE_QUOTES[p.role], vars);
            if (t) return t;
        }
        const pers = OPP_QUOTES[p.personality] ? p.personality : 'gentleman';
        /* avec une image de showman, même les gentlemen piquent un peu */
        const img = num(obj(save.player).image, 0);
        const pool = img >= 40 && pers === 'gentleman' && rng(save) < 0.5 ? 'brash' : pers;
        return pickText(save, 'opp-quote', 'oq.' + pool, OPP_QUOTES[pool], vars);
    }

    function getRivalry(save) {
        if (!save || typeof save !== 'object') return null;
        story(save);
        const r = rivalOf(save);
        const p = findPro(save, r.proId);
        const band = rivalBand(r);
        const label = { friend: 'Ami', tense: 'Rivalité', hostile: 'Rivalité brûlante', resolved: 'Respect mutuel' }[band];
        return {
            proId: r.proId, name: fullName(p) || 'Karim Haddad', nickname: p && p.nickname, intensity: r.intensity, status: r.status,
            label, h2h: { w: r.h2h.w, l: r.h2h.l }, memories: r.memories.length
        };
    }

    DP.CareerStory = {
        onCareerCreated,
        onWeekStart,
        onMatchResolved,
        getRivalQuote,
        applyInterviewChoice,
        getChapter,
        getOpponentQuote,
        getRivalry,
        fill,
        /* données exposées (outils d'équilibrage / tests) */
        _interviews: ITV
    };
})(window.DP);
