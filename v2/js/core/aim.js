/* DARTS PRO v2 — Le lancer du joueur humain.
   Propriétaire : équipe gameplay. Voir ARCHITECTURE.md.

   Mécanique « Souffle » :
   - la souris (ou le doigt) place le viseur ; la main respire : le viseur dérive lentement ;
   - maintenir = se concentrer : la dérive se calme et le cercle de dispersion se resserre ;
   - relâcher quand le cercle est le plus serré (fenêtre `sweet`) = lancer parfait ;
     trop tôt = cercle encore large ; trop tard = le bras se crispe, ça tremble et le cercle grossit ;
   - `spread` (rayon du cercle) est publié à chaque frame : le joueur VOIT où il peut tomber.
   Tout est fonction du temps (pas d'intégration) : getState() peut être appelé à tout moment. */
(function (DP) {
    'use strict';
    const U = DP.util;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

    /* Réglages de l'aide à la visée (DP.Settings 'aimAssist'). */
    const ASSIST = {
        large:  { sigma: 0.72, sway: 0.55, window: 1.6, early: 0.6, fill: 1.12 },
        normal: { sigma: 1.0,  sway: 1.0,  window: 1.0, early: 1.0, fill: 1.0 },
        pro:    { sigma: 1.15, sway: 1.25, window: 0.7, early: 1.25, fill: 0.9 }
    };

    const FILL_MS = 820;          // temps pour remplir la jauge (charge 0 → 1)
    const SWEET_CENTER = 0.78;    // centre de la fenêtre idéale
    const OVERHOLD_MS = 900;      // crispation maximale atteinte après ce délai
    const AUTO_RELEASE_MS = 1700; // au-delà, le bras lâche tout seul
    const TOUCH_OFFSET_PX = 64;   // au doigt, le viseur est décalé au-dessus du doigt
    const TOUCH_REFOCUS = 0.035;  // au doigt, bouger beaucoup en début de charge relance la concentration
    const SPREAD_RADIUS_K = 2;    // rayon affiché = 2 écarts-types (~86 % des fléchettes)

    /* ---------- Compétences → effets (équilibrage carrière) ----------
       Chaque courbe associe une compétence (0..100) à un effet, par points d'ancrage interpolés.
       À 70 (profil par défaut, partie rapide), chaque courbe redonne EXACTEMENT la formule
       d'origine : la partie rapide garde la même sensation. En dessous, la courbe est bien plus
       raide (un débutant de carrière disperse beaucoup), au-dessus elle s'affine plus doucement.
       - stability → écart-type de base (unités normalisées) : la qualité du geste ;
       - focus     → demi-largeur de la fenêtre idéale (part de la jauge) et clémence des
                     relâchements imparfaits (multiplicateur des pénalités de timing) ;
       - clutch    → part de la pression du moment réellement ressentie (0..1) et poids de cette
                     tension sur la dispersion (`choke` : un nerveux « serre » sur les doubles). */
    const DEFAULT_PROFILE = { stability: 70, focus: 70, clutch: 70 };
    const CURVES = {
        sigma:   [[0, 0.130], [20, 0.105], [30, 0.088], [40, 0.0725], [50, 0.0672], [60, 0.0600], [70, 0.052], [80, 0.0475], [90, 0.0420], [100, 0.038]],
        window:  [[0, 0.035], [40, 0.054], [70, 0.0715], [100, 0.088]],
        lenient: [[0, 1.45], [40, 1.18], [70, 1.0], [100, 0.88]],
        nerves:  [[0, 1.0], [40, 0.85], [70, 0.475], [100, 0.18]],
        choke:   [[0, 0.45], [40, 0.32], [70, 0.2], [100, 0.12]]
    };
    function curve(name, skill) {
        const pts = CURVES[name];
        const s = U.clamp(+skill || 0, 0, 100);
        for (let i = 1; i < pts.length; i++) {
            if (s <= pts[i][0]) {
                const a = pts[i - 1], b = pts[i];
                return U.lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
            }
        }
        return pts[pts.length - 1][1];
    }

    let profile = Object.assign({}, DEFAULT_PROFILE);
    let userEnabled = true;
    let canvasEl = null;

    const pointer = { x: 0, y: -0.6, type: 'mouse' };
    let pressed = false;        // bouton / doigt / espace maintenu
    let charging = false;
    let chargeStart = 0;
    let fillMs = FILL_MS;       // figé au début de chaque charge (la pression accélère la jauge)
    let anchor = { x: 0, y: 0 };
    let perfectStreak = 0;
    let inZone = false;
    let lastRelease = null;
    let rafId = 0;

    /* Phases aléatoires du tremblement (fixes : le mouvement reste continu). */
    const PH = Array.from({ length: 8 }, () => Math.random() * Math.PI * 2);

    const norm01 = (v) => U.clamp((+v || 0) / 100, 0, 1);
    const smooth = (t) => { const k = U.clamp(t, 0, 1); return k * k * (3 - 2 * k); };
    const assist = () => ASSIST[DP.Settings && DP.Settings.get('aimAssist')] || ASSIST.normal;

    function matchAllows() {
        return !!(DP.Match && typeof DP.Match.canHumanThrow === 'function' && DP.Match.canHumanThrow());
    }
    function isEnabled() { return userEnabled && matchAllows(); }

    /* Tension de la fléchette en cours (0..1), atténuée par le sang-froid (clutch). */
    function tension() {
        const p = DP.Match && DP.Match.getPressure ? DP.Match.getPressure() : null;
        const level = p ? p.level : 0;
        return U.clamp(level * curve('nerves', profile.clutch), 0, 1);
    }

    function sweetWindow(ten) {
        const a = assist();
        const hw = curve('window', profile.focus) * a.window * (1 - 0.3 * ten);
        return {
            from: U.clamp(SWEET_CENTER - hw, 0.3, 0.95),
            to: U.clamp(SWEET_CENTER + hw, 0.35, 0.97),
            perfectFrom: SWEET_CENTER - hw * 0.4,
            perfectTo: SWEET_CENTER + hw * 0.4,
            center: SWEET_CENTER,
            half: hw
        };
    }

    /* Multiplicateur de dispersion et qualité selon le moment du relâchement.
       La pénalité (mult − 1) est pondérée par la clémence liée au focus (1 à 70). */
    function timing(charge, overhold, sw) {
        const a = assist();
        const L = curve('lenient', profile.focus);
        if (overhold > 0 || charge >= 1) return { mult: 1 + L * (1.25 + 1.75 * overhold), quality: 'bad' };
        if (charge >= sw.from && charge <= sw.to) {
            const d = Math.abs(charge - sw.center) / sw.half;
            if (d <= 0.4) return { mult: 1, quality: 'perfect' };
            return { mult: 1 + L * 0.45 * ((d - 0.4) / 0.6), quality: 'good' };
        }
        if (charge < sw.from) {
            const e = (sw.from - charge) / sw.from;
            return { mult: 1 + L * (0.45 + 2.4 * e * a.early), quality: sw.from - charge <= sw.half * 0.9 ? 'ok' : 'bad' };
        }
        const l = (charge - sw.to) / (1 - sw.to);
        return { mult: 1 + L * (0.45 + 0.8 * l), quality: charge - sw.to <= sw.half * 0.9 ? 'ok' : 'bad' };
    }

    /* Calcule l'état complet à l'instant t. */
    function compute(t) {
        const a = assist();
        const ten = tension();
        const stab = norm01(profile.stability);
        const sw = sweetWindow(ten);

        let charge = 0, overhold = 0;
        if (charging) {
            const el = t - chargeStart;
            charge = U.clamp(el / fillMs, 0, 1);
            overhold = el > fillMs ? U.clamp((el - fillMs) / OVERHOLD_MS, 0, 1) : 0;
        }

        // Dispersion (écart-type) : stabilité × aide × tension × timing
        const base = curve('sigma', profile.stability) * a.sigma * (1 + curve('choke', profile.clutch) * ten) * (inZone ? 0.9 : 1);
        const tm = charging ? timing(charge, overhold, sw) : timing(0, 0, sw);
        const sigma = base * tm.mult;

        // Tremblement : respiration lente + battement de cœur sous pression + crispation
        let amp = U.lerp(0.05, 0.02, stab) * a.sway * (1 + 0.7 * ten) * (inZone ? 0.85 : 1);
        if (charging) {
            const steady = U.lerp(0.55, 0.8, norm01(profile.focus));
            amp *= (1 - steady * smooth(charge / sw.center)) * (1 + 3 * overhold);
        }
        const s = t / 1000, w = Math.PI * 2;
        let dx = amp * (0.62 * Math.sin(w * 0.31 * s + PH[0]) + 0.28 * Math.sin(w * 0.77 * s + PH[1]) + 0.1 * Math.sin(w * 1.9 * s + PH[2]));
        let dy = amp * (0.62 * Math.sin(w * 0.23 * s + PH[3]) + 0.28 * Math.sin(w * 0.67 * s + PH[4]) + 0.1 * Math.sin(w * 2.3 * s + PH[5]));
        if (ten > 0) {
            const hr = 1.1 + 0.6 * ten;
            dy += amp * 0.4 * ten * Math.pow(Math.max(0, Math.sin(w * hr * s)), 8);
        }
        if (overhold > 0) {
            dx += 0.012 * overhold * Math.sin(w * 8.3 * s + PH[6]);
            dy += 0.012 * overhold * Math.sin(w * 7.1 * s + PH[7]);
        }

        return {
            x: pointer.x + dx,
            y: pointer.y + dy,
            sigma,
            spread: sigma * SPREAD_RADIUS_K,
            charge,
            overhold,
            quality: charging ? tm.quality : null,
            sweet: sw,
            tension: ten
        };
    }

    /* ---------- Charge / relâchement ---------- */

    function startCharge(t) {
        if (charging || !isEnabled()) return;
        charging = true;
        chargeStart = t;
        fillMs = FILL_MS * assist().fill * (1 - 0.12 * tension());
        anchor = { x: pointer.x, y: pointer.y };
        DP.bus.emit('aim:charge-start', { x: pointer.x, y: pointer.y });
    }

    function cancelCharge() {
        if (!charging) return;
        charging = false;
        DP.bus.emit('aim:cancel', {});
    }

    function release(t, forced) {
        if (!charging) return;
        const st = compute(t);
        charging = false;
        if (!isEnabled()) { DP.bus.emit('aim:cancel', {}); return; }
        const quality = st.quality;
        updateStreak(quality);
        lastRelease = { quality, at: t, x: st.x, y: st.y, spread: st.spread };
        DP.bus.emit('aim:release', { quality, spread: st.spread, aim: { x: st.x, y: st.y }, forced: !!forced });
        const landing = DP.Rules.scatter({ x: st.x, y: st.y }, st.sigma);
        DP.Match.throwDart(landing);
    }

    /* Trois lancers parfaits d'affilée : « dans la zone » (main plus sûre) jusqu'au prochain raté. */
    function updateStreak(quality) {
        if (quality === 'perfect') perfectStreak++;
        else if (quality !== 'good') perfectStreak = 0;
        if (!inZone && perfectStreak >= 3) {
            inZone = true;
            DP.bus.emit('moment', { type: 'streak', playerIndex: currentPlayer(), text: 'Dans la zone !', value: perfectStreak });
        } else if (inZone && (quality === 'ok' || quality === 'bad')) {
            inZone = false;
        }
    }
    function currentPlayer() {
        return DP.Match && DP.Match.getView ? DP.Match.getView().currentPlayer : 0;
    }

    /* Boucle légère : démarrage différé (bouton tenu pendant le vol), relâchement forcé, annulation. */
    function tick(t) {
        const time = t == null ? now() : t;
        if (charging && !isEnabled()) cancelCharge();
        if (pressed && !charging && isEnabled()) startCharge(time);
        if (charging && time - chargeStart > fillMs + AUTO_RELEASE_MS) release(time, true);
    }
    function loop() {
        tick();
        rafId = requestAnimationFrame(loop);
    }

    /* ---------- Entrées ---------- */

    function toNorm(clientX, clientY) {
        const B = DP.Board;
        if (B && typeof B.toNormalized === 'function') {
            // On n'utilise la cible que si elle a une géométrie valide (rayon non nul)
            const sized = typeof B.toScreen !== 'function' || B.toScreen(1, 0).x !== B.toScreen(0, 0).x;
            if (sized) return B.toNormalized(clientX, clientY);
        }
        const r = canvasEl.getBoundingClientRect();
        const rad = Math.min(r.width, r.height) * 0.4 || 1;
        return { x: (clientX - r.left - r.width / 2) / rad, y: (clientY - r.top - r.height / 2) / rad };
    }

    function setPointer(e) {
        const off = e.pointerType === 'touch' ? TOUCH_OFFSET_PX : 0;
        const p = toNorm(e.clientX, e.clientY - off);
        if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
        pointer.x = U.clamp(p.x, -1.5, 1.5);
        pointer.y = U.clamp(p.y, -1.5, 1.5);
        pointer.type = e.pointerType || 'mouse';
    }

    function onDown(e) {
        if (e.button !== undefined && e.button !== 0) return;
        setPointer(e);
        pressed = true;
        try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (e.pointerType === 'touch') e.preventDefault();
        startCharge(now());
    }

    function onMove(e) {
        setPointer(e);
        // Au doigt : tant que la jauge n'a pas atteint la fenêtre, viser relance la concentration
        if (charging && e.pointerType === 'touch') {
            const st = compute(now());
            if (st.charge < st.sweet.from && Math.hypot(pointer.x - anchor.x, pointer.y - anchor.y) > TOUCH_REFOCUS) {
                chargeStart = now();
                anchor = { x: pointer.x, y: pointer.y };
            }
        }
    }

    function onUp(e) {
        if (!pressed) return;
        pressed = false;
        if (e && e.type === 'pointercancel') { cancelCharge(); return; }
        release(now(), false);
    }

    const isTyping = (el) => !!el && (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName) || el.isContentEditable);

    function onKeyDown(e) {
        if (isTyping(e.target) || !userEnabled) return;
        const step = e.shiftKey ? 0.006 : 0.02;
        if (e.code === 'Space') {
            if (!isEnabled() && !pressed) return;
            e.preventDefault();
            if (e.repeat) return;
            pressed = true;
            startCharge(now());
        } else if (e.code === 'ArrowLeft') { pointer.x -= step; e.preventDefault(); }
        else if (e.code === 'ArrowRight') { pointer.x += step; e.preventDefault(); }
        else if (e.code === 'ArrowUp') { pointer.y -= step; e.preventDefault(); }
        else if (e.code === 'ArrowDown') { pointer.y += step; e.preventDefault(); }
    }

    function onKeyUp(e) {
        if (e.code !== 'Space' || !pressed) return;
        e.preventDefault();
        pressed = false;
        release(now(), false);
    }

    function attach(canvas) {
        if (!canvas || canvasEl === canvas) return;
        canvasEl = canvas;
        canvas.style.touchAction = 'none';
        canvas.addEventListener('pointerdown', onDown);
        canvas.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', () => { pressed = false; cancelCharge(); });
        if (!rafId && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(loop);
    }

    /* ---------- API ---------- */

    function getState() {
        const t = now();
        const st = compute(t);
        return {
            enabled: isEnabled(),
            x: st.x,
            y: st.y,
            pointer: { x: pointer.x, y: pointer.y, type: pointer.type },
            spread: st.spread,
            sigma: st.sigma,
            charging,
            charge: st.charge,
            overhold: st.overhold,
            sweet: { from: st.sweet.from, to: st.sweet.to, perfectFrom: st.sweet.perfectFrom, perfectTo: st.sweet.perfectTo },
            quality: st.quality,
            pressure: st.tension,
            zone: inZone,
            streak: perfectStreak,
            lastRelease
        };
    }

    function setProfile(p) {
        const src = p || {};
        ['stability', 'focus', 'clutch'].forEach((k) => {
            if (src[k] != null && isFinite(src[k])) profile[k] = U.clamp(+src[k], 0, 100);
        });
    }

    function resetProfile() { profile = Object.assign({}, DEFAULT_PROFILE); }

    /* ---------- Estimation du niveau attendu (pour le « niveau prouvé » de la carrière) ----------
       Table mesurée par simulation (501 double out, aide « normal », ~3000 legs par case) d'un humain
       qui vise T20 puis suit DP.Rules.checkoutRoute, avec une petite erreur de placement et un
       relâchement tiré autour du centre de la fenêtre idéale avec un écart-type `sd` (ms).
       Lignes : compétence (profil égal partout) 0, 10 … 100 ; colonnes : sd 0/20/35/50/70/90 ms. */
    const EXPECTED = {
        skills: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        sd: [0, 20, 35, 50, 70, 90],
        avg: [[37, 27, 23, 21, 19, 17],
              [43, 34, 27, 25, 23, 21],
              [50, 41, 34, 31, 28, 26],
              [62, 53, 44, 40, 36, 33],
              [75, 67, 57, 52, 48, 44],
              [81, 76, 66, 59, 55, 51],
              [90, 86, 77, 70, 64, 60],
              [99, 95, 89, 82, 76, 72],
              [104, 102, 97, 90, 84, 80],
              [112, 111, 106, 100, 94, 89],
              [118, 117, 113, 107, 102, 97]],
        co:  [[10, 6, 5, 4, 4, 3],
              [13, 9, 6, 6, 5, 4],
              [16, 12, 9, 8, 7, 6],
              [23, 17, 13, 11, 10, 9],
              [30, 24, 19, 17, 16, 13],
              [34, 30, 24, 21, 19, 17],
              [40, 37, 32, 27, 24, 23],
              [47, 44, 39, 36, 32, 30],
              [50, 49, 46, 40, 36, 35],
              [56, 56, 52, 47, 43, 41],
              [62, 62, 58, 52, 49, 47]]
    };
    const TIMING_SD = { parfait: 0, perfect: 0, bon: 35, good: 35, moyen: 50, average: 50, irregulier: 70, 'irrégulier': 70, faible: 90 };

    /* Poids mesurés : la stabilité fait l'essentiel de la moyenne, le focus le régularise,
       le sang-froid ne joue que sur les finishs (il pèse donc plus sur le % de checkout). */
    function effectiveSkill(p, wClutch) {
        const v = (k) => (p && p[k] != null && isFinite(p[k]) ? U.clamp(+p[k], 0, 100) : DEFAULT_PROFILE[k]);
        return (0.8 - wClutch) * v('stability') + 0.2 * v('focus') + wClutch * v('clutch');
    }
    /* skillOfTiming : 0..100 (100 = relâchement toujours parfait, 50 = humain moyen-bon,
       écart-type ≈ 100 − valeur en ms) ou 'parfait' | 'bon' | 'moyen' | 'irregulier' | 'faible'. */
    function timingSd(t) {
        if (typeof t === 'string' && TIMING_SD[t.toLowerCase()] != null) return TIMING_SD[t.toLowerCase()];
        if (t == null || !isFinite(t)) return 50;
        return U.clamp(100 - +t, 0, 90);
    }
    function lookup(axis, v) {
        const x = U.clamp(v, axis[0], axis[axis.length - 1]);
        let i = 1;
        while (i < axis.length - 1 && x > axis[i]) i++;
        return { i0: i - 1, i1: i, f: (x - axis[i - 1]) / (axis[i] - axis[i - 1]) };
    }
    function bilinear(table, s, sd) {
        const r = lookup(EXPECTED.skills, s), c = lookup(EXPECTED.sd, sd);
        const row = (i) => U.lerp(table[i][c.i0], table[i][c.i1], c.f);
        return U.lerp(row(r.i0), row(r.i1), r.f);
    }
    function expectedStats(p, skillOfTiming) {
        const src = p || profile, sd = timingSd(skillOfTiming);
        return {
            avg: Math.round(bilinear(EXPECTED.avg, effectiveSkill(src, 0.1), sd) * 10) / 10,
            checkoutPct: Math.round(bilinear(EXPECTED.co, effectiveSkill(src, 0.25), sd) * 10) / 10
        };
    }

    function setEnabled(v) {
        userEnabled = !!v;
        if (!userEnabled) { pressed = false; cancelCharge(); }
    }

    /* La « zone » appartient à un joueur : elle ne passe pas d'un humain à l'autre. */
    let zoneOwner = -1;
    DP.bus.on('match:start', () => { perfectStreak = 0; inZone = false; zoneOwner = -1; });
    DP.bus.on('turn:start', (e) => {
        if (!e || e.isAI) return;
        if (e.playerIndex !== zoneOwner) { perfectStreak = 0; inZone = false; zoneOwner = e.playerIndex; }
    });

    DP.Aim = {
        attach,
        getState,
        setEnabled,
        setProfile,
        getProfile: () => Object.assign({}, profile),
        /* Revient au profil de la partie rapide (70/70/70) — à appeler en sortant d'un match de carrière. */
        resetProfile,
        DEFAULT_PROFILE: Object.freeze(Object.assign({}, DEFAULT_PROFILE)),
        /* Moyenne (3 fléchettes) attendue en 501 double out pour ce profil et ce timing (aide « normal »). */
        expectedAverage: (p, skillOfTiming) => expectedStats(p, skillOfTiming).avg,
        /* { avg, checkoutPct } attendus (même table). */
        expectedStats,
        resetStreak: () => { perfectStreak = 0; inZone = false; },
        /* Pour les tests et les démos (sans DOM). */
        _debug: {
            setPointer: (x, y) => { pointer.x = x; pointer.y = y; },
            press: (t) => { pressed = true; startCharge(t == null ? now() : t); },
            release: (t) => { pressed = false; release(t == null ? now() : t, false); },
            tick,
            compute,
            curve,
            curves: CURVES
        }
    };
})(window.DP);
