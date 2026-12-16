/* ==========================================================================
   MOTEUR DE RENDU CANVAS : SCÈNE ÉPURÉE, CIBLE PRO, RÉTICULE FOCUS & EFFETS
   ========================================================================== */

function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Centrage pur et aéré de la cible dans le cadre
    centerX = w / 2;
    centerY = h / 2;

    // L'anneau protecteur (surround) fait 1.24 * boardRadius.
    // Sans les panneaux publicitaires encombrants, la cible profite d'une taille généreuse et lisible.
    const safePadding = 28;
    const maxOuterRadius = Math.max(120, (Math.min(w, h) / 2) - safePadding);
    boardRadius = maxOuterRadius / 1.24;
}

/* ==========================================================================
   RENDU DU DÉCOR D'ARÈNE ÉPURÉ (ÉCLAIRAGE DE SCÈNE & HALO D'AMBIANCE)
   ========================================================================== */
function drawArenaBackdrop(w, h, t) {
    ctx.save();

    // 1. Fond radial profond et sobre mettant la cible en valeur
    const bgGrad = ctx.createRadialGradient(centerX, centerY, boardRadius * 0.2, centerX, centerY, Math.max(w, h) * 0.75);
    bgGrad.addColorStop(0, '#131c31');
    bgGrad.addColorStop(0.55, '#090d18');
    bgGrad.addColorStop(1, '#04060c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Faisceaux de projecteurs doux en arrière-plan (teinte adaptée au tier Carrière)
    const excite = state.crowdExcitement || 0;
    const tier = state.careerMatch ? state.careerMatch.tier : null;
    const spotColors = {
        local:     ['245, 158, 11', '217, 119, 6'],
        challenge: ['6, 182, 212',  '59, 130, 246'],
        pro:       ['139, 92, 246', '6, 182, 212'],
        major:     ['245, 158, 11', '16, 185, 129'],
        worlds:    ['234, 179, 8',  '244, 63, 94']
    };
    const [leftRgb, rightRgb] = spotColors[tier] || ['245, 158, 11', '16, 185, 129'];
    const tierBoost = (tier === 'major' || tier === 'worlds') ? 0.025 : 0;
    const pulse = 0.045 + tierBoost + Math.sin(t * 1.6) * 0.012 + (excite * 0.11);

    const leftSpot = ctx.createLinearGradient(0, 0, centerX, centerY);
    leftSpot.addColorStop(0, `rgba(${leftRgb}, ${pulse})`);
    leftSpot.addColorStop(1, `rgba(${leftRgb}, 0)`);
    ctx.fillStyle = leftSpot;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.35, 0);
    ctx.lineTo(centerX + boardRadius * 0.8, centerY + boardRadius * 0.6);
    ctx.lineTo(centerX - boardRadius * 1.1, centerY + boardRadius * 0.6);
    ctx.closePath();
    ctx.fill();

    const rightSpot = ctx.createLinearGradient(w, 0, centerX, centerY);
    rightSpot.addColorStop(0, `rgba(${rightRgb}, ${pulse * 0.9})`);
    rightSpot.addColorStop(1, `rgba(${rightRgb}, 0)`);
    ctx.fillStyle = rightSpot;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(centerX - boardRadius * 0.8, centerY + boardRadius * 0.6);
    ctx.lineTo(centerX + boardRadius * 1.1, centerY + boardRadius * 0.6);
    ctx.closePath();
    ctx.fill();

    // 3. Cercles architecturaux subtils autour de la cible (effet broadcast moderne)
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.03 + excite * 0.06})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(centerX, centerY, boardRadius * 1.36, 0, Math.PI * 2);
    ctx.stroke();

    // Halo lumineux dynamique lors des cris de supporters (Triple 20, 180, Checkout)
    if (excite > 0.05) {
        const cheerGlow = ctx.createRadialGradient(centerX, centerY, boardRadius * 1.18, centerX, centerY, boardRadius * 1.55);
        cheerGlow.addColorStop(0, `rgba(245, 158, 11, ${excite * 0.28})`);
        cheerGlow.addColorStop(0.5, `rgba(16, 185, 129, ${excite * 0.12})`);
        cheerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cheerGlow;
        ctx.beginPath();
        ctx.arc(centerX, centerY, boardRadius * 1.55, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

/* ==========================================================================
   EFFETS VISUELS : BULLES DE BIÈRE (MODE PINTE DE TROP / DRUNK MODE)
   ========================================================================== */
function updateAndDrawDrunkEffects(w, h, t) {
    if (!state.drunkMode || state.drunkLevel <= 0) return;

    if (state.drunkBubbles.length < state.drunkLevel * 8 && Math.random() < 0.3) {
        state.drunkBubbles.push({
            x: Math.random() * w,
            y: h + 10,
            r: 3 + Math.random() * 5.5,
            vy: -(0.7 + Math.random() * 1.3),
            wobble: Math.random() * Math.PI * 2,
            alpha: 0.22 + Math.random() * 0.3
        });
    }

    ctx.save();
    const vignette = ctx.createRadialGradient(w / 2, h / 2, boardRadius * 0.75, w / 2, h / 2, Math.max(w, h) * 0.65);
    vignette.addColorStop(0, 'rgba(245, 158, 11, 0)');
    vignette.addColorStop(1, `rgba(245, 158, 11, ${Math.min(0.22, state.drunkLevel * 0.04)})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    for (let i = state.drunkBubbles.length - 1; i >= 0; i--) {
        const b = state.drunkBubbles[i];
        b.y += b.vy;
        b.x += Math.sin(t * 2.5 + b.wobble) * 0.7;

        if (b.y < -20) {
            state.drunkBubbles.splice(i, 1);
            continue;
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${b.alpha})`;
        ctx.fillStyle = `rgba(245, 158, 11, ${b.alpha * 0.3})`;
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

/* ==========================================================================
   DESSIN DE LA CIBLE OFFICIELLE (CACHE OFFSCREEN HAUTE PERFORMANCE) & FLÉCHETTES
   ========================================================================== */
let cachedBoardCanvas = null;
let cachedBoardKey = '';
let cachedBoardHalfCss = 0;
let cachedBoardSizeCss = 0;

let domPowerBarFill = null;
let domCareerHubOverlay = null;
let domSlowmoBadge = null;
let cachedRpgMods = null;
let cachedRpgModsAt = 0;
let cachedRpgScoreKey = '';

function buildCachedDartboard() {
    const dpr = window.devicePixelRatio || 1;
    const skinKey = state.boardSkin || 'pro';
    const key = `${Math.round(boardRadius * 10)}_${dpr}_${skinKey}`;
    if (cachedBoardCanvas && cachedBoardKey === key) return;

    const theme = BOARD_THEMES[skinKey] || BOARD_THEMES.pro;
    const halfCss = Math.ceil(boardRadius * 1.40);
    const sizeCss = halfCss * 2;

    if (!cachedBoardCanvas) {
        cachedBoardCanvas = document.createElement('canvas');
    }
    cachedBoardCanvas.width = Math.ceil(sizeCss * dpr);
    cachedBoardCanvas.height = Math.ceil(sizeCss * dpr);
    cachedBoardHalfCss = halfCss;
    cachedBoardSizeCss = sizeCss;
    cachedBoardKey = key;

    const bCtx = cachedBoardCanvas.getContext('2d');
    bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bCtx.clearRect(0, 0, sizeCss, sizeCss);

    const cx = halfCss;
    const cy = halfCss;
    const surroundR = boardRadius * 1.24;

    // Ombre portée profonde sous la cible
    bCtx.save();
    bCtx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    bCtx.shadowBlur = 28;
    bCtx.shadowOffsetY = 10;
    bCtx.beginPath();
    bCtx.arc(cx, cy, surroundR, 0, Math.PI * 2);
    bCtx.fillStyle = theme.surroundOuter;
    bCtx.fill();
    bCtx.restore();

    // 1. Anneau protecteur extérieur (Surround)
    const gradSurround = bCtx.createRadialGradient(cx, cy - boardRadius * 0.15, boardRadius * 0.92, cx, cy, surroundR);
    gradSurround.addColorStop(0, theme.surroundInner);
    gradSurround.addColorStop(1, theme.surroundOuter);

    bCtx.beginPath();
    bCtx.arc(cx, cy, surroundR, 0, Math.PI * 2);
    bCtx.fillStyle = gradSurround;
    bCtx.fill();
    bCtx.lineWidth = 2.5;
    bCtx.strokeStyle = theme.surroundBorder;
    bCtx.stroke();

    // Marquages sobres sur l'anneau extérieur
    const sponsorAngles = [-Math.PI / 4, Math.PI / 4, (3 * Math.PI) / 4, -(3 * Math.PI) / 4];
    bCtx.font = `700 ${Math.max(9, Math.round(boardRadius * 0.052))}px 'Barlow Condensed', sans-serif`;
    bCtx.fillStyle = 'rgba(255, 255, 255, 0.17)';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    sponsorAngles.forEach((ang, idx) => {
        bCtx.save();
        const sr = boardRadius * 1.165;
        const sx = cx + Math.sin(ang) * sr;
        const sy = cy - Math.cos(ang) * sr;
        bCtx.translate(sx, sy);
        bCtx.rotate(ang > Math.PI / 2 || ang < -Math.PI / 2 ? ang + Math.PI : ang);
        bCtx.fillText(theme.sponsors[idx % theme.sponsors.length], 0, 0);
        bCtx.restore();
    });

    // 2. Dessin des 20 secteurs (Simples, Doubles, Triples)
    const stepRad = (18 * Math.PI) / 180;
    for (let i = 0; i < 20; i++) {
        const startAngle = -Math.PI / 2 - stepRad / 2 + i * stepRad;
        const endAngle = startAngle + stepRad;
        const isEven = i % 2 === 0;

        const singleColor = isEven ? theme.singleDark : theme.singleLight;
        const multiColor = isEven ? theme.ringRed : theme.ringGreen;

        bCtx.beginPath();
        bCtx.moveTo(cx, cy);
        bCtx.arc(cx, cy, boardRadius * RINGS.DOUBLE_OUT, startAngle, endAngle);
        bCtx.closePath();
        bCtx.fillStyle = singleColor;
        bCtx.fill();

        bCtx.beginPath();
        bCtx.arc(cx, cy, boardRadius * RINGS.DOUBLE_OUT, startAngle, endAngle);
        bCtx.arc(cx, cy, boardRadius * RINGS.DOUBLE_IN, endAngle, startAngle, true);
        bCtx.closePath();
        bCtx.fillStyle = multiColor;
        bCtx.fill();

        bCtx.beginPath();
        bCtx.arc(cx, cy, boardRadius * RINGS.TRIPLE_OUT, startAngle, endAngle);
        bCtx.arc(cx, cy, boardRadius * RINGS.TRIPLE_IN, endAngle, startAngle, true);
        bCtx.closePath();
        bCtx.fillStyle = multiColor;
        bCtx.fill();
    }

    // 3. Outer Bull (25) et Inner Bullseye (50)
    bCtx.beginPath();
    bCtx.arc(cx, cy, boardRadius * RINGS.OUTER_BULL, 0, Math.PI * 2);
    bCtx.fillStyle = theme.ringGreen;
    bCtx.fill();

    bCtx.beginPath();
    bCtx.arc(cx, cy, boardRadius * RINGS.INNER_BULL, 0, Math.PI * 2);
    bCtx.fillStyle = theme.ringRed;
    bCtx.fill();

    // Légère lumière zénithale réaliste sur le sisal
    const spotGrad = bCtx.createRadialGradient(cx, cy - boardRadius * 0.35, boardRadius * 0.05, cx, cy, boardRadius * RINGS.DOUBLE_OUT);
    spotGrad.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
    spotGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
    spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    bCtx.beginPath();
    bCtx.arc(cx, cy, boardRadius * RINGS.DOUBLE_OUT, 0, Math.PI * 2);
    bCtx.fillStyle = spotGrad;
    bCtx.fill();

    // 4. Armature métallique (Spider Wires) + Cercle porte-numéros
    bCtx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.arc(cx, cy, boardRadius * 1.095, 0, Math.PI * 2);
    bCtx.stroke();

    bCtx.strokeStyle = theme.wireColor;
    bCtx.lineWidth = 1.25;
    [RINGS.INNER_BULL, RINGS.OUTER_BULL, RINGS.TRIPLE_IN, RINGS.TRIPLE_OUT, RINGS.DOUBLE_IN, RINGS.DOUBLE_OUT].forEach(r => {
        bCtx.beginPath();
        bCtx.arc(cx, cy, boardRadius * r, 0, Math.PI * 2);
        bCtx.stroke();
    });

    for (let i = 0; i < 20; i++) {
        const angle = -Math.PI / 2 - stepRad / 2 + i * stepRad;
        bCtx.beginPath();
        bCtx.moveTo(cx + Math.cos(angle) * (boardRadius * RINGS.OUTER_BULL), cy + Math.sin(angle) * (boardRadius * RINGS.OUTER_BULL));
        bCtx.lineTo(cx + Math.cos(angle) * (boardRadius * RINGS.DOUBLE_OUT), cy + Math.sin(angle) * (boardRadius * RINGS.DOUBLE_OUT));
        bCtx.stroke();
    }

    // 5. Couronne des numéros (1 à 20) en typographie nette de vraie cible
    bCtx.save();
    bCtx.font = `800 ${Math.max(13, Math.round(boardRadius * 0.102))}px 'Barlow Condensed', 'Plus Jakarta Sans', sans-serif`;
    bCtx.fillStyle = theme.numberColor;
    bCtx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    bCtx.shadowBlur = 3;
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    const numRadius = boardRadius * 1.095;
    for (let i = 0; i < 20; i++) {
        const angle = -Math.PI / 2 + i * stepRad;
        const nx = cx + Math.cos(angle) * numRadius;
        const ny = cy + Math.sin(angle) * numRadius;
        bCtx.fillText(DARTBOARD_NUMBERS[i], nx, ny);
    }
    bCtx.restore();
}

function drawDartboard() {
    buildCachedDartboard();
    if (cachedBoardCanvas) {
        ctx.drawImage(
            cachedBoardCanvas,
            centerX - cachedBoardHalfCss,
            centerY - cachedBoardHalfCss,
            cachedBoardSizeCss,
            cachedBoardSizeCss
        );
    }
}

function drawPlantedDart(normX, normY, playerIndex, scale = 1, extraRot = 0) {
    const px = centerX + normX * boardRadius;
    const py = centerY + normY * boardRadius;
    const skin = state.dartSkin || 'classic';

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(extraRot);
    ctx.scale(scale, scale);

    // Ombre portée sur le sisal
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(3.5, 6.5, 4.2, 2, Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();

    let flightColor = playerIndex === 0 ? '#f59e0b' : '#38bdf8';
    let flightShade = playerIndex === 0 ? '#b45309' : '#0284c7';
    let barrelColor = '#cbd5e1';
    if (skin === 'cyber') {
        flightColor = '#22d3ee';
        flightShade = '#0891b2';
        barrelColor = '#f472b6';
    } else if (skin === 'office') {
        flightColor = '#f8fafc';
        flightShade = '#94a3b8';
        barrelColor = '#3b82f6';
    } else if (skin === 'gold') {
        flightColor = '#fde047';
        flightShade = '#ca8a04';
        barrelColor = '#f59e0b';
    }

    // Impact pointe métallique
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = '#090d16';
    ctx.fill();

    // Fût métallique (Barrel) + tige
    ctx.strokeStyle = barrelColor;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(0, 11);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(0, 15);
    ctx.stroke();

    // Ailette bicolore avec nervure centrale
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#0f172a';

    ctx.fillStyle = flightShade;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(-9, 22);
    ctx.lineTo(0, 19.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flightColor;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(9, 22);
    ctx.lineTo(0, 19.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nervure centrale lumineuse (effet ailette croisée 3D)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(0, 21);
    ctx.stroke();

    ctx.restore();
}

/* ==========================================================================
   BOUCLE D'ANIMATION GLOBALE (FOCUS, ZOOM MATCH DART & DRUNK SWAY)
   ========================================================================== */
function animate(timestamp) {
    if (!domCareerHubOverlay) {
        domCareerHubOverlay = document.getElementById('career-hub-overlay');
    }
    // Pause complète du rendu Canvas quand le Hub Carrière plein écran est ouvert (0% charge GPU)
    if (domCareerHubOverlay && !domCareerHubOverlay.classList.contains('hidden')) {
        requestAnimationFrame(animate);
        return;
    }

    const t = timestamp * 0.001;
    const canvasW = canvas.width / (window.devicePixelRatio || 1);
    const canvasH = canvas.height / (window.devicePixelRatio || 1);

    ctx.clearRect(0, 0, canvasW, canvasH);

    // Diminution progressive de l'excitation visuelle des supporters
    if (state.crowdExcitement > 0) {
        state.crowdExcitement = Math.max(0, state.crowdExcitement - 0.006);
    }

    // Modificateurs physiques RPG du Joueur 1 (mis en cache 100ms pour éviter les allocations par frame)
    const activePlayer = state.players[state.currentPlayer];
    const pScore = activePlayer ? activePlayer.score : 501;
    const rpgKey = `${state.currentPlayer}_${pScore}_${state.careerMatch ? state.careerMatch.tactic : 'free'}`;
    if (!cachedRpgMods || cachedRpgScoreKey !== rpgKey || (timestamp - cachedRpgModsAt) > 120) {
        cachedRpgMods = (state.currentPlayer === 0 && typeof career !== 'undefined')
            ? career.getPhysicsModifiers(pScore, !!state.careerMatch)
            : {
                baseSpread: 0.048,
                swayIdle: 0.056,
                swayCharge: 0.032,
                stabilityFactor: 0.72,
                pressureMultiplier: 1.0,
                clutchMultiplier: 1.0,
                focusChargeSpeed: 2.8,
                drunkResistanceFactor: 1.0
            };
        cachedRpgScoreKey = rpgKey;
        cachedRpgModsAt = timestamp;
    }
    const rpgMods = cachedRpgMods;

    // Calcul du tangage sinusoïdal en mode Pinte de Trop (Drunk Mode)
    if (state.drunkMode && state.drunkLevel > 0) {
        const lvl = state.drunkLevel;
        const resF = rpgMods.drunkResistanceFactor;
        state.drunkOffset.x = (Math.sin(t * 1.55) * (lvl * 6.5) + Math.cos(t * 0.85) * (lvl * 3.2)) * resF;
        state.drunkOffset.y = (Math.cos(t * 1.25) * (lvl * 4.5) + Math.sin(t * 2.1) * (lvl * 2.2)) * resF;
        state.drunkOffset.rot = (Math.sin(t * 1.15) * (lvl * 0.014)) * resF;
    } else {
        state.drunkOffset.x = 0;
        state.drunkOffset.y = 0;
        state.drunkOffset.rot = 0;
    }

    // Dessin du décor de scène épuré
    drawArenaBackdrop(canvasW, canvasH, t);

    // Oscillation naturelle du réticule Focus
    if (!state.isAiThinking && !state.flyingDart) {
        const drunkFactor = state.drunkMode ? (1 + state.drunkLevel * 0.55 * rpgMods.drunkResistanceFactor) : 1;
        const holdSec = (state.isCharging && state.chargeStartTime) ? (performance.now() - state.chargeStartTime) / 1000 : 0;
        const holdTension = holdSec > 1.6 ? (1 + Math.min(0.65, (holdSec - 1.6) * 0.35)) : 1.0;

        const baseSway = state.isCharging ? (rpgMods.swayCharge || 0.032) : (rpgMods.swayIdle || 0.056);
        const swayAmp = baseSway * drunkFactor * (rpgMods.pressureMultiplier || 1.0) * holdTension;
        const swayX = Math.sin(t * 2.5) * swayAmp + Math.cos(t * 4.3) * (swayAmp * 0.45) + Math.sin(t * 6.1) * (swayAmp * 0.22);
        const swayY = Math.cos(t * 2.1) * swayAmp + Math.sin(t * 4.7) * (swayAmp * 0.45) + Math.cos(t * 5.7) * (swayAmp * 0.22);

        state.reticlePos.x = state.mousePos.x + swayX;
        state.reticlePos.y = state.mousePos.y + swayY;
    }

    // Gestion de la charge de la jauge Focus
    if (state.isCharging) {
        const chargeSpeed = rpgMods.focusChargeSpeed || 2.8;
        state.chargeValue += state.chargeDir * chargeSpeed;
        if (state.chargeValue >= 100) {
            state.chargeValue = 100;
            state.chargeDir = -1;
        } else if (state.chargeValue <= 0) {
            state.chargeValue = 0;
            state.chargeDir = 1;
        }
        if (!domPowerBarFill) {
            domPowerBarFill = document.getElementById('power-bar-fill');
        }
        if (domPowerBarFill) {
            domPowerBarFill.style.height = `${state.chargeValue}%`;
        }
    }

    // Interpolation fluide du Zoom Cinématique (Slow-Motion sur fléchette de match)
    const targetScale = state.isSlowMo ? 1.85 : 1.0;
    state.zoomScale += (targetScale - state.zoomScale) * 0.12;

    ctx.save();
    if (state.zoomScale > 1.01) {
        const focusPxX = centerX + state.zoomTargetX * boardRadius;
        const focusPxY = centerY + state.zoomTargetY * boardRadius;
        ctx.translate(centerX, centerY);
        ctx.scale(state.zoomScale, state.zoomScale);
        ctx.translate(-focusPxX, -focusPxY);
    }

    // Application du tangage Drunk Mode sur la cible
    if (state.drunkMode && state.drunkLevel > 0) {
        ctx.translate(centerX + state.drunkOffset.x, centerY + state.drunkOffset.y);
        ctx.rotate(state.drunkOffset.rot);
        ctx.translate(-centerX, -centerY);
    }

    drawDartboard();

    // Flashs de segment exacts (dessinés SOUS les fléchettes & réticule pour ne jamais gêner la visée)
    drawSectorFlashes();

    // Effet de Vision Double (Ghosting optique) à partir de 2 pintes en Drunk Mode
    if (state.drunkMode && state.drunkLevel >= 2) {
        ctx.save();
        const ghostShift = state.drunkLevel * 5.2 * Math.sin(t * 2.4) * rpgMods.drunkResistanceFactor;
        ctx.globalAlpha = Math.min(0.32, 0.075 * state.drunkLevel * rpgMods.drunkResistanceFactor);
        ctx.translate(ghostShift, Math.cos(t * 1.9) * (state.drunkLevel * 3 * rpgMods.drunkResistanceFactor));
        drawDartboard();
        ctx.restore();
    }

    // Fléchettes déjà plantées de la volée
    state.currentTurnDarts.forEach(d => {
        if (!d.bounced) {
            drawPlantedDart(d.x, d.y, state.currentPlayer, 1);
        }
    });

    // Animation d'une fléchette qui rebondit sur le fil de fer (Bounce-out)
    if (state.bouncingDart) {
        const bd = state.bouncingDart;
        bd.x += bd.vx;
        bd.y += bd.vy;
        bd.vy += 0.008;
        bd.rot += 0.28;
        bd.alpha -= 0.03;
        if (bd.alpha <= 0) {
            state.bouncingDart = null;
        } else {
            ctx.save();
            ctx.globalAlpha = Math.max(0, bd.alpha);
            drawPlantedDart(bd.x, bd.y, state.currentPlayer, 1.1, bd.rot);
            ctx.restore();
        }
    }

    // Fléchette en vol parabolique (ralentie si Slow-Motion actif)
    if (state.flyingDart) {
        const speedStep = state.isSlowMo ? 0.028 : 0.095;
        state.flyingDart.progress += speedStep;
        const p = Math.min(1, state.flyingDart.progress);

        const curX = state.flyingDart.startX + (state.flyingDart.targetX - state.flyingDart.startX) * p;
        const curY = state.flyingDart.startY + (state.flyingDart.targetY - state.flyingDart.startY) * p - Math.sin(p * Math.PI) * 0.28;
        const scale = 2.6 - 1.6 * p;

        drawPlantedDart(curX, curY, state.currentPlayer, scale);

        if (p >= 1) {
            const hitX = state.flyingDart.targetX;
            const hitY = state.flyingDart.targetY;
            state.flyingDart = null;
            if (state.isSlowMo) {
                setTimeout(() => {
                    state.isSlowMo = false;
                    const badge = document.getElementById('slowmo-badge');
                    if (badge) {
                        badge.classList.add('hidden');
                        badge.classList.remove('flex');
                    }
                }, 550);
            }
            onDartLanded(hitX, hitY);
        }
    }

    // Ondes fines, étincelles minimalistes & pulse surround (avant le réticule)
    drawImpactEffects();

    // Réticule de visée Focus (actif par défaut pour les tours des joueurs humains)
    if (!state.isGameOver && !state.isAiThinking && !state.flyingDart && state.currentTurnDarts.length < 3) {
        drawReticle(rpgMods);
    }

    // Badges & Textes flottants minimalistes (sans perturber la zone visée)
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
        const ft = state.floatingTexts[i];
        ft.x += ft.vx || 0;
        ft.y += ft.vy || 0;
        ft.age = (ft.age || 0) + 1;
        const life = ft.duration || 45;
        const progress = ft.age / life;

        if (progress >= 1) {
            state.floatingTexts.splice(i, 1);
            continue;
        }

        const alpha = progress < 0.15 ? (progress / 0.15) : Math.max(0, 1 - (progress - 0.15) / 0.85);
        const popScale = progress < 0.18 ? (0.86 + (progress / 0.18) * 0.18) : Math.max(1.0, 1.04 - (progress - 0.18) * 0.08);
        const px = centerX + ft.x * boardRadius;
        const py = centerY + ft.y * boardRadius;

        ctx.save();
        ctx.translate(px, py);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;

        if (ft.pill) {
            const fontSize = Math.max(11, Math.round(boardRadius * ft.size));
            ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', 'Inter', sans-serif`;
            const textW = ctx.measureText(ft.text).width;
            const padX = 9;
            const boxW = textW + padX * 2;
            const boxH = fontSize + 9;
            const r = boxH / 2;

            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, r);
            } else {
                ctx.rect(-boxW / 2, -boxH / 2, boxW, boxH);
            }
            ctx.fillStyle = 'rgba(9, 14, 26, 0.84)';
            ctx.fill();
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = ft.color;
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, 0, 0.5);
        } else {
            const fontSize = Math.max(10, Math.round(boardRadius * ft.size));
            ctx.font = `700 ${fontSize}px 'Plus Jakarta Sans', 'Inter', sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = ft.color;
            ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
            ctx.shadowBlur = 5;
            ctx.fillText(ft.text, 0, 0);
        }
        ctx.restore();
    }

    ctx.restore(); // Fin du contexte zoomé & tangué

    // Bulles de bière & vignette dorée en mode Pinte de Trop
    updateAndDrawDrunkEffects(canvasW, canvasH, t);

    requestAnimationFrame(animate);
}

function drawReticle(rpgMods = {}) {
    const rx = centerX + state.reticlePos.x * boardRadius;
    const ry = centerY + state.reticlePos.y * boardRadius;
    ctx.save();

    const basePx = (rpgMods.baseSpread || 0.048) * boardRadius * (rpgMods.pressureMultiplier || 1.0) * (rpgMods.clutchMultiplier || 1.0);
    let spreadRadius = Math.max(7, basePx * 1.35);
    let color = '#f59e0b';

    if (state.isCharging) {
        const distOpt = Math.abs(state.chargeValue - 77) / 100;
        const inGreen = Math.abs(state.chargeValue - 77) <= (rpgMods.focusGreenHalfWindow || 6.8);
        color = inGreen ? '#10b981' : '#f59e0b';
        spreadRadius = Math.max(5, basePx + distOpt * boardRadius * 0.24);
    }

    // Halo externe doux
    ctx.beginPath();
    ctx.arc(rx, ry, spreadRadius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Mire centrale fine
    ctx.beginPath();
    ctx.moveTo(rx - 9, ry);
    ctx.lineTo(rx + 9, ry);
    ctx.moveTo(rx, ry - 9);
    ctx.lineTo(rx, ry + 9);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Point central
    ctx.beginPath();
    ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
}

function spawnTriplePopEffect(normX, normY, hit, comboCount = 1) {
    if (!state.impactEffects) state.impactEffects = [];

    const isTriple = hit.multiplier === 3;
    const isBull = !!hit.isBull;
    const color = isBull ? '#10b981' : isTriple ? '#fbbf24' : '#38bdf8';

    // 1. Flash exact de la case touchée (sous les fléchettes/réticule)
    if (isBull) {
        state.impactEffects.push({
            type: 'sector',
            isBull: true,
            rIn: hit.points === 50 ? 0 : RINGS.INNER_BULL,
            rOut: hit.points === 50 ? RINGS.INNER_BULL : RINGS.OUTER_BULL,
            color,
            age: 0,
            duration: 24
        });
    } else if (typeof hit.sectorIndex === 'number') {
        state.impactEffects.push({
            type: 'sector',
            isBull: false,
            sectorIndex: hit.sectorIndex,
            rIn: isTriple ? RINGS.TRIPLE_IN : RINGS.DOUBLE_IN,
            rOut: isTriple ? RINGS.TRIPLE_OUT : RINGS.DOUBLE_OUT,
            color,
            age: 0,
            duration: 24
        });
    }

    // 2. Onde concentrique fine
    state.impactEffects.push({
        type: 'ripple',
        x: normX,
        y: normY,
        rStart: 0.014,
        rEnd: isTriple || isBull ? 0.145 : 0.095,
        color,
        age: 0,
        duration: 18
    });

    if (comboCount >= 2 && (isTriple || isBull)) {
        state.impactEffects.push({
            type: 'ripple',
            x: normX,
            y: normY,
            rStart: 0.025,
            rEnd: 0.21,
            color: '#f8fafc',
            age: -4,
            duration: 20
        });
    }

    // 3. Micro-étincelles fines uniquement sur Triple ou Bullseye
    if (isTriple || isBull) {
        const sparkCount = comboCount >= 2 ? 9 : 6;
        for (let i = 0; i < sparkCount; i++) {
            const ang = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.4;
            const speed = 0.0055 + Math.random() * 0.0045;
            state.impactEffects.push({
                type: 'spark',
                x: normX,
                y: normY,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                color: i % 2 === 0 ? color : '#ffffff',
                age: 0,
                duration: 15
            });
        }
    }
}

function spawnSurroundPulse(color = '#f59e0b') {
    if (!state.impactEffects) state.impactEffects = [];
    state.impactEffects.push({
        type: 'surround',
        color,
        age: 0,
        duration: 30
    });
}

function drawSectorFlashes() {
    if (!state.impactEffects || state.impactEffects.length === 0) return;
    const stepRad = (18 * Math.PI) / 180;

    for (let i = state.impactEffects.length - 1; i >= 0; i--) {
        const fx = state.impactEffects[i];
        if (fx.type !== 'sector') continue;

        fx.age++;
        const progress = fx.age / fx.duration;
        if (progress >= 1) {
            state.impactEffects.splice(i, 1);
            continue;
        }

        const alpha = (1 - progress) * 0.58;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fx.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;

        ctx.beginPath();
        if (fx.isBull) {
            ctx.arc(centerX, centerY, boardRadius * fx.rOut, 0, Math.PI * 2);
            if (fx.rIn > 0) {
                ctx.arc(centerX, centerY, boardRadius * fx.rIn, 0, Math.PI * 2, true);
            }
        } else {
            const startAngle = -Math.PI / 2 - stepRad / 2 + fx.sectorIndex * stepRad;
            const endAngle = startAngle + stepRad;
            ctx.arc(centerX, centerY, boardRadius * fx.rOut, startAngle, endAngle);
            ctx.arc(centerX, centerY, boardRadius * fx.rIn, endAngle, startAngle, true);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}

function drawImpactEffects() {
    if (!state.impactEffects || state.impactEffects.length === 0) return;

    for (let i = state.impactEffects.length - 1; i >= 0; i--) {
        const fx = state.impactEffects[i];
        if (fx.type === 'sector') continue;

        fx.age++;
        if (fx.age < 0) continue;

        const progress = fx.age / fx.duration;
        if (progress >= 1) {
            state.impactEffects.splice(i, 1);
            continue;
        }

        const alpha = 1 - progress;
        ctx.save();
        ctx.globalAlpha = alpha;

        if (fx.type === 'ripple') {
            const r = (fx.rStart + (fx.rEnd - fx.rStart) * (1 - Math.pow(1 - progress, 2))) * boardRadius;
            ctx.beginPath();
            ctx.arc(centerX + fx.x * boardRadius, centerY + fx.y * boardRadius, r, 0, Math.PI * 2);
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 1.8 * (1 - progress * 0.5);
            ctx.stroke();
        } else if (fx.type === 'spark') {
            fx.x += fx.vx;
            fx.y += fx.vy;
            fx.vx *= 0.92;
            fx.vy *= 0.92;
            const px = centerX + fx.x * boardRadius;
            const py = centerY + fx.y * boardRadius;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - fx.vx * boardRadius * 2.2, py - fx.vy * boardRadius * 2.2);
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.stroke();
        } else if (fx.type === 'surround') {
            const r = (1.24 + progress * 0.11) * boardRadius;
            ctx.beginPath();
            ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 2.6 * (1 - progress);
            ctx.stroke();
        }

        ctx.restore();
    }
}

function spawnFloatingText(text, normX, normY, color = '#fbbf24', size = 0.085, options = {}) {
    let x = normX;
    let y = normY;
    let vx = 0;
    let vy = -0.0022;

    if (options.offsetOutward) {
        const d = Math.hypot(normX, normY);
        if (d < 0.14) {
            x = normX + 0.18;
            y = normY - 0.14;
            vx = 0.0005;
            vy = -0.0014;
        } else {
            const ux = normX / d;
            const uy = normY / d;
            x = Math.max(-1.12, Math.min(1.12, normX + ux * 0.22));
            y = Math.max(-1.12, Math.min(1.12, normY + uy * 0.22));
            vx = ux * 0.0012;
            vy = uy * 0.0012;
        }
    }

    state.floatingTexts.push({
        text,
        x,
        y,
        vx,
        vy,
        age: 0,
        duration: options.duration || (options.pill ? 32 : 24),
        pill: !!options.pill,
        color,
        size
    });
}
