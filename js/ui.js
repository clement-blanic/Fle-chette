/* ==========================================================================
   GESTION DE L'INTERFACE UTILISATEUR, MODALES & CONTRÔLES
   ========================================================================== */

let tvBannerTimeout = null;
function triggerTvBanner(title, subtitle) {
    const banner = document.getElementById('tv-broadcast-banner');
    document.getElementById('tv-banner-title').textContent = title;
    document.getElementById('tv-banner-sub').textContent = subtitle;
    banner.classList.remove('hidden');
    banner.classList.add('flex');
    if (tvBannerTimeout) clearTimeout(tvBannerTimeout);
    tvBannerTimeout = setTimeout(() => {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
    }, 3400);
}

// Formule officielle de la moyenne à 3 fléchettes (3-Dart Average)
function calc3DartAvg(player) {
    if (!player || player.dartsThrown === 0) return "0.0";
    const avg = (player.totalPoints / player.dartsThrown) * 3;
    return avg.toFixed(1);
}

function updateUI() {
    const p1 = state.players[0];
    const p2 = state.players[1];

    document.getElementById('score-p1').textContent = p1.score;
    document.getElementById('score-p2').textContent = p2.score;

    const legsP1El = document.getElementById('legs-p1');
    const legsP2El = document.getElementById('legs-p2');
    const showLegs = (state.legsToWin || 1) > 1 && !state.trainingDrill && state.mode !== 'solo';
    if (legsP1El) {
        if (showLegs) {
            legsP1El.textContent = `${p1.legsWon || 0}/${state.legsToWin}`;
            legsP1El.classList.remove('hidden');
        } else {
            legsP1El.classList.add('hidden');
        }
    }
    if (legsP2El) {
        if (showLegs) {
            legsP2El.textContent = `${p2.legsWon || 0}/${state.legsToWin}`;
            legsP2El.classList.remove('hidden');
        } else {
            legsP2El.classList.add('hidden');
        }
    }

    document.getElementById('name-p1').textContent = p1.name;
    document.getElementById('name-p2').textContent = p2.name;

    // Mise à jour des badges Carrière Pro (Header, Verrouillage Match & Cartes Joueurs)
    if (typeof career !== 'undefined') {
        const hasCareer = career.data && career.data.hasCareer;
        const headerLabel = document.getElementById('header-career-label');
        const headerLvl = document.getElementById('header-career-lvl');
        const headerCash = document.getElementById('header-career-cash');
        const headerSkillDot = document.getElementById('header-skill-dot');
        const p1RankEl = document.getElementById('p1-career-rank');
        const p1ChalkBadge = document.getElementById('p1-chalk-badge');
        const p1FlagEl = document.getElementById('p1-flag');
        const p2FlagEl = document.getElementById('p2-flag');
        const p2MetaEl = document.getElementById('p2-career-meta');

        if (hasCareer) {
            const country = career.getCountry();
            const rankInfo = career.getRankInfo();
            const rep = career.getReputation();
            const form = career.getFormStatus();
            const ovr = career.getOVR();
            const starInfo = career.getStarRatingInfo();

            if (headerLabel) headerLabel.textContent = `${country.flag} #${rankInfo.rank}`;
            if (headerLvl) headerLvl.textContent = `${starInfo.stars}★ · ${ovr}`;
            if (headerCash) headerCash.textContent = `${(career.data.player.cash || 0).toLocaleString('fr-FR')} €`;
            if (headerSkillDot) {
                const hasUnclaimedGoal = (career.data.seasonGoals || []).some(g => g.completed && !g.claimed);
                const needsAttention = career.data.player.skillPoints > 0 || !!career.data.pendingEvent || !!career.data.pendingSeasonSummary || !!career.data.pendingInvitation || hasUnclaimedGoal;
                headerSkillDot.classList.toggle('hidden', !needsAttention);
            }
            if (p1FlagEl) p1FlagEl.textContent = country.flag;
            if (p1RankEl) {
                p1RankEl.textContent = `${starInfo.starsString} · #${rankInfo.rank} Mondial · OVR ${ovr}`;
            }
            if (p1ChalkBadge) {
                if (career.data.player.equipped.chalkMatchesLeft > 0) {
                    p1ChalkBadge.classList.remove('hidden');
                    p1ChalkBadge.textContent = `Magnésie (${career.data.player.equipped.chalkMatchesLeft}m)`;
                } else {
                    p1ChalkBadge.classList.add('hidden');
                }
            }
        } else {
            if (headerLabel) headerLabel.textContent = 'Carrière';
            if (headerLvl) headerLvl.textContent = 'Jouer';
            if (headerCash) headerCash.textContent = 'Tour';
            if (headerSkillDot) headerSkillDot.classList.add('hidden');
            if (p1FlagEl) p1FlagEl.textContent = '';
            if (p1RankEl) p1RankEl.textContent = 'Mode Carrière disponible →';
            if (p1ChalkBadge) p1ChalkBadge.classList.add('hidden');
        }

        if (state.careerMatch && state.careerMatch.opponent) {
            const opp = state.careerMatch.opponent;
            const oppCountry = career.getCountry(opp.countryCode);
            const oppRank = state.careerMatch.opponentRank || career.getPlayerRankById(opp.id);
            if (p2FlagEl) p2FlagEl.textContent = oppCountry.flag;
            if (p2MetaEl) {
                p2MetaEl.classList.remove('hidden');
                p2MetaEl.textContent = `#${oppRank} Mondial · OVR ${opp.ovr}${state.careerMatch.isRival ? ' · Rival' : ''}`;
            }
        } else {
            if (p2FlagEl) p2FlagEl.textContent = '';
            if (p2MetaEl) p2MetaEl.classList.add('hidden');
        }
    }

    // Synchronisation visuelle des boutons 301 / 501 et Double Out
    const b301 = document.getElementById('btn-301');
    const b501 = document.getElementById('btn-501');
    if (b301 && b501) {
        if (state.startingScore === 301) {
            b301.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all bg-amber-500 text-slate-950 shadow";
            b501.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all text-slate-400 hover:text-white";
        } else {
            b501.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all bg-amber-500 text-slate-950 shadow";
            b301.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all text-slate-400 hover:text-white";
        }
    }
    const doStatus = document.getElementById('double-out-status');
    const doBtn = document.getElementById('btn-double-out');
    if (doStatus && doBtn) {
        doStatus.textContent = state.doubleOut ? "OUI" : "NON";
        doBtn.className = state.doubleOut
            ? "px-2.5 py-1 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-300 font-medium transition-all flex items-center gap-1 hover:bg-amber-500/20"
            : "px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 font-medium transition-all flex items-center gap-1";
    }

    // Verrouillage des contrôles Partie Libre pendant un Match Carrière officiel
    const freeplayControls = document.getElementById('freeplay-rules-controls');
    const careerLockBadge = document.getElementById('career-match-lock-badge');
    const btnResetFreeplay = document.getElementById('btn-reset-freeplay');
    if (freeplayControls && careerLockBadge) {
        if (state.careerMatch) {
            freeplayControls.classList.add('hidden');
            careerLockBadge.classList.remove('hidden');
            careerLockBadge.classList.add('flex');
            if (btnResetFreeplay) btnResetFreeplay.classList.add('hidden');
        } else {
            freeplayControls.classList.remove('hidden');
            careerLockBadge.classList.add('hidden');
            careerLockBadge.classList.remove('flex');
            if (btnResetFreeplay) btnResetFreeplay.classList.remove('hidden');
        }
    }

    // Affichage du bandeau de tournoi carrière / atelier actif
    const tourneyBanner = document.getElementById('active-tournament-banner');
    const tourneyTitle = document.getElementById('active-tournament-title');
    const tourneyLegs = document.getElementById('active-tournament-legs');
    const challengeLine = document.getElementById('active-challenge-line');
    const btnBannerForfeit = document.getElementById('btn-banner-forfeit');
    if (tourneyBanner) {
        if (state.trainingDrill) {
            const dr = state.trainingDrill;
            const targetNum = dr.targets[dr.currentTargetIndex] || 20;
            const targetTxt = targetNum === 25 ? 'BULL (50)' : `D${targetNum}`;
            tourneyBanner.classList.remove('hidden');
            tourneyBanner.classList.add('flex');
            if (tourneyTitle) tourneyTitle.textContent = `${dr.icon} ${dr.programName} (9 fléchettes)`;
            if (tourneyLegs) {
                tourneyLegs.textContent = dr.type === 'checkout'
                    ? `Fléchette ${dr.dartsThrown}/${dr.dartsMax} • Cible : ${targetTxt} • Réussis : ${dr.doublesHit}`
                    : dr.type === 'speed301'
                        ? `Fléchette ${dr.dartsThrown}/${dr.dartsMax} • Reste : ${Math.max(0, 301 - dr.scoreTotal)} pts (Obj. 0)`
                        : `Fléchette ${dr.dartsThrown}/${dr.dartsMax} • Score : ${dr.scoreTotal} pts (Or : ${dr.gold})`;
            }
            if (challengeLine) challengeLine.classList.add('hidden');
            if (btnBannerForfeit) {
                btnBannerForfeit.textContent = 'Quitter';
                btnBannerForfeit.setAttribute('onclick', 'quitTrainingDrill()');
            }
        } else if (state.careerMatch) {
            const cm = state.careerMatch;
            tourneyBanner.classList.remove('hidden');
            tourneyBanner.classList.add('flex');
            if (tourneyTitle) tourneyTitle.textContent = `${cm.badge} ${cm.tournamentName} • ${cm.roundName}`;
            if (tourneyLegs) {
                if (cm.isKeyMoment) {
                    tourneyLegs.textContent = `Moment Clé · Manches : ${p1.legsWon || 0} - ${p2.legsWon || 0} (Décisive) · ${cm.startingScore} ${cm.doubleOut ? 'DO' : 'Simple'}`;
                } else {
                    tourneyLegs.textContent = `Manches : ${p1.legsWon || 0} - ${p2.legsWon || 0} (Obj: ${state.legsToWin || 1}) • ${cm.startingScore} ${cm.doubleOut ? 'DO' : 'Simple'}`;
                }
            }
            if (challengeLine) {
                if (state.matchChallenge) {
                    challengeLine.classList.remove('hidden');
                    challengeLine.textContent = `${state.matchChallenge.icon} Défi Bonus : ${state.matchChallenge.label} (+${state.matchChallenge.cash}€, +${state.matchChallenge.xp} XP)`;
                } else {
                    challengeLine.classList.add('hidden');
                }
            }
            if (btnBannerForfeit) {
                if (cm.isShowmatch) {
                    btnBannerForfeit.textContent = 'Quitter';
                    btnBannerForfeit.setAttribute('onclick', 'career.quitShowmatch()');
                } else {
                    btnBannerForfeit.textContent = 'Abandon';
                    btnBannerForfeit.setAttribute('onclick', "openCareerConfirmModal('forfeit')");
                }
            }
        } else {
            tourneyBanner.classList.add('hidden');
            tourneyBanner.classList.remove('flex');
            if (challengeLine) challengeLine.classList.add('hidden');
        }
    }

    // Moyennes 3-Darts précises
    document.getElementById('avg-p1').textContent = calc3DartAvg(p1);
    document.getElementById('best-p1').textContent = p1.bestTurn;
    document.getElementById('darts-p1').textContent = p1.dartsThrown;

    document.getElementById('avg-p2').textContent = calc3DartAvg(p2);
    document.getElementById('best-p2').textContent = p2.bestTurn;
    document.getElementById('darts-p2').textContent = p2.dartsThrown;

    // Conseils Checkout
    const advice1 = getCheckoutAdvice(p1.score, state.doubleOut);
    const box1 = document.getElementById('checkout-box-p1');
    const txt1 = document.getElementById('checkout-text-p1');
    if (advice1) {
        box1.classList.remove('hidden');
        if (txt1) {
            txt1.textContent = advice1;
            txt1.classList.add('checkout-glow');
        }
    } else {
        box1.classList.add('hidden');
        if (txt1) txt1.classList.remove('checkout-glow');
    }

    const advice2 = getCheckoutAdvice(p2.score, state.doubleOut);
    const box2 = document.getElementById('checkout-box-p2');
    if (advice2 && state.mode !== 'solo') {
        box2.classList.remove('hidden');
        document.getElementById('checkout-text-p2').textContent = advice2;
    } else {
        box2.classList.add('hidden');
    }

    // Cartes Joueurs
    const card1 = document.getElementById('card-p1');
    const card2 = document.getElementById('card-p2');
    card2.style.display = state.mode === 'solo' ? 'none' : 'block';

    if (state.currentPlayer === 0) {
        card1.classList.add('scorebug-active-p1');
        card1.classList.remove('opacity-60');
        card2.classList.remove('scorebug-active-p2');
        card2.classList.add('opacity-60');
        document.getElementById('badge-turn-p1').classList.remove('hidden');
        document.getElementById('badge-turn-p2').classList.add('hidden');
        document.getElementById('tag-p1').textContent = "À vous";
        document.getElementById('tag-p1').className = "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 shrink-0";
        document.getElementById('tag-p2').textContent = "Attente";
        document.getElementById('tag-p2').className = "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-400 shrink-0";
    } else {
        card2.classList.add('scorebug-active-p2');
        card2.classList.remove('opacity-60');
        card1.classList.remove('scorebug-active-p1');
        card1.classList.add('opacity-60');
        document.getElementById('badge-turn-p2').classList.remove('hidden');
        document.getElementById('badge-turn-p1').classList.add('hidden');
        document.getElementById('tag-p2').textContent = p2.isAI ? "En jeu" : "À vous";
        document.getElementById('tag-p2').className = "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 shrink-0";
        document.getElementById('tag-p1').textContent = "Attente";
        document.getElementById('tag-p1').className = "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-400 shrink-0";
    }

    // Rendu des 3 fléchettes en cours
    let turnSum = 0;
    for (let i = 0; i < 3; i++) {
        const slot = document.getElementById(`slot-dart-${i}`);
        const val = document.getElementById(`val-dart-${i}`);
        const dart = state.currentTurnDarts[i];

        if (dart) {
            turnSum += dart.points;
            val.textContent = dart.label === "BUST" ? "BUST" : `${dart.label} (${dart.points})`;
            if (dart.label === "BUST") {
                slot.className = "bg-red-950/60 border border-red-500/50 rounded-xl py-2 px-1.5 flex flex-col items-center justify-center min-h-[52px]";
                val.className = "font-display font-bold text-sm text-red-400";
            } else if (dart.multiplier === 3) {
                slot.className = "bg-amber-950/45 border border-amber-500/55 rounded-xl py-2 px-1.5 flex flex-col items-center justify-center min-h-[52px]";
                val.className = "font-display font-bold text-sm text-amber-300";
            } else if (dart.multiplier === 2) {
                slot.className = "bg-emerald-950/45 border border-emerald-500/55 rounded-xl py-2 px-1.5 flex flex-col items-center justify-center min-h-[52px]";
                val.className = "font-display font-bold text-sm text-emerald-300";
            } else {
                slot.className = "bg-slate-800/90 border border-slate-600/80 rounded-xl py-2 px-1.5 flex flex-col items-center justify-center min-h-[52px]";
                val.className = "font-display font-bold text-sm text-white";
            }
        } else {
            val.textContent = "-";
            slot.className = "dart-socket rounded-xl py-2 px-1.5 flex flex-col items-center justify-center min-h-[52px]";
            val.className = "font-display font-bold text-base text-slate-500";
        }
    }
    document.getElementById('turn-total').textContent = turnSum;
    updateFocusGaugeVisuals();
}

function addHistoryEntry(playerName, darts, total, wasBust, remainingScore) {
    const log = document.getElementById('history-log');
    if (log.querySelector('.italic')) log.innerHTML = '';

    const pills = darts.map(d => `<span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">${d.label}</span>`).join(' ');
    const row = document.createElement('div');
    row.className = "flex items-center justify-between bg-slate-900/70 px-2.5 py-1 rounded-lg border border-slate-800/80";
    row.innerHTML = `
        <div class="flex items-center gap-1.5">
            <span class="font-bold text-slate-200 text-xs">${playerName}</span>
            <div class="flex gap-1">${pills}</div>
        </div>
        <div class="font-arcade text-[11px]">
            ${wasBust ? '<span class="text-red-400 font-bold">BUST</span>' : `<span class="text-amber-400 font-bold">-${total}</span> <span class="text-slate-400">(${remainingScore})</span>`}
        </div>
    `;
    log.prepend(row);
}

function updateInstructionBanner(htmlText) {
    document.getElementById('instruction-banner').innerHTML = htmlText;
}

/* ==========================================================================
   PARAMÈTRES DE PARTIE & AUDIO
   ========================================================================== */

function changeRuleScore(score) {
    state.startingScore = score;
    const b301 = document.getElementById('btn-301');
    const b501 = document.getElementById('btn-501');

    if (score === 301) {
        b301.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all bg-amber-500 text-slate-950 shadow";
        b501.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all text-slate-400 hover:text-white";
    } else {
        b501.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all bg-amber-500 text-slate-950 shadow";
        b301.className = "px-2.5 py-1 rounded-md font-arcade font-bold transition-all text-slate-400 hover:text-white";
    }
    resetGame();
}

function toggleDoubleOut() {
    state.doubleOut = !state.doubleOut;
    const status = document.getElementById('double-out-status');
    const btn = document.getElementById('btn-double-out');
    status.textContent = state.doubleOut ? "OUI" : "NON";
    if (state.doubleOut) {
        btn.className = "px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-300 font-medium transition-all flex items-center gap-1.5";
    } else {
        btn.className = "px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 font-medium transition-all flex items-center gap-1.5";
    }
    updateUI();
}

function changeGameMode(modeVal) {
    state.mode = modeVal;
    state.activeTournamentId = null;
    state.careerMatch = null;
    state.legsToWin = 1;
    state.players[1].aiOvr = null;
    state.players[1].aiStyle = null;
    const iconP2 = document.getElementById('icon-p2');
    const selectMode = document.getElementById('select-mode');
    if (selectMode && selectMode.value !== modeVal) {
        selectMode.value = modeVal;
    }

    if (modeVal.startsWith('ai-')) {
        const lvl = parseInt(modeVal.split('-')[1], 10);
        const labels = { 1: "IA Débutant", 2: "IA Club", 3: "IA Pro" };
        state.players[1].name = labels[lvl];
        state.players[1].isAI = true;
        state.players[1].aiLevel = lvl;
        iconP2.className = "fa-solid fa-user-astronaut text-[11px] text-sky-400 shrink-0";
    } else if (modeVal === 'pvp') {
        state.players[1].name = "Joueur 2";
        state.players[1].isAI = false;
        iconP2.className = "fa-solid fa-user-group text-[11px] text-sky-400 shrink-0";
    } else if (modeVal === 'solo') {
        state.players[1].isAI = false;
    }
    resetGame(false);
}

function toggleSound() {
    sfx.setEnabled(!sfx.enabled);
    const icon = document.getElementById('icon-sound');
    const btn = document.getElementById('btn-sound');
    if (sfx.enabled) {
        icon.className = "fa-solid fa-volume-high text-xs";
        btn.classList.replace('text-slate-500', 'text-amber-400');
    } else {
        icon.className = "fa-solid fa-volume-xmark text-xs";
        btn.classList.replace('text-amber-400', 'text-slate-500');
    }
}

function toggleCrowdAmbience() {
    const active = sfx.toggleCrowdAmbience();
    const btn = document.getElementById('btn-crowd-ambience');
    if (!btn) return;
    if (active) {
        btn.className = "px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition-colors";
    } else {
        btn.className = "px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors";
    }
}

function toggleCommentator() {
    const active = sfx.toggleCommentator();
    const btn = document.getElementById('btn-commentator');
    if (!btn) return;
    if (active) {
        btn.className = "px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-1.5 transition-colors";
    } else {
        btn.className = "px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors";
    }
}

function togglePubAmbience() {
    toggleCrowdAmbience();
}

/* ==========================================================================
   CONTRÔLES : MODE PINTE DE TROP (DRUNK DARTS)
   ========================================================================== */

let drunkThoughtTimer = null;

function toggleDrunkMode() {
    state.drunkMode = !state.drunkMode;
    if (state.drunkMode && state.drunkLevel === 0) {
        state.drunkLevel = 2; // Démarre directement à 2 pintes pour sentir l'effet fun !
    } else if (!state.drunkMode) {
        state.drunkLevel = 0;
        state.drunkBubbles = [];
    }
    sfx.init();
    if (state.drunkMode) {
        sfx.playGlassClink();
        showDrunkThought();
    }
    updateDrunkUI();
}

function addDrunkPint(fromVictory = false) {
    state.drunkMode = true;
    state.drunkLevel = state.drunkLevel >= 5 ? 1 : state.drunkLevel + 1;
    sfx.init();
    sfx.playGlassClink();
    showDrunkThought(fromVictory ? "🍺 Pinte de la gagne offerte ! Santé !" : null);
    updateDrunkUI();
}

function showDrunkThought(customMsg = null) {
    const bubble = document.getElementById('drunk-thought-bubble');
    const textEl = document.getElementById('drunk-thought-text');
    const msg = customMsg || DRUNK_QUIPS[Math.floor(Math.random() * DRUNK_QUIPS.length)];
    textEl.textContent = `${msg} (${state.drunkLevel}🍺)`;
    bubble.classList.remove('hidden');
    bubble.classList.add('flex');

    if (drunkThoughtTimer) clearTimeout(drunkThoughtTimer);
    drunkThoughtTimer = setTimeout(() => {
        bubble.classList.add('hidden');
        bubble.classList.remove('flex');
    }, 3200);
}

function updateDrunkUI() {
    const btn = document.getElementById('btn-drunk-mode');
    const badge = document.getElementById('drunk-level-badge');
    if (!btn || !badge) return;
    if (state.drunkMode && state.drunkLevel > 0) {
        badge.textContent = `${state.drunkLevel} pinte(s)`;
        badge.className = "font-display text-xs text-amber-300";
        btn.className = "px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-all";
    } else {
        badge.textContent = "OFF";
        badge.className = "font-display text-xs text-slate-400";
        btn.className = "px-2.5 py-1 rounded-lg text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all";
    }
}

/* ==========================================================================
   MODALES (SKINS, AIDE, VICTOIRE)
   ========================================================================== */
function toggleSkinsModal() {
    const modal = document.getElementById('skins-modal');
    modal.classList.toggle('hidden');
    modal.classList.toggle('flex');
}

function selectDartSkin(skinKey) {
    state.dartSkin = skinKey;
    ['classic', 'cyber', 'office', 'gold'].forEach(k => {
        const btn = document.getElementById(`skin-dart-${k}`);
        if (k === skinKey) {
            btn.className = "p-3 rounded-2xl border border-amber-500 bg-amber-500/10 text-left transition-all flex flex-col justify-between";
        } else {
            btn.className = "p-3 rounded-2xl border border-slate-800 bg-slate-900/80 hover:border-slate-600 text-left transition-all flex flex-col justify-between";
        }
    });
}

function selectBoardSkin(boardKey) {
    state.boardSkin = boardKey;
    ['pro', 'pub', 'cyber', 'office'].forEach(k => {
        const btn = document.getElementById(`skin-board-${k}`);
        if (k === boardKey) {
            btn.className = "p-3 rounded-2xl border border-amber-500 bg-amber-500/10 text-left transition-all flex flex-col justify-between";
        } else {
            btn.className = "p-3 rounded-2xl border border-slate-800 bg-slate-900/80 hover:border-slate-600 text-left transition-all flex flex-col justify-between";
        }
    });
}

function toggleHelpModal() {
    const modal = document.getElementById('help-modal');
    modal.classList.toggle('hidden');
    modal.classList.toggle('flex');
}

// Met à jour dynamiquement la hauteur visuelle de la zone verte de la jauge Focus selon le MENTAL & FINITION (/99)
function updateFocusGaugeVisuals() {
    const greenZone = document.getElementById('focus-green-zone');
    if (!greenZone || typeof career === 'undefined') return;

    const p1Score = (typeof state !== 'undefined' && state.players && state.players[0]) ? state.players[0].score : 501;
    const mods = career.getPhysicsModifiers(p1Score, !!(typeof state !== 'undefined' && state.careerMatch));
    const halfWin = mods.focusGreenHalfWindow || 6.8;
    const heightPct = Math.min(26, Math.max(8, Math.round(halfWin * 2)));
    const centerFromTopPct = 23; // 100 - optimalTarget (77)
    const topPct = Math.max(2, Math.round(centerFromTopPct - heightPct / 2));

    greenZone.style.top = `${topPct}%`;
    greenZone.style.height = `${heightPct}%`;
}

function showVictoryModal(winner, rewards = null) {
    const modal = document.getElementById('victory-modal');
    const isShowmatch = !!(rewards && rewards.isShowmatch);
    const isCareer = !!(rewards && rewards.isCareerMatch && !isShowmatch);
    const isDrill = !!(rewards && rewards.isTrainingDrill);

    if (isDrill) {
        document.getElementById('victory-title').textContent = rewards.medalLabel;
        document.getElementById('victory-subtitle').textContent = `${rewards.drillName} • ${rewards.metricLabel}${rewards.statRaisedText ? ' • ' + rewards.statRaisedText : ''}`;
    } else if (isShowmatch) {
        document.getElementById('victory-title').textContent = winner.isAI ? "SHOWMATCH TERMINÉ" : "SHOWMATCH REMPORTÉ !";
        document.getElementById('victory-subtitle').textContent = `${rewards.tournamentName} • Score ${rewards.scoreText}`;
    } else {
        document.getElementById('victory-title').textContent = winner.isAI ? "DÉFAITE..." : "VICTOIRE !";
        const matchDesc = isCareer
            ? `${rewards.tournamentName} (${rewards.roundName}) • Score ${rewards.scoreText}`
            : `${winner.name} remporte la partie ${state.startingScore} !`;
        document.getElementById('victory-subtitle').textContent = matchDesc;
    }

    document.getElementById('victory-avg').textContent = calc3DartAvg(winner);
    document.getElementById('victory-best').textContent = winner.bestTurn;
    document.getElementById('victory-darts').textContent = winner.dartsThrown;

    const careerBox = document.getElementById('victory-career-box');
    const meritEl = document.getElementById('victory-reward-merit');
    const fansEl = document.getElementById('victory-reward-fans');
    const bracketBanner = document.getElementById('victory-bracket-banner');
    const challengeBanner = document.getElementById('victory-challenge-banner');
    const achievementsBanner = document.getElementById('victory-achievements-banner');
    const btnReplay = document.getElementById('btn-victory-replay');
    const btnCareer = document.getElementById('btn-victory-career');

    if (careerBox) {
        if (rewards) {
            careerBox.classList.remove('hidden');
            const xpEl = document.getElementById('victory-reward-xp');
            const cashEl = document.getElementById('victory-reward-cash');
            const lvlUpBanner = document.getElementById('victory-levelup-banner');
            const unlockBanner = document.getElementById('victory-unlock-banner');

            if (xpEl) xpEl.textContent = `+${rewards.xpGained || 0} XP`;
            if (cashEl) cashEl.textContent = `+${rewards.cashGained || 0} €`;

            if (meritEl) {
                if (isCareer && rewards.meritGained > 0) {
                    meritEl.classList.remove('hidden');
                    meritEl.className = 'font-arcade font-bold text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40';
                    meritEl.textContent = `+${rewards.meritGained} Merit`;
                } else if (isCareer && rewards.meritGained < 0) {
                    meritEl.classList.remove('hidden');
                    meritEl.className = 'font-arcade font-bold text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40';
                    meritEl.textContent = `${rewards.meritGained} Merit`;
                } else if (isCareer && rewards.meritGained === 0 && rewards.eliminated) {
                    meritEl.classList.remove('hidden');
                    meritEl.className = 'font-arcade font-bold text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700';
                    meritEl.textContent = '0 Merit';
                } else {
                    meritEl.classList.add('hidden');
                }
            }
            if (fansEl) {
                if ((isCareer || isShowmatch) && rewards.fansGained > 0) {
                    fansEl.classList.remove('hidden');
                    fansEl.className = 'font-arcade font-bold text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40';
                    fansEl.textContent = `+${rewards.fansGained} Fans${rewards.rivalBonusApplied ? ' (Rival)' : ''}`;
                } else if ((isCareer || isShowmatch) && rewards.fansGained < 0) {
                    fansEl.classList.remove('hidden');
                    fansEl.className = 'font-arcade font-bold text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40';
                    fansEl.textContent = `${rewards.fansGained} Fans`;
                } else {
                    fansEl.classList.add('hidden');
                }
            }
            if (bracketBanner) {
                if (isShowmatch) {
                    bracketBanner.classList.remove('hidden');
                    bracketBanner.textContent = rewards.didPlayerWin
                        ? 'Showmatch remporté · Classement inchangé'
                        : 'Showmatch terminé · Cachet encaissé';
                } else if (isCareer) {
                    bracketBanner.classList.remove('hidden');
                    const rankDelta = rewards.prevRank !== rewards.newRank ? ` · Rang #${rewards.prevRank} → #${rewards.newRank}` : ` · Rang #${rewards.newRank}`;
                    if (rewards.wonTournament) {
                        bracketBanner.textContent = `Vainqueur du tournoi${rankDelta}`;
                    } else if (rewards.didPlayerWin) {
                        bracketBanner.textContent = `Qualifié au tour suivant${rankDelta}`;
                    } else {
                        bracketBanner.textContent = `Éliminé en ${rewards.roundName}${rankDelta}`;
                    }
                } else if (isDrill) {
                    bracketBanner.classList.remove('hidden');
                    bracketBanner.textContent = `${rewards.medalLabel}${rewards.statRaisedText ? ' · ' + rewards.statRaisedText : ''}`;
                } else {
                    bracketBanner.classList.add('hidden');
                }
            }

            if (challengeBanner) {
                if (rewards.challengeResult && rewards.challengeResult.completed) {
                    challengeBanner.classList.remove('hidden');
                    challengeBanner.innerHTML = `Défi réussi : <strong>${rewards.challengeResult.label}</strong> (+${rewards.challengeResult.cash} €, +${rewards.challengeResult.xp} XP)`;
                } else if (rewards.challengeResult) {
                    challengeBanner.classList.remove('hidden');
                    challengeBanner.innerHTML = `Défi non validé : ${rewards.challengeResult.label}`;
                } else {
                    challengeBanner.classList.add('hidden');
                }
            }

            if (achievementsBanner) {
                if (rewards.unlockedAchievements && rewards.unlockedAchievements.length > 0) {
                    achievementsBanner.classList.remove('hidden');
                    achievementsBanner.innerHTML = rewards.unlockedAchievements
                        .map(a => `<strong>Succès : ${a.title}</strong> (+${a.cash} €)`)
                        .join('<br>');
                } else {
                    achievementsBanner.classList.add('hidden');
                }
            }

            if (lvlUpBanner) {
                if (rewards.levelsGained > 0) {
                    lvlUpBanner.classList.remove('hidden');
                    lvlUpBanner.innerHTML = `<strong>Niveau ${rewards.newLevel} atteint</strong> · +${rewards.levelsGained * 2} points d'attribut`;
                } else {
                    lvlUpBanner.classList.add('hidden');
                }
            }

            if (unlockBanner) {
                if (rewards.promotedStarTier) {
                    const st = rewards.promotedStarTier;
                    const rew = st.promoReward || { cash: 0, skillPoints: 0 };
                    unlockBanner.classList.remove('hidden');
                    unlockBanner.innerHTML = `<strong>Promotion ${st.stars}★ — ${st.title}</strong> (+${rew.cash} €, +${rew.skillPoints} pts)`;
                } else if (rewards.wonLegendTrophyNow) {
                    unlockBanner.classList.remove('hidden');
                    unlockBanner.innerHTML = `<strong>Champion du Monde Ally Pally !</strong>`;
                } else if (rewards.unlockedWildcard) {
                    unlockBanner.classList.remove('hidden');
                    unlockBanner.innerHTML = `<strong>Wildcard Ally Pally décrochée !</strong>`;
                } else {
                    unlockBanner.classList.add('hidden');
                }
            }
        } else {
            careerBox.classList.add('hidden');
            if (challengeBanner) challengeBanner.classList.add('hidden');
            if (achievementsBanner) achievementsBanner.classList.add('hidden');
        }
    }

    if (btnReplay && btnCareer) {
        if (isCareer || isDrill || isShowmatch) {
            btnReplay.classList.add('hidden');
            btnCareer.className = "game-btn-gold w-full py-3 rounded-xl font-extrabold text-sm";
            btnCareer.innerHTML = `Continuer la Carrière →`;
        } else {
            btnReplay.classList.remove('hidden');
            btnCareer.className = "game-btn-secondary px-4 py-3 rounded-xl font-bold text-xs";
            btnCareer.innerHTML = `Carrière`;
        }
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function quitTrainingDrill() {
    if (typeof state !== 'undefined') {
        state.trainingDrill = null;
    }
    if (typeof changeGameMode === 'function') {
        changeGameMode('ai-2');
    } else if (typeof resetGame === 'function') {
        resetGame(false);
    }
    if (typeof openCareerHub === 'function') {
        openCareerHub('dashboard');
    }
}

function closeVictoryAndReset() {
    const modal = document.getElementById('victory-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    if (typeof changeGameMode === 'function' && state.mode === 'ai-career') {
        changeGameMode('ai-2');
    } else {
        resetGame(false);
    }
}

function openCareerFromVictory() {
    const modal = document.getElementById('victory-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    const rewards = (typeof career !== 'undefined') ? career.lastMatchRewards : null;
    const targetTab = (rewards && rewards.isCareerMatch && !rewards.isShowmatch) ? 'calendar' : 'dashboard';
    if (typeof changeGameMode === 'function' && state.mode === 'ai-career') {
        changeGameMode('ai-2');
    } else {
        resetGame(false);
    }
    if (typeof openCareerHub === 'function') {
        openCareerHub(targetTab);
    }
}

