/* DARTS PRO v2 — Écrans : menu, configuration, pause, résultats, options, aide.
   Propriétaire : équipe UI. Voir ARCHITECTURE.md. */
(function (DP) {
    'use strict';

    const esc = (s) => DP.util.escapeHtml(s == null ? '' : s);
    const S = DP.Settings;

    /* ---------- Icônes SVG inline ---------- */
    const svg = (body, extra) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra || ''}>${body}</svg>`;
    const ICON = {
        play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
        target: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'),
        trophy: svg('<path d="M7 4h10v4a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 13v4M8 20h8M9.5 17h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        gear: svg('<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        help: svg('<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.3-2.7 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.2" fill="currentColor"/>'),
        back: svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
        lock: svg('<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/>'),
        restart: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
        exit: svg('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
        users: svg('<circle cx="9" cy="8" r="3.5" fill="currentColor"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0z" fill="currentColor"/><circle cx="17" cy="9" r="2.8" fill="currentColor" opacity=".6"/><path d="M15.5 13.6A5.5 5.5 0 0 1 21.5 20h-4" fill="currentColor" opacity=".6"/>'),
        check: svg('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
        star: '<svg viewBox="0 0 24 24" aria-hidden="true" class="star"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>',
        mic: svg('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        dart: svg('<path d="M3 21l7.5-7.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M10 14l7-7 2 .5.5 2-7 7z" fill="currentColor"/><path d="M17 7l2-4 2 2-4 2z" fill="currentColor"/>')
    };

    /* ---------- Données de repli ---------- */
    const FALLBACK_PROFILES = [
        { id: 'rookie', name: 'Léo Marchand', nickname: 'Le Rookie', level: 1, avg: 42, color: '#5aa9ff' },
        { id: 'club', name: 'Sandra Vidal', nickname: 'La Régulière', level: 2, avg: 56, color: '#2bd46a' },
        { id: 'pub', name: 'Marco Bellini', nickname: 'Le Patron du pub', level: 3, avg: 68, color: '#ff9f1c' },
        { id: 'pro', name: 'Dave Kerrigan', nickname: 'Le Marteau', level: 4, avg: 84, color: '#ff4d6d' },
        { id: 'elite', name: 'Viktor Lenz', nickname: 'Le Métronome', level: 5, avg: 98, color: '#b48cff' }
    ];
    const FALLBACK_THEMES = [{ id: 'pro', label: 'Pro TV' }, { id: 'pub', label: 'Pub' }, { id: 'neon', label: 'Néon' }];

    const MODES_VERSUS = [
        { id: '501', label: '501', desc: 'Descendez de 501 à zéro, en finissant sur un double. Le classique.' },
        { id: '301', label: '301', desc: 'Comme le 501, en plus court et plus nerveux.' },
        { id: 'cricket', label: 'Cricket', desc: 'Fermez 15 à 20 et le Bull (3 marques), puis marquez sur les numéros encore ouverts.' },
        { id: 'atc', label: "Tour de l'horloge", desc: "Touchez 1, 2, 3… jusqu'à 20 dans l'ordre, puis le Bull. Le plus rapide gagne." }
    ];
    const MODES_SOLO = [
        { id: 'practice', label: 'Libre', desc: 'Aucune règle : lancez, observez votre dispersion, travaillez vos triples.' },
        { id: '501', label: '501 solo', desc: 'Finissez 501 en le moins de fléchettes possible.' },
        { id: 'atc', label: "Tour de l'horloge", desc: "Touchez 1 à 20 dans l'ordre, puis le Bull. Idéal pour la précision." }
    ];

    /* ---------- État ---------- */
    let root = null;
    let screen = null;
    let returnTo = 'menu';
    let matchActive = false;
    let lastConfig = null;
    let resultsTimer = 0;
    let toastTimer = 0;
    let quitArmed = 0;
    let keyboardNav = false;
    const demo = /[?&]uidemo=1/.test(location.search);
    const setup = { kind: 'versus', mode: '501', legs: 3, doubleOut: true, opponent: null };

    const MODAL_SCREENS = ['setup', 'options', 'help', 'pause', 'results'];

    /* ---------- Aides ---------- */
    function profiles() {
        const list = DP.AI && Array.isArray(DP.AI.profiles) && DP.AI.profiles.length ? DP.AI.profiles : FALLBACK_PROFILES;
        return list.slice().sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0) || (Number(a.avg) || 0) - (Number(b.avg) || 0));
    }
    function stars(p, maxLevel) {
        let lv = Number(p.level);
        if (!lv) {
            const a = Number(p.avg) || 0;
            lv = a < 50 ? 1 : a < 62 ? 2 : a < 75 ? 3 : a < 90 ? 4 : 5;
        } else if (maxLevel > 5) lv = Math.ceil(lv / maxLevel * 5);
        return Math.max(1, Math.min(5, lv));
    }
    function starsHtml(n) {
        let h = '';
        for (let i = 0; i < 5; i++) h += ICON.star.replace('class="star"', `class="star${i < n ? ' on' : ''}"`);
        return `<span class="stars" aria-label="Niveau ${n} sur 5">${h}</span>`;
    }
    function themes() {
        return DP.Render && Array.isArray(DP.Render.themes) && DP.Render.themes.length ? DP.Render.themes : FALLBACK_THEMES;
    }
    function playerName() {
        const n = String(S.get('playerName') || '').trim();
        return n || 'Joueur 1';
    }
    /* ---------- Carrière (DP.CareerUI) ---------- */
    function careerReady() { return !!(DP.CareerUI && typeof DP.CareerUI.open === 'function'); }
    function careerExists() {
        try { return !!(DP.CareerUI && DP.CareerUI.hasSave && DP.CareerUI.hasSave()); } catch (err) { return false; }
    }
    function careerMatch() {
        try { return !!(DP.CareerUI && DP.CareerUI.isMatchActive && DP.CareerUI.isMatchActive()); } catch (err) { return false; }
    }
    function safeView() {
        try { return DP.Match && typeof DP.Match.getView === 'function' ? DP.Match.getView() : null; } catch (err) { return null; }
    }
    function fmt1(v) { return typeof v === 'number' && isFinite(v) ? v.toFixed(1).replace('.', ',') : '–'; }
    function fireResize() {
        requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))));
    }
    function toast(msg) {
        let el = document.getElementById('ui-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'ui-toast';
            el.className = 'toast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-on'), 2600);
    }

    /* ---------- Gabarits d'écrans ---------- */
    function panelHead(title, backLabel) {
        return `<header class="panel-head">
            <button type="button" class="btn btn--ghost btn--icon" data-action="back" aria-label="${esc(backLabel || 'Retour')}">${ICON.back}</button>
            <h2 class="panel-title">${esc(title)}</h2>
        </header>`;
    }

    function tplMenu() {
        return `
        <div class="menu">
            <div class="menu-brand">
                <div class="menu-kicker">${ICON.dart}<span>Le circuit vous attend</span></div>
                <h1 class="logo"><span>Darts</span><em>Pro</em></h1>
                <p class="menu-tag">Visez. Respirez. Finissez sur un double.</p>
            </div>
            <nav class="menu-list" aria-label="Menu principal">
                <button type="button" class="menu-item menu-item--primary" data-action="quick">
                    <span class="mi-icon">${ICON.play}</span>
                    <span class="mi-text"><span class="mi-title">Partie rapide</span><span class="mi-sub">Contre l'IA ou à deux sur ce poste</span></span>
                </button>
                <button type="button" class="menu-item" data-action="training">
                    <span class="mi-icon">${ICON.target}</span>
                    <span class="mi-text"><span class="mi-title">Entraînement</span><span class="mi-sub">Seul, sans pression</span></span>
                </button>
                <button type="button" class="menu-item" data-action="career"${careerReady() ? '' : ' aria-disabled="true"'}>
                    <span class="mi-icon">${ICON.trophy}</span>
                    <span class="mi-text"><span class="mi-title">Carrière</span><span class="mi-sub">Du bar au championnat du monde</span></span>
                    ${careerReady() ? (careerExists() ? '<span class="badge badge--gold">Reprendre</span>' : '<span class="badge badge--gold">Nouveau</span>') : '<span class="badge">Bientôt</span>'}
                </button>
                <button type="button" class="menu-item" data-action="options">
                    <span class="mi-icon">${ICON.gear}</span>
                    <span class="mi-text"><span class="mi-title">Options</span><span class="mi-sub">Son, cible, aide à la visée</span></span>
                </button>
            </nav>
            <div class="menu-foot">
                <button type="button" class="link" data-action="help">${ICON.help}<span>Règles et aide</span></button>
                ${DP.VoiceStudio ? `<button type="button" class="link" data-action="voice-studio">${ICON.mic}<span>Studio voix</span></button>` : ''}
                <button type="button" class="link" data-action="options"><span>Joueur :</span> <b class="menu-player">${esc(playerName())}</b></button>
            </div>
        </div>`;
    }

    function tplSetup() {
        const solo = setup.kind === 'solo';
        const modes = solo ? MODES_SOLO : MODES_VERSUS;
        const profs = profiles();
        const maxLevel = profs.reduce((m, p) => Math.max(m, Number(p.level) || 0), 0);
        const opps = profs.map((p) => `
            <button type="button" class="opp" data-action="pick-opp" data-id="${esc(p.id)}" style="--oc:${esc(p.color || '#5aa9ff')}">
                <span class="opp-check">${ICON.check}</span>
                ${DP.StyleLogos ? DP.StyleLogos.img(p.style, 'opp-logo') : ''}
                <span class="opp-name">${esc(p.name)}</span>
                <span class="opp-nick">« ${esc(p.nickname || 'Adversaire')} »</span>
                ${DP.Flags && p.countryCode ? `<span class="opp-country">${DP.Flags.svg(p.countryCode)}<span>${esc(p.country || '')}</span></span>` : ''}
                <span class="opp-meta">${starsHtml(stars(p, maxLevel))}<span class="opp-avg">Moy. <b>${esc(fmt1(Number(p.avg)))}</b></span></span>
            </button>`).join('');
        return `
        <div class="panel panel--wide">
            ${panelHead(solo ? 'Entraînement' : 'Partie rapide')}
            <div class="panel-body">
                <div class="field">
                    <div class="field-label" id="lbl-mode">Mode de jeu</div>
                    <div class="seg" role="group" aria-labelledby="lbl-mode">
                        ${modes.map((m) => `<button type="button" data-action="set-mode" data-val="${m.id}">${esc(m.label)}</button>`).join('')}
                    </div>
                    <p class="field-hint" data-ref="mode-desc"></p>
                </div>
                <div class="field-grid">
                    <div class="field" data-ref="legs-field" ${solo ? 'hidden' : ''}>
                        <div class="field-label" id="lbl-legs">Format</div>
                        <div class="seg seg--num" role="group" aria-labelledby="lbl-legs">
                            ${[1, 3, 5, 7].map((n) => `<button type="button" data-action="set-legs" data-val="${n}">${n}</button>`).join('')}
                        </div>
                        <p class="field-hint" data-ref="legs-desc"></p>
                    </div>
                    <div class="field" data-ref="double-field">
                        <div class="field-label" id="lbl-double">Finir sur un double</div>
                        <button type="button" class="switch-row" role="switch" data-action="toggle-double" aria-labelledby="lbl-double">
                            <span class="switch" aria-hidden="true"><span></span></span>
                            <span data-ref="double-txt"></span>
                        </button>
                    </div>
                </div>
                <div class="field" ${solo ? 'hidden' : ''}>
                    <div class="field-label">Adversaire</div>
                    <div class="opps">
                        ${opps}
                        <button type="button" class="opp opp--local" data-action="pick-opp" data-id="local" style="--oc:#c4ccd6">
                            <span class="opp-check">${ICON.check}</span>
                            <span class="opp-ico">${ICON.users}</span>
                            <span class="opp-name">2 joueurs</span>
                            <span class="opp-nick">En local, sur ce poste</span>
                        </button>
                    </div>
                </div>
            </div>
            <footer class="panel-foot">
                <p class="launch-sum" data-ref="summary"></p>
                <button type="button" class="btn btn--primary btn--lg" data-action="launch">${ICON.play}<span>Lancer</span></button>
            </footer>
        </div>`;
    }

    function updateSetup() {
        const el = root.querySelector('[data-screen="setup"]');
        if (!el) return;
        const solo = setup.kind === 'solo';
        const modes = solo ? MODES_SOLO : MODES_VERSUS;
        if (!modes.some((m) => m.id === setup.mode)) setup.mode = modes[0].id;
        const profs = profiles();
        if (!solo && setup.opponent !== 'local' && !profs.some((p) => p.id === setup.opponent)) {
            setup.opponent = (profs[Math.min(2, profs.length - 1)] || {}).id || 'local';
        }
        el.querySelectorAll('[data-action="set-mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.val === setup.mode)));
        el.querySelectorAll('[data-action="set-legs"]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.val) === setup.legs)));
        el.querySelectorAll('[data-action="pick-opp"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === setup.opponent)));
        const mode = modes.find((m) => m.id === setup.mode);
        el.querySelector('[data-ref="mode-desc"]').textContent = mode ? mode.desc : '';
        el.querySelector('[data-ref="legs-desc"]').textContent = setup.legs === 1 ? 'Une seule manche, tout se joue maintenant.' : `Premier à ${setup.legs} manches.`;
        const isX01 = setup.mode === '501' || setup.mode === '301';
        el.querySelector('[data-ref="double-field"]').hidden = !isX01;
        const sw = el.querySelector('[data-action="toggle-double"]');
        sw.setAttribute('aria-checked', String(setup.doubleOut));
        el.querySelector('[data-ref="double-txt"]').textContent = setup.doubleOut ? 'Oui — règle officielle' : 'Non — n’importe quelle zone';
        // Résumé du lancement
        let vs = '';
        if (!solo) {
            if (setup.opponent === 'local') vs = 'contre Joueur 2';
            else { const p = profs.find((x) => x.id === setup.opponent); vs = p ? 'contre ' + p.name : ''; }
        }
        const fmt = solo ? 'Solo' : (setup.legs === 1 ? '1 manche' : 'Premier à ' + setup.legs);
        el.querySelector('[data-ref="summary"]').innerHTML = `<b>${esc(mode ? mode.label : '')}</b> · ${esc(fmt)}${vs ? ' · ' + esc(vs) : ''}`;
    }

    function buildConfig() {
        const m = setup.mode;
        let mode = 'x01';
        let startScore = 501;
        if (m === '301') startScore = 301;
        else if (m === 'cricket') mode = 'cricket';
        else if (m === 'atc') mode = 'atc';
        else if (m === 'practice') mode = 'practice';
        const me = { name: playerName(), isAI: false };
        // Si une carrière existe, le joueur garde son drapeau et son style en partie rapide.
        try {
            const sh = DP.Career && DP.Career.exists && DP.Career.exists() && DP.Career.getPlayerSheet ? DP.Career.getPlayerSheet() : null;
            if (sh) { me.country = sh.country || null; me.style = sh.style || null; }
        } catch (e) { /* pas de carrière : pas d'identité */ }
        let players;
        if (setup.kind === 'solo') players = [me];
        else if (setup.opponent === 'local') players = [me, { name: me.name === 'Joueur 2' ? 'Joueur 1' : 'Joueur 2', isAI: false }];
        else {
            const p = profiles().find((x) => x.id === setup.opponent) || profiles()[0];
            players = [me, { name: p.name, isAI: true, aiProfileId: p.id }];
        }
        return {
            mode,
            startScore,
            doubleOut: mode === 'x01' ? !!setup.doubleOut : false,
            legsToWin: setup.kind === 'solo' ? 1 : setup.legs,
            players
        };
    }

    function tplOptions() {
        const canPreview = !!(DP.Audio && typeof DP.Audio.preview === 'function');
        const toggle = (key, label, hint, sample) => `
            <div class="opt-row">
                <div class="opt-txt"><span class="opt-label" id="lbl-${key}">${esc(label)}</span><span class="opt-hint">${esc(hint)}</span></div>
                ${canPreview && sample ? `<button type="button" class="btn btn--ghost btn--sm" data-action="preview" data-sample="${sample}" aria-label="Tester : ${esc(label)}">Tester</button>` : ''}
                <button type="button" class="switch-btn" role="switch" data-action="set-bool" data-key="${key}" aria-labelledby="lbl-${key}"><span class="switch" aria-hidden="true"><span></span></span></button>
            </div>`;
        return `
        <div class="panel">
            ${panelHead('Options')}
            <div class="panel-body">
                <div class="field">
                    <label class="field-label" for="opt-name">Nom du joueur</label>
                    <input id="opt-name" class="input" type="text" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(playerName())}">
                </div>
                <div class="field">
                    <div class="field-label">Ambiance</div>
                    <div class="opt-list">
                        ${toggle('sound', 'Effets sonores', 'Impacts, lancers, interface', 'fanfare')}
                        ${toggle('crowd', 'Foule', 'Ambiance de salle, réactions du public', 'crowd')}
                        ${toggle('commentary', 'Commentateur', 'L’annonceur au micro', 'voice')}
                        ${DP.VoiceStudio ? `<div class="opt-row">
                            <div class="opt-txt"><span class="opt-label">Studio voix</span><span class="opt-hint">Enregistrez vous-même la voix de l’arbitre</span></div>
                            <button type="button" class="btn btn--sm" data-action="voice-studio">${ICON.mic}<span>Ouvrir</span></button>
                        </div>` : ''}
                    </div>
                </div>
                <div class="field">
                    <div class="field-label" id="lbl-assist">Aide à la visée</div>
                    <div class="seg" role="group" aria-labelledby="lbl-assist">
                        <button type="button" data-action="set-val" data-key="aimAssist" data-val="large">Large</button>
                        <button type="button" data-action="set-val" data-key="aimAssist" data-val="normal">Normale</button>
                        <button type="button" data-action="set-val" data-key="aimAssist" data-val="pro">Pro</button>
                    </div>
                    <p class="field-hint" data-ref="assist-desc"></p>
                </div>
                <div class="field">
                    <div class="field-label" id="lbl-theme">Thème de la cible</div>
                    <div class="seg" role="group" aria-labelledby="lbl-theme">
                        ${themes().map((t) => `<button type="button" data-action="set-val" data-key="theme" data-val="${esc(t.id)}">${esc(t.label || t.id)}</button>`).join('')}
                    </div>
                </div>
            </div>
            <footer class="panel-foot"><button type="button" class="btn btn--primary" data-action="back">Terminé</button></footer>
        </div>`;
    }

    function updateOptions() {
        const el = root.querySelector('[data-screen="options"]');
        if (!el) return;
        el.querySelectorAll('[data-action="set-bool"]').forEach((b) => b.setAttribute('aria-checked', String(!!S.get(b.dataset.key))));
        el.querySelectorAll('[data-action="set-val"]').forEach((b) => b.setAttribute('aria-pressed', String(String(S.get(b.dataset.key)) === b.dataset.val)));
        const a = S.get('aimAssist');
        el.querySelector('[data-ref="assist-desc"]').textContent =
            a === 'large' ? 'Zone de dispersion généreuse : idéal pour découvrir.' :
            a === 'pro' ? 'Aucune indulgence : la cible comme sur le circuit.' :
            'Le bon équilibre entre plaisir et précision.';
    }

    function tplHelp() {
        const dash = (r, a, b, w) => {
            const c = 2 * Math.PI * r;
            const seg = c / 20;
            return `<circle r="${r}" fill="none" stroke="${a}" stroke-width="${w}"/><circle r="${r}" fill="none" stroke="${b}" stroke-width="${w}" stroke-dasharray="${seg.toFixed(3)} ${seg.toFixed(3)}"/>`;
        };
        const board = `<svg viewBox="-104 -104 208 208" class="help-board" aria-hidden="true"><g transform="rotate(-99)">
            ${dash(78.75, '#1b2029', '#efe4cf', 29.5)}${dash(96.75, '#e23b3b', '#1fa463', 6.5)}
            ${dash(34, '#1b2029', '#efe4cf', 47)}${dash(60.75, '#e23b3b', '#1fa463', 6.5)}</g>
            <circle r="10.5" fill="#1fa463"/><circle r="4.4" fill="#e23b3b"/>
            <circle r="101" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.5"/></svg>`;
        return `
        <div class="panel panel--wide">
            ${panelHead('Règles et aide')}
            <div class="panel-body help">
                <section class="help-card help-card--board">
                    ${board}
                    <div>
                        <h3>Les zones</h3>
                        <ul class="legend">
                            <li><i style="background:#efe4cf"></i><b>Simple</b> la valeur du numéro</li>
                            <li><i style="background:#1fa463"></i><b>Triple</b> anneau intérieur, ×3 (T20 = 60)</li>
                            <li><i style="background:#e23b3b"></i><b>Double</b> anneau extérieur, ×2 (D16 = 32)</li>
                            <li><i class="dot-bull"></i><b>Bull</b> 25 à l'extérieur, 50 au centre</li>
                        </ul>
                    </div>
                </section>
                <section class="help-card">
                    <h3>Le lancer</h3>
                    <ol class="steps">
                        <li><b>Visez</b> avec la souris ou le doigt : le cercle montre votre dispersion.</li>
                        <li><b>Maintenez</b> pour retenir votre souffle : le cercle se resserre.</li>
                        <li><b>Relâchez</b> quand il est le plus serré. Trop tard, le bras tremble.</li>
                    </ol>
                </section>
                <section class="help-card">
                    <h3>Les modes</h3>
                    <dl class="modes">
                        <dt>501 / 301</dt><dd>Atteignez zéro pile. La dernière fléchette doit toucher un double (ou le Bull). Dépasser = <b class="t-red">bust</b>, la volée est annulée.</dd>
                        <dt>Cricket</dt><dd>Fermez 15 à 20 et le Bull avec 3 marques chacun. Un numéro fermé chez vous mais ouvert chez l'adversaire rapporte des points.</dd>
                        <dt>Tour de l'horloge</dt><dd>Touchez 1 à 20 dans l'ordre, puis le Bull.</dd>
                    </dl>
                </section>
                <section class="help-card">
                    <h3>Raccourcis</h3>
                    <p><kbd>Espace</kbd> maintenir / relâcher, <kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> viser, <kbd>Échap</kbd> pause. Le tableau affiche la <b class="t-green">route de finish</b> conseillée dès qu'un checkout est possible.</p>
                </section>
            </div>
        </div>`;
    }

    function tplPause() {
        return `
        <div class="panel panel--narrow">
            <header class="panel-head panel-head--center"><h2 class="panel-title">Pause</h2></header>
            <div class="panel-body">
                <p class="pause-sum" data-ref="pause-sum"></p>
                <div class="stack">
                    <button type="button" class="btn btn--primary btn--lg btn--block" data-action="resume">${ICON.play}<span>Reprendre</span></button>
                    <button type="button" class="btn btn--block" data-action="restart" data-ref="restart">${ICON.restart}<span>Recommencer</span></button>
                    <button type="button" class="btn btn--block" data-action="options">${ICON.gear}<span>Options</span></button>
                    <button type="button" class="btn btn--block" data-action="help">${ICON.help}<span>Règles</span></button>
                    <button type="button" class="btn btn--danger btn--block" data-action="quit">${ICON.exit}<span data-ref="quit-txt">Quitter le match</span></button>
                </div>
            </div>
        </div>`;
    }

    function updatePause() {
        const el = root.querySelector('[data-screen="pause"] [data-ref="pause-sum"]');
        if (!el) return;
        const v = safeView() || (DP.HUD && DP.HUD.getLastView && DP.HUD.getLastView());
        if (!v || !v.players) { el.textContent = ''; return; }
        if (v.players.length > 1) {
            const [a, b] = v.players;
            el.innerHTML = `<span>${esc(a.name)}</span><b>${Number(a.legs) || 0} – ${Number(b.legs) || 0}</b><span>${esc(b.name)}</span>`;
        } else {
            el.innerHTML = `<span>${esc(v.modeLabel || 'Entraînement')}</span>`;
        }
        const career = careerMatch();
        const q = root.querySelector('[data-ref="quit-txt"]');
        if (q) q.textContent = career ? 'Abandonner le match (défaite)' : 'Quitter le match';
        const rs = root.querySelector('[data-screen="pause"] [data-ref="restart"]');
        if (rs) rs.hidden = career;
        quitArmed = 0;
    }

    /* ---------- Résultats ---------- */
    function statRows(mode) {
        const pct = (p) => {
            const s = p.stats || {};
            const t = Number(s.doublesThrown) || 0;
            if (!t) return null;
            if (typeof s.doublePct === 'number') return { v: s.doublePct, txt: `${Math.round(s.doublePct)} %`, sub: `${Number(s.doublesHit) || 0}/${t}` };
            return { v: (Number(s.doublesHit) || 0) / t * 100, txt: `${Math.round((Number(s.doublesHit) || 0) / t * 100)} %`, sub: `${Number(s.doublesHit) || 0}/${t}` };
        };
        const num = (get, dec) => (p) => {
            const v = get(p);
            if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return null;
            const n = Number(v);
            return { v: n, txt: dec ? fmt1(n) : String(Math.round(n)) };
        };
        const st = (k) => (p) => (p.stats || {})[k];
        const all = {
            legs: ['Manches', num((p) => p.legs), 'max'],
            avg: ['Moyenne (3 fl.)', num((p) => p.average, true), 'max'],
            f9: ['Moyenne 9 premières', num(st('first9avg'), true), 'max'],
            s180: ['180', num(st('s180')), 'max'],
            tons: ['100+', num(st('tons')), 'max'],
            t140: ['140+', num(st('ton40s')), 'max'],
            hco: ['Plus haut finish', num(st('highestCheckout')), 'max'],
            dbl: ['% doubles', pct, 'max'],
            pts: ['Points', num((p) => (p.modeData && p.modeData.points != null ? p.modeData.points : p.score)), 'max'],
            mpr: ['Marques par tour', num(st('mpr'), true), 'max'],
            darts: ['Fléchettes lancées', num((p) => p.dartsThrown), null]
        };
        const keys = mode === 'cricket' ? ['legs', 'pts', 'mpr', 'darts']
            : mode === 'atc' ? ['legs', 'darts']
            : mode === 'practice' ? ['avg', 's180', 't140', 'tons', 'darts']
            : ['legs', 'avg', 'f9', 's180', 't140', 'tons', 'hco', 'dbl', 'darts'];
        return keys.map((k) => all[k]);
    }

    function renderResults(view, winnerIndex) {
        const el = root.querySelector('[data-screen="results"]');
        if (!el) return;
        const v = view || {};
        const ps = Array.isArray(v.players) ? v.players : [];
        const solo = ps.length < 2;
        const wi = typeof winnerIndex === 'number' ? winnerIndex : (typeof v.winner === 'number' ? v.winner : 0);
        const w = ps[wi] || { name: '—' };
        const humanLost = !solo && w.isAI && ps.some((p) => !p.isAI);
        let hero;
        if (solo) {
            hero = `<div class="res-kicker">Séance terminée</div><div class="res-name">${esc(w.name)}</div>
                <div class="res-score">${esc(v.modeLabel || '')}</div>`;
        } else {
            const legs = ps.map((p) => Number(p.legs) || 0);
            hero = `<div class="res-trophy">${ICON.trophy}</div>
                <div class="res-kicker">${humanLost ? 'Pas cette fois…' : 'Vainqueur'}</div>
                <div class="res-name" style="--pc:${esc(w.color || '#ffb81c')}">${esc(w.name)}</div>
                <div class="res-score"><span>${esc(ps[0].name)}</span><b>${legs[0]}</b><i>–</i><b>${legs[1]}</b><span>${esc(ps[1].name)}</span></div>`;
        }
        const rows = statRows(v.mode).map(([label, get, better]) => {
            const vals = ps.map((p) => { try { return get(p); } catch (err) { return null; } });
            if (vals.every((x) => x == null)) return '';
            let best = -1;
            if (!solo && better && vals.every((x) => x != null) && vals[0].v !== vals[1].v) {
                best = better === 'max' ? (vals[0].v > vals[1].v ? 0 : 1) : (vals[0].v < vals[1].v ? 0 : 1);
            }
            const cell = (x, i) => `<td class="${i === best ? 'is-best' : ''}">${x ? esc(x.txt) + (x.sub ? `<small>${esc(x.sub)}</small>` : '') : '–'}</td>`;
            if (solo) return `<tr><th scope="row">${esc(label)}</th>${cell(vals[0], 0)}</tr>`;
            return `<tr>${cell(vals[0], 0)}<th scope="row">${esc(label)}</th>${cell(vals[1], 1)}</tr>`;
        }).join('');
        const head = solo ? '' : `<thead><tr><th scope="col" style="--pc:${esc(ps[0].color || '#ffb81c')}">${esc(ps[0].name)}</th><th scope="col"><span class="sr-only">Statistique</span></th><th scope="col" style="--pc:${esc(ps[1].color || '#5aa9ff')}">${esc(ps[1].name)}</th></tr></thead>`;
        el.innerHTML = `
        <div class="panel panel--results">
            <div class="res-hero${humanLost ? ' is-loss' : ''}">${hero}</div>
            <div class="panel-body">
                <table class="res-table${solo ? ' is-solo' : ''}">${head}<tbody>${rows}</tbody></table>
            </div>
            <footer class="panel-foot panel-foot--center">
                <button type="button" class="btn btn--lg" data-action="to-menu">Menu principal</button>
                <button type="button" class="btn btn--primary btn--lg" data-action="rematch">${ICON.restart}<span>Revanche</span></button>
            </footer>
        </div>`;
    }

    /* ---------- Navigation ---------- */
    function ensureScreens() {
        root.innerHTML = `
            <section class="screen screen--page" data-screen="menu" aria-label="Menu principal"></section>
            <section class="screen screen--modal" data-screen="setup" aria-label="Configuration de la partie"></section>
            <section class="screen screen--modal" data-screen="options" aria-label="Options"></section>
            <section class="screen screen--modal" data-screen="help" aria-label="Règles et aide"></section>
            <section class="screen screen--modal" data-screen="pause" aria-label="Pause"></section>
            <section class="screen screen--modal" data-screen="results" aria-label="Résultats"></section>`;
    }

    function setAim() {
        if (!DP.Aim || typeof DP.Aim.setEnabled !== 'function') return;
        // Aim filtre lui-même selon la phase du match (tour IA, vol…) : l'UI ne gère que l'écran.
        const on = screen === 'match' && matchActive && !demo && !(DP.HUD && DP.HUD.isTutorialOpen && DP.HUD.isTutorialOpen());
        try { DP.Aim.setEnabled(on); } catch (err) { console.warn('[UI] Aim.setEnabled', err); }
    }

    function show(name, opts) {
        if (!root) return;
        const prev = screen;
        screen = name;
        const o = opts || {};
        if (name === 'menu') root.querySelector('[data-screen="menu"]').innerHTML = tplMenu();
        if (name === 'setup' && !o.keep) { root.querySelector('[data-screen="setup"]').innerHTML = tplSetup(); updateSetup(); }
        if (name === 'options') { root.querySelector('[data-screen="options"]').innerHTML = tplOptions(); updateOptions(); }
        if (name === 'help') root.querySelector('[data-screen="help"]').innerHTML = tplHelp();
        if (name === 'pause') { if (!root.querySelector('[data-screen="pause"]').innerHTML) root.querySelector('[data-screen="pause"]').innerHTML = tplPause(); updatePause(); }

        root.querySelectorAll('.screen').forEach((s) => {
            const on = s.dataset.screen === name;
            s.classList.toggle('is-active', on);
            s.setAttribute('aria-hidden', String(!on));
        });

        const inMatch = matchActive && name !== 'results' && name !== 'menu' && name !== 'setup';
        const wasInMatch = document.body.classList.contains('in-match');
        document.body.classList.toggle('in-match', inMatch);
        document.body.classList.toggle('is-playing', name === 'match');
        document.body.dataset.screen = name;
        if (inMatch !== wasInMatch) fireResize();
        if (DP.HUD) DP.HUD.setVisible(inMatch);

        setAim();

        // Focus clavier
        if (name === 'match') {
            if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        } else {
            const scr = root.querySelector(`[data-screen="${name}"]`);
            const target = scr && (scr.querySelector('[data-autofocus]') || scr.querySelector('.menu-item, .btn--primary, .btn, button'));
            if (target && keyboardNav) setTimeout(() => target.focus({ preventScroll: true }), 30);
            else if (document.activeElement && document.activeElement !== document.body && !root.querySelector(`[data-screen="${name}"]`).contains(document.activeElement)) document.activeElement.blur();
        }
        if (prev !== name) DP.bus.emit('ui:screen', { name });
    }

    function goBack() {
        if (screen === 'options' || screen === 'help') show(returnTo);
        else if (screen === 'setup') show('menu');
        else if (screen === 'pause') resume();
    }

    function startMatch(config) {
        clearTimeout(resultsTimer);
        lastConfig = config;
        if (!DP.Match || typeof DP.Match.start !== 'function') {
            toast('Le moteur de jeu n’est pas encore disponible.');
            return;
        }
        if (DP.HUD) DP.HUD.reset();
        if (DP.HUD && DP.HUD.setContext) DP.HUD.setContext(null);
        matchActive = true;
        try {
            DP.Match.start(config);
        } catch (err) {
            console.warn('[UI] Match.start', err);
            matchActive = false;
            toast('Impossible de lancer la partie.');
            return;
        }
        show('match');
        const v = safeView();
        if (v && DP.HUD) DP.HUD.render(v);
        if (!S.get('tutorialDone') && DP.HUD) {
            DP.HUD.showTutorial(() => setAim());
            setAim();
        }
    }

    /* Match lancé par un autre module (pont carrière) : l'écran match s'affiche sans relancer DP.Match. */
    function enterMatch() {
        clearTimeout(resultsTimer);
        matchActive = true;
        lastConfig = null;
        show('match');
        const v = safeView();
        if (v && DP.HUD) DP.HUD.render(v);
        if (!S.get('tutorialDone') && DP.HUD && !(DP.HUD.isTutorialOpen && DP.HUD.isTutorialOpen())) {
            DP.HUD.showTutorial(() => setAim());
            setAim();
        }
    }
    function leaveMatch() {
        clearTimeout(resultsTimer);
        matchActive = false;
    }

    function pause() {
        if (!matchActive || screen !== 'match') return;
        try { if (DP.Match && DP.Match.pause) DP.Match.pause(); } catch (err) { console.warn('[UI] pause', err); }
        returnTo = 'pause';
        show('pause');
    }
    function resume() {
        if (!matchActive) return;
        try { if (DP.Match && DP.Match.resume) DP.Match.resume(); } catch (err) { console.warn('[UI] resume', err); }
        show('match');
    }
    function quit() {
        clearTimeout(resultsTimer);
        if (careerMatch()) {
            // Carrière : abandonner = défaite. Le pont résout le match, l'UI carrière reprend la main.
            matchActive = false;
            if (DP.HUD) DP.HUD.reset();
            try { DP.CareerUI.abandonMatch(); } catch (err) { console.warn('[UI] abandon carrière', err); show('menu'); }
            return;
        }
        try { if (DP.Match && DP.Match.abandon) DP.Match.abandon(); } catch (err) { console.warn('[UI] abandon', err); }
        matchActive = false;
        returnTo = 'menu';
        if (DP.HUD) DP.HUD.reset();
        show('menu');
    }
    function restart() {
        if (careerMatch() || !lastConfig) return quit();
        try { if (DP.Match && DP.Match.abandon) DP.Match.abandon(); } catch (err) { /* ignore */ }
        returnTo = 'menu';
        startMatch(lastConfig);
    }
    function rematch() {
        clearTimeout(resultsTimer);
        if (DP.Match && typeof DP.Match.rematch === 'function') {
            if (DP.HUD) DP.HUD.reset();
            matchActive = true;
            try { DP.Match.rematch(); } catch (err) { console.warn('[UI] rematch', err); return startMatch(lastConfig); }
            show('match');
            const v = safeView();
            if (v && DP.HUD) DP.HUD.render(v);
        } else if (lastConfig) startMatch(lastConfig);
        else show('menu');
    }

    function applySetting(key, value) {
        S.set(key, value);
        try {
            if (key === 'theme' && DP.Render && DP.Render.setTheme) DP.Render.setTheme(value);
            if (DP.Audio) {
                if (key === 'sound' && DP.Audio.setEnabled) DP.Audio.setEnabled(!!value);
                if (key === 'crowd' && DP.Audio.setCrowd) DP.Audio.setCrowd(!!value);
                if (key === 'commentary' && DP.Audio.setCommentary) DP.Audio.setCommentary(!!value);
            }
        } catch (err) { console.warn('[UI] réglage', key, err); }
        updateOptions();
    }

    /* ---------- Événements ---------- */
    function onClick(e) {
        const b = e.target.closest('[data-action]');
        if (!b || !root.contains(b)) return;
        const a = b.dataset.action;
        switch (a) {
            case 'quick': setup.kind = 'versus'; if (!MODES_VERSUS.some((m) => m.id === setup.mode)) setup.mode = '501'; show('setup'); break;
            case 'training': setup.kind = 'solo'; setup.mode = 'practice'; show('setup'); break;
            case 'career':
                if (careerReady()) {
                    try { DP.CareerUI.open(); } catch (err) { console.warn('[UI] carrière', err); toast('Le mode Carrière n’a pas pu s’ouvrir.'); }
                } else toast('Le mode Carrière arrive bientôt : il est en cours de conception.');
                break;
            case 'options': returnTo = screen === 'pause' ? 'pause' : 'menu'; show('options'); break;
            case 'help': returnTo = screen === 'pause' ? 'pause' : 'menu'; show('help'); break;
            case 'voice-studio':
                try { if (DP.VoiceStudio) DP.VoiceStudio.open(); } catch (err) { console.warn('[UI] studio voix', err); toast('Le studio voix n’a pas pu s’ouvrir.'); }
                break;
            case 'back': goBack(); break;
            case 'set-mode': setup.mode = b.dataset.val; updateSetup(); break;
            case 'set-legs': setup.legs = Number(b.dataset.val) || 3; updateSetup(); break;
            case 'toggle-double': setup.doubleOut = !setup.doubleOut; updateSetup(); break;
            case 'pick-opp': setup.opponent = b.dataset.id; updateSetup(); break;
            case 'launch': startMatch(buildConfig()); break;
            case 'resume': resume(); break;
            case 'restart': restart(); break;
            case 'quit':
                if (quitArmed && performance.now() - quitArmed < 4000) quit();
                else {
                    quitArmed = performance.now();
                    const q = b.querySelector('[data-ref="quit-txt"]');
                    if (q) q.textContent = 'Confirmer : abandonner le match';
                }
                break;
            case 'rematch': rematch(); break;
            case 'to-menu': matchActive = false; if (DP.HUD) DP.HUD.reset(); show('menu'); break;
            case 'set-bool': applySetting(b.dataset.key, !S.get(b.dataset.key)); break;
            case 'set-val': applySetting(b.dataset.key, b.dataset.val); break;
            case 'preview':
                try {
                    if (DP.Audio && DP.Audio.init) DP.Audio.init();
                    if (DP.Audio && DP.Audio.preview) DP.Audio.preview(b.dataset.sample);
                } catch (err) { console.warn('[UI] aperçu audio', err); }
                break;
            default: break;
        }
    }

    function onKey(e) {
        if (e.key !== 'Escape') return;
        if (DP.HUD && DP.HUD.isTutorialOpen && DP.HUD.isTutorialOpen()) return;
        if (screen === 'match') { e.preventDefault(); pause(); }
        else if (screen === 'pause') { e.preventDefault(); resume(); }
        else if (screen === 'setup' || screen === 'options' || screen === 'help') { e.preventDefault(); goBack(); }
    }

    function init() {
        root = document.getElementById('screens');
        if (!root) return;
        ensureScreens();
        if (DP.HUD) DP.HUD.init();

        root.addEventListener('click', onClick);
        root.addEventListener('change', (e) => {
            if (e.target && e.target.id === 'opt-name') {
                const v = String(e.target.value || '').trim().slice(0, 16) || 'Joueur 1';
                e.target.value = v;
                S.set('playerName', v);
            }
        });
        root.addEventListener('keydown', (e) => {
            if (e.target && e.target.id === 'opt-name' && e.key === 'Enter') e.target.blur();
        });
        window.addEventListener('keydown', onKey);
        window.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') keyboardNav = true; }, true);
        window.addEventListener('pointerdown', () => { keyboardNav = false; }, true);
        // Onglet masqué durablement → pause automatique (un masquage bref est ignoré)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) return;
            const t0 = performance.now();
            setTimeout(() => {
                if (document.hidden && performance.now() - t0 >= 450 && screen === 'match' && matchActive && !demo) pause();
            }, 500);
        });

        DP.bus.on('state:changed', () => { if (screen === 'match') setAim(); });
        DP.bus.on('turn:start', () => { if (screen === 'match') setAim(); });
        DP.bus.on('match:won', (p) => {
            if (!matchActive) return;
            if (careerMatch()) return; // l'après-match carrière remplace les résultats standard
            const view = (p && p.view) || safeView();
            clearTimeout(resultsTimer);
            resultsTimer = setTimeout(() => {
                if (!matchActive) return;
                renderResults(view, p && p.winnerIndex);
                matchActive = false;
                show('results');
            }, 1600);
        });

        if (demo) setTimeout(startDemo, 60);
    }

    /* ---------- Démo UI (?uidemo=1[&screen=...]) : HUD testable sans moteur ---------- */
    function demoView(kind) {
        const base = {
            mode: 'x01', modeLabel: '501', phase: 'aiming', legsToWin: 3, currentPlayer: 0, winner: null, doubleOut: true,
            players: [
                { name: playerName(), isAI: false, color: '#ffb81c', score: 124, legs: 1, average: 64.27, dartsThrown: 33, lastVisit: 85, checkout: null, isActive: true,
                    stats: { s180: 1, tons: 4, highestCheckout: 96, doublesHit: 2, doublesThrown: 7, first9avg: 71.3 }, modeData: {} },
                { name: 'Dave Kerrigan', isAI: true, color: '#ff4d6d', score: 301, legs: 1, average: 58.9, dartsThrown: 30, lastVisit: 60, checkout: null, isActive: false,
                    stats: { s180: 0, tons: 3, highestCheckout: 64, doublesHit: 1, doublesThrown: 9, first9avg: 62.0 }, modeData: {} }
            ],
            visit: [{ ring: 'triple', number: 20, multiplier: 3, points: 60, label: 'T20', isDouble: false }],
            visitTotal: 60, banner: null
        };
        if (kind === 'cricket') {
            base.mode = 'cricket'; base.modeLabel = 'Cricket';
            base.players[0].score = 57; base.players[1].score = 18;
            base.players[0].modeData = { marks: { 20: 3, 19: 2, 18: 1, 17: 0, 16: 3, 15: 0, 25: 1 } };
            base.players[1].modeData = { marks: { 20: 3, 19: 3, 18: 0, 17: 1, 16: 0, 15: 2, 25: 0 } };
        } else if (kind === 'atc') {
            base.mode = 'atc'; base.modeLabel = "Tour de l'horloge";
            base.players[0].modeData = { target: 7 }; base.players[1].modeData = { target: 4 };
            base.visit = [{ ring: 'single', number: 6, multiplier: 1, points: 6, label: '6' }]; base.visitTotal = 6;
        } else if (kind === 'over') {
            base.phase = 'match-over'; base.winner = 0; base.players[0].legs = 3; base.players[0].score = 0; base.visit = [];
        }
        return base;
    }

    function startDemo() {
        const params = new URLSearchParams(location.search);
        const target = params.get('screen') || 'match';
        const enterMatch = (kind) => {
            matchActive = true;
            show('match');
            if (DP.HUD) { DP.HUD.reset(); DP.HUD.setVisible(true); DP.HUD.render(demoView(kind)); }
        };
        if (target === 'menu' || target === 'setup' || target === 'options' || target === 'help') {
            if (target === 'setup') setup.kind = 'versus';
            show(target);
        } else if (target === 'results') {
            matchActive = true;
            renderResults(demoView('over'), 0);
            matchActive = false;
            show('results');
        } else if (target === 'pause') {
            enterMatch('x01'); show('pause');
        } else if (target === 'tutorial') {
            enterMatch('x01'); if (DP.HUD) DP.HUD.showTutorial(() => {});
        } else {
            enterMatch(target === 'cricket' || target === 'atc' ? target : 'x01');
        }
        const moments = [
            { type: '180', playerIndex: 0, value: 180 }, { type: 'ton40', value: 140 }, { type: 'bust' },
            { type: 'match-dart', playerIndex: 0 }, { type: 'high-checkout', playerIndex: 0, value: 124 },
            { type: 'checkout', playerIndex: 1, value: 32 }, { type: 'bounce-out' }
        ];
        let mi = 0;
        window.addEventListener('keydown', (e) => {
            if (!DP.HUD) return;
            if (e.key === 'b') DP.HUD.bannerFor(moments[mi++ % moments.length]);
            if (e.key === '1') enterMatch('x01');
            if (e.key === '2') enterMatch('cricket');
            if (e.key === '3') enterMatch('atc');
            if (e.key === 't') DP.HUD.showTutorial(() => {});
            if (e.key === 'r') { renderResults(demoView('over'), 0); show('results'); }
        });
    }

    DP.UI = {
        init,
        show,
        pause,
        resume,
        startMatch,
        enterMatch,
        leaveMatch,
        toast,
        quit,
        current: () => screen,
        getLastConfig: () => lastConfig
    };
})(window.DP);
