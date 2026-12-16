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

    let profile = { stability: 70, focus: 70, clutch: 70 };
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
        return U.clamp(level * U.lerp(1, 0.25, norm01(profile.clutch)), 0, 1);
    }

    function sweetWindow(ten) {
        const a = assist();
        const hw = (0.04 + 0.045 * norm01(profile.focus)) * a.window * (1 - 0.3 * ten);
        return {
            from: U.clamp(SWEET_CENTER - hw, 0.3, 0.95),
            to: U.clamp(SWEET_CENTER + hw, 0.35, 0.97),
            perfectFrom: SWEET_CENTER - hw * 0.4,
            perfectTo: SWEET_CENTER + hw * 0.4,
            center: SWEET_CENTER,
            half: hw
        };
    }

    /* Multiplicateur de dispersion et qualité selon le moment du relâchement. */
    function timing(charge, overhold, sw) {
        const a = assist();
        if (overhold > 0 || charge >= 1) return { mult: 2.25 + 1.75 * overhold, quality: 'bad' };
        if (charge >= sw.from && charge <= sw.to) {
            const d = Math.abs(charge - sw.center) / sw.half;
            if (d <= 0.4) return { mult: 1, quality: 'perfect' };
            return { mult: 1 + 0.45 * ((d - 0.4) / 0.6), quality: 'good' };
        }
        if (charge < sw.from) {
            const e = (sw.from - charge) / sw.from;
            return { mult: 1.45 + 2.4 * e * a.early, quality: sw.from - charge <= sw.half * 0.9 ? 'ok' : 'bad' };
        }
        const l = (charge - sw.to) / (1 - sw.to);
        return { mult: 1.45 + 0.8 * l, quality: charge - sw.to <= sw.half * 0.9 ? 'ok' : 'bad' };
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
        const base = U.lerp(0.08, 0.04, stab) * a.sigma * (1 + 0.2 * ten) * (inZone ? 0.9 : 1);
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
        resetStreak: () => { perfectStreak = 0; inZone = false; },
        /* Pour les tests et les démos (sans DOM). */
        _debug: {
            setPointer: (x, y) => { pointer.x = x; pointer.y = y; },
            press: (t) => { pressed = true; startCharge(t == null ? now() : t); },
            release: (t) => { pressed = false; release(t == null ? now() : t, false); },
            tick,
            compute
        }
    };
})(window.DP);
