/* ==========================================================================
   LOGIQUE DE JEU, CALCULS DES SCORES, VALIDATION BUST, IA & GESTION DE PARTIE
   ========================================================================== */

function evaluateHit(normX, normY) {
    const dist = Math.hypot(normX, normY);

    // Détection précise du fil de fer métallique (anneaux et rayons)
    let isWire = false;
    let isDeadOnWire = false;
    [RINGS.INNER_BULL, RINGS.OUTER_BULL, RINGS.TRIPLE_IN, RINGS.TRIPLE_OUT, RINGS.DOUBLE_IN, RINGS.DOUBLE_OUT].forEach(r => {
        const diff = Math.abs(dist - r);
        if (diff < 0.013) isWire = true;
        if (diff < 0.0045) isDeadOnWire = true;
    });

    let angleDeg = Math.atan2(normX, -normY) * (180 / Math.PI);
    if (angleDeg < 0) angleDeg += 360;

    // Vérifier la proximité avec les fils radiaux entre les secteurs
    if (dist > RINGS.OUTER_BULL && dist <= RINGS.DOUBLE_OUT) {
        const sectorOffset = (angleDeg + 9) % 18;
        if (sectorOffset < 0.8 || sectorOffset > 17.2) {
            isWire = true;
            if (sectorOffset < 0.35 || sectorOffset > 17.65) isDeadOnWire = true;
        }
    }

    // Rebond réaliste (Bounce-out) si la fléchette tape pile sur le fil métallique
    // L'attribut STABILITÉ et les pointes/tiges réduisent le risque de rebond
    const mods = (state.currentPlayer === 0 && typeof career !== 'undefined')
        ? career.getPhysicsModifiers(state.players[0] ? state.players[0].score : 501, !!state.careerMatch)
        : { stabilityFactor: 1.0, bounceReduction: 0 };
    const bounceProb = state.currentPlayer === 0
        ? Math.max(0.06, 0.55 * mods.stabilityFactor * (1 - (mods.bounceReduction || 0)))
        : 0.55;
    if (isDeadOnWire && Math.random() < bounceProb) {
        return { points: 0, multiplier: 0, label: "REBOND", isDouble: false, isWire: true, isBounceOut: true };
    }

    if (dist > RINGS.DOUBLE_OUT) {
        return { points: 0, multiplier: 0, label: "MISS", isDouble: false, isWire };
    }
    if (dist <= RINGS.INNER_BULL) {
        return { points: 50, multiplier: 2, label: "BULL 50", isDouble: true, isBull: true, isWire };
    }
    if (dist <= RINGS.OUTER_BULL) {
        return { points: 25, multiplier: 1, label: "25", isDouble: false, isBull: true, isWire };
    }

    const sectorIndex = Math.floor(((angleDeg + 9) % 360) / 18);
    const baseNumber = DARTBOARD_NUMBERS[sectorIndex];

    if (dist >= RINGS.DOUBLE_IN && dist <= RINGS.DOUBLE_OUT) {
        return { points: baseNumber * 2, multiplier: 2, label: `D${baseNumber}`, isDouble: true, isWire, sectorIndex, baseNumber };
    }
    if (dist >= RINGS.TRIPLE_IN && dist <= RINGS.TRIPLE_OUT) {
        return { points: baseNumber * 3, multiplier: 3, label: `T${baseNumber}`, isDouble: false, isWire, sectorIndex, baseNumber };
    }

    return { points: baseNumber, multiplier: 1, label: `${baseNumber}`, isDouble: false, isWire, sectorIndex, baseNumber };
}

// Vérifie si le joueur vise ou peut réaliser un Checkout décisif sur cette fléchette
function isMatchDartSituation(playerScore) {
    if (playerScore === 50) return true;
    if (playerScore <= 40 && playerScore > 0 && playerScore % 2 === 0) return true;
    if (!state.doubleOut && playerScore <= 60 && playerScore > 0) return true;
    return false;
}

function getTargetCoordinates(targetType, number) {
    if (targetType === 'BULL') return { x: 0, y: 0 };
    if (targetType === 'OUTER_BULL') return { x: 0, y: -0.07 };

    const idx = DARTBOARD_NUMBERS.indexOf(number);
    const angleRad = (idx * 18) * (Math.PI / 180);
    let r = 0.40;
    if (targetType === 'T') r = (RINGS.TRIPLE_IN + RINGS.TRIPLE_OUT) / 2;
    if (targetType === 'D') r = (RINGS.DOUBLE_IN + RINGS.DOUBLE_OUT) / 2;

    return {
        x: Math.sin(angleRad) * r,
        y: -Math.cos(angleRad) * r
    };
}

function launchDart(targetX, targetY) {
    const player = state.players[state.currentPlayer];

    // Activer le Zoom Cinématique Slow-Motion si le joueur est en situation de Checkout (Match Dart)
    if (isMatchDartSituation(player.score)) {
        state.isSlowMo = true;
        state.zoomTargetX = Math.max(-0.7, Math.min(0.7, targetX));
        state.zoomTargetY = Math.max(-0.7, Math.min(0.7, targetY));
        const badge = document.getElementById('slowmo-badge');
        if (badge) {
            badge.classList.remove('hidden');
            badge.classList.add('flex');
        }
    }

    state.flyingDart = {
        startX: targetX * 0.35,
        startY: 1.35,
        targetX,
        targetY,
        progress: 0
    };
}

/* ==========================================================================
   LOGIQUE DE MANCHE, CRIS DE SUPPORTERS, VALIDATION BUST & FIN DE VOLÉE
   ========================================================================== */
function onDartLanded(normX, normY) {
    const hit = evaluateHit(normX, normY);
    const player = state.players[state.currentPlayer];

    player.dartsThrown++;

    // Cas particulier : Rebond sur le fil de fer (Bounce-out)
    if (hit.isBounceOut) {
        sfx.playBounceOut();
        sfx.playSupportersReaction('BOUNCE');
        sfx.setCrowdTension(false);
        spawnFloatingText("REBOND", normX, normY, '#f97316', 0.08, { pill: true, offsetOutward: true });
        state.bouncingDart = {
            x: normX,
            y: normY,
            vx: (Math.random() - 0.5) * 0.025,
            vy: -0.015,
            rot: 0,
            alpha: 1.0
        };
        state.currentTurnDarts.push({
            points: 0,
            rawPoints: 0,
            label: "REBOND",
            multiplier: 0,
            x: normX,
            y: normY,
            bounced: true
        });
        updateUI();

        if (state.currentTurnDarts.length === 3) {
            setTimeout(() => finishTurn(false), 1000);
        } else if (player.isAI && !state.isGameOver) {
            setTimeout(() => aiThrowNextDart(), 800);
        }
        return;
    }

    const previousScore = player.score;

    // MODE ATELIER ENTRAÎNEMENT JOUABLE (9 FLÉCHETTES)
    if (state.trainingDrill) {
        const dr = state.trainingDrill;
        sfx.playThud(hit.multiplier, hit.isBull, hit.isWire);

        if (hit.points === 60 && hit.multiplier === 3) {
            spawnTriplePopEffect(normX, normY, hit, 2);
            spawnFloatingText('T20 · 60', normX, normY, '#fbbf24', 0.085, { pill: true, offsetOutward: true });
        } else if (hit.points === 50 && hit.isBull) {
            spawnTriplePopEffect(normX, normY, hit, 2);
            spawnFloatingText('BULL · 50', normX, normY, '#10b981', 0.085, { pill: true, offsetOutward: true });
        } else if (hit.multiplier === 3) {
            spawnTriplePopEffect(normX, normY, hit, 1);
            spawnFloatingText(`T${hit.baseNumber} · ${hit.points}`, normX, normY, '#fbbf24', 0.08, { pill: true, offsetOutward: true });
        } else if (hit.multiplier === 2) {
            spawnTriplePopEffect(normX, normY, hit, 1);
            spawnFloatingText(`D${hit.baseNumber} · ${hit.points}`, normX, normY, '#38bdf8', 0.075, { pill: true, offsetOutward: true });
        } else if (hit.points > 0) {
            spawnFloatingText(`+${hit.points}`, normX, normY - 0.04, '#e2e8f0', 0.07, { duration: 22 });
        }

        dr.dartsThrown++;
        if (dr.type === 'checkout') {
            const targetNum = dr.targets[dr.currentTargetIndex] || 20;
            const hitTarget = targetNum === 25
                ? (hit.isBull && hit.points === 50)
                : (hit.isDouble && hit.baseNumber === targetNum);
            if (hitTarget) {
                dr.doublesHit++;
                spawnFloatingText('DOUBLE VALIDÉ !', normX, normY, '#10b981', 0.09, { pill: true, offsetOutward: true });
                sfx.playSupportersReaction('BULL');
                sfx.speakCommentary('DRILL_GOOD', { player: player.name });
            }
            dr.currentTargetIndex = Math.min(8, dr.dartsThrown);
            player.totalPoints += hit.points;
            player.score = dr.doublesHit;
        } else if (dr.type === 'speed301') {
            dr.scoreTotal += hit.points;
            player.totalPoints += hit.points;
            player.score = Math.max(0, 301 - dr.scoreTotal);
            if (dr.scoreTotal >= 301 || (hit.multiplier === 3 && hit.points >= 45)) {
                sfx.speakCommentary('DRILL_GOOD', { player: player.name });
            }
        } else {
            dr.scoreTotal += hit.points;
            player.totalPoints += hit.points;
            player.score = dr.scoreTotal;
            if (hit.multiplier === 3 && hit.points >= 45) {
                sfx.speakCommentary('DRILL_GOOD', { player: player.name });
            }
        }

        state.currentTurnDarts.push({
            points: hit.points,
            rawPoints: hit.points,
            label: hit.label,
            multiplier: hit.multiplier,
            x: normX,
            y: normY
        });

        updateUI();

        const speed301Done = dr.type === 'speed301' && dr.scoreTotal >= 301;
        if (dr.dartsThrown >= dr.dartsMax || speed301Done) {
            state.isGameOver = true;
            const turnSum = state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);
            addHistoryEntry(player.name, state.currentTurnDarts, turnSum, false, player.score);
            if (turnSum > player.bestTurn) player.bestTurn = turnSum;
            sfx.speakCommentary('DRILL_COMPLETE', { player: player.name });
            const finishedDrill = { ...dr };
            state.trainingDrill = null;
            const rewards = (typeof career !== 'undefined') ? career.finishTrainingDrill(finishedDrill) : null;
            updateUI();
            setTimeout(() => showVictoryModal(player, rewards), 1050);
            return;
        }

        if (state.currentTurnDarts.length === 3) {
            const turnSum = state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);
            if (turnSum > player.bestTurn) player.bestTurn = turnSum;
            setTimeout(() => {
                if (state.isGameOver) return;
                addHistoryEntry(player.name, state.currentTurnDarts, turnSum, false, player.score);
                state.currentTurnDarts = [];
                player.turnsCount++;
                updateUI();
            }, 950);
        }
        return;
    }

    const newScore = previousScore - hit.points;

    let isBust = false;
    if (newScore < 0) {
        isBust = true;
    } else if (state.doubleOut && newScore === 1) {
        isBust = true;
    } else if (state.doubleOut && newScore === 0 && !hit.isDouble) {
        isBust = true;
    }

    state.currentTurnDarts.push({
        points: isBust ? 0 : hit.points,
        rawPoints: hit.points,
        label: isBust ? "BUST" : hit.label,
        multiplier: hit.multiplier,
        x: normX,
        y: normY
    });

    if (isBust) {
        sfx.playBust();
        sfx.playSupportersReaction('BUST');
        sfx.speakCommentary('BUST', { player: player.name });
        sfx.setCrowdTension(false);
        spawnFloatingText("BUST", normX, normY, '#ef4444', 0.095, { pill: true, offsetOutward: true });
        player.score = state.turnStartScore;
        updateUI();

        setTimeout(() => {
            finishTurn(true);
        }, 1100);
        return;
    }

    // Coup réussi
    player.score = newScore;
    sfx.playThud(hit.multiplier, hit.isBull, hit.isWire);

    const isWinningDart = newScore === 0;
    const isThirdDart = state.currentTurnDarts.length === 3;
    const currentTurnSum = state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);
    const is180Complete = isThirdDart && currentTurnSum === 180;
    const is3TriplesComplete = isThirdDart && state.currentTurnDarts.every(d => d.multiplier === 3);
    const t20InTurn = state.currentTurnDarts.filter(d => d.rawPoints === 60).length;

    // Effets Pop minimalistes (déportés hors de la zone visée) & Réactions réalistes du public
    if (!player.matchStats) {
        player.matchStats = { tons: 0, ton40s: 0, max180s: 0, highestCheckout: 0, bullseyes: 0, triple20s: 0 };
    }
    if (hit.points === 60 && hit.multiplier === 3) {
        player.matchStats.triple20s++;
        spawnTriplePopEffect(normX, normY, hit, t20InTurn);
        spawnFloatingText(t20InTurn >= 2 ? `T20 ×${t20InTurn}` : 'T20 · 60', normX, normY, '#fbbf24', 0.085, { pill: true, offsetOutward: true });
        state.crowdExcitement = Math.max(state.crowdExcitement, t20InTurn >= 2 ? 0.95 : 0.78);
        if (!isWinningDart && !is180Complete && !is3TriplesComplete) {
            if (t20InTurn === 2) {
                sfx.playSupportersReaction('T20_DOUBLE');
                sfx.speakCommentary('DOUBLE_TRIPLE', { player: player.name });
                setTimeout(() => sfx.setCrowdTension(true), 650);
            } else {
                sfx.playSupportersReaction('T20');
                sfx.speakCommentary('TRIPLE_20', { player: player.name });
            }
        }
    } else if (hit.points === 50 && hit.isBull) {
        player.matchStats.bullseyes++;
        spawnTriplePopEffect(normX, normY, hit, 2);
        spawnFloatingText('BULL · 50', normX, normY, '#10b981', 0.085, { pill: true, offsetOutward: true });
        state.crowdExcitement = Math.max(state.crowdExcitement, 0.8);
        if (!isWinningDart) {
            sfx.playSupportersReaction('BULL');
        }
    } else if (hit.isBull) {
        spawnTriplePopEffect(normX, normY, hit, 1);
        spawnFloatingText('25', normX, normY, '#10b981', 0.08, { pill: true, offsetOutward: true });
    } else if (hit.multiplier === 3) {
        spawnTriplePopEffect(normX, normY, hit, 1);
        spawnFloatingText(`T${hit.baseNumber} · ${hit.points}`, normX, normY, '#fbbf24', 0.08, { pill: true, offsetOutward: true });
        if (hit.points >= 45 && !isWinningDart && !is3TriplesComplete) {
            state.crowdExcitement = Math.max(state.crowdExcitement, 0.5);
            sfx.playSupportersReaction('TRIPLE');
        }
    } else if (hit.multiplier === 2) {
        spawnTriplePopEffect(normX, normY, hit, 1);
        spawnFloatingText(`D${hit.baseNumber} · ${hit.points}`, normX, normY, '#38bdf8', 0.075, { pill: true, offsetOutward: true });
    } else if (hit.points > 0) {
        spawnFloatingText(`+${hit.points}`, normX, normY - 0.04, '#e2e8f0', 0.07, { duration: 22 });
    } else {
        spawnFloatingText('MISS', normX, normY, '#94a3b8', 0.07, { duration: 22 });
    }

    updateUI();

    // CHECKOUT / VICTOIRE DE MANCHE OU DE MATCH
    if (player.score === 0) {
        sfx.setCrowdTension(false);
        spawnSurroundPulse('#10b981');
        const turnSum = state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);
        player.totalPoints += turnSum;
        player.turnsCount++;
        if (turnSum > player.bestTurn) player.bestTurn = turnSum;
        if (state.turnStartScore > player.matchStats.highestCheckout) {
            player.matchStats.highestCheckout = state.turnStartScore;
        }
        if (turnSum === 180) player.matchStats.max180s++;
        if (turnSum >= 140) player.matchStats.ton40s++;
        if (turnSum >= 100) player.matchStats.tons++;
        player.legsWon = (player.legsWon || 0) + 1;

        const targetLegs = state.legsToWin || 1;

        // Si le match se joue en plusieurs manches gagnantes et que le score de manches n'est pas encore atteint
        if (player.legsWon < targetLegs) {
            sfx.play180();
            sfx.playSupportersReaction('VICTORY');
            sfx.speakCommentary(player.isAI ? 'AI_LEG' : 'LEG_WON', { player: player.name, opp: state.players[1].name });
            state.crowdExcitement = 0.95;
            triggerTvBanner(
                `MANCHE REMPORTÉE — ${player.name}`,
                `SCORE : ${state.players[0].legsWon} - ${state.players[1].legsWon} (OBJ. ${targetLegs})`
            );
            addHistoryEntry(player.name, state.currentTurnDarts, turnSum, false, 0);
            updateUI();

            setTimeout(() => {
                startNextLeg();
            }, 1600);
            return;
        }

        // En mode Drunk Darts, gagner une partie offre une pinte de célébration automatique !
        if (state.drunkMode && !player.isAI && state.drunkLevel < 5) {
            addDrunkPint(true);
        }

        sfx.playVictory();
        sfx.speakCommentary(player.isAI ? 'MATCH_LOST' : 'MATCH_WON', {
            player: state.players[0].name,
            opp: state.players[1].name
        });
        state.isGameOver = true;

        // Traitement des récompenses du Mode Carrière RPG (XP, Cash, Level Up, Tournoi)
        const rewards = (typeof career !== 'undefined') ? career.processMatchEnd(player) : null;
        if (rewards && rewards.cashGained > 0) {
            setTimeout(() => {
                spawnFloatingText(`+${rewards.cashGained}€ • +${rewards.xpGained} XP`, 0, -0.35, '#fde047', 0.085, { pill: true, duration: 48 });
            }, 350);
        }

        updateUI();
        setTimeout(() => showVictoryModal(player, rewards), 1400);
        return;
    }

    // Fin de la volée (3 fléchettes)
    if (state.currentTurnDarts.length === 3) {
        sfx.setCrowdTension(false);
        const turnSum = state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);
        const allThreeTriples = state.currentTurnDarts.every(d => d.multiplier === 3);

        if (turnSum === 180) {
            sfx.play180();
            sfx.announceEpicCall('180');
            spawnSurroundPulse('#f59e0b');
        } else if (allThreeTriples) {
            sfx.play180();
            sfx.announceEpicCall('3TRIPLES');
            spawnSurroundPulse('#f59e0b');
        } else if (turnSum >= 100) {
            sfx.playSupportersReaction('BIG_TURN');
            sfx.speakCommentary(player.isAI ? 'AI_BIG' : 'HIGH_SCORE', {
                player: player.name,
                opp: state.players[1].name,
                score: turnSum
            });
            state.crowdExcitement = 0.72;
        } else if (state.turnStartScore <= 60 && newScore > 0 && newScore <= 40 && hit.multiplier !== 2 && !player.isAI) {
            sfx.speakCommentary('MISSED_DOUBLE', { player: player.name });
        }
        setTimeout(() => {
            finishTurn(false);
        }, 1050);
    } else if (player.isAI && !state.isGameOver) {
        setTimeout(() => aiThrowNextDart(), 750);
    }
}

function finishTurn(wasBust) {
    if (state.isGameOver) return;

    const player = state.players[state.currentPlayer];
    const turnSum = wasBust ? 0 : state.currentTurnDarts.reduce((acc, d) => acc + d.points, 0);

    player.turnsCount++;
    player.totalPoints += turnSum;
    if (turnSum > player.bestTurn) player.bestTurn = turnSum;
    if (!wasBust && player.matchStats) {
        if (turnSum === 180) player.matchStats.max180s++;
        if (turnSum >= 140) player.matchStats.ton40s++;
        if (turnSum >= 100) player.matchStats.tons++;
    }

    addHistoryEntry(player.name, state.currentTurnDarts, turnSum, wasBust, player.score);

    if (state.mode !== 'solo') {
        state.currentPlayer = state.currentPlayer === 0 ? 1 : 0;
    }

    state.currentTurnDarts = [];
    state.turnStartScore = state.players[state.currentPlayer].score;
    sfx.setCrowdTension(isMatchDartSituation(state.turnStartScore));
    if (state.turnStartScore >= 41 && state.turnStartScore <= 120 && !state.players[state.currentPlayer].isAI) {
        sfx.speakCommentary('CHECKOUT_RANGE', { player: state.players[state.currentPlayer].name, target: state.turnStartScore });
    }
    updateUI();

    if (state.players[state.currentPlayer].isAI) {
        state.isAiThinking = true;
        updateInstructionBanner(`${state.players[state.currentPlayer].name} prépare son tir...`);
        setTimeout(() => aiThrowNextDart(), 850);
    } else {
        state.isAiThinking = false;
        updateInstructionBanner(`À <strong class="text-amber-300">${state.players[state.currentPlayer].name}</strong> · maintenez pour viser, relâchez dans le vert`);
    }
}

/* ==========================================================================
   IA (DÉBUTANT, CLUB, PRO)
   ========================================================================== */
function aiThrowNextDart() {
    if (state.isGameOver || state.currentTurnDarts.length >= 3) return;

    const ai = state.players[state.currentPlayer];
    const rem = ai.score;

    let target = { x: 0, y: 0 };
    const isSmartAI = (typeof ai.aiOvr === 'number' && ai.aiOvr >= 72) || ai.aiLevel === 3;

    if (rem === 50) {
        target = getTargetCoordinates('BULL', 50);
    } else if (rem <= 40 && rem % 2 === 0) {
        target = getTargetCoordinates('D', rem / 2);
    } else if (rem <= 40 && !state.doubleOut && rem <= 20) {
        target = getTargetCoordinates('S', rem);
    } else if (rem < 40 && rem % 2 === 1) {
        target = getTargetCoordinates('S', 1);
    } else if (rem > 40 && rem <= 60) {
        target = getTargetCoordinates('S', rem - 40);
    } else if (isSmartAI && rem > 60 && rem <= 170) {
        if (rem === 170 || rem === 167 || rem === 164 || rem === 161 || rem === 160) {
            target = getTargetCoordinates('T', 20);
        } else if (rem > 100) {
            target = getTargetCoordinates('T', Math.random() < 0.8 ? 20 : 19);
        } else {
            const remAfterT20 = rem - 60;
            const remAfterT19 = rem - 57;
            const remAfterT18 = rem - 54;
            if (remAfterT20 <= 40 && remAfterT20 > 0 && remAfterT20 % 2 === 0) {
                target = getTargetCoordinates('T', 20);
            } else if (remAfterT19 <= 40 && remAfterT19 > 0 && remAfterT19 % 2 === 0) {
                target = getTargetCoordinates('T', 19);
            } else if (remAfterT18 <= 40 && remAfterT18 > 0 && remAfterT18 % 2 === 0) {
                target = getTargetCoordinates('T', 18);
            } else if (rem === 75) {
                target = getTargetCoordinates('OUTER_BULL', 25);
            } else {
                target = getTargetCoordinates('T', 20);
            }
        }
    } else {
        const prefT19 = ai.aiStyle === 'finisher' ? 0.30 : 0.15;
        const num = Math.random() < prefT19 ? 19 : 20;
        target = getTargetCoordinates('T', num);
    }

    // Précision continue calibrée selon OVR (Carrière) ou palier (Partie Libre)
    let spread = 0.15;
    if (typeof ai.aiOvr === 'number') {
        const t = Math.max(0, Math.min(1, (ai.aiOvr - 35) / 60));
        spread = 0.175 - t * 0.143;
    } else {
        if (ai.aiLevel === 2) spread = 0.092;
        if (ai.aiLevel === 3) spread = 0.038;
    }

    const angle = Math.random() * Math.PI * 2;
    const r = ((Math.random() + Math.random()) / 2) * spread;

    sfx.playWhoosh();
    launchDart(target.x + Math.cos(angle) * r, target.y + Math.sin(angle) * r);
}

/* ==========================================================================
   GESTION MULTI-MANCHES (LEGS) & RÉINITIALISATION DE PARTIE
   ========================================================================== */
function startNextLeg() {
    if (state.isGameOver) return;
    const totalLegsPlayed = (state.players[0].legsWon || 0) + (state.players[1].legsWon || 0);
    state.currentPlayer = state.mode === 'solo' ? 0 : (totalLegsPlayed % 2);
    state.turnStartScore = state.startingScore;
    state.currentTurnDarts = [];
    state.flyingDart = null;
    state.isCharging = false;

    state.players.forEach(p => {
        p.score = state.startingScore;
    });

    sfx.setCrowdTension(false);
    updateUI();

    if (state.players[state.currentPlayer].isAI) {
        state.isAiThinking = true;
        updateInstructionBanner(`Nouvelle manche · ${state.players[state.currentPlayer].name} engage`);
        setTimeout(() => aiThrowNextDart(), 900);
    } else {
        state.isAiThinking = false;
        updateInstructionBanner(`Nouvelle manche · à <strong class="text-amber-300">${state.players[state.currentPlayer].name}</strong> d'engager`);
    }
}

function resetGame(keepCareerMatch = false) {
    if (!keepCareerMatch && state.careerMatch) {
        state.careerMatch = null;
        state.matchChallenge = null;
        state.activeTournamentId = null;
    }
    if (!keepCareerMatch) {
        state.trainingDrill = null;
    }

    state.currentPlayer = 0;
    state.turnStartScore = state.trainingDrill
        ? (state.trainingDrill.type === 'speed301' ? 301 : 0)
        : state.startingScore;
    state.currentTurnDarts = [];
    state.flyingDart = null;
    state.impactEffects = [];
    state.floatingTexts = [];
    state.isGameOver = false;
    state.isAiThinking = false;
    state.isCharging = false;
    if (typeof sfx !== 'undefined') sfx.setCrowdTension(false);

    if (typeof career !== 'undefined' && !state.careerMatch) {
        career.syncPlayerNameWithState();
    }

    state.players.forEach((p, idx) => {
        p.score = (idx === 0 && state.trainingDrill)
            ? (state.trainingDrill.type === 'speed301' ? 301 : 0)
            : state.startingScore;
        p.legsWon = 0;
        p.dartsThrown = 0;
        p.totalPoints = 0;
        p.turnsCount = 0;
        p.bestTurn = 0;
        p.matchStats = { tons: 0, ton40s: 0, max180s: 0, highestCheckout: 0, bullseyes: 0, triple20s: 0 };
    });

    const log = document.getElementById('history-log');
    if (log) {
        log.innerHTML = '<div class="text-slate-500 italic text-center py-2">En attente du premier lancer</div>';
    }
    if (state.trainingDrill) {
        updateInstructionBanner(`<strong>${state.trainingDrill.programName}</strong> · 9 fléchettes pour viser l'Or`);
    } else {
        updateInstructionBanner(`Maintenez pour viser · relâchez dans la <strong class="text-emerald-400">zone verte</strong>`);
    }
    if (typeof updateFocusGaugeVisuals === 'function') {
        updateFocusGaugeVisuals();
    }
    updateUI();
}
