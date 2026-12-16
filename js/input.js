/* ==========================================================================
   GESTION DU LANCER : MÉCANIQUE FOCUS (VISÉE RÉTICULE & JAUGE DE PRÉCISION)
   ========================================================================== */

function getCanvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = (canvas.width / (window.devicePixelRatio || 1)) / rect.width;
    const scaleY = (canvas.height / (window.devicePixelRatio || 1)) / rect.height;
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function toNormalizedCoords(px, py) {
    return {
        x: (px - centerX) / boardRadius,
        y: (py - centerY) / boardRadius
    };
}

// Pointer Down : Démarre la charge de la jauge Focus (et lance l'ambiance foule au 1er clic)
canvas.addEventListener('pointerdown', (e) => {
    if (typeof sfx !== 'undefined' && typeof sfx.ensureAmbienceStarted === 'function') {
        try { sfx.ensureAmbienceStarted(); } catch (err) {}
    }
    if (state.isGameOver || state.isAiThinking || state.flyingDart || state.currentTurnDarts.length >= 3) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const norm = toNormalizedCoords(pt.x, pt.y);

    state.mousePos = norm;
    state.isCharging = true;
    state.chargeValue = 0;
    state.chargeDir = 1;
    state.chargeStartTime = performance.now();
});

// Pointer Move : Déplace le réticule de visée sur la cible
canvas.addEventListener('pointermove', (e) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    state.mousePos = toNormalizedCoords(pt.x, pt.y);
});

// Pointer Up : Relâchement de la jauge Focus et calcul physique du tir
window.addEventListener('pointerup', () => {
    if (!state.isCharging) return;
    state.isCharging = false;

    const activePlayer = state.players[state.currentPlayer];
    const mods = (state.currentPlayer === 0 && typeof career !== 'undefined')
        ? career.getPhysicsModifiers(activePlayer ? activePlayer.score : 501, !!state.careerMatch)
        : {
            baseSpread: 0.048,
            stabilityFactor: 0.72,
            focusGreenHalfWindow: 6.8,
            pressureMultiplier: 1.0,
            clutchMultiplier: 1.0,
            drunkResistanceFactor: 1.0
        };

    if (typeof sfx !== 'undefined' && typeof sfx.playWhoosh === 'function') {
        try { sfx.playWhoosh(); } catch (err) {}
    }

    // Crispation du bras si la jauge est maintenue trop longtemps (> 1,6 s)
    const holdSec = state.chargeStartTime ? (performance.now() - state.chargeStartTime) / 1000 : 0;
    const holdTension = holdSec > 1.6 ? (1 + Math.min(0.65, (holdSec - 1.6) * 0.35)) : 1.0;

    // Erreur de timing Focus autour du cœur optimal (77%)
    const optimalTarget = 77;
    const halfWindow = mods.focusGreenHalfWindow || 6.8;
    const rawError = Math.abs(state.chargeValue - optimalTarget);
    const coreMargin = halfWindow * 0.38;
    const timingError = Math.max(0, rawError - coreMargin) / 100;
    const timingSpread = 0.34 * timingError * (mods.pressureMultiplier || 1.0) * (mods.stabilityFactor || 1.0);

    // Dispersion totale = dispersion balistique de base (liée à l'OVR) + erreur de timing + Finition/Tension
    const totalSpread = (mods.baseSpread * (mods.pressureMultiplier || 1.0) + timingSpread) * (mods.clutchMultiplier || 1.0) * holdTension;
    const angle = Math.random() * Math.PI * 2;
    const radiusOffset = Math.pow(Math.random(), 0.85) * totalSpread;

    // Prise en compte du tangage Drunk Mode éventuel (atténué par l'attribut RÉSISTANCE)
    const resFactor = mods.drunkResistanceFactor || 1.0;
    const drunkJitterX = state.drunkMode ? ((Math.random() - 0.5) * state.drunkLevel * 0.018 * resFactor) : 0;
    const drunkJitterY = state.drunkMode ? ((Math.random() - 0.5) * state.drunkLevel * 0.018 * resFactor) : 0;

    const finalX = state.reticlePos.x + Math.cos(angle) * radiusOffset + drunkJitterX;
    const finalY = state.reticlePos.y + Math.sin(angle) * radiusOffset + drunkJitterY;

    launchDart(finalX, finalY);

    setTimeout(() => {
        if (!state.isCharging) {
            const bar = document.getElementById('power-bar-fill');
            if (bar) bar.style.height = '0%';
        }
    }, 250);
});

window.addEventListener('pointercancel', () => {
    if (!state.isCharging) return;
    state.isCharging = false;
    const bar = document.getElementById('power-bar-fill');
    if (bar) bar.style.height = '0%';
});
