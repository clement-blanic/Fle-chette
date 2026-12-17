/* DARTS PRO v2 — Scorebug TV, bannières de temps forts, tutoriel.
   Propriétaire : équipe UI. Voir ARCHITECTURE.md.
   Rendu à partir de DP.Match.getView() (événement state:changed). */
(function (DP) {
    'use strict';

    const esc = (s) => DP.util.escapeHtml(s == null ? '' : s);
    const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ICON = {
        pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
        dart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l7.5-7.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M10 14l7-7 2 .5.5 2-7 7z" fill="currentColor"/><path d="M17 7l2-4 2 2-4 2z" fill="currentColor"/></svg>'
    };

    const CRICKET_NUMS = [20, 19, 18, 17, 16, 15, 25];

    let hudEl = null;
    let overlayEl = null;
    let bannerLayer = null;
    let lowLayer = null;
    let tutoEl = null;
    let skeletonKey = '';
    let lastView = null;
    let prevVisitLen = 0;
    let visitBust = false;
    let visible = false;
    let lastBannerId = null;
    let context = null; // bandeau carrière { eventName, round, stake } | null

    /* ---------- Bandeau de contexte (carrière) au-dessus du scorebug ---------- */
    function applyContext() {
        if (!hudEl) return;
        let el = hudEl.querySelector('.sb-ctx');
        if (!context) { if (el) el.remove(); return; }
        if (!el) {
            el = document.createElement('div');
            el.className = 'sb-ctx';
            hudEl.insertBefore(el, hudEl.firstChild);
        }
        const c = context;
        el.innerHTML = `<span class="sb-ctx-ev">${esc(c.eventName || '')}</span>`
            + (c.round ? `<span class="sb-ctx-round">${esc(c.round)}</span>` : '')
            + (c.stake ? `<span class="sb-ctx-stake">${esc(c.stake)}</span>` : '');
    }
    function setContext(ctx) {
        context = ctx && (ctx.eventName || ctx.round || ctx.stake) ? {
            eventName: ctx.eventName ? String(ctx.eventName) : '',
            round: ctx.round ? String(ctx.round) : '',
            stake: ctx.stake ? String(ctx.stake) : ''
        } : null;
        applyContext();
    }

    /* ---------- Utilitaires d'affichage ---------- */
    function fmtAvg(v) {
        if (typeof v !== 'number' || !isFinite(v)) return '–';
        return v.toFixed(1).replace('.', ',');
    }
    function legsLabel(n) {
        if (!n || n <= 1) return 'Manche unique';
        return 'Premier à ' + n + ' manches';
    }
    function ringClass(hit) {
        if (!hit) return '';
        return 'r-' + String(hit.ring || 'single').replace(/[^a-z-]/g, '');
    }
    function normalizeRoute(route) {
        if (!route) return [];
        if (Array.isArray(route)) return route.map(String).filter(Boolean);
        return String(route)
            .replace(/Bullseye\s*\(?50\)?|Bull\s*\(50\)|Bull\s*50/gi, 'BULL')
            .replace(/Bull\s*25/gi, '25')
            .replace(/Simple\s*/gi, '')
            .replace(/\bBull\b/gi, 'BULL')
            .split(/[\s\-–—·,>→]+/)
            .filter(Boolean);
    }
    function computeRoute(score, doubleOut, dartsLeft) {
        try {
            if (DP.Rules && typeof DP.Rules.checkoutRoute === 'function') return DP.Rules.checkoutRoute(score, doubleOut, dartsLeft);
            if (typeof window.getCheckoutAdvice === 'function') return window.getCheckoutAdvice(score, doubleOut);
        } catch (err) { /* table indisponible */ }
        return null;
    }
    /* Façon TV : nom de famille seul si le nom complet est long */
    function tvName(name) {
        const n = String(name).trim();
        const parts = n.split(/\s+/);
        if (n.length <= 10 || parts.length < 2 || /^joueur\s+\d+$/i.test(n)) return n;
        return parts.slice(1).join(' ');
    }
    function activeIndex(view) {
        if (!view || !view.players) return 0;
        if (typeof view.currentPlayer === 'number') return view.currentPlayer;
        const i = view.players.findIndex((p) => p && p.isActive);
        return i < 0 ? 0 : i;
    }

    /* Décompte animé des scores (façon TV) */
    function setNum(el, val) {
        if (!el) return;
        const old = el._val;
        el._val = val;
        if (el._raf) cancelAnimationFrame(el._raf);
        if (typeof val !== 'number' || typeof old !== 'number' || old === val || reducedMotion()) {
            el.textContent = val == null ? '' : val;
            return;
        }
        el.classList.remove('is-changed');
        void el.offsetWidth;
        el.classList.add('is-changed');
        const t0 = performance.now();
        const dur = 460;
        const step = (now) => {
            const t = Math.min(1, (now - t0) / dur);
            const e = 1 - Math.pow(1 - t, 3);
            el.textContent = Math.round(old + (val - old) * e);
            if (t < 1) el._raf = requestAnimationFrame(step);
        };
        el._raf = requestAnimationFrame(step);
    }

    /* ---------- Squelette du scorebug ---------- */
    function buildSkeleton(view) {
        const mode = view.mode || 'x01';
        const players = view.players || [];
        let rows = '';
        players.forEach((p, i) => {
            rows += `
            <div class="sb-row" data-i="${i}">
                <span class="sb-swatch"></span>
                <span class="sb-who">
                    <span class="sb-name"><span class="sb-turn">${ICON.dart}</span><span class="sb-name-txt"></span><span class="sb-tag" hidden>IA</span></span>
                    <span class="sb-subline"><span class="sb-id" aria-hidden="true" hidden></span><span class="sb-sub"></span></span>
                </span>
                <span class="sb-legs" ${players.length < 2 ? 'hidden' : ''}><small>M</small><b></b></span>
                <span class="sb-score"><small class="sb-cap" hidden></small><b></b></span>
            </div>`;
        });
        let cricket = '';
        if (mode === 'cricket') {
            cricket = `<div class="sb-cricket" role="table" aria-label="Marques Cricket">
                <div class="sbc-row sbc-head" role="row"><span></span>${CRICKET_NUMS.map((n) => `<span role="columnheader">${n === 25 ? 'B' : n}</span>`).join('')}</div>
                ${players.map((p, i) => `<div class="sbc-row" role="row" data-i="${i}"><span class="sbc-sw"></span>${CRICKET_NUMS.map((n) => `<span class="sbc-cell" data-n="${n}" role="cell"></span>`).join('')}</div>`).join('')}
            </div>`;
        }
        hudEl.innerHTML = `
            <section class="sb" data-mode="${esc(mode)}" aria-label="Tableau des scores">
                <header class="sb-head"><span class="sb-format"></span><span class="sb-leg"></span></header>
                <div class="sb-rows">${rows}</div>
                ${cricket}
                <div class="sb-visit" aria-label="Volée en cours">
                    <span class="pill"></span><span class="pill"></span><span class="pill"></span>
                    <span class="sb-total"></span>
                </div>
                <div class="sb-route" hidden><span class="sb-route-label">Finish</span><span class="sb-chips"></span></div>
            </section>`;
        prevVisitLen = 0;
        applyContext();
    }

    function markSvg(n) {
        if (!n) return '';
        const slash = '<path d="M5 19L19 5"/>';
        const cross = '<path d="M5 19L19 5M5 5l14 14"/>';
        if (n === 1) return `<svg viewBox="0 0 24 24" class="mk mk1">${slash}</svg>`;
        if (n === 2) return `<svg viewBox="0 0 24 24" class="mk mk2">${cross}</svg>`;
        return `<svg viewBox="0 0 24 24" class="mk mk3"><circle cx="12" cy="12" r="9.5"/>${cross}</svg>`;
    }
    function cricketMarks(p) {
        const md = (p && p.modeData) || {};
        const src = md.marks || md.closed || md;
        const out = {};
        CRICKET_NUMS.forEach((n) => {
            let v = src[n];
            if (v == null && n === 25) v = src.bull != null ? src.bull : src.BULL;
            out[n] = Math.max(0, Math.min(3, Number(v) || 0));
        });
        return out;
    }
    function atcTarget(p) {
        const md = (p && p.modeData) || {};
        const t = md.target != null ? md.target : (md.next != null ? md.next : md.current);
        if (t == null) return null;
        if (t === 25 || t === 'BULL' || t > 20) return 'BULL';
        return Number(t) || t;
    }

    /* ---------- Rendu ---------- */
    function render(view) {
        if (!hudEl || !view || !Array.isArray(view.players) || !view.players.length) return;
        lastView = view;
        const mode = view.mode || 'x01';
        const key = mode + ':' + view.players.length;
        if (key !== skeletonKey) { skeletonKey = key; buildSkeleton(view); }

        const players = view.players;
        const act = activeIndex(view);
        const solo = players.length < 2;

        // En-tête : format + manche
        const legsPlayed = players.reduce((s, p) => s + (Number(p.legs) || 0), 0);
        const legNo = Number(view.legNumber) || (legsPlayed + 1);
        let modeLabel;
        if (mode === 'x01') modeLabel = String(view.startScore || 501) + (view.doubleOut === false ? ' · Simple out' : '');
        else modeLabel = mode === 'cricket' ? 'Cricket' : mode === 'atc' ? "Tour de l'horloge" : mode === 'practice' ? 'Entraînement' : (view.modeLabel || '');
        hudEl.querySelector('.sb-format').textContent = mode === 'practice' ? 'Entraînement libre' : solo ? modeLabel + ' · Solo' : modeLabel + ' · ' + legsLabel(view.legsToWin);
        const legEl = hudEl.querySelector('.sb-leg');
        if (view.phase === 'match-over') legEl.textContent = 'Terminé';
        else legEl.textContent = (view.legsToWin > 1 && !solo) ? 'Manche ' + legNo : '';

        // Lignes joueurs
        players.forEach((p, i) => {
            const row = hudEl.querySelector(`.sb-row[data-i="${i}"]`);
            if (!row) return;
            const isActive = i === act && view.phase !== 'match-over';
            row.classList.toggle('is-active', isActive);
            row.classList.toggle('is-thinking', isActive && view.phase === 'ai-turn');
            row.classList.toggle('is-winner', view.winner === i);
            row.style.setProperty('--pc', p.color || (i === 0 ? '#ffb81c' : '#5aa9ff'));
            const full = p.name || ('Joueur ' + (i + 1));
            const nameEl = row.querySelector('.sb-name-txt');
            nameEl.textContent = tvName(full);
            nameEl.title = full;
            const idEl = row.querySelector('.sb-id');
            const idKey = (p.country || '') + '|' + (p.style || '');
            if (idEl && idEl.dataset.k !== idKey) {
                idEl.dataset.k = idKey;
                idEl.innerHTML = (p.country && DP.Flags ? DP.Flags.svg(p.country) : '')
                    + (p.style && DP.StyleLogos ? DP.StyleLogos.img(p.style, 'sb-logo') : '');
                idEl.hidden = !idEl.innerHTML;
            }
            row.querySelector('.sb-tag').hidden = !p.isAI;
            const legs = row.querySelector('.sb-legs b');
            if (legs) legs.textContent = Number(p.legs) || 0;

            const sub = row.querySelector('.sb-sub');
            const cap = row.querySelector('.sb-cap');
            const scoreEl = row.querySelector('.sb-score b');
            if (mode === 'atc') {
                const t = atcTarget(p);
                const n = Number(p.dartsThrown) || 0;
                sub.textContent = n ? n + (n > 1 ? ' fléchettes' : ' fléchette') : 'Prochaine cible';
                cap.hidden = false; cap.textContent = 'Cible';
                setNum(scoreEl, t == null ? (p.score != null ? p.score : '–') : t);
            } else if (mode === 'cricket') {
                const mpr = p.stats && typeof p.stats.mpr === 'number' ? p.stats.mpr : null;
                sub.textContent = isActive && view.phase === 'ai-turn' ? 'réfléchit…' : (mpr != null && p.dartsThrown ? fmtAvg(mpr) + ' marques/tour' : 'Cricket');
                cap.hidden = false; cap.textContent = 'Pts';
                setNum(scoreEl, Number(p.modeData && p.modeData.points != null ? p.modeData.points : p.score) || 0);
            } else {
                sub.textContent = isActive && view.phase === 'ai-turn' ? 'réfléchit…' : 'Moy. ' + fmtAvg(p.average);
                cap.hidden = mode !== 'practice';
                if (mode === 'practice') cap.textContent = 'Pts';
                setNum(scoreEl, p.score != null ? p.score : 0);
            }
        });

        // Grille Cricket
        if (mode === 'cricket') {
            const all = players.map(cricketMarks);
            players.forEach((p, i) => {
                const r = hudEl.querySelector(`.sbc-row[data-i="${i}"]`);
                if (!r) return;
                r.classList.toggle('is-active', i === act);
                r.querySelector('.sbc-sw').style.background = p.color || (i === 0 ? '#ffb81c' : '#5aa9ff');
                CRICKET_NUMS.forEach((n) => {
                    const c = r.querySelector(`.sbc-cell[data-n="${n}"]`);
                    const m = all[i][n];
                    if (c._m !== m) { c._m = m; c.innerHTML = markSvg(m); if (m) c.classList.add('pop'); }
                    c.classList.toggle('is-dead', all.every((pm) => pm[n] >= 3));
                });
            });
        }

        // Volée en cours
        const visit = Array.isArray(view.visit) ? view.visit : [];
        if (visit.length < prevVisitLen) visitBust = false;
        const pills = hudEl.querySelectorAll('.sb-visit .pill');
        pills.forEach((el, i) => {
            const hit = visit[i];
            el.className = 'pill' + (hit ? ' is-hit ' + ringClass(hit) : '') + (hit && i >= prevVisitLen ? ' pop' : '');
            el.textContent = hit ? (hit.label || hit.points) : '';
            el.setAttribute('aria-label', hit ? 'Fléchette ' + (i + 1) + ' : ' + (hit.label || hit.points) : 'Fléchette ' + (i + 1) + ' à lancer');
        });
        prevVisitLen = visit.length;
        const visitEl = hudEl.querySelector('.sb-visit');
        visitEl.classList.toggle('is-bust', visitBust);
        const total = hudEl.querySelector('.sb-total');
        if (visitBust) total.textContent = 'BUST';
        else total.textContent = visit.length ? (view.visitTotal != null ? view.visitTotal : visit.reduce((s, h) => s + (Number(h.points) || 0), 0)) : '';

        // Bannière d'information du moteur (fin de manche)
        const b = view.banner;
        if (b && typeof b === 'object' && b.id !== lastBannerId) {
            lastBannerId = b.id;
            if (b.kind === 'leg' && visible) showBanner({ tone: 'gold', kicker: 'Manche remportée', big: String(b.text || '').replace(/^MANCHE\s+/i, ''), small: b.sub ? 'Manches : ' + b.sub : '', prio: 4, ms: 2000 });
        }

        // Route de checkout
        const routeEl = hudEl.querySelector('.sb-route');
        let tokens = [];
        const ap = players[act];
        if (mode === 'x01' && ap && view.phase !== 'match-over' && !visitBust) {
            const dartsLeft = 3 - visit.length;
            if (ap.checkout) tokens = normalizeRoute(ap.checkout);
            else if (typeof ap.score === 'number' && ap.score <= 170 && ap.score > 1) {
                tokens = normalizeRoute(computeRoute(ap.score, view.doubleOut !== false, dartsLeft));
                if (tokens.length > dartsLeft) tokens = [];
            }
        }
        routeEl.hidden = !tokens.length;
        if (tokens.length) {
            const html = tokens.map((t) => `<span class="chip">${esc(t)}</span>`).join('');
            const chips = routeEl.querySelector('.sb-chips');
            if (chips.innerHTML !== html) chips.innerHTML = html;
        }
    }

    /* ---------- Bannières ---------- */
    let current = null;
    let queue = [];

    function tonWord(v) {
        if (typeof v !== 'number' || v < 100) return 'TON';
        if (v === 100) return 'TON';
        return 'TON ' + (v - 100);
    }
    function playerName(i) {
        const p = lastView && lastView.players && lastView.players[i];
        return p ? p.name : '';
    }

    function specFor(m) {
        const v = typeof m.value === 'number' ? m.value : null;
        switch (m.type) {
            case '180': return { tone: 'gold', kicker: playerName(m.playerIndex), big: '180', small: 'Le maximum !', prio: 6, ms: 2300, fx: 'shine' };
            case 'ton40': return { tone: 'gold', kicker: tonWord(v), big: v != null ? String(v) : '140+', prio: 3, ms: 1500 };
            case 'ton': return { tone: 'light', kicker: tonWord(v), big: v != null ? String(v) : '100+', prio: 2, ms: 1300 };
            case 'high-checkout': return { tone: 'green', kicker: 'High finish', big: v != null ? String(v) : 'FINISH', small: playerName(m.playerIndex), prio: 7, ms: 2400, fx: 'shine' };
            case 'checkout': return { tone: 'green', kicker: 'Game shot', big: v != null ? String(v) : 'CHECKOUT', small: playerName(m.playerIndex), prio: 5, ms: 1900 };
            case 'bust': return { tone: 'red', big: 'BUST', small: 'Score annulé', prio: 4, ms: 1300 };
            case 'match-dart': return { tone: 'gold', low: true, kicker: playerName(m.playerIndex), big: 'Match dart', prio: 4, ms: 1700, fx: 'pulse' };
            case 'leg-dart': return { tone: 'light', toast: true, low: true, big: 'Pour la manche', prio: 2, ms: 1300 };
            case 'bull': return { tone: 'red', big: 'BULL !', prio: 2, ms: 1100 };
            case 'nine-darter-alive': return { tone: 'gold', low: true, kicker: 'En route vers', big: '9 fléchettes', prio: 3, ms: 1800, fx: 'pulse' };
            case 'bounce-out': return { tone: 'light', toast: true, low: true, big: 'Rebond !', prio: 1, ms: 900 };
            case 'miss-board': return { tone: 'light', toast: true, low: true, big: 'Hors cible', prio: 1, ms: 900 };
            case 'closed': return { tone: 'green', toast: true, low: true, big: m.text || ((m.value === 25 ? 'Bull' : m.value) + ' fermé'), prio: 2, ms: 1100 };
            case 'streak': return { tone: 'gold', toast: true, low: true, big: m.text || 'Dans la zone', prio: 3, ms: 1600, fx: 'shine' };
            case 'double-missed': return null; // le son / commentateur s'en chargent
            case 'triple20': return null; // trop fréquent : le rendu canvas suffit
            default: return m.text ? { tone: 'light', toast: true, big: m.text, prio: 1, ms: 1100 } : null;
        }
    }

    function showBanner(spec) {
        if (!bannerLayer || !spec) return;
        if (current) {
            if (spec.prio > current.prio) { dismiss(current, true); }
            else {
                if (performance.now() - current.t0 < 400) return; // doublon (ex. checkout + high-checkout)
                queue.push(spec);
                queue.sort((a, b) => b.prio - a.prio);
                queue = queue.slice(0, 2);
                return;
            }
        }
        const el = document.createElement('div');
        el.className = 'banner tone-' + spec.tone + (spec.toast ? ' is-toast' : '') + (spec.fx ? ' fx-' + spec.fx : '');
        el.setAttribute('role', 'status');
        el.innerHTML = `<div class="banner-in">
            ${spec.kicker ? `<div class="banner-kicker">${esc(spec.kicker)}</div>` : ''}
            <div class="banner-big">${esc(spec.big)}</div>
            ${spec.small ? `<div class="banner-small">${esc(spec.small)}</div>` : ''}
        </div>`;
        (spec.low && lowLayer ? lowLayer : bannerLayer).appendChild(el);
        void el.offsetWidth;
        el.classList.add('is-in');
        const entry = { el, prio: spec.prio, t0: performance.now(), timer: 0 };
        entry.timer = setTimeout(() => dismiss(entry, false), spec.ms || 1400);
        current = entry;
    }

    function dismiss(entry, replaced) {
        if (!entry) return;
        clearTimeout(entry.timer);
        entry.el.classList.remove('is-in');
        entry.el.classList.add('is-out');
        setTimeout(() => entry.el.remove(), 320);
        if (current === entry) current = null;
        if (!replaced && queue.length) {
            const next = queue.shift();
            setTimeout(() => showBanner(next), 120);
        }
    }

    function clearBanners() {
        queue = [];
        if (current) dismiss(current, true);
        if (bannerLayer) bannerLayer.innerHTML = '';
        if (lowLayer) lowLayer.innerHTML = '';
    }

    /* ---------- Tutoriel (première partie) ---------- */
    const TUTO_STEPS = [
        {
            title: 'Visez',
            text: 'Déplacez la souris (ou le doigt, ou les flèches) : le cercle montre où la fléchette peut tomber.',
            art: '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="t-board"/><circle cx="40" cy="40" r="22" class="t-ring"/><circle cx="40" cy="40" r="6" class="t-bull"/><g class="t-aim"><circle cx="48" cy="30" r="10" class="t-spread"/><path d="M48 22v16M40 30h16" class="t-cross"/></g></svg>'
        },
        {
            title: 'Retenez votre souffle',
            text: 'Maintenez le clic (ou le doigt, ou Espace) : le cercle se resserre.',
            art: '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="t-board"/><circle cx="40" cy="40" r="20" class="t-spread t-shrink"/><path d="M40 30v20M30 40h20" class="t-cross"/></svg>'
        },
        {
            title: 'Relâchez au plus serré',
            text: 'Lâchez quand le cercle est le plus petit. Trop tard, le bras se met à trembler.',
            art: '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="t-board"/><circle cx="40" cy="40" r="20" class="t-spread t-breath"/><circle cx="40" cy="40" r="5" class="t-sweet-dot"/><path d="M40 30v20M30 40h20" class="t-cross"/></svg>'
        }
    ];

    function showTutorial(onDone) {
        if (!overlayEl) { if (onDone) onDone(); return; }
        closeTutorial();
        let step = 0;
        tutoEl = document.createElement('div');
        tutoEl.className = 'tuto';
        tutoEl.setAttribute('role', 'dialog');
        tutoEl.setAttribute('aria-label', 'Tutoriel');
        const finish = () => {
            closeTutorial();
            try { DP.Settings.set('tutorialDone', true); } catch (err) { /* ignore */ }
            if (onDone) onDone();
        };
        const draw = () => {
            const s = TUTO_STEPS[step];
            const last = step === TUTO_STEPS.length - 1;
            tutoEl.innerHTML = `
                <div class="tuto-art">${s.art}</div>
                <div class="tuto-body">
                    <div class="tuto-step">Étape ${step + 1} / ${TUTO_STEPS.length}</div>
                    <h3 class="tuto-title">${esc(s.title)}</h3>
                    <p class="tuto-text">${esc(s.text)}</p>
                    <div class="tuto-actions">
                        <button type="button" class="btn btn--ghost btn--sm" data-tuto="skip">Passer</button>
                        <button type="button" class="btn btn--primary btn--sm" data-tuto="next">${last ? 'À moi de jouer' : 'Suivant'}</button>
                    </div>
                </div>`;
            const nextBtn = tutoEl.querySelector('[data-tuto="next"]');
            if (nextBtn) nextBtn.focus({ preventScroll: true });
        };
        tutoEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tuto]');
            if (!b) return;
            if (b.dataset.tuto === 'skip') return finish();
            step++;
            if (step >= TUTO_STEPS.length) finish(); else draw();
        });
        overlayEl.appendChild(tutoEl);
        draw();
    }
    function closeTutorial() {
        if (tutoEl) { tutoEl.remove(); tutoEl = null; }
    }

    /* ---------- Init / API ---------- */
    function init() {
        hudEl = document.getElementById('hud');
        overlayEl = document.getElementById('stage-overlay');
        if (!overlayEl) {
            const stage = document.getElementById('stage');
            if (stage) {
                overlayEl = document.createElement('div');
                overlayEl.id = 'stage-overlay';
                stage.appendChild(overlayEl);
            }
        }
        if (!hudEl || !overlayEl) return;
        overlayEl.innerHTML = `
            <div class="banners" aria-live="polite"></div>
            <div class="banners banners--low" aria-live="polite"></div>
            <button type="button" class="hud-pause" aria-label="Pause (Échap)" title="Pause (Échap)">${ICON.pause}</button>`;
        bannerLayer = overlayEl.querySelector('.banners');
        lowLayer = overlayEl.querySelector('.banners--low');
        overlayEl.querySelector('.hud-pause').addEventListener('click', () => {
            if (DP.UI && typeof DP.UI.pause === 'function') DP.UI.pause();
        });

        DP.bus.on('state:changed', (p) => p && p.view && render(p.view));
        DP.bus.on('match:start', (p) => { reset(); if (p && p.view) render(p.view); });
        DP.bus.on('turn:start', () => {
            visitBust = false;
            if (hudEl) hudEl.querySelector('.sb-visit') && hudEl.querySelector('.sb-visit').classList.remove('is-bust');
        });
        DP.bus.on('dart:landed', (p) => { if (p && p.bust) visitBust = true; });
        DP.bus.on('moment', (m) => { if (visible && m && m.type != null) showBanner(specFor({ ...m, type: String(m.type) })); });
        DP.bus.on('match:won', (p) => {
            if (!visible || !p) return;
            const v = p.view || lastView;
            const w = v && v.players && v.players[p.winnerIndex];
            if (v && v.players && v.players.length > 1) {
                showBanner({ tone: 'gold', kicker: 'Game shot et le match', big: w ? w.name : 'VICTOIRE', prio: 9, ms: 2400, fx: 'shine' });
            } else {
                showBanner({ tone: 'green', kicker: 'Terminé', big: 'BIEN JOUÉ', prio: 9, ms: 2000 });
            }
        });
    }

    function reset() {
        skeletonKey = '';
        lastView = null;
        prevVisitLen = 0;
        visitBust = false;
        clearBanners();
        if (hudEl) hudEl.innerHTML = '';
    }

    function setVisible(on) {
        visible = !!on;
        if (!visible) { clearBanners(); closeTutorial(); }
    }

    DP.HUD = {
        init,
        render,
        reset,
        setVisible,
        showBanner,
        bannerFor: (moment) => showBanner(specFor(moment)),
        showTutorial,
        closeTutorial,
        isTutorialOpen: () => !!tutoEl,
        getLastView: () => lastView,
        setContext,
        getContext: () => context
    };
})(window.DP);
