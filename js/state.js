/* ==========================================================================
   ÉTAT GLOBAL DU JEU (FOCUS UNIQUEMENT, CARRIÈRE RPG & DRUNK MODE)
   ========================================================================== */
const state = {
    startingScore: 501,
    doubleOut: true,
    legsToWin: 1, // Nombre de manches gagnantes (1 par défaut, 2-3 en tournoi Carrière)
    activeTournamentId: null, // ID du tournoi Carrière en cours (ou null en partie libre)
    careerMatch: null, // Contexte complet d'un match officiel du Mode Carrière Pro
    matchChallenge: null, // Défi bonus actif pour le match en cours
    trainingDrill: null, // Session d'entraînement jouable (9 fléchettes : 'scoring' | 'checkout')
    mode: 'ai-2', // 'ai-1', 'ai-2', 'ai-3', 'ai-career', 'pvp', 'solo'
    dartSkin: 'classic', // 'classic', 'cyber', 'office', 'gold'
    boardSkin: 'pro', // 'pro', 'pub', 'cyber', 'office'
    currentPlayer: 0, // 0 = J1, 1 = J2 / IA
    turnStartScore: 501,
    currentTurnDarts: [], // 3 fléchettes max par volée
    flyingDart: null,
    bouncingDart: null, // Animation de fléchette qui rebondit sur le fil
    impactEffects: [],  // Flashs de segment, ondes fines et étincelles minimalistes
    floatingTexts: [],
    isGameOver: false,
    isAiThinking: false,

    // Zoom cinématique Slow-Motion (Match Dart) & Ambiance Arène
    zoomScale: 1.0,
    zoomTargetX: 0,
    zoomTargetY: 0,
    isSlowMo: false,
    crowdExcitement: 0, // Intensité lumineuse & sonore des supporters (0 à 1)

    // Mode Pinte de Trop (Drunk Darts)
    drunkMode: false,
    drunkLevel: 0, // 0 à 5 pintes
    drunkBubbles: [],
    drunkOffset: { x: 0, y: 0, rot: 0 },

    // Visée & Mécanique Focus (Jauge de précision unique par défaut)
    mousePos: { x: 0, y: 0 },
    reticlePos: { x: 0, y: 0 },
    isCharging: false,
    chargeValue: 0,
    chargeDir: 1,
    chargeStartTime: 0,

    players: [
        {
            name: "JOUEUR 1", score: 501, legsWon: 0, dartsThrown: 0, totalPoints: 0, turnsCount: 0, bestTurn: 0, isAI: false,
            matchStats: { tons: 0, ton40s: 0, max180s: 0, highestCheckout: 0, bullseyes: 0, triple20s: 0 }
        },
        {
            name: "IA (CLUB)", score: 501, legsWon: 0, dartsThrown: 0, totalPoints: 0, turnsCount: 0, bestTurn: 0, isAI: true, aiLevel: 2,
            matchStats: { tons: 0, ton40s: 0, max180s: 0, highestCheckout: 0, bullseyes: 0, triple20s: 0 }
        }
    ]
};

const canvas = document.getElementById('dartboard-canvas');
const ctx = canvas.getContext('2d');
let boardRadius = 185;
let centerX = 200;
let centerY = 200;
