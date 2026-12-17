/* DARTS PRO v2 — Mode carrière : écrans (DP.CareerUI).
   Propriétaire : équipe UI carrière. Contrat : docs/CARRIERE-TECH.md (section UI), design : docs/CARRIERE.md §10.
   Principes : un écran = une question, 4 valeurs permanentes max, profondeur 2 clics max.
   N'utilise que l'API du contrat (DP.Career, DP.CareerMatch, DP.CareerStory, DP.CareerContent) et les
   événements career:*. Mode démo ?careerdemo=1[&cscreen=hub|create|chapter|event|prematch|highlight|
   postmatch|interview|inbox|calendar|rankings|player|season|menu] : données factices aux bonnes formes. */
(function (DP) {
    'use strict';

    const esc = (s) => (DP.util && DP.util.escapeHtml ? DP.util.escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const params = new URLSearchParams(location.search);
    const demo = params.get('careerdemo') === '1';
    const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = () => (window.performance ? performance.now() : Date.now());

    /* ---------- Compétences ---------- */
    const SKILLS = [
        { id: 'scoring', label: 'Scoring', abbr: 'SCO', desc: 'Stabilité quand tu marques (au-dessus de 170).' },
        { id: 'doubles', label: 'Doubles', abbr: 'DBL', desc: 'Stabilité près du finish.' },
        { id: 'rhythm', label: 'Rythme', abbr: 'RYT', desc: 'Largeur de la fenêtre de timing.' },
        { id: 'nerve', label: 'Sang-froid', abbr: 'SFR', desc: 'Résistance à la pression (finish, match dart).' },
        { id: 'stamina', label: 'Endurance', abbr: 'END', desc: 'Tient la distance dans les longs matchs.' }
    ];
    const WEIGHTS = { scoring: 0.3, doubles: 0.3, nerve: 0.15, rhythm: 0.15, stamina: 0.1 };
    const SKILL_BY_ID = {};
    SKILLS.forEach((s) => { SKILL_BY_ID[s.id] = s; });

    /* ---------- Icônes SVG inline ---------- */
    const svg = (body, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${body}</svg>`;
    const ICON = {
        play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
        back: svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
        next: svg('<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
        user: svg('<circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21a8 8 0 0 1 16 0z" fill="currentColor"/>'),
        cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="7" y="13" width="3" height="3" rx=".6" fill="currentColor"/>'),
        rank: svg('<rect x="3" y="12" width="5" height="9" rx="1" fill="currentColor" opacity=".55"/><rect x="9.5" y="6" width="5" height="15" rx="1" fill="currentColor"/><rect x="16" y="9.5" width="5" height="11.5" rx="1" fill="currentColor" opacity=".75"/>'),
        menu: svg('<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
        mail: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
        flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'),
        check: svg('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
        cross: svg('<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
        trophy: svg('<path d="M7 4h10v4a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 13v4M8 20h8M9.5 17h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        dart: svg('<path d="M3 21l7.5-7.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M10 14l7-7 2 .5.5 2-7 7z" fill="currentColor"/><path d="M17 7l2-4 2 2-4 2z" fill="currentColor"/>'),
        bolt: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/>'),
        tv: svg('<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21h8M9 3l3 3 3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        mic: svg('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
        rest: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/>'),
        train: svg('<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>'),
        skip: svg('<path d="M5 5.5v13l9-6.5zM15 5.5h3v13h-3z" fill="currentColor"/>'),
        warn: svg('<path d="M12 3l10 18H2z" fill="currentColor"/><path d="M12 10v5" stroke="#1b1300" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.2" fill="#1b1300"/>'),
        up: svg('<path d="M12 5l7 9H5z" fill="currentColor"/>'),
        down: svg('<path d="M12 19l7-9H5z" fill="currentColor"/>'),
        quote: svg('<path d="M4 17V12q0-5 5-7l1 2q-3 1.5-3 4h3v6zM14 17V12q0-5 5-7l1 2q-3 1.5-3 4h3v6z" fill="currentColor"/>')
    };

    /* ---------- Données de repli pour la création (formes du contrat) ---------- */
    const FALLBACK_CONTENT = {
        countries: [
            { code: 'FR', name: 'France', color: '#2b59c3' }, { code: 'BE', name: 'Belgique', color: '#f2c200' },
            { code: 'CH', name: 'Suisse', color: '#d52b1e' }, { code: 'CA', name: 'Canada', color: '#e0262b' },
            { code: 'GB', name: 'Angleterre', color: '#c8102e' }, { code: 'NL', name: 'Pays-Bas', color: '#ff6c00' },
            { code: 'DE', name: 'Allemagne', color: '#ffce00' }, { code: 'ES', name: 'Espagne', color: '#c60b1e' },
            { code: 'IE', name: 'Irlande', color: '#169b62' }, { code: 'SC', name: 'Écosse', color: '#0065bd' }
        ],
        styles: [
            { id: 'scorer', label: 'Marqueur', desc: 'Tu vis pour le T20. Des grosses volées, des 180, de la pression sur l’adversaire.', skills: { scoring: 50, doubles: 38, rhythm: 42, nerve: 40, stamina: 42 } },
            { id: 'finisher', label: 'Finisseur', desc: 'Moins de puissance, mais une main sûre quand il faut finir sur un double.', skills: { scoring: 40, doubles: 50, rhythm: 42, nerve: 44, stamina: 38 } },
            { id: 'metronome', label: 'Métronome', desc: 'Toujours le même geste. Régulier, endurant, difficile à faire craquer sur la durée.', skills: { scoring: 42, doubles: 40, rhythm: 50, nerve: 38, stamina: 48 } },
            { id: 'iceman', label: 'Tête froide', desc: 'Le bruit, la pression, le match dart : rien ne te fait trembler.', skills: { scoring: 40, doubles: 42, rhythm: 40, nerve: 50, stamina: 40 } }
        ],
        origins: [
            { id: 'bar', label: 'Enfant du bar', desc: 'Tu as grandi derrière le comptoir du Comptoir. Tout le monde te connaît, la patronne te soutient.', skillBonus: { nerve: 2 }, money: 150, fame: 10 },
            { id: 'club', label: 'Club fédéral', desc: 'Des années d’entraînement encadré : un geste propre et une bonne base technique.', skillBonus: { rhythm: 3, doubles: 1 }, money: 100, fame: 0 },
            { id: 'self', label: 'Autodidacte', desc: 'Tu gardes ton boulot à mi-temps au début. Moins de technique, plus de coffre et d’argent.', skillBonus: { stamina: 3 }, money: 300, fame: 0 }
        ]
    };
    const NICKNAMES = ['Le Phare', 'La Flèche', 'Le Sniper', 'L’Horloger', 'Le Viking', 'La Comète', 'Le Patron', 'Sang-Froid'];
    const SENDERS = { mentor: 'Le Prof', rival: 'Rival', bar: 'Le Comptoir', press: 'Presse', circuit: 'Circuit Atlas' };
    const TONES = { humble: 'Humble', neutral: 'Mesuré', showman: 'Showman' };
    const CHAPTER_TEXT = {
        0: 'Un jeudi soir au Comptoir. Trois fléchettes, une ardoise, et une ligue de bar où tout le monde se connaît. C’est ici que tout commence.',
        1: 'Huit semaines d’opens régionaux et de soirées de ligue. Un seul objectif : réunir les 450 € de l’École de qualification.',
        2: 'Quatre journées à élimination directe. Soixante-quatre joueurs. Une carte pro au bout pour les meilleurs.',
        3: 'La carte en poche, le circuit Atlas t’ouvre ses portes. Seize semaines pour prouver que tu as ta place.'
    };

    /* ---------- État ---------- */
    let root = null;
    let inited = false;
    let current = null;
    let matchActive = false;     // un match carrière est en cours (jouer ou temps forts)
    let lastWonAt = 0;           // dernière fin de match (pour laisser la bannière « game shot »)
    let abandonTimer = 0;
    let flashTimer = 0;
    let flash = '';
    let hubTrainOpen = false;
    let lastHub = null;
    let lastPost = null;
    let lastHighlight = null;
    let pendingInterview = null;
    let interviewResult = null;
    let inboxSel = null;
    let rankList = 'oom';
    let playerTab = 'skills';
    let pmMode = null;
    let menuArmed = 0;
    let deferTimer = 0;
    const ackedChapters = {};
    const create = { step: 0, form: { firstName: '', lastName: '', nickname: '', country: 'FR', style: '', origin: '' }, error: '' };

    const SCREENS = ['create', 'chapter', 'hub', 'event', 'prematch', 'highlight', 'postmatch', 'interview', 'inbox', 'calendar', 'rankings', 'player', 'season', 'menu', 'error'];
    const BACK_TO = { inbox: 'hub', calendar: 'hub', rankings: 'hub', player: 'hub', menu: 'hub', prematch: 'event', error: null };

    /* ---------- Accès aux modules (réels ou démo) ---------- */
    function C() { return demo ? Demo.Career : DP.Career; }
    function M() { return demo ? Demo.Match : DP.CareerMatch; }
    function Story() { return demo ? Demo.Story : DP.CareerStory; }
    function content() {
        const c = !demo && DP.CareerContent ? DP.CareerContent : null;
        return {
            countries: c && Array.isArray(c.countries) && c.countries.length ? c.countries : FALLBACK_CONTENT.countries,
            styles: c && Array.isArray(c.styles) && c.styles.length ? c.styles : FALLBACK_CONTENT.styles,
            origins: c && Array.isArray(c.origins) && c.origins.length ? c.origins : FALLBACK_CONTENT.origins
        };
    }
    function has(obj, fn) { return !!(obj && typeof obj[fn] === 'function'); }
    function call(obj, fn) {
        if (!has(obj, fn)) return undefined;
        const args = Array.prototype.slice.call(arguments, 2);
        try { return obj[fn].apply(obj, args); } catch (err) { console.warn('[Carrière] ' + fn, err); return undefined; }
    }

    /* ---------- Formatage ---------- */
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : (v != null && isFinite(Number(v)) && v !== '' ? Number(v) : (d === undefined ? null : d)));
    function money(v) {
        const n = num(v);
        if (n == null) return '–';
        const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        return (n < 0 ? '−' : '') + s + ' €';
    }
    function signedMoney(v) { const n = num(v, 0); return (n > 0 ? '+' : '') + money(n); }
    function dec1(v) { const n = num(v); return n == null ? '–' : n.toFixed(1).replace('.', ','); }
    function pct(hit, thrown) { const t = num(thrown, 0); return t ? Math.round(num(hit, 0) / t * 100) : null; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function ratingOf(skills) {
        if (!skills) return 0;
        let r = 0;
        Object.keys(WEIGHTS).forEach((k) => { r += WEIGHTS[k] * num(skills[k], 0); });
        return Math.round(r);
    }
    function initials(name) {
        return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    }
    function countryOf(code) {
        const list = content().countries;
        return list.find((c) => c.code === code) || { code: code || '–', name: code || '', color: '#5b6472' };
    }
    function flagSvg(c) {
        return DP.Flags ? DP.Flags.svg(c.code, c.color) : '<i></i>';
    }
    function flag(code, big) {
        const c = countryOf(code);
        return `<span class="cflag${big ? ' cflag--big' : ''}" style="--cc:${esc(c.color || '#5b6472')}" title="${esc(c.name)}">${flagSvg(c)}${esc(c.code)}</span>`;
    }
    function pips(v, label) {
        const n = num(v, 0);
        const on = clamp(Math.round(n / 20), 0, 5);
        const tone = n <= 40 ? 'low' : n >= 80 ? 'high' : 'mid';
        let h = '';
        for (let i = 0; i < 5; i++) h += `<i class="${i < on ? 'on' : ''}"></i>`;
        return `<span class="pips pips--${tone}" role="img" aria-label="${esc(label)} : ${Math.round(n)} sur 100">${h}</span>`;
    }
    function fullName(h) {
        const first = h.firstName || '';
        const last = h.lastName || '';
        return (first || last) ? (first + ' ' + last).trim() : (h.name || 'Joueur');
    }
    function modeWord(m) { return m === 'sim' ? 'simulé' : m === 'highlights' ? 'temps forts' : m === 'play' ? 'joué' : ''; }
    function playerName() {
        const s = has(C(), 'get') ? call(C(), 'get') : null;
        const p = s && s.player;
        if (p && (p.firstName || p.lastName)) return ((p.firstName || '') + ' ' + (p.lastName || '')).trim();
        return (DP.Settings && DP.Settings.get('playerName')) || 'Joueur';
    }

    /* ---------- Navigation ---------- */
    function sec(name) { return root && root.querySelector(`[data-screen="career-${name}"]`); }
    function ensureSections() {
        root = document.getElementById('screens');
        if (!root) return false;
        SCREENS.forEach((n) => {
            if (sec(n)) return;
            const el = document.createElement('section');
            const modal = n === 'menu' || n === 'highlight' || n === 'interview';
            el.className = 'screen screen--career' + (modal ? ' screen--modal screen--cmodal' : '') + (n === 'chapter' ? ' screen--chapter' : '');
            el.dataset.screen = 'career-' + n;
            el.setAttribute('aria-label', {
                create: 'Création du joueur', chapter: 'Chapitre', hub: 'Carrière', event: 'Tournoi', prematch: 'Avant-match',
                highlight: 'Temps fort', postmatch: 'Après-match', interview: 'Interview', inbox: 'Messages', calendar: 'Calendrier',
                rankings: 'Classement', player: 'Fiche joueur', season: 'Fin de saison', menu: 'Menu carrière', error: 'Carrière'
            }[n]);
            el.setAttribute('aria-hidden', 'true');
            root.appendChild(el);
        });
        return true;
    }
    function go(name, html) {
        if (!ensureSections()) return;
        clearTimeout(deferTimer);
        const el = sec(name);
        const rerender = current === name && el.classList.contains('is-active');
        el.classList.toggle('is-rerender', rerender);
        el.innerHTML = html;
        if (!rerender) el.scrollTop = 0;
        current = name;
        if (DP.UI && typeof DP.UI.show === 'function') DP.UI.show('career-' + name);
        else {
            root.querySelectorAll('.screen').forEach((s) => { const on = s === el; s.classList.toggle('is-active', on); s.setAttribute('aria-hidden', String(!on)); });
            document.body.dataset.screen = 'career-' + name;
            if (DP.bus) DP.bus.emit('ui:screen', { name: 'career-' + name });
        }
        document.body.classList.add('in-career');
        const af = el.querySelector('[data-autofocus]');
        if (af && document.activeElement && document.activeElement !== document.body && !el.contains(document.activeElement)) document.activeElement.blur();
        if (af && af.tagName === 'INPUT' && !('ontouchstart' in window)) setTimeout(() => { try { af.focus({ preventScroll: true }); } catch (e) { /* */ } }, 40);
    }
    function visible() { return document.body.dataset.screen && document.body.dataset.screen.indexOf('career-') === 0; }
    function toast(msg) { if (DP.UI && DP.UI.toast) DP.UI.toast(msg); }
    function toMainMenu() {
        document.body.classList.remove('in-career');
        current = null;
        if (DP.UI) DP.UI.show('menu');
    }
    function topBar(title, opts) {
        const o = opts || {};
        return `<header class="cbar">
            <button type="button" class="btn btn--ghost btn--icon" data-c="${o.back || 'hub'}" aria-label="${esc(o.backLabel || 'Retour')}">${ICON.back}</button>
            <div class="cbar-t">${o.kicker ? `<span class="cbar-k">${esc(o.kicker)}</span>` : ''}<h2 class="cbar-title">${esc(title)}</h2></div>
            ${o.right || ''}
        </header>`;
    }

    /* =====================================================================
       CRÉATION DU JOUEUR (3 étapes + carte en direct)
       ===================================================================== */
    function createSkills() {
        const cc = content();
        const st = cc.styles.find((s) => s.id === create.form.style);
        const og = cc.origins.find((o) => o.id === create.form.origin);
        const base = st && st.skills ? st.skills : { scoring: 40, doubles: 40, rhythm: 40, nerve: 40, stamina: 40 };
        const out = {};
        SKILLS.forEach((s) => { out[s.id] = num(base[s.id], 40) + (og && og.skillBonus ? num(og.skillBonus[s.id], 0) : 0); });
        return out;
    }
    /* Logo du style de jeu : module commun DP.StyleLogos (js/ui/flags.js). */
    function styleIdOf(v) { return DP.StyleLogos ? DP.StyleLogos.id(v) || DP.StyleLogos.id(styleLabelOf(v)) : null; }
    function styleLogo(v, cls) { return DP.StyleLogos ? DP.StyleLogos.img(styleIdOf(v), cls) : ''; }
    function playerCard(o) {
        // o = { firstName, lastName, nickname, country, styleLabel, originLabel, skills, rating, color }
        const sk = o.skills || {};
        const rows = SKILLS.map((s) => `<li><b>${num(sk[s.id]) == null ? '–' : Math.round(sk[s.id])}</b><span>${s.abbr}</span></li>`).join('');
        const c = countryOf(o.country);
        const name = ((o.firstName || '') + ' ' + (o.lastName || '')).trim();
        return `<div class="pcard" style="--cc:${esc(c.color || '#2b59c3')}">
            <div class="pcard-top">
                <div class="pcard-ovr"><b>${o.rating != null ? Math.round(o.rating) : '–'}</b><span>Note</span></div>
                <div class="pcard-style">${esc(o.styleLabel || 'Style ?')}</div>
                ${flag(o.country, true)}
            </div>
            <div class="pcard-art${styleIdOf(o.styleId || o.styleLabel) ? ' has-logo' : ''}" aria-hidden="true">
                ${styleLogo(o.styleId || o.styleLabel, 'pcard-logo')}
                <svg viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="2" opacity=".35">
                <circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="40"/><circle cx="60" cy="60" r="26"/><circle cx="60" cy="60" r="9"/>
                <path d="M60 6v108M6 60h108M22 22l76 76M98 22L22 98"/></g></svg>
                <span class="pcard-mono">${esc(initials(name || 'J'))}</span>
            </div>
            <div class="pcard-name">
                <span class="pcard-first">${esc(o.firstName || 'Prénom')}</span>
                <span class="pcard-last">${esc(o.lastName || 'Nom')}</span>
                <span class="pcard-nick">${o.nickname ? '« ' + esc(o.nickname) + ' »' : '&nbsp;'}</span>
            </div>
            <ul class="pcard-skills">${rows}</ul>
            <div class="pcard-foot">${esc(o.originLabel || 'Origine ?')} · ${esc(c.name || '')}</div>
        </div>`;
    }
    function createCardHtml() {
        const cc = content();
        const f = create.form;
        const st = cc.styles.find((s) => s.id === f.style);
        const og = cc.origins.find((o) => o.id === f.origin);
        const skills = createSkills();
        return playerCard({ firstName: f.firstName, lastName: f.lastName, nickname: f.nickname, country: f.country,
            styleId: f.style, styleLabel: st ? st.label : '', originLabel: og ? og.label : '', skills, rating: f.style ? ratingOf(skills) : null });
    }
    function miniBars(skills) {
        return `<span class="minibars">${SKILLS.map((s) => {
            const v = num(skills && skills[s.id], 0);
            return `<span class="minibar"><i style="--v:${clamp((v - 25) / 35, 0.05, 1)}"></i><small>${s.abbr}</small></span>`;
        }).join('')}</span>`;
    }
    function bonusText(o) {
        const parts = [];
        if (o.skillBonus) Object.keys(o.skillBonus).forEach((k) => { const v = num(o.skillBonus[k], 0); if (v) parts.push((v > 0 ? '+' : '') + v + ' ' + (SKILL_BY_ID[k] ? SKILL_BY_ID[k].label : k)); });
        if (num(o.money)) parts.push(money(o.money) + ' de départ');
        if (num(o.fame)) parts.push('+' + o.fame + ' notoriété');
        return parts.join(' · ');
    }
    function renderCreate() {
        const cc = content();
        const f = create.form;
        if (!cc.countries.some((c) => c.code === f.country)) f.country = cc.countries[0].code;
        const steps = ['Identité', 'Style', 'Origine'];
        const stepper = `<ol class="cstep">${steps.map((s, i) => `<li class="${i === create.step ? 'is-on' : i < create.step ? 'is-done' : ''}"><b>${i < create.step ? ICON.check : i + 1}</b><span>${s}</span></li>`).join('')}</ol>`;
        let body = '';
        if (create.step === 0) {
            body = `
            <div class="field-grid">
                <div class="field"><label class="field-label" for="cf-first">Prénom</label>
                    <input id="cf-first" class="input" data-cf="firstName" maxlength="14" autocomplete="off" spellcheck="false" value="${esc(f.firstName)}" data-autofocus></div>
                <div class="field"><label class="field-label" for="cf-last">Nom</label>
                    <input id="cf-last" class="input" data-cf="lastName" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(f.lastName)}"></div>
            </div>
            <div class="field"><label class="field-label" for="cf-nick">Surnom <small>(facultatif)</small></label>
                <input id="cf-nick" class="input" data-cf="nickname" maxlength="18" autocomplete="off" spellcheck="false" value="${esc(f.nickname)}" placeholder="Ex. Le Phare">
                <div class="chips-row" role="group" aria-label="Suggestions de surnoms">${NICKNAMES.map((n) => `<button type="button" class="cchip" data-c="nick" data-val="${esc(n)}" aria-pressed="${f.nickname === n}">${esc(n)}</button>`).join('')}</div>
            </div>
            <div class="field"><div class="field-label" id="cf-country">Pays</div>
                <div class="ccountries" role="group" aria-labelledby="cf-country">${cc.countries.map((c) => `<button type="button" class="ccountry" data-c="country" data-val="${esc(c.code)}" aria-pressed="${f.country === c.code}" style="--cc:${esc(c.color || '#5b6472')}">${flagSvg(c)}<span>${esc(c.name)}</span></button>`).join('')}</div>
            </div>`;
        } else if (create.step === 1) {
            body = `<p class="clead">Ton style définit tes compétences de départ. Tout le reste se gagne sur la cible.</p>
            <div class="cchoices" role="radiogroup" aria-label="Style de jeu">${cc.styles.map((s) => `
                <button type="button" class="cchoice cchoice--style" role="radio" data-c="style" data-val="${esc(s.id)}" aria-checked="${f.style === s.id}">
                    <span class="cchoice-check">${ICON.check}</span>
                    ${styleLogo(s.id, 'cchoice-logo')}
                    <span class="cchoice-title">${esc(s.label)}</span>
                    <span class="cchoice-desc">${esc(s.desc || '')}</span>
                    ${miniBars(s.skills)}
                </button>`).join('')}</div>`;
        } else {
            body = `<p class="clead">D’où tu viens change ton départ : un petit bonus, ton argent de poche, ta réputation.</p>
            <div class="cchoices cchoices--3" role="radiogroup" aria-label="Origine">${cc.origins.map((o) => `
                <button type="button" class="cchoice" role="radio" data-c="origin" data-val="${esc(o.id)}" aria-checked="${f.origin === o.id}">
                    <span class="cchoice-check">${ICON.check}</span>
                    <span class="cchoice-title">${esc(o.label)}</span>
                    <span class="cchoice-desc">${esc(o.desc || '')}</span>
                    <span class="cchoice-bonus">${esc(bonusText(o))}</span>
                </button>`).join('')}</div>`;
        }
        const last = create.step === 2;
        go('create', `
        <div class="cwrap cwrap--create">
            ${topBar('Nouveau joueur', { back: create.step === 0 ? 'quit-create' : 'create-prev', backLabel: create.step === 0 ? 'Annuler' : 'Étape précédente', kicker: 'Carrière · étape ' + (create.step + 1) + ' sur 3' })}
            <div class="ccreate">
                <div class="ccreate-main">
                    ${stepper}
                    <div class="ccreate-body" data-ref="cbody">${body}</div>
                    <p class="cerror" data-ref="cerror" role="alert">${esc(create.error)}</p>
                </div>
                <aside class="ccreate-card" aria-label="Aperçu de ta carte joueur" data-ref="ccard">${createCardHtml()}</aside>
            </div>
            <footer class="cfoot">
                ${create.step > 0 ? `<button type="button" class="btn btn--lg" data-c="create-prev">${ICON.back}<span>Retour</span></button>` : ''}
                <button type="button" class="btn btn--primary btn--lg" data-c="create-next">${last ? ICON.play + '<span>Commencer ma carrière</span>' : '<span>Suivant</span>' + ICON.next}</button>
            </footer>
        </div>`);
    }
    function refreshCreateCard() {
        const el = sec('create');
        if (!el) return;
        const card = el.querySelector('[data-ref="ccard"]');
        if (card) card.innerHTML = createCardHtml();
        el.querySelectorAll('[data-c="nick"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.val === create.form.nickname)));
        el.querySelectorAll('[data-c="country"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.val === create.form.country)));
        el.querySelectorAll('[data-c="style"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.val === create.form.style)));
        el.querySelectorAll('[data-c="origin"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.val === create.form.origin)));
        const er = el.querySelector('[data-ref="cerror"]');
        if (er) er.textContent = create.error;
    }
    function createNext() {
        const f = create.form;
        f.firstName = f.firstName.trim(); f.lastName = f.lastName.trim(); f.nickname = f.nickname.trim();
        if (create.step === 0 && (!f.firstName || !f.lastName)) { create.error = 'Indique un prénom et un nom.'; refreshCreateCard(); return; }
        if (create.step === 1 && !f.style) { create.error = 'Choisis un style de jeu.'; refreshCreateCard(); return; }
        if (create.step === 2 && !f.origin) { create.error = 'Choisis ton origine.'; refreshCreateCard(); return; }
        create.error = '';
        if (create.step < 2) { create.step++; renderCreate(); return; }
        const res = call(C(), 'create', { firstName: f.firstName, lastName: f.lastName, nickname: f.nickname, country: f.country, style: f.style, origin: f.origin });
        if (res === undefined && !(has(C(), 'exists') && call(C(), 'exists'))) {
            create.error = 'Le moteur de carrière n’a pas pu créer le joueur.';
            refreshCreateCard();
            return;
        }
        create.step = 0;
        renderHub();
    }

    /* =====================================================================
       CHAPITRE D'ACTE (plein écran, passable)
       ===================================================================== */
    function actLabel(act) {
        const a = num(act);
        if (a === 0) return 'Prologue';
        if (a == null) return String(act || '');
        return 'Acte ' + a;
    }
    function renderChapter(ch) {
        const text = ch.text || CHAPTER_TEXT[num(ch.act, -1)] || '';
        go('chapter', `
        <div class="cchap" data-c="chapter-ok">
            <div class="cchap-line" aria-hidden="true"></div>
            <div class="cchap-k">${esc(actLabel(ch.act))}</div>
            <h1 class="cchap-title">${esc(ch.title || '')}</h1>
            ${text ? `<p class="cchap-text">${esc(text)}</p>` : ''}
            <button type="button" class="btn btn--primary btn--lg cchap-btn" data-c="chapter-ok" data-autofocus><span>Continuer</span>${ICON.next}</button>
            <div class="cchap-hint">Clique ou appuie sur Entrée</div>
        </div>`);
        sec('chapter').dataset.key = String(ch.act) + '|' + (ch.title || '');
    }
    function ackChapter() {
        const el = sec('chapter');
        if (el && el.dataset.key) ackedChapters[el.dataset.key] = true;
        call(C(), 'ackChapter');
        renderHub();
    }

    /* =====================================================================
       HUB (§10.2)
       ===================================================================== */
    function getHub() { const h = call(C(), 'getHub'); lastHub = h || null; return h; }
    function renderError(msg) {
        go('error', `<div class="cwrap cwrap--narrow"><div class="ccard cerrorcard">
            <h2 class="cbar-title">Carrière indisponible</h2>
            <p>${esc(msg)}</p>
            <button type="button" class="btn btn--primary btn--lg" data-c="main-menu" data-autofocus>Menu principal</button>
        </div></div>`);
    }
    function renderHub() {
        const h = getHub();
        if (!h) { renderError('Le moteur de carrière n’est pas encore prêt. Réessaie dans un instant.'); return; }
        if (h.chapter && !ackedChapters[String(h.chapter.act) + '|' + (h.chapter.title || '')]) { renderChapter(h.chapter); return; }
        const hd = h.header || {};
        const nx = h.next || {};
        const delta = num(hd.rankDelta, 0);
        const deltaHtml = delta ? `<span class="cdelta ${delta > 0 ? 'is-up' : 'is-down'}">${delta > 0 ? ICON.up : ICON.down}${Math.abs(delta)}</span>` : '';
        const actions = Array.isArray(nx.actions) ? nx.actions : [];
        const primary = actions.find((a) => a.primary) || actions[0];
        const others = actions.filter((a) => a !== primary);
        const seasonEnd = nx.kind === 'season-end';
        const actIcon = (id) => ({ go: ICON.play, train: ICON.train, rest: ICON.rest, continue: ICON.skip }[id] || ICON.next);
        const actBtn = (a, isPrimary) => `<button type="button" class="btn ${isPrimary ? 'btn--primary btn--xl' : 'btn--lg chub-alt'}" data-c="act" data-id="${esc(a.id)}"${a.disabled ? ' aria-disabled="true"' : ''}${isPrimary ? ' data-autofocus' : ''}>${actIcon(a.id)}<span>${esc(a.label || a.id)}</span></button>`;
        let actionsHtml = '';
        if (seasonEnd) actionsHtml = `<button type="button" class="btn btn--primary btn--xl" data-c="season" data-autofocus>${ICON.trophy}<span>Voir le bilan</span></button>`;
        else {
            actionsHtml = (primary ? actBtn(primary, true) : '') + (others.length ? `<div class="chub-or">${others.map((a) => actBtn(a, false)).join('')}</div>` : '');
        }
        const reasons = actions.filter((a) => a.disabled && a.reason).map((a) => `<li>${esc(a.label || a.id)} : ${esc(a.reason)}</li>`).join('');
        const formLow = num(hd.form, 100) <= 40;
        const costs = Array.isArray(nx.costs) ? nx.costs : [];
        const ob = h.objective;
        const msg = h.message;
        const unread = num(h.unread, 0);
        const up = Array.isArray(h.upcoming) ? h.upcoming.slice(0, 3) : [];
        const sk = skillsNow();
        const trainPanel = `<div class="chub-train" data-ref="train" ${hubTrainOpen ? '' : 'hidden'}>
            <div class="chub-train-h">Travailler quelle compétence cette semaine ?</div>
            <div class="chub-train-list">${SKILLS.map((s) => `<button type="button" class="ctrain" data-c="train" data-skill="${s.id}"><b>${esc(s.label)}</b><span>${sk && num(sk[s.id]) != null ? Math.round(sk[s.id]) : ''}</span></button>`).join('')}</div>
        </div>`;
        go('hub', `
        <div class="cwrap cwrap--hub">
            <header class="chead">
                <div class="chead-id">
                    ${styleLogo(hd.style || mySheetStyle(), 'chead-logo')}
                    ${flag(hd.country, true)}
                    <div class="chead-name"><b>${esc(hd.name || 'Joueur')}</b>${hd.nickname ? `<span>« ${esc(hd.nickname)} »</span>` : ''}<small>${esc(hd.tierLabel || '')}</small></div>
                </div>
                <dl class="cstats">
                    <div class="cstat"><dt title="${esc(hd.rankLabel || 'Classement')}">${esc(hd.rankLabel || 'Classement')}</dt><dd><b>${num(hd.rank) != null ? '#' + hd.rank : '–'}</b>${deltaHtml}</dd></div>
                    <div class="cstat"><dt>Argent</dt><dd><b>${money(hd.money)}</b></dd></div>
                    <div class="cstat"><dt>Forme</dt><dd>${pips(hd.form, 'Forme')}</dd></div>
                    <div class="cstat"><dt>Confiance</dt><dd>${pips(hd.confidence, 'Confiance')}</dd></div>
                </dl>
            </header>
            <section class="chub-next${seasonEnd ? ' is-season' : ''}" aria-labelledby="chub-title">
                ${flash ? `<div class="chub-flash" role="status">${esc(flash)}</div>` : ''}
                <div class="chub-k">${esc(nx.subtitle || '')}</div>
                <h1 class="chub-title" id="chub-title">${esc(nx.title || 'Semaine libre')}</h1>
                ${nx.stake ? `<p class="chub-stake"><b>Enjeu</b>${esc(nx.stake)}</p>` : ''}
                ${costs.length ? `<ul class="chub-costs" aria-label="Coûts">${costs.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
                <div class="chub-actions">${actionsHtml}</div>
                ${reasons ? `<ul class="chub-reasons">${reasons}</ul>` : ''}
                ${trainPanel}
                ${formLow ? `<p class="chub-warn">${ICON.warn}<span>Forme basse : une semaine de repos t’évitera de jouer fatigué.</span></p>` : ''}
            </section>
            <div class="chub-cards">
                <article class="ccard ccard--obj">
                    <h3 class="ccard-h">${ICON.flag}<span>Objectif</span></h3>
                    ${ob ? `<p class="ccard-big">${esc(ob.label || '')}</p>
                    <div class="cprog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(clamp(num(ob.progress, 0), 0, 1) * 100)}"><i style="width:${(clamp(num(ob.progress, 0), 0, 1) * 100).toFixed(1)}%"></i></div>
                    <p class="ccard-sub">${esc(ob.detail || '')}</p>` : '<p class="ccard-sub">Aucun objectif pour l’instant.</p>'}
                </article>
                <button type="button" class="ccard ccard--msg${msg && !msg.read ? ' is-unread' : ''}" data-c="inbox" ${msg ? `data-id="${esc(msg.id)}"` : ''}>
                    <h3 class="ccard-h">${ICON.mail}<span>Message</span>${unread ? `<em class="cbadge" aria-label="${unread} non lus">${unread}</em>` : ''}</h3>
                    ${msg ? `<p class="ccard-from">${esc(SENDERS[msg.from] || msg.from || '')}${msg.title ? ' · ' + esc(msg.title) : ''}</p><p class="ccard-quote">${esc(msg.body || '')}</p><span class="ccard-link">Lire</span>`
                        : '<p class="ccard-sub">Boîte vide.</p><span class="ccard-link">Ouvrir</span>'}
                </button>
                <article class="ccard ccard--up">
                    <h3 class="ccard-h">${ICON.cal}<span>À venir</span></h3>
                    ${up.length ? `<ul class="cup">${up.map((u) => `<li><b>S${esc(u.week)}</b><span>${esc(u.title || '')}${u.note ? `<small>${esc(u.note)}</small>` : ''}</span></li>`).join('')}</ul>` : '<p class="ccard-sub">Rien de prévu.</p>'}
                </article>
            </div>
            <nav class="cnav" aria-label="Sections de la carrière">
                <button type="button" class="cnav-b" data-c="player">${ICON.user}<span>Joueur</span></button>
                <button type="button" class="cnav-b" data-c="calendar">${ICON.cal}<span>Calendrier</span></button>
                <button type="button" class="cnav-b" data-c="rankings">${ICON.rank}<span>Classement</span></button>
                <button type="button" class="cnav-b" data-c="menu">${ICON.menu}<span>Menu</span></button>
            </nav>
        </div>`);
    }
    function skillsNow() {
        const s = call(C(), 'get');
        return s && s.player && s.player.skills ? s.player.skills : null;
    }
    function setFlash(txt) {
        flash = txt || '';
        clearTimeout(flashTimer);
        if (flash) flashTimer = setTimeout(() => { flash = ''; const f = sec('hub') && sec('hub').querySelector('.chub-flash'); if (f) f.remove(); }, 5000);
    }
    function resultText(r) {
        if (!r) return '';
        if (typeof r === 'string') return r;
        if (r.text || r.message) return r.text || r.message;
        if (r.training) {
            const t = r.training;
            const lbl = t.label || (SKILL_BY_ID[t.skill] || {}).label || t.skill;
            return 'Entraînement : +' + num(t.xp, 0) + ' XP en ' + lbl + (num(t.to) != null && t.to > t.from ? ' — ' + lbl + ' ' + t.from + ' → ' + t.to + ' !' : '.');
        }
        return typeof r.summary === 'string' ? r.summary : '';
    }
    function hubAction(id, arg) {
        const h = lastHub || getHub();
        const a = h && h.next && Array.isArray(h.next.actions) ? h.next.actions.find((x) => x.id === id) : null;
        if (a && a.disabled) { setFlash(a.reason || 'Action impossible cette semaine.'); renderHub(); return; }
        if (id === 'train' && !arg) { hubTrainOpen = !hubTrainOpen; const p = sec('hub').querySelector('[data-ref="train"]'); if (p) { p.hidden = !hubTrainOpen; if (hubTrainOpen) { const b = p.querySelector('button'); if (b) b.focus({ preventScroll: true }); p.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); } } return; }
        hubTrainOpen = false;
        const formBefore = h && h.header ? num(h.header.form) : null;
        const r = call(C(), 'doAction', id, arg);
        if (r && r.ok === false) { setFlash(r.reason || r.text || 'Action impossible.'); renderHub(); return; }
        if (id === 'go') {
            const v = call(C(), 'getEventView');
            if (v && v.event) { renderEvent(v); return; }
        }
        let txt = resultText(r);
        const after = getHub();
        const formAfter = after && after.header ? num(after.header.form) : null;
        if (formBefore != null && formAfter != null && Math.round(formAfter) !== Math.round(formBefore) && !/Forme/.test(txt)) {
            const d = Math.round(formAfter - formBefore);
            txt = (txt ? txt + ' ' : (id === 'rest' ? 'Semaine de repos. ' : '')) + 'Forme ' + (d > 0 ? '+' : '−') + Math.abs(d) + '.';
        }
        setFlash(txt);
        renderHub();
    }

    /* =====================================================================
       TOURNOI — « ton chemin » (§10.4)
       ===================================================================== */
    function renderEvent(view) {
        const v = view || call(C(), 'getEventView');
        if (!v || !v.event) { renderHub(); return; }
        const ev = v.event;
        const rounds = Array.isArray(v.rounds) ? v.rounds : [];
        const path = Array.isArray(v.path) ? v.path : [];
        const ri = num(v.roundIndex, path.length);
        const rows = [];
        path.forEach((p, i) => {
            const res = p.result;
            const legs = Array.isArray(p.legs) ? p.legs : null;
            const score = legs ? `${legs[0]}-${legs[1]}` : '';
            const isNext = !res && !v.done && !v.eliminated;
            rows.push(`<li class="cpath-row ${res === 'W' ? 'is-w' : res === 'L' ? 'is-l' : isNext ? 'is-next' : ''}">
                <span class="cpath-round">${esc(p.round || rounds[i] || '')}</span>
                <span class="cpath-ico">${res === 'W' ? ICON.check : res === 'L' ? ICON.cross : ICON.play}</span>
                <span class="cpath-txt">${res === 'W' ? 'bat' : res === 'L' ? 'battu par' : 'contre'} <b>${esc(p.oppName || '?')}</b>${score && res ? ` <em>${esc(score)}</em>` : ''}${isNext ? ' <span class="cpath-tag">prochain match</span>' : ''}</span>
                <span class="cpath-mode">${esc(res ? modeWord(p.mode) : '')}</span>
            </li>`);
        });
        if (!v.eliminated && !v.done) {
            for (let i = Math.max(path.length, ri + (path.length > ri ? 1 : 0)); i < rounds.length; i++) {
                rows.push(`<li class="cpath-row is-future"><span class="cpath-round">${esc(rounds[i])}</span><span class="cpath-ico">?</span><span class="cpath-txt">à déterminer</span><span class="cpath-mode"></span></li>`);
            }
        }
        const next = v.next;
        const status = v.eliminated ? { cls: 'is-out', txt: 'Éliminé' } : v.done ? { cls: 'is-win', txt: 'Tournoi terminé' } : null;
        const field = num(ev.field) ? ev.field + ' joueurs' : '';
        go('event', `
        <div class="cwrap cwrap--event">
            ${topBar(ev.name || 'Tournoi', { back: 'event-back', backLabel: 'Retour au hub', kicker: [ev.tier, ev.city].filter(Boolean).join(' · '),
                right: `<div class="cbar-r">${ev.tv ? `<span class="ctag ctag--tv">${ICON.tv}TV</span>` : ''}${field ? `<span class="ctag">${esc(field)}</span>` : ''}</div>` })}
            <div class="cevent">
                ${status ? `<div class="cevent-status ${status.cls}">${v.done && !v.eliminated ? ICON.trophy : ICON.flag}<span>${esc(status.txt)}</span></div>` : ''}
                <h3 class="csection-h">Ton chemin</h3>
                <ol class="cpath">${rows.join('')}</ol>
                <div class="cprize">
                    <div><span>Gains assurés</span><b>${money(v.prizeSecured)}</b></div>
                    ${!v.done && !v.eliminated && num(v.nextPrize) != null ? `<div><span>Prochain palier</span><b class="is-gold">${money(v.nextPrize)}</b></div>` : ''}
                </div>
            </div>
            <footer class="cfoot">
                ${next && !v.done && !v.eliminated
                    ? `<button type="button" class="btn btn--primary btn--xl" data-c="prematch" data-autofocus>${ICON.play}<span>Préparer le match</span></button>`
                    : `<button type="button" class="btn btn--primary btn--xl" data-c="leave-event" data-autofocus><span>Retour au hub</span>${ICON.next}</button>`}
            </footer>
        </div>`);
    }

    /* =====================================================================
       AVANT-MATCH (§10.3) : Jouer / Temps forts / Simuler
       ===================================================================== */
    function estimate(setup, mode) {
        const L = clamp(num(setup.legsToWin, 3), 1, 20);
        if (mode === 'play') { const legs = 2 * L - 1; const lo = Math.max(2, Math.round(legs * 1.1)); const hi = Math.max(lo + 1, Math.round(legs * 1.9)); return `~${lo}-${hi} min`; }
        if (mode === 'highlights') return `~${clamp(Math.round(1 + L * 0.5), 2, 4)} min`;
        return 'Instantané';
    }
    function rivalQuote(setup) {
        if (setup.opponent && setup.opponent.quote) return setup.opponent.quote;
        if (setup.opponent && setup.opponent.isRival && has(Story(), 'getRivalQuote')) {
            const s = call(C(), 'get');
            const q = s ? call(Story(), 'getRivalQuote', s) : null;
            if (q) return typeof q === 'string' ? q : q.text;
        }
        return '';
    }
    function renderPrematch() {
        const v = call(C(), 'getEventView');
        const s = v && v.next;
        if (!s) { renderEvent(v); return; }
        const opp = s.opponent || {};
        const hub = lastHub || getHub() || {};
        const hd = hub.header || {};
        const sheet = normSheet(call(C(), 'getPlayerSheet'));
        const suggested = s.suggestedMode || 'highlights';
        if (!pmMode || pmMode.matchId !== s.matchId) pmMode = { matchId: s.matchId, mode: suggested };
        const modes = [
            { id: 'play', label: 'Jouer le match', xp: 'XP complète' },
            { id: 'highlights', label: 'Temps forts', xp: 'XP sur tes fléchettes' },
            { id: 'sim', label: 'Simuler', xp: 'Aucune XP' }
        ];
        const quote = rivalQuote(s);
        const h2h = s.h2h && (num(s.h2h.w, 0) + num(s.h2h.l, 0)) > 0 ? `Face-à-face : <b>${num(s.h2h.w, 0)}-${num(s.h2h.l, 0)}</b>` : 'Première rencontre';
        const fmt = (num(s.legsToWin, 0) ? 'Premier à ' + s.legsToWin + ' manche' + (s.legsToWin > 1 ? 's' : '') : '') + (s.startScore ? ' · ' + s.startScore : '') + (s.doubleOut === false ? '' : ' · double');
        const ev = v.event || {};
        go('prematch', `
        <div class="cwrap cwrap--pre">
            ${topBar(s.round || 'Avant-match', { back: 'event', backLabel: 'Retour au tournoi', kicker: [ev.name, ev.city].filter(Boolean).join(' · '), right: `<div class="cbar-r"><span class="ctag">${esc(fmt)}</span>${ev.tv ? `<span class="ctag ctag--tv">${ICON.tv}TV</span>` : ''}</div>` })}
            <div class="cvs">
                <div class="cvs-side cvs-me">
                    ${styleLogo(hd.style || mySheetStyle(), 'cvs-logo')}
                    ${flag(hd.country)}
                    <div class="cvs-name">${esc(hd.name || playerName())}</div>
                    <div class="cvs-rank">${num(hd.rank) != null ? '#' + hd.rank : ''}</div>
                    <div class="cvs-st"><span>Moy. <b>${dec1(sheet.avg)}</b></span><span>Doubles <b>${sheet.dblPct != null ? Math.round(sheet.dblPct) + ' %' : '–'}</b></span></div>
                </div>
                <div class="cvs-mid"><b>VS</b><span>${h2h}</span></div>
                <div class="cvs-side cvs-opp">
                    ${styleLogo(opp.style, 'cvs-logo')}
                    ${flag(opp.country)}${opp.isRival ? '<span class="ctag ctag--rival">Rival</span>' : ''}
                    <div class="cvs-name">${esc(opp.name || 'Adversaire')}</div>
                    ${opp.nickname ? `<div class="cvs-nick">« ${esc(opp.nickname)} »</div>` : ''}
                    <div class="cvs-rank">${num(opp.rank) != null ? '#' + opp.rank : ''}</div>
                    <div class="cvs-st"><span>Moy. <b>${dec1(opp.avg)}</b></span><span>Doubles <b>${num(opp.checkoutPct) != null ? Math.round(opp.checkoutPct) + ' %' : '–'}</b></span></div>
                </div>
            </div>
            ${quote ? `<blockquote class="cquote">${ICON.quote}<p>${esc(quote)}</p><cite>${esc(opp.name || '')}</cite></blockquote>` : ''}
            ${s.stake ? `<p class="cstake"><b>Enjeu</b>${esc(s.stake)}</p>` : ''}
            <div class="cmodes" role="radiogroup" aria-label="Comment jouer ce match">
                ${modes.map((m) => `<button type="button" class="cmode" role="radio" data-c="pm-mode" data-val="${m.id}" aria-checked="${pmMode.mode === m.id}">
                    ${m.id === suggested ? '<span class="cmode-sug">Conseillé</span>' : ''}
                    <span class="cmode-dot" aria-hidden="true"></span>
                    <span class="cmode-l">${esc(m.label)}</span>
                    <span class="cmode-t">${esc(estimate(s, m.id))}</span>
                    <span class="cmode-x">${esc(m.xp)}</span>
                </button>`).join('')}
            </div>
            <footer class="cfoot">
                <button type="button" class="btn btn--primary btn--xl" data-c="pm-start" data-autofocus>${ICON.play}<span>Commencer</span></button>
            </footer>
        </div>`);
    }
    function startPlayerMatch(mode) {
        const v = call(C(), 'getEventView');
        const setup = v && v.next;
        if (!setup) { renderEvent(v); return; }
        const m = M();
        if (mode === 'sim') {
            lastHighlight = { setup, event: v.event, mode: 'sim' };
            // Le pont publie career:postmatch (record null) ; sinon on simule directement via le moteur.
            if (has(m, 'start') && call(m, 'start', setup, 'sim')) return;
            const post = call(C(), 'simulatePlayerMatch');
            if (post) showPost(post, { simulated: true, setup, event: v.event });
            else toast('La simulation n’a pas pu être calculée.');
            return;
        }
        if (!has(m, 'start')) { toast('Le match carrière n’est pas encore disponible : essaie « Simuler ».'); return; }
        matchActive = true;
        lastPost = null;
        lastHighlight = { setup, event: v.event, mode };
        try { m.start(setup, mode); } catch (err) {
            console.warn('[Carrière] CareerMatch.start', err);
            matchActive = false;
            toast('Impossible de lancer le match.');
            renderPrematch();
        }
    }

    /* =====================================================================
       TRANSITION DE TEMPS FORT (career:highlight)
       ===================================================================== */
    function renderHighlight(h) {
        // index : numéro (1..total) du temps fort annoncé ; kind 'outro' = carte de fin (résumé).
        const outro = h.kind === 'outro';
        const total = num(h.total, 0);
        const idx = clamp(num(h.index, 1), 0, Math.max(total, 1));
        const dots = total ? `<div class="chl-dots" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${outro || i < idx - 1 ? 'is-done' : i === idx - 1 ? 'is-on' : ''}"></i>`).join('')}</div>` : '';
        go('highlight', `
        <div class="chl${outro ? ' chl--outro' : ''}">
            <div class="chl-k">${outro ? ICON.flag : ICON.bolt}<span>${outro ? 'Temps forts · résumé' : 'Temps fort' + (total ? ` ${idx}/${total}` : '')}</span></div>
            ${dots}
            <h2 class="chl-title">${esc(h.title || (outro ? 'Fin du match' : 'À toi de jouer'))}</h2>
            ${h.scoreLine ? `<div class="chl-score">${esc(h.scoreLine)}</div>` : ''}
            ${h.text ? `<p class="chl-text">${esc(h.text)}</p>` : ''}
            <button type="button" class="btn btn--primary btn--xl" data-c="hl-next" data-autofocus>${outro ? '' : ICON.dart}<span>${outro ? 'Voir l’après-match' : 'À toi de jouer'}</span>${outro ? ICON.next : ''}</button>
        </div>`);
    }

    /* =====================================================================
       APRÈS-MATCH (§10.5)
       ===================================================================== */
    function showPost(post, ctx) {
        lastPost = { post, ctx: ctx || {} };
        pendingInterview = post && post.interview ? post.interview : null;
        interviewResult = null;
        renderPost();
    }
    function renderPost() {
        if (!lastPost) { renderEvent(); return; }
        const p = lastPost.post || {};
        const ctx = lastPost.ctx || {};
        const legs = Array.isArray(p.legs) ? p.legs : [0, 0];
        const d = p.doubles || {};
        const dp = pct(d.hit, d.thrown);
        const stats = [
            ['Moyenne', dec1(p.avg)],
            ['Doubles', d.thrown ? `${num(d.hit, 0)}/${num(d.thrown, 0)}` : '–', dp != null ? dp + ' %' : ''],
            ['Meilleur finish', num(p.highestCheckout) ? String(p.highestCheckout) : '–']
        ];
        if (num(p.s180, 0) > 0) stats.push(['180', String(p.s180)]);
        const bars = Array.isArray(p.bars) ? p.bars.slice(0, 3) : [];
        const chips = [];
        if (num(p.money)) chips.push(`<li class="is-gold">${signedMoney(p.money)}</li>`);
        if (num(p.rankBefore) != null && num(p.rankAfter) != null && p.rankBefore !== p.rankAfter) {
            const better = p.rankAfter < p.rankBefore;
            chips.push(`<li class="${better ? 'is-up' : 'is-down'}">Classement #${p.rankBefore} → <b>#${p.rankAfter}</b></li>`);
        }
        const dc = num(p.confidenceDelta, 0);
        if (dc) chips.push(`<li class="${dc > 0 ? 'is-up' : 'is-down'}">Confiance ${dc > 0 ? ICON.up : ICON.down}</li>`);
        const df = num(p.formDelta, 0);
        if (df) chips.push(`<li class="${df > 0 ? 'is-up' : 'is-down'}">Forme ${df > 0 ? ICON.up : ICON.down}</li>`);
        const won = !!p.won;
        const titleWin = !!p.title;
        const kicker = [ctx.event && ctx.event.name, ctx.setup && ctx.setup.round].filter(Boolean).join(' · ');
        const nextLabel = pendingInterview ? 'Interview' : 'Continuer';
        go('postmatch', `
        <div class="cwrap cwrap--post">
            <div class="cpost-hero ${won ? 'is-win' : 'is-loss'}${titleWin ? ' is-title' : ''}">
                ${titleWin ? `<div class="cpost-trophy">${ICON.trophy}</div>` : ''}
                ${kicker ? `<div class="cpost-k">${esc(kicker)}</div>` : ''}
                <h1 class="cpost-res">${titleWin ? 'Titre !' : won ? 'Victoire' : 'Défaite'} <b>${num(legs[0], 0)}-${num(legs[1], 0)}</b></h1>
                <div class="cpost-opp">contre ${esc(p.opponentName || 'l’adversaire')}${ctx.simulated ? ' <span class="ctag">Simulé</span>' : ''}</div>
            </div>
            <dl class="cpost-stats">${stats.map((s) => `<div><dt>${esc(s[0])}</dt><dd>${esc(s[1])}${s[2] ? `<small>${esc(s[2])}</small>` : ''}</dd></div>`).join('')}</dl>
            ${bars.length ? `<div class="cbars">${bars.map((b, i) => barHtml(b, i)).join('')}</div>`
                : `<p class="cbars-none">${ctx.simulated ? 'Match simulé : pas d’XP de compétence. Joue tes matchs pour progresser.' : 'Pas de progression notable sur ce match.'}</p>`}
            ${chips.length ? `<ul class="cpost-chips">${chips.join('')}</ul>` : ''}
            ${p.headline ? `<p class="cpost-news"><b>À la une</b>${esc(p.headline)}</p>` : ''}
            <footer class="cfoot">
                <button type="button" class="btn btn--primary btn--xl" data-c="post-next" data-autofocus>${pendingInterview ? ICON.mic : ''}<span>${nextLabel}</span>${pendingInterview ? '' : ICON.next}</button>
            </footer>
        </div>`);
        animateBars();
    }
    function barHtml(b, i) {
        const sk = SKILL_BY_ID[b.skill];
        const label = b.label || (sk ? sk.label : b.skill);
        const max = num(b.xpMax, 0);
        const f0 = max ? clamp(num(b.xpFrom, 0) / max, 0, 1) : 0;
        const f1 = max ? clamp(num(b.xpTo, 0) / max, 0, 1) : 1;
        const from = num(b.from, 0);
        const to = num(b.to, from);
        const up = to > from;
        return `<div class="cbar-row${up ? ' is-up' : ''}" style="--d:${i * 0.18}s">
            <div class="cbar-l">${esc(label)}</div>
            <div class="cbar-v"><span class="cbar-from">${from}</span>${up ? `<span class="cbar-arrow">→</span><b class="cbar-to">${to}</b>` : ''}</div>
            <div class="cbar-track" data-f0="${f0}" data-f1="${f1}" data-up="${up ? 1 : 0}"><i style="width:${(f0 * 100).toFixed(1)}%"></i></div>
            ${b.reason ? `<div class="cbar-why">${esc(b.reason)}</div>` : ''}
        </div>`;
    }
    function animateBars() {
        const el = sec('postmatch');
        if (!el) return;
        const tracks = el.querySelectorAll('.cbar-track');
        tracks.forEach((t, i) => {
            const fill = t.firstElementChild;
            const f0 = Number(t.dataset.f0) || 0;
            const f1 = Number(t.dataset.f1) || 0;
            const up = t.dataset.up === '1';
            const row = t.closest('.cbar-row');
            if (reducedMotion()) { fill.style.width = (f1 * 100) + '%'; if (row) row.classList.add('is-done'); return; }
            const delay = 350 + i * 260;
            if (up) {
                setTimeout(() => { fill.style.width = '100%'; }, delay);
                setTimeout(() => {
                    fill.style.transition = 'none'; fill.style.width = '0%';
                    if (row) row.classList.add('is-done');
                    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.transition = ''; fill.style.width = (f1 * 100) + '%'; }));
                }, delay + 750);
            } else {
                setTimeout(() => { fill.style.width = (f1 * 100) + '%'; if (row) row.classList.add('is-done'); }, delay);
            }
        });
    }
    function postNext() {
        if (pendingInterview && !interviewResult) { renderInterview(); return; }
        renderEvent();
    }

    /* =====================================================================
       INTERVIEW (3 réponses)
       ===================================================================== */
    function renderInterview() {
        const it = pendingInterview;
        if (!it) { renderEvent(); return; }
        const choices = Array.isArray(it.choices) ? it.choices : [];
        let inner;
        if (interviewResult != null) {
            inner = `<div class="civ-result" role="status"><p>${esc(interviewResult || 'Ta réponse a été notée par la presse.')}</p></div>
                <button type="button" class="btn btn--primary btn--xl" data-c="iv-done" data-autofocus><span>Continuer</span>${ICON.next}</button>`;
        } else {
            inner = `<div class="civ-choices">${choices.map((c) => `<button type="button" class="civ-choice tone-${esc(c.id)}" data-c="iv-pick" data-id="${esc(c.id)}">
                <span class="civ-tone">${esc(TONES[c.id] || c.id)}</span><span class="civ-text">${esc(c.text || '')}</span></button>`).join('')}</div>`;
        }
        go('interview', `
        <div class="civ">
            <div class="civ-k">${ICON.mic}<span>Interview${it.context ? ' · ' + esc(it.context) : ''}</span></div>
            <p class="civ-q">« ${esc(it.question || '')} »</p>
            ${inner}
        </div>`);
    }
    function pickInterview(choiceId) {
        const it = pendingInterview;
        if (!it) return;
        let txt = '';
        const save = call(C(), 'get');
        if (has(C(), 'applyInterviewChoice')) {
            txt = resultText(call(C(), 'applyInterviewChoice', it.id, choiceId)); // le moteur sauvegarde lui-même
        } else if (save && has(Story(), 'applyInterviewChoice')) {
            const r = call(Story(), 'applyInterviewChoice', save, it.id, choiceId);
            txt = resultText(r);
            call(C(), 'save');
        }
        interviewResult = txt;
        renderInterview();
    }

    /* =====================================================================
       MESSAGES
       ===================================================================== */
    function inbox() {
        const s = call(C(), 'get');
        const list = s && s.story && Array.isArray(s.story.inbox) ? s.story.inbox.slice() : [];
        return list.reverse();
    }
    function renderInbox(id) {
        const list = inbox();
        if (id) inboxSel = id;
        let sel = list.find((m) => m.id === inboxSel) || list.find((m) => !m.read) || list[0];
        if (sel && !sel.read) { call(C(), 'markMessageRead', sel.id); sel = Object.assign({}, sel, { read: true }); }
        inboxSel = sel ? sel.id : null;
        const fresh = inbox();
        go('inbox', `
        <div class="cwrap cwrap--inbox">
            ${topBar('Messages', { kicker: fresh.filter((m) => !m.read).length + ' non lu(s)' })}
            <div class="cinbox">
                ${sel ? `<article class="cmsg" aria-live="polite">
                    <div class="cmsg-from from-${esc(sel.from)}">${esc(SENDERS[sel.from] || sel.from || '')}<small>${sel.week != null ? 'Semaine ' + esc(sel.week) : ''}${sel.season != null ? ' · saison ' + esc(sel.season) : ''}</small></div>
                    <h3 class="cmsg-title">${esc(sel.title || '')}</h3>
                    <p class="cmsg-body">${esc(sel.body || '')}</p>
                </article>` : '<p class="cempty">Aucun message pour l’instant.</p>'}
                ${fresh.length > 1 ? `<ul class="cmsgs" aria-label="Tous les messages">${fresh.map((m) => `<li><button type="button" class="cmsgs-b${m.id === inboxSel ? ' is-sel' : ''}${m.read ? '' : ' is-unread'}" data-c="inbox" data-id="${esc(m.id)}" aria-current="${m.id === inboxSel}">
                    <span class="cmsgs-from from-${esc(m.from)}">${esc(SENDERS[m.from] || m.from || '')}</span><span class="cmsgs-t">${esc(m.title || '')}</span><small>${m.week != null ? 'S' + esc(m.week) : ''}</small></button></li>`).join('')}</ul>` : ''}
            </div>
        </div>`);
    }

    /* =====================================================================
       CALENDRIER
       ===================================================================== */
    function normCalendar(raw) {
        const items = Array.isArray(raw) ? raw : (raw && (raw.weeks || raw.items || raw.events || raw.entries)) || [];
        const list = items.map((it, i) => {
            const status = it.status || (it.current || it.isCurrent ? 'current' : it.done || it.past ? 'done' : '');
            return {
                week: it.week != null ? it.week : (it.w != null ? it.w : i + 1),
                title: it.title || it.name || (it.event && it.event.name) || (it.kind === 'free' ? 'Semaine libre' : '—'),
                note: it.note || it.subtitle || it.detail || (it.event && it.event.city) || '',
                result: it.result || it.resultLabel || '',
                tier: it.tier || it.kind || '',
                tv: !!(it.tv || (it.event && it.event.tv)),
                status: status === 'current' || status === 'done' ? status : (status === 'past' ? 'done' : ''),
                act: it.act != null ? it.act : null,
                label: it.actLabel || it.section || ''
            };
        });
        return { title: raw && !Array.isArray(raw) ? (raw.title || raw.label || '') : '', list };
    }
    function renderCalendar() {
        const cal = normCalendar(call(C(), 'getCalendar'));
        let lastSection = null;
        const rows = cal.list.map((w) => {
            let head = '';
            if (w.label && w.label !== lastSection) { lastSection = w.label; head = `<li class="ccal-sec">${esc(w.label)}</li>`; }
            return head + `<li class="ccal-row is-${w.status || 'future'}"${w.status === 'current' ? ' aria-current="true" data-cur="1"' : ''}>
                <span class="ccal-w">S${esc(w.week)}</span>
                <span class="ccal-t"><b>${esc(w.title)}</b>${w.note ? `<small>${esc(w.note)}</small>` : ''}</span>
                <span class="ccal-r">${w.status === 'current' ? '<span class="ctag ctag--gold">Cette semaine</span>' : w.result ? esc(w.result) : w.tv ? `<span class="ctag ctag--tv">${ICON.tv}TV</span>` : ''}</span>
            </li>`;
        }).join('');
        go('calendar', `
        <div class="cwrap cwrap--list">
            <div class="csticky">${topBar('Calendrier', { kicker: cal.title || 'Saison en cours' })}</div>
            ${rows ? `<ol class="ccal">${rows}</ol>` : '<p class="cempty">Le calendrier n’est pas encore disponible.</p>'}
        </div>`);
        scrollToMarked('calendar', '[data-cur]');
    }
    function scrollToMarked(name, sel) {
        const el = sec(name);
        const row = el && el.querySelector(sel);
        if (row) requestAnimationFrame(() => { el.scrollTop = Math.max(0, row.offsetTop - el.clientHeight / 2 + row.offsetHeight / 2); });
    }

    /* =====================================================================
       CLASSEMENT (centré sur le joueur)
       ===================================================================== */
    function normRankings(raw) {
        let rows = Array.isArray(raw) ? raw : null;
        if (!rows && raw) rows = [raw.rows, raw.entries, raw.items, raw.list, raw.players].find((x) => Array.isArray(x)) || [];
        rows = (rows || []).map((r, i) => ({
            rank: r.rank != null ? r.rank : (r.position != null ? r.position : i + 1),
            name: r.name || ((r.firstName || '') + ' ' + (r.lastName || '')).trim() || '—',
            country: r.country || r.countryCode || '',
            style: r.style || '',
            value: r.money != null ? r.money : (r.points != null ? r.points : r.value),
            isPlayer: !!(r.isPlayer || r.me || r.isMe || r.id === 'player'),
            isRival: !!r.isRival,
            delta: num(r.delta, 0),
            note: r.note || ''
        }));
        return {
            rows,
            title: raw && !Array.isArray(raw) ? (raw.title || raw.label || '') : '',
            cutoff: raw && !Array.isArray(raw) ? num(raw.cutoff != null ? raw.cutoff : raw.cardLine) : null,
            cutoffLabel: raw && !Array.isArray(raw) ? (raw.cutoffLabel || '') : '',
            unit: raw && !Array.isArray(raw) && raw.unit && raw.unit !== '€' && raw.unit !== 'money' ? 'points' : 'money',
            playerRank: raw && !Array.isArray(raw) ? num(raw.playerRank) : null,
            total: raw && !Array.isArray(raw) ? num(raw.total) : null
        };
    }
    function renderRankings() {
        const lists = [{ id: 'oom', label: 'Mérite' }, { id: 'school', label: 'École' }, { id: 'challenge', label: 'Challenge' }];
        const r = normRankings(call(C(), 'getRankings', { list: rankList, around: 'player' }));
        let rows = '';
        r.rows.forEach((x) => {
            rows += `<li class="crank-row${x.isPlayer ? ' is-me' : ''}"${x.isPlayer ? ' data-me="1" aria-current="true"' : ''}>
                <span class="crank-n">${esc(x.rank)}</span>
                <span class="crank-name">${styleLogo(x.style, 'crank-logo')}${x.country ? flag(x.country) : ''}<b>${esc(x.name)}</b>${x.isRival ? '<span class="ctag ctag--rival">Rival</span>' : ''}</span>
                <span class="crank-d">${x.delta ? `<span class="cdelta ${x.delta > 0 ? 'is-up' : 'is-down'}">${x.delta > 0 ? ICON.up : ICON.down}${Math.abs(x.delta)}</span>` : ''}</span>
                <span class="crank-v">${r.unit === 'points' ? esc(x.value != null ? x.value + ' pts' : '–') : money(x.value)}</span>
            </li>`;
            if (r.cutoff != null && x.rank === r.cutoff) rows += `<li class="crank-cut"><span>${esc(r.cutoffLabel || 'Ligne de la carte : top ' + r.cutoff)}</span></li>`;
        });
        go('rankings', `
        <div class="cwrap cwrap--list">
            <div class="csticky">
                ${topBar('Classement', { kicker: (r.title || 'Gains sur 2 saisons glissantes') + (r.playerRank ? ' · toi : #' + r.playerRank + (r.total ? ' sur ' + r.total : '') : '') })}
                <div class="seg ctabs" role="tablist" aria-label="Classements">${lists.map((l) => `<button type="button" role="tab" data-c="rank-list" data-val="${l.id}" aria-selected="${rankList === l.id}" aria-pressed="${rankList === l.id}">${esc(l.label)}</button>`).join('')}</div>
            </div>
            ${rows ? `<ol class="crank">${rows}</ol>` : '<p class="cempty">Ce classement n’est pas encore ouvert pour toi.</p>'}
        </div>`);
        scrollToMarked('rankings', '[data-me]');
    }

    /* =====================================================================
       FICHE JOUEUR (2 onglets)
       ===================================================================== */
    function normSheet(raw) {
        const s = raw || {};
        const save = call(C(), 'get');
        const pl = (save && save.player) || {};
        const skills = [];
        const xpSrc = s.skillXp || pl.skillXp || {};
        if (Array.isArray(s.skills)) {
            s.skills.forEach((k) => skills.push({ id: k.id || k.skill, label: k.label || (SKILL_BY_ID[k.id || k.skill] || {}).label || k.id, value: num(k.value != null ? k.value : k.level, 0), xp: num(k.xp), xpMax: num(k.xpMax), desc: k.desc || '' }));
        } else {
            const src = s.skills || pl.skills || {};
            SKILLS.forEach((sk) => {
                const v = src[sk.id];
                const xp = xpSrc[sk.id];
                const val = v && typeof v === 'object' ? num(v.value, 0) : num(v, 0);
                skills.push({ id: sk.id, label: sk.label, value: val,
                    xp: v && typeof v === 'object' ? num(v.xp) : (xp && typeof xp === 'object' ? num(xp.xp) : num(xp)),
                    xpMax: v && typeof v === 'object' ? num(v.xpMax) : (xp && typeof xp === 'object' ? num(xp.xpMax) : 20 + 2 * (val - 30)) });
            });
        }
        const skObj = {};
        skills.forEach((k) => { skObj[k.id] = k.value; });
        const ps = s.provenStats || pl.provenStats || {};
        let records = s.records || (save && save.history && save.history.records) || [];
        const REC = { bestAvg: 'Meilleure moyenne', highestCheckout: 'Plus haut finish', s180: '180', matches: 'Matchs joués', wins: 'Victoires' };
        if (records && !Array.isArray(records)) {
            records = Object.keys(records).filter((k) => records[k] != null && typeof records[k] !== 'object').map((k) => ({ label: REC[k] || k, value: typeof records[k] === 'number' && k === 'bestAvg' ? dec1(records[k]) : records[k] }));
        }
        const recObj = s.records && !Array.isArray(s.records) ? s.records : {};
        let titles = s.titles || s.palmares || (save && save.history && save.history.titles) || [];
        if (!Array.isArray(titles)) titles = [];
        let seasons = s.seasons || (save && save.history && save.history.seasons) || [];
        if (!Array.isArray(seasons)) seasons = [];
        return {
            name: s.name || fullName(pl), nickname: s.nickname || pl.nickname || '', country: s.country || pl.country || '',
            styleLabel: s.styleLabel || s.style || '', originLabel: s.originLabel || s.origin || '',
            rating: num(s.rating != null ? s.rating : s.overall) != null ? num(s.rating != null ? s.rating : s.overall) : ratingOf(skObj),
            skills, skObj,
            avg: num([s.avg, s.realAvg, s.provenAvg, ps.avg].find((x) => x != null)),
            dblPct: num([s.dblPct, s.doublePct, s.realCheckoutPct, s.checkoutPct, s.provenCheckoutPct, ps.checkoutPct].find((x) => x != null)),
            highestCheckout: num([s.highestCheckout, recObj.highestCheckout, ps.highestCheckout].find((x) => x != null)),
            matches: num(s.matches != null ? s.matches : (s.played != null ? s.played : recObj.matches)),
            record: s.record || (s.wins != null ? `${s.wins} V · ${num(s.losses, 0)} D` : (recObj.matches ? `${num(recObj.wins, 0)} V · ${recObj.matches - num(recObj.wins, 0)} D` : '')),
            records, titles, seasons
        };
    }
    function renderPlayer() {
        const sh = normSheet(call(C(), 'getPlayerSheet'));
        const parts = sh.name.split(' ');
        const tabs = `<div class="seg ctabs" role="tablist" aria-label="Fiche joueur">
            <button type="button" role="tab" data-c="ptab" data-val="skills" aria-selected="${playerTab === 'skills'}" aria-pressed="${playerTab === 'skills'}">Compétences</button>
            <button type="button" role="tab" data-c="ptab" data-val="palmares" aria-selected="${playerTab === 'palmares'}" aria-pressed="${playerTab === 'palmares'}">Palmarès</button></div>`;
        let body;
        if (playerTab === 'skills') {
            body = `<div class="cskills">${sh.skills.map((k) => {
                const sk = SKILL_BY_ID[k.id];
                const fr = k.xpMax ? clamp(num(k.xp, 0) / k.xpMax, 0, 1) : 0;
                return `<div class="cskill">
                    <div class="cskill-h"><b>${esc(k.label)}</b><span>${Math.round(k.value)}</span></div>
                    <div class="cskill-bar" aria-hidden="true"><i style="width:${clamp(k.value, 0, 99)}%"></i></div>
                    <div class="cskill-xp"><span>${esc(k.desc || (sk ? sk.desc : ''))}</span>${k.xpMax ? `<small>XP ${Math.round(num(k.xp, 0))}/${Math.round(k.xpMax)}</small>` : ''}</div>
                    ${k.xpMax ? `<div class="cskill-xpbar" aria-hidden="true"><i style="width:${(fr * 100).toFixed(1)}%"></i></div>` : ''}
                </div>`;
            }).join('')}</div>
            <dl class="creal">
                <div><dt>Moyenne réelle</dt><dd>${dec1(sh.avg)}</dd></div>
                <div><dt>% doubles</dt><dd>${sh.dblPct != null ? Math.round(sh.dblPct) + ' %' : '–'}</dd></div>
                <div><dt>Meilleur finish</dt><dd>${sh.highestCheckout != null ? sh.highestCheckout : '–'}</dd></div>
            </dl>
            <p class="cnote">La note résume tes compétences. Le vrai chiffre, c’est ta moyenne réelle : c’est elle qui compte quand un match est simulé.</p>`;
        } else {
            const titles = sh.titles.map((t) => typeof t === 'string' ? { name: t } : t);
            body = `${sh.record ? `<p class="crecord">${esc(sh.record)}</p>` : ''}
            <h3 class="csection-h">Titres</h3>
            ${titles.length ? `<ul class="ctitles">${titles.map((t) => `<li>${ICON.trophy}<b>${esc(t.name || t.title || t.event || '')}</b><small>${esc(t.season != null ? 'Saison ' + t.season : (t.date || ''))}</small></li>`).join('')}</ul>` : '<p class="cempty">Pas encore de titre. Ça viendra.</p>'}
            <h3 class="csection-h">Records</h3>
            ${sh.records.length ? `<dl class="crecords">${sh.records.map((r) => `<div><dt>${esc(r.label || r.name || '')}</dt><dd>${esc(r.value != null ? r.value : '')}</dd></div>`).join('')}</dl>` : '<p class="cempty">Aucun record pour l’instant.</p>'}
            ${sh.seasons.length ? `<h3 class="csection-h">Saisons</h3><ul class="cseasons">${sh.seasons.map((s) => `<li><b>${esc(s.label || ('Saison ' + (s.season != null ? s.season : '')))}</b><span>${esc(s.summary || s.result || s.outcome || '')}${num(s.oomRank) ? ' · OoM #' + s.oomRank : ''}</span></li>`).join('')}</ul>` : ''}`;
        }
        go('player', `
        <div class="cwrap cwrap--player">
            ${topBar('Fiche joueur', { kicker: sh.nickname ? '« ' + sh.nickname + ' »' : '' })}
            <div class="cplayer">
                <aside class="cplayer-card">${playerCard({ firstName: parts[0], lastName: parts.slice(1).join(' '), nickname: sh.nickname, country: sh.country,
                    styleId: sh.styleLabel, styleLabel: styleLabelOf(sh.styleLabel), originLabel: originLabelOf(sh.originLabel), skills: sh.skObj, rating: sh.rating })}</aside>
                <div class="cplayer-main">${tabs}<div class="cplayer-body">${body}</div></div>
            </div>
        </div>`);
    }
    function mySheetStyle() {
        try { const sh = C() && C().getPlayerSheet ? C().getPlayerSheet() : null; return sh ? (sh.style || sh.styleLabel) : null; } catch (e) { return null; }
    }
    function styleLabelOf(v) { const s = content().styles.find((x) => x.id === v); return s ? s.label : v; }
    function originLabelOf(v) { const s = content().origins.find((x) => x.id === v); return s ? s.label : v; }

    /* =====================================================================
       FIN DE SAISON
       ===================================================================== */
    function renderSeason() {
        const h = getHub() || {};
        const nx = h.next || {};
        const hd = h.header || {};
        const sum = nx.summary || h.season || {};
        const sh = normSheet(call(C(), 'getPlayerSheet'));
        let tiles = Array.isArray(sum.stats) ? sum.stats : null;
        if (!tiles && (sum.oomRank != null || sum.oomMoney != null)) {
            tiles = [
                { label: 'Ordre du Mérite', value: num(sum.oomRank) ? '#' + sum.oomRank : 'Non classé' },
                { label: 'Gains (2 saisons)', value: money(sum.oomMoney) }
            ];
            if (num(sum.challengeRank)) tiles.push({ label: 'Challenge', value: '#' + sum.challengeRank });
            tiles.push({ label: 'Moyenne réelle', value: dec1(sh.avg) });
            tiles.push({ label: 'Titres', value: String(sh.titles.filter((t) => !t.season || t.season === sum.season).length) });
        }
        if (!tiles) {
            tiles = [
                { label: hd.rankLabel || 'Classement', value: num(hd.rank) != null ? '#' + hd.rank : '–' },
                { label: 'Gains de la saison', value: sum.money != null ? money(sum.money) : money(hd.money) },
                { label: 'Moyenne réelle', value: dec1(sh.avg) },
                { label: 'Titres', value: String(sum.titles != null ? sum.titles : sh.titles.length) }
            ];
        }
        const actions = Array.isArray(nx.actions) && nx.actions.length ? nx.actions : [{ id: 'continue', label: 'Saison suivante', primary: true }];
        go('season', `
        <div class="cwrap cwrap--season">
            <div class="cseason-hero">
                <div class="cchap-k">Bilan</div>
                <h1 class="cseason-title">${esc(nx.title || 'Fin de saison')}</h1>
                ${sum.text || sum.outcome || nx.stake ? `<p class="cseason-text">${esc(sum.text || sum.outcome || nx.stake)}</p>` : ''}
            </div>
            <dl class="cseason-tiles">${tiles.map((t) => `<div><dt>${esc(t.label)}</dt><dd>${esc(t.value)}</dd></div>`).join('')}</dl>
            ${sum.card || (sum.cardChange && typeof sum.cardChange === 'string') ? `<p class="cstake"><b>Carte</b>${esc(sum.card || sum.cardChange)}</p>` : ''}
            <footer class="cfoot">
                <button type="button" class="btn btn--lg" data-c="hub">${ICON.back}<span>Hub</span></button>
                ${actions.map((a) => `<button type="button" class="btn ${a.primary !== false ? 'btn--primary btn--xl' : 'btn--lg'}" data-c="act" data-id="${esc(a.id)}"${a.disabled ? ' aria-disabled="true"' : ''} data-autofocus><span>${esc(a.label || 'Continuer')}</span>${ICON.next}</button>`).join('')}
            </footer>
        </div>`);
    }

    /* =====================================================================
       MENU CARRIÈRE
       ===================================================================== */
    function renderMenu() {
        menuArmed = 0;
        go('menu', `
        <div class="panel panel--narrow">
            <header class="panel-head panel-head--center"><h2 class="panel-title">Carrière</h2></header>
            <div class="panel-body"><div class="stack">
                <button type="button" class="btn btn--primary btn--lg btn--block" data-c="hub" data-autofocus>${ICON.play}<span>Reprendre</span></button>
                <button type="button" class="btn btn--block" data-c="main-menu">${ICON.back}<span>Menu principal</span></button>
                <button type="button" class="btn btn--danger btn--block" data-c="new-career"><span data-ref="new-txt">Nouvelle carrière</span></button>
                <p class="cnote cnote--center">Ta carrière est sauvegardée automatiquement sur cet appareil.</p>
            </div></div>
        </div>`);
    }

    /* =====================================================================
       Événements
       ===================================================================== */
    function onClick(e) {
        const b = e.target.closest('[data-c]');
        if (!b || !root || !root.contains(b)) return;
        if (b.getAttribute('aria-disabled') === 'true' && b.dataset.c !== 'act') return;
        const c = b.dataset.c;
        const val = b.dataset.val;
        switch (c) {
            case 'hub': hubTrainOpen = false; renderHub(); break;
            case 'main-menu': toMainMenu(); break;
            case 'menu': renderMenu(); break;
            case 'player': playerTab = 'skills'; renderPlayer(); break;
            case 'calendar': renderCalendar(); break;
            case 'rankings': renderRankings(); break;
            case 'inbox': renderInbox(b.dataset.id); break;
            case 'season': renderSeason(); break;
            case 'act': hubAction(b.dataset.id); break;
            case 'train': hubAction('train', b.dataset.skill); break;
            case 'chapter-ok': ackChapter(); break;
            // création
            case 'nick': create.form.nickname = val; { const i = sec('create').querySelector('[data-cf="nickname"]'); if (i) i.value = val; } refreshCreateCard(); break;
            case 'country': create.form.country = val; refreshCreateCard(); break;
            case 'style': create.form.style = val; create.error = ''; refreshCreateCard(); break;
            case 'origin': create.form.origin = val; create.error = ''; refreshCreateCard(); break;
            case 'create-next': createNext(); break;
            case 'create-prev': create.error = ''; if (create.step > 0) { create.step--; renderCreate(); } break;
            case 'quit-create': create.step = 0; if (has(C(), 'exists') && call(C(), 'exists')) renderHub(); else toMainMenu(); break;
            // tournoi
            case 'event': renderEvent(); break;
            case 'event-back': renderHub(); break;
            case 'leave-event': call(C(), 'leaveEvent'); lastPost = null; renderHub(); break;
            case 'prematch': renderPrematch(); break;
            case 'pm-mode': if (pmMode) pmMode.mode = val; sec('prematch').querySelectorAll('[data-c="pm-mode"]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.val === val))); break;
            case 'pm-start': startPlayerMatch(pmMode ? pmMode.mode : 'highlights'); break;
            case 'hl-next': {
                const m = M();
                if (has(m, 'next')) { try { m.next(); } catch (err) { console.warn('[Carrière] CareerMatch.next', err); } }
                break;
            }
            case 'post-next': postNext(); break;
            case 'iv-pick': pickInterview(b.dataset.id); break;
            case 'iv-done': pendingInterview = null; renderEvent(); break;
            // listes
            case 'rank-list': rankList = val; renderRankings(); break;
            case 'ptab': playerTab = val; renderPlayer(); break;
            case 'new-career': {
                const t = b.querySelector('[data-ref="new-txt"]');
                if (menuArmed && now() - menuArmed < 4000) {
                    call(C(), 'reset');
                    Object.keys(ackedChapters).forEach((k) => { delete ackedChapters[k]; });
                    create.step = 0; create.error = '';
                    create.form = { firstName: '', lastName: '', nickname: '', country: create.form.country || 'FR', style: '', origin: '' };
                    renderCreate();
                } else { menuArmed = now(); if (t) t.textContent = 'Confirmer : effacer la carrière actuelle'; }
                break;
            }
            default: break;
        }
    }
    function onInput(e) {
        const t = e.target;
        if (!t || !t.dataset || !t.dataset.cf) return;
        create.form[t.dataset.cf] = t.value;
        if (create.error && t.value.trim()) create.error = '';
        refreshCreateCard();
    }
    function onKey(e) {
        if (!visible() || !current) return;
        if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.cf) { e.preventDefault(); createNext(); return; }
        if (current === 'chapter' && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) {
            if (e.target && e.target.closest && e.target.closest('button')) return; // le bouton gère Entrée/Espace
            e.preventDefault(); ackChapter(); return;
        }
        if (e.key !== 'Escape') return;
        if (current === 'hub') { e.preventDefault(); renderMenu(); return; }
        if (current === 'create') { e.preventDefault(); if (create.step > 0) { create.step--; renderCreate(); } else onClick({ target: sec('create').querySelector('[data-c="quit-create"]') }); return; }
        const to = BACK_TO[current];
        if (to === 'hub') { e.preventDefault(); renderHub(); } else if (to === 'event') { e.preventDefault(); renderEvent(); }
    }

    function defer(fn) {
        // Laisse la bannière « game shot » du HUD se jouer avant de quitter l'écran de match.
        const wait = now() - lastWonAt < 1500 ? Math.max(0, 1500 - (now() - lastWonAt)) : 0;
        clearTimeout(deferTimer);
        if (wait) deferTimer = setTimeout(fn, wait); else fn();
    }
    function bindBus() {
        if (!DP.bus) return;
        DP.bus.on('match:won', () => { if (matchActive) lastWonAt = now(); });
        DP.bus.on('career:match-start', () => { matchActive = true; });
        DP.bus.on('match:start', () => {
            if (!matchActive) return;
            clearTimeout(deferTimer);
            if (DP.UI && DP.UI.enterMatch) DP.UI.enterMatch();
        });
        DP.bus.on('career:highlight', (h) => {
            matchActive = true;
            lastHighlight = Object.assign({}, lastHighlight || {}, { last: h });
            defer(() => {
                if (DP.UI && DP.UI.leaveMatch) DP.UI.leaveMatch();
                renderHighlight(h || {});
            });
        });
        DP.bus.on('career:postmatch', (p) => {
            clearTimeout(abandonTimer);
            const wasMatch = matchActive;
            matchActive = false;
            if (!p || !p.post) return;
            const ctx = { setup: lastHighlight && lastHighlight.setup, event: lastHighlight && lastHighlight.event,
                simulated: p.record === null || !!(lastHighlight && lastHighlight.mode === 'sim') };
            const doShow = () => {
                if (DP.UI && DP.UI.leaveMatch) DP.UI.leaveMatch();
                if (DP.HUD && DP.HUD.setContext) DP.HUD.setContext(null);
                if (DP.HUD && DP.HUD.reset) DP.HUD.reset();
                showPost(p.post, ctx);
            };
            if (wasMatch) defer(doShow); else if (visible()) doShow();
        });
        DP.bus.on('career:changed', () => {
            if (current === 'hub' && visible() && !matchActive) {
                const scroller = sec('hub');
                const y = scroller ? scroller.scrollTop : 0;
                renderHub();
                if (scroller && current === 'hub') scroller.scrollTop = y;
            }
        });
    }

    /* =====================================================================
       API publique
       ===================================================================== */
    function init() {
        if (inited) return;
        if (!ensureSections()) return;
        inited = true;
        root.addEventListener('click', onClick);
        root.addEventListener('input', onInput);
        window.addEventListener('keydown', onKey);
        bindBus();
        if (demo) setTimeout(startDemo, 80);
    }
    function open() {
        if (!inited) init();
        const c = C();
        if (!c) { toast('Le moteur de carrière n’est pas encore disponible.'); return; }
        if (has(c, 'exists') && !call(c, 'exists')) {
            create.step = 0;
            create.error = '';
            renderCreate();
            return;
        }
        if (has(c, 'load') && !demo) call(c, 'load');
        renderHub();
    }
    function abandonMatch() {
        const m = M();
        if (has(m, 'abandon')) call(m, 'abandon');
        else if (DP.Match && DP.Match.abandon) { try { DP.Match.abandon(); } catch (e) { /* */ } }
        if (DP.HUD && DP.HUD.setContext) DP.HUD.setContext(null);
        clearTimeout(abandonTimer);
        // Si le pont publie un après-match (défaite), il prend la main ; sinon on revient au tournoi.
        abandonTimer = setTimeout(() => {
            if (!matchActive) return;
            matchActive = false;
            renderEvent();
        }, 600);
    }

    DP.CareerUI = {
        init,
        open,
        show: (name) => {
            const map = { hub: renderHub, create: renderCreate, calendar: renderCalendar, rankings: renderRankings, player: renderPlayer, inbox: renderInbox, event: renderEvent, prematch: renderPrematch, season: renderSeason, menu: renderMenu };
            if (map[name]) map[name]();
        },
        isMatchActive: () => matchActive || !!(M() && has(M(), 'isActive') && call(M(), 'isActive')),
        abandonMatch,
        hasSave: () => !!(C() && has(C(), 'exists') && call(C(), 'exists')),
        current: () => current
    };

    /* =====================================================================
       MODE DÉMO (?careerdemo=1) — données factices aux formes du contrat
       ===================================================================== */
    const Demo = (function () {
        const emit = (e, p) => { if (DP.bus) DP.bus.emit(e, p); };
        const OPP = [
            { id: 'ruiz', name: 'Marc Ruiz', nickname: 'Le Plombier', country: 'ES', rank: 41, avg: 46.8, checkoutPct: 21 },
            { id: 'karim', name: 'Karim Haddad', nickname: 'Le Lion', country: 'FR', rank: 12, avg: 53.4, checkoutPct: 28, isRival: true, quote: 'Au Comptoir, tu as raté trois fléchettes de match contre moi. Ce soir, pareil.' },
            { id: 'lind', name: 'Erik Lindqvist', nickname: 'Le Bûcheron', country: 'SC', rank: 7, avg: 56.0, checkoutPct: 30 },
            { id: 'okafor', name: 'Tunde Okafor', nickname: 'Le Diesel', country: 'GB', rank: 3, avg: 58.9, checkoutPct: 33 },
            { id: 'vos', name: 'Ruben Vos', nickname: 'L’Orange', country: 'NL', rank: 1, avg: 61.2, checkoutPct: 35 }
        ];
        const ROUNDS = ['16es de finale', '8es de finale', 'Quarts de finale', 'Demi-finale', 'Finale'];
        const PRIZE = [0, 25, 50, 90, 160, 300];
        const st = {
            created: true, week: 3, money: 180, form: 72, conf: 58, rank: 23, rankDelta: 3, chapterAck: false, season: 1,
            player: { firstName: 'Alex', lastName: 'Mercier', nickname: 'Le Phare', country: 'FR', style: 'finisher', origin: 'bar',
                skills: { scoring: 44, doubles: 51, rhythm: 43, nerve: 46, stamina: 39 },
                skillXp: { scoring: 12, doubles: 30, rhythm: 5, nerve: 18, stamina: 2 }, provenStats: { avg: 49.6, checkoutPct: 27, highestCheckout: 96 } },
            inbox: [
                { id: 'm1', from: 'bar', title: 'Bienvenue dans la ligue', body: 'Le jeudi, c’est sacré. Tu as ta place dans l’équipe du Comptoir. Et si un jour tu vises plus haut, je pourrai t’avancer l’inscription à l’École. Une fois.', week: 1, season: 1, read: true },
                { id: 'm2', from: 'rival', title: 'Lyon', body: 'Paraît que tu t’inscris à l’Open de Lyon. J’y serai aussi. Prépare tes doubles, tu vas en avoir besoin.', week: 2, season: 1, read: false },
                { id: 'm3', from: 'mentor', title: 'Tes doubles', body: '28 % aux doubles le week-end dernier. Ce n’est pas ta main, c’est ta tête : tu te presses sur le D16. Respire avant la troisième fléchette.', week: 3, season: 1, read: false }
            ],
            ev: null
        };
        const name = () => st.player.firstName + ' ' + st.player.lastName;
        function hub() {
            const unread = st.inbox.filter((m) => !m.read).length;
            const msg = st.inbox.slice().reverse().find((m) => !m.read) || st.inbox[st.inbox.length - 1];
            const seasonEnd = st.week > 9;
            return {
                header: { name: name(), nickname: st.player.nickname, country: st.player.country, rankLabel: 'Classement régional', rank: st.rank, rankDelta: st.rankDelta,
                    money: st.money, form: st.form, confidence: st.conf, tierLabel: 'Amateur · Acte 1 — La Route' },
                chapter: st.chapterAck ? null : { act: 1, title: 'La Route' },
                next: seasonEnd ? {
                    kind: 'season-end', title: 'Fin de l’acte 1', subtitle: 'Semaine 9 · Bilan', stake: 'Tu as réuni de quoi t’inscrire à l’École. Quatre journées pour décrocher ta carte.',
                    costs: [], actions: [{ id: 'continue', label: 'Passer à l’École', primary: true }],
                    summary: { text: 'Huit semaines sur la route : des opens, des soirées de ligue et une rivalité qui s’installe avec Karim.', card: 'Inscription à l’École : 450 € (payée).' }
                } : {
                    kind: 'event', title: 'Open de Lyon', subtitle: 'Semaine ' + st.week + ' · Open régional · 32 joueurs',
                    stake: 'Un quart de finale rapporte 90 € : il t’en manque ' + Math.max(0, 450 - st.money) + ' pour l’École.',
                    costs: ['Inscription 25 €', 'Voyage 40 €', 'Forme −1'],
                    actions: [
                        { id: 'go', label: 'Partir au tournoi', primary: true },
                        { id: 'train', label: 'S’entraîner' },
                        { id: 'rest', label: 'Se reposer', disabled: st.form >= 95, reason: 'Tu es déjà en pleine forme.' }
                    ]
                },
                objective: { label: 'Réunir 450 € pour l’École', progress: Math.min(1, st.money / 450), detail: money(st.money) + ' sur 450 € · ' + Math.max(0, 9 - st.week) + ' semaines restantes' },
                message: msg || null, unread,
                upcoming: [
                    { week: st.week + 1, title: 'Soirée de ligue — Le Comptoir', note: 'Premier à 2 manches' },
                    { week: st.week + 2, title: 'Open de Grenoble', note: '32 joueurs · 300 € au vainqueur' },
                    { week: 9, title: 'École de qualification', note: 'Inscription 450 €' }
                ]
            };
        }
        function setupFor(i) {
            const o = OPP[i];
            const legsToWin = i >= 3 ? 4 : 3;
            const profile = DP.AI && DP.AI.resolveProfile ? (function () { try { return DP.AI.resolveProfile({ avg: o.avg, checkoutPct: o.checkoutPct, style: 'régulier' }); } catch (e) { return null; } })() : null;
            return {
                matchId: 'demo-' + i, round: ROUNDS[i], legsToWin, startScore: 501, doubleOut: true,
                opponent: Object.assign({}, o),
                h2h: o.isRival ? { w: 2, l: 3 } : { w: 0, l: 0 },
                stake: i === 2 ? 'Un quart de finale te rapproche de l’École : 90 € assurés.' : i === 4 ? 'Ton premier titre régional, et 300 €.' : 'Le tour suivant rapporte ' + money(PRIZE[i + 2] || 0) + '.',
                suggestedMode: o.isRival || i === 4 ? 'play' : i === 0 ? 'sim' : 'highlights',
                aiProfile: profile
            };
        }
        function eventView() {
            const e = st.ev;
            if (!e) return null;
            return {
                event: { id: 'open-lyon', name: 'Open de Lyon', tier: 'Open régional', city: 'Lyon', field: 32, tv: false },
                roundIndex: e.ri, rounds: ROUNDS.slice(),
                path: e.path.concat(!e.done && !e.out ? [{ round: ROUNDS[e.ri], oppId: OPP[e.ri].id, oppName: OPP[e.ri].name, result: null, legs: null, mode: null }] : []),
                next: !e.done && !e.out ? setupFor(e.ri) : null,
                done: e.done || e.out, eliminated: e.out,
                prizeSecured: PRIZE[e.ri + (e.done ? 1 : 0)] || 0, nextPrize: PRIZE[e.ri + 1] || null
            };
        }
        function resolve(rec, mode) {
            const e = st.ev;
            const i = e.ri;
            const o = OPP[i];
            const L = setupFor(i).legsToWin;
            const won = rec.won;
            const legs = rec.legs || (won ? [L, Math.floor(Math.random() * L)] : [Math.floor(Math.random() * L), L]);
            e.path.push({ round: ROUNDS[i], oppId: o.id, oppName: o.name, result: won ? 'W' : 'L', legs, mode });
            const rankBefore = st.rank;
            let moneyWon = 0;
            if (won) { e.ri++; if (e.ri >= ROUNDS.length) { e.done = true; e.ri = ROUNDS.length - 1; } moneyWon = PRIZE[Math.min(i + 2, PRIZE.length - 1)] - PRIZE[i + 1]; st.rank = Math.max(1, st.rank - 2); st.conf = Math.min(100, st.conf + 6); }
            else { e.out = true; st.conf = Math.max(0, st.conf - 5); }
            if (i === 0 && won) moneyWon = PRIZE[2];
            st.money += Math.max(0, moneyWon);
            st.form = Math.max(0, st.form - 3);
            const sim = mode === 'sim';
            const p = st.player;
            const bars = sim ? [] : [
                { skill: 'doubles', label: 'Doubles', from: p.skills.doubles, to: p.skills.doubles + 1, xpFrom: 30, xpTo: 9, xpMax: 62, reason: '5 doubles sur 14, dont 2 sous pression' },
                { skill: 'scoring', label: 'Scoring', from: p.skills.scoring, to: p.skills.scoring, xpFrom: 12, xpTo: 41, xpMax: 48, reason: '4 tons, un 140' },
                { skill: 'nerve', label: 'Sang-froid', from: p.skills.nerve, to: p.skills.nerve, xpFrom: 18, xpTo: 28, xpMax: 52, reason: won ? 'Fléchette de match convertie' : 'Belle perdue, mais tenue jusqu’au bout' }
            ];
            if (!sim) { p.skills.doubles++; p.skillXp.doubles = 9; p.skillXp.scoring = 41; p.skillXp.nerve = 28; }
            return {
                won, legs, opponentName: o.name, avg: rec.avg != null ? rec.avg : 48 + Math.random() * 8,
                doubles: rec.doubles || { hit: 5, thrown: 14 }, highestCheckout: rec.highestCheckout || 64, s180: rec.s180 || 0,
                bars, money: Math.max(0, moneyWon), rankBefore, rankAfter: st.rank, confidenceDelta: won ? 6 : -5, formDelta: -3,
                interview: o.isRival && won ? {
                    id: 'iv-karim-1', context: 'Après ta victoire sur Karim',
                    question: 'Karim vous chambre depuis des semaines. Ce soir, c’est vous qui avez gagné. Un message pour lui ?',
                    choices: [
                        { id: 'humble', text: 'Il m’a beaucoup appris au Comptoir. Ce soir j’ai eu un peu plus de réussite, c’est tout.', effects: { confidence: 1, fame: 1, image: 2, rivalIntensity: -1 } },
                        { id: 'neutral', text: 'Un match comme un autre. Je pense déjà au tour suivant.', effects: { confidence: 2 } },
                        { id: 'showman', text: 'Qu’il garde ses provocations pour les autres. Le patron du Comptoir, c’est moi maintenant.', effects: { confidence: 4, fame: 3, image: -2, rivalIntensity: 3 } }
                    ]
                } : null,
                headline: o.isRival ? (won ? 'Lyon : l’élève dépasse Karim Haddad' : 'Karim Haddad garde l’ascendant') : (e.done ? 'Premier titre à Lyon pour ' + name() : null),
                eventDone: e.done || e.out, eliminated: e.out, title: !!(e.done && won)
            };
        }
        const Career = {
            exists: () => st.created,
            load: () => true, save: () => true,
            reset: () => { st.created = false; st.chapterAck = false; st.ev = null; st.week = 3; st.money = 180; },
            create: (f) => { Object.assign(st.player, { firstName: f.firstName, lastName: f.lastName, nickname: f.nickname, country: f.country, style: f.style, origin: f.origin }); st.created = true; st.chapterAck = false; return true; },
            get: () => ({ version: 1, player: Object.assign({}, st.player, { money: st.money, form: st.form, confidence: st.conf }), story: { inbox: st.inbox }, history: {} }),
            getHub: hub,
            ackChapter: () => { st.chapterAck = true; },
            markMessageRead: (id) => { const m = st.inbox.find((x) => x.id === id); if (m) m.read = true; emit('career:changed', {}); },
            doAction: (id, arg) => {
                if (id === 'go') { if (!st.ev) st.ev = { ri: 0, path: [], done: false, out: false }; st.money -= 65; return { ok: true }; }
                if (id === 'train') { st.form = Math.max(0, st.form - 4); st.week++; const sk = SKILL_BY_ID[arg]; return { ok: true, text: 'Séance d’argent : +40 XP en ' + (sk ? sk.label : arg) + '. Forme −4.' }; }
                if (id === 'rest') { st.form = Math.min(100, st.form + 15); st.week++; return { ok: true, text: 'Semaine au calme. Forme +15.' }; }
                if (id === 'continue') { st.week = 3; st.season++; return { ok: true, text: 'Nouvelle étape : l’École.' }; }
                return { ok: false, reason: 'Action inconnue.' };
            },
            getEventView: eventView,
            simulatePlayerMatch: () => { const won = Math.random() < (st.ev && st.ev.ri < 2 ? 0.75 : 0.5); return resolve({ won }, 'sim'); },
            resolvePlayerMatch: (rec) => resolve(rec, rec.mode || 'play'),
            leaveEvent: () => { st.ev = null; st.week++; },
            getCalendar: () => ({
                title: 'Saison 1 — Acte 1 : La Route',
                weeks: [
                    { week: 1, title: 'Ligue du jeudi — Le Comptoir', note: 'Prologue', status: 'done', result: 'Vainqueur', actLabel: 'Prologue' },
                    { week: 2, title: 'Soirée de ligue — Le Comptoir', note: 'Premier à 2 manches', status: 'done', result: '2 V · 1 D', actLabel: 'Acte 1 — La Route' },
                    { week: 3, title: 'Open de Lyon', note: 'Open régional · 32 joueurs', status: 'current', actLabel: 'Acte 1 — La Route' },
                    { week: 4, title: 'Soirée de ligue — Le Comptoir', note: 'Premier à 2 manches', actLabel: 'Acte 1 — La Route' },
                    { week: 5, title: 'Open de Grenoble', note: '32 joueurs · 300 € au vainqueur', actLabel: 'Acte 1 — La Route' },
                    { week: 6, title: 'Semaine libre', note: 'S’entraîner ou se reposer', actLabel: 'Acte 1 — La Route' },
                    { week: 7, title: 'Open de Marseille', note: '32 joueurs', actLabel: 'Acte 1 — La Route' },
                    { week: 8, title: 'Grand Prix du Comptoir', note: 'Finale de la ligue', actLabel: 'Acte 1 — La Route' },
                    { week: 9, title: 'École de qualification — J1', note: '64 joueurs · une carte au vainqueur', tv: true, actLabel: 'Acte 2 — L’École' },
                    { week: 10, title: 'École de qualification — J2', note: '64 joueurs', actLabel: 'Acte 2 — L’École' }
                ]
            }),
            getRankings: (o) => {
                if (o && o.list === 'challenge') return { title: 'Circuit Challenge', rows: [] };
                const rows = [];
                const names = ['Ruben Vos', 'Lena Brandt', 'Tunde Okafor', 'Paul Girard', 'Sam Kelly', 'Hugo Lambert', 'Erik Lindqvist', 'Nico Sanna', 'Tom Baker', 'Yann Le Goff', 'Iris Moreau', 'Karim Haddad', 'Leo Fontaine', 'Dario Conti', 'Jules Petit', 'Owen Price', 'Max Weber', 'Anton Ivic', 'Carla Ruiz', 'Bram de Wit', 'Luc Henry', 'Noah Blanc'];
                const cc = ['NL', 'DE', 'GB', 'FR', 'IE', 'BE', 'SC', 'ES', 'GB', 'FR', 'FR', 'FR', 'FR', 'CH', 'FR', 'GB', 'DE', 'CH', 'ES', 'NL', 'BE', 'CA'];
                for (let i = 0; i < 40; i++) {
                    const isMe = i + 1 === st.rank;
                    rows.push({ rank: i + 1, name: isMe ? name() : names[i % names.length], country: isMe ? st.player.country : cc[i % cc.length], money: Math.round(900 / (1 + i * 0.12)) * (o && o.list === 'school' ? 0 : 1) || (40 - i) * 3, isPlayer: isMe, isRival: !isMe && names[i % names.length] === 'Karim Haddad', delta: isMe ? st.rankDelta : (i % 5 === 0 ? 1 : i % 7 === 0 ? -2 : 0) });
                }
                return { title: o && o.list === 'school' ? 'École — points (aperçu)' : 'Classement régional — gains de la saison', rows, cutoff: o && o.list === 'school' ? 8 : 32, cutoffLabel: o && o.list === 'school' ? 'Top 8 : carte pro' : 'Top 32 : invitation aux opens nationaux', unit: o && o.list === 'school' ? 'points' : 'money' };
            },
            getPlayerSheet: () => ({
                name: name(), nickname: st.player.nickname, country: st.player.country, style: st.player.style, origin: st.player.origin,
                skills: Object.assign({}, st.player.skills), skillXp: Object.assign({}, st.player.skillXp),
                avg: st.player.provenStats.avg, dblPct: st.player.provenStats.checkoutPct, highestCheckout: st.player.provenStats.highestCheckout,
                wins: 7, losses: 3,
                records: [{ label: 'Meilleure moyenne', value: '61,4' }, { label: 'Plus haut finish', value: '96' }, { label: '180', value: '2' }, { label: 'Série de victoires', value: '4' }],
                titles: [{ name: 'Ligue du jeudi — Le Comptoir', season: 1 }]
            })
        };
        // --- Pont de match factice : vrai DP.Match pour « Jouer » et « Temps forts »
        let off = [];
        let hl = null;
        function unbind() { off.forEach((f) => { try { f(); } catch (e) { /* */ } }); off = []; }
        function matchCfg(setup, extra) {
            const prof = setup.aiProfile;
            const fallbackId = DP.AI && Array.isArray(DP.AI.profiles) && DP.AI.profiles[1] ? DP.AI.profiles[1].id : undefined;
            return Object.assign({ mode: 'x01', startScore: 501, doubleOut: true, legsToWin: setup.legsToWin,
                players: [{ name: name(), isAI: false }, prof ? { name: setup.opponent.name, isAI: true, profile: prof } : { name: setup.opponent.name, isAI: true, aiProfileId: fallbackId }] }, extra || {});
        }
        function finish(rec, mode) {
            unbind();
            if (DP.HUD && DP.HUD.setContext) DP.HUD.setContext(null);
            emit('career:match-end', { record: rec });
            const post = Career.resolvePlayerMatch(Object.assign({ mode }, rec));
            emit('career:postmatch', { post });
        }
        function runMoment() {
            const mo = hl.moments[hl.i];
            DP.Match.start(matchCfg(hl.setup, { legsToWin: 1, initial: mo.initial }));
        }
        const Match = {
            start(setup, mode) {
                unbind();
                if (mode === 'sim') { const post = Career.simulatePlayerMatch(); emit('career:postmatch', { post, record: null }); return true; }
                emit('career:match-start', { setup, mode });
                if (DP.HUD && DP.HUD.setContext) DP.HUD.setContext({ eventName: 'Open de Lyon', round: setup.round, stake: setup.stake });
                if (mode === 'play') {
                    off.push(DP.bus.on('match:won', (p) => {
                        const v = (p && p.view) || DP.Match.getView();
                        const me = v.players[0];
                        finish({ won: p.winnerIndex === 0, legs: [v.players[0].legs, v.players[1].legs], avg: me.average,
                            doubles: { hit: me.stats.doublesHit, thrown: me.stats.doublesThrown }, highestCheckout: me.stats.highestCheckout, s180: me.stats.s180 }, 'play');
                    }));
                    DP.Match.start(matchCfg(setup));
                    return;
                }
                const L = setup.legsToWin;
                hl = { setup, i: 0, wins: 0, moments: [
                    { title: 'Checkout décisif', scoreLine: (L - 1) + '-' + (L - 1) + ' · Manche décisive', text: 'Tu es sur 81, ' + setup.opponent.name + ' attend sur 40. Trois fléchettes pour finir avant lui.', initial: { scores: [81, 40], currentPlayer: 0, startingPlayer: 0 } },
                    { title: 'Sauver sa peau', scoreLine: (L - 1) + '-' + L + ' · Il a les fléchettes de match', text: 'Il est sur 32 après avoir raté le double. Tu es à 121 : marque gros, ou finis maintenant.', initial: { scores: [121, 32], currentPlayer: 0, startingPlayer: 1 } }
                ] };
                off.push(DP.bus.on('match:won', (p) => {
                    if (!hl) return;
                    if (p.winnerIndex === 0) hl.wins++;
                    hl.i++;
                    if (hl.i < hl.moments.length) {
                        const mo = hl.moments[hl.i];
                        emit('career:highlight', { kind: 'moment', index: hl.i + 1, total: hl.moments.length, title: mo.title, text: (p.winnerIndex === 0 ? 'Manche gagnée ! ' : 'Manche perdue. ') + mo.text, scoreLine: mo.scoreLine });
                    } else {
                        const won = hl.wins >= 1 && (hl.wins === hl.moments.length || Math.random() < 0.6);
                        const s = hl.setup;
                        hl.outro = { won, legs: won ? [s.legsToWin, s.legsToWin - 1] : [s.legsToWin - 1, s.legsToWin] };
                        emit('career:highlight', { kind: 'outro', index: hl.moments.length, total: hl.moments.length, title: 'Fin du match',
                            text: 'Manches simulées ensuite : ' + (won ? 'tu tiens bon jusqu’au bout.' : 'il finit plus fort que toi.'), scoreLine: 'Toi ' + hl.outro.legs[0] + ' – ' + hl.outro.legs[1] + ' ' + s.opponent.name });
                    }
                }));
                const mo = hl.moments[0];
                setTimeout(() => emit('career:highlight', { kind: 'moment', index: 1, total: hl.moments.length, title: mo.title, text: mo.text, scoreLine: mo.scoreLine }), 0);
            },
            next() {
                if (!hl) return;
                if (hl.outro) { const o = hl.outro; hl = null; finish(o, 'highlights'); return; }
                runMoment();
            },
            isActive: () => off.length > 0 || !!hl,
            abandon() {
                const s = hl ? hl.setup : null;
                hl = null;
                unbind();
                try { DP.Match.abandon(); } catch (e) { /* */ }
                const L = s ? s.legsToWin : 3;
                finish({ won: false, legs: [0, L] }, 'play');
            }
        };
        const Story = {
            getRivalQuote: () => 'Au Comptoir, tu as raté trois fléchettes de match contre moi.',
            applyInterviewChoice: (save, id, choice) => ({
                humble: 'La presse salue ta classe. Karim, lui, ne dit rien… pour l’instant.',
                neutral: 'Réponse sobre. Personne n’en parlera demain, et c’est très bien comme ça.',
                showman: 'La salle adore. Karim a déjà répondu sur les réseaux : « On se reverra à l’École. » La rivalité monte d’un cran.'
            }[choice] || '')
        };
        return { Career, Match, Story, st };
    })();

    function startDemo() {
        const target = params.get('cscreen') || 'hub';
        const D = Demo.st;
        const toEvent = () => { Demo.Career.doAction('go'); };
        switch (target) {
            case 'create': D.created = false; open(); break;
            case 'chapter': D.chapterAck = false; renderHub(); break;
            case 'event': D.chapterAck = true; toEvent(); D.ev.path.push({ round: '16es de finale', oppId: 'ruiz', oppName: 'Marc Ruiz', result: 'W', legs: [3, 1], mode: 'sim' }); D.ev.ri = 1; renderEvent(); break;
            case 'prematch': D.chapterAck = true; toEvent(); D.ev.path.push({ round: '16es de finale', oppId: 'ruiz', oppName: 'Marc Ruiz', result: 'W', legs: [3, 1], mode: 'sim' }); D.ev.ri = 1; renderPrematch(); break;
            case 'highlight': D.chapterAck = true; renderHighlight({ kind: 'moment', index: 2, total: 3, title: 'Match dart', scoreLine: '2-2 · Manche décisive', text: 'Tu es sur 40, Karim attend sur 32. Une fléchette dans le D20 et c’est fini.' }); break;
            case 'postmatch':
            case 'interview': {
                D.chapterAck = true; toEvent(); D.ev.path.push({ round: '16es de finale', oppId: 'ruiz', oppName: 'Marc Ruiz', result: 'W', legs: [3, 1], mode: 'sim' }); D.ev.ri = 1;
                const v = Demo.Career.getEventView();
                const post = Demo.Career.resolvePlayerMatch({ won: true, legs: [3, 2], avg: 54.2, doubles: { hit: 5, thrown: 14 }, highestCheckout: 81, s180: 1, mode: 'play' });
                showPost(post, { setup: v.next, event: v.event });
                if (target === 'interview') renderInterview();
                break;
            }
            case 'inbox': D.chapterAck = true; renderInbox(); break;
            case 'calendar': D.chapterAck = true; renderCalendar(); break;
            case 'rankings': D.chapterAck = true; renderRankings(); break;
            case 'player': D.chapterAck = true; renderPlayer(); break;
            case 'season': D.chapterAck = true; D.week = 10; renderSeason(); break;
            case 'menu': D.chapterAck = true; renderMenu(); break;
            case 'main': break;
            default: open(); break;
        }
    }
})(window.DP);
