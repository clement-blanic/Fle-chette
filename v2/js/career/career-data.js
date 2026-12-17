/* DARTS PRO v2 — Carrière : données statiques du moteur (DP.CareerData).
   Propriétaire : Moteur carrière. Voir docs/CARRIERE-TECH.md (jalon 1) et docs/CARRIERE.md.
   Gabarits d'événements, calendriers, formats, prize money, frais, règles d'XP et d'équilibrage.
   Tous les noms de tournois, de salles et de circuits sont inventés. */
(function (DP) {
    'use strict';
    if (!DP) return;

    /* ---------- Compétences ---------- */
    const SKILLS = [
        { id: 'scoring', label: 'Scoring', desc: 'Précision sur les triples quand le score est haut.' },
        { id: 'doubles', label: 'Doubles', desc: 'Précision pour finir sur un double.' },
        { id: 'rhythm', label: 'Rythme', desc: 'Largeur de la fenêtre de timing.' },
        { id: 'nerve', label: 'Sang-froid', desc: 'Résistance à la pression (finish, match dart).' },
        { id: 'stamina', label: 'Endurance', desc: 'Tient la distance dans les longs matchs, récupère plus vite.' }
    ];
    /* Note globale (§7.1) */
    const SKILL_WEIGHTS = { scoring: 0.30, doubles: 0.30, nerve: 0.15, rhythm: 0.15, stamina: 0.10 };

    /* ---------- XP (§7.1) ---------- */
    const XP = {
        /* coût du passage de v à v+1 */
        costFor(v) { return Math.max(10, 20 + 2 * (v - 30)); },
        max: 99,
        scoring: { visit60: 1, ton: 3, ton40: 5, s180: 10 },
        doubles: { hit: 4, thrown: 1, pressureMul: 2 },
        rhythm: { perfect: 1, good: 0.5 },
        nerve: { matchDart: 10, decider: 6, brk: 5, brkCap: 4 },
        stamina: { legBeyond6: 2, secondHalf: 5 },
        /* Facteur global sur l'XP de match (§7.1 brut ≈ +35 pts/saison ; cible §15 : +12 à +20) */
        matchScale: 0.4,
        /* entraînement : XP fixe dans la compétence choisie, une fois par semaine */
        training: 40
    };

    /* ---------- Compétences → niveau théorique (cibles du contrat d'équilibrage) ----------
       base 40 → ~52 de moyenne ; 60 → ~71 ; 75 → ~85 ; 90 → ~100. */
    const THEORY = {
        avgWeights: { scoring: 0.6, rhythm: 0.2, doubles: 0.1, stamina: 0.1 },
        avgAt40: 52, avgPerPoint: 0.96,
        /* % de checkout : naturel(moyenne) + écart Doubles/base + Sang-froid */
        coDoublesMul: 0.45, coNerveMul: 0.05
    };

    /* ---------- Niveau prouvé (§6.3) ---------- */
    const PROVEN = {
        realWeight: 0.6,        // 0.6 × réel + 0.4 × théorique (pondéré par la quantité d'historique)
        historyFull: 4,         // nombre de matchs réels pour atteindre le plein poids du réel
        keep: 10,               // 10 derniers matchs joués / temps forts
        decay: 0.88,            // pondération des plus anciens
        formAvg: 4,             // Forme : ±4 pts de moyenne
        confCo: 3               // Confiance : ±3 % de checkout
    };

    /* ---------- Forme / Confiance (§7.3) ---------- */
    const GAUGES = {
        form: {
            start: 80,
            perLegPlayed: 0.45,      // un match coûte ~0,45 pt par leg joué
            travel: { local: 1, region: 2, country: 3, europe: 5 },
            rest: 22,                // « Se reposer »
            train: -5,               // « S'entraîner »
            weeklyRecovery: 7,       // récupération naturelle chaque semaine (+ Endurance)
            staminaRecovery: 0.06    // + Endurance × 0.06
        },
        confidence: {
            start: 50,
            win: 4, winUpset: 3,     // + bonus si l'adversaire est nettement meilleur
            loss: -4, closeLoss: -2, // défaite serrée : un peu plus douloureux
            title: 10, final: 3,
            weeklyDrift: 2           // retour lent vers 50
        }
    };

    /* ---------- Formats ---------- */
    const ROUND_NAMES = {
        64: ['1er tour', '2e tour', '8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale'],
        32: ['16es de finale', '8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale']
    };

    /* ---------- Gabarits d'événements ----------
       kind : 'league' (matchs en série, pas d'élimination) | 'knockout'
       prize : gains selon le tour où l'on est éliminé (index = tour perdu), dernier = vainqueur
       legs : legsToWin par tour (premier à N)
       entry : règles d'entrée (lues par le moteur) */
    const EVENTS = {
        bar_league: {
            id: 'bar_league', name: 'Ligue du jeudi', tier: 'bar', kind: 'league', city: 'Au Zinc', country: null,
            field: 8, rounds: ['1er match', '2e match'], legs: [2, 2],
            winPrize: 20, fee: 0, travel: 0, travelKind: 'local', tv: false, oom: false
        },
        league_night: {
            id: 'league_night', name: 'Soirée de ligue', tier: 'bar', kind: 'league', city: 'Au Zinc', country: null,
            field: 8, rounds: ['1er match', '2e match'], legs: [2, 2],
            winPrize: 30, showPrize: 15, fee: 0, travel: 0, travelKind: 'local', tv: false, oom: false
        },
        regional_open: {
            id: 'regional_open', name: 'Open régional', tier: 'regional', kind: 'knockout',
            field: 32, legs: [3, 3, 4, 4, 5],
            prize: [0, 40, 90, 160, 260, 500], fee: 10, travel: 25, travelKind: 'region', tv: false, oom: false
        },
        regional_major: {
            id: 'regional_major', name: 'Grand Open', tier: 'regional', kind: 'knockout',
            field: 32, legs: [3, 4, 4, 5, 5],
            prize: [0, 60, 130, 250, 400, 800], fee: 20, travel: 40, travelKind: 'region', tv: false, oom: false
        },
        school_day: {
            id: 'school_day', name: 'École Atlas', tier: 'school', kind: 'knockout',
            field: 64, legs: [4, 4, 5, 5, 6, 6],
            prize: [0, 0, 0, 0, 0, 0, 0],
            points: [0, 1, 2, 3, 4, 5, 6],     // points de l'École selon le tour atteint
            fee: 0, travel: 0, travelKind: 'country', tv: false, oom: false,
            schoolFee: 450, schoolTravel: 80  // payés une fois, au 1er jour
        },
        challenge: {
            id: 'challenge', name: 'Atlas Challenge', tier: 'challenge', kind: 'knockout',
            field: 64, legs: [5, 5, 5, 5, 5, 6],
            prize: [100, 150, 300, 500, 800, 1500, 2500], fee: 0, travel: 60, travelKind: 'country', tv: false, oom: false,
            challenge: true
        },
        serie: {
            id: 'serie', name: 'Série Atlas', tier: 'serie', kind: 'knockout',
            field: 64, legs: [6, 6, 6, 6, 7, 8],
            prize: [250, 500, 1000, 2000, 3500, 6000, 12000], fee: 0, travel: 150, travelKind: 'country', tv: false, oom: true,
            series: true
        },
        europa: {
            id: 'europa', name: 'Atlas Europa', tier: 'europa', kind: 'knockout',
            field: 48, seedsBye: 16, directEntries: 32, qualifierLegs: 6,
            legs: [6, 6, 6, 6, 7, 8],
            prize: [1000, 2000, 3000, 5000, 8000, 12000, 25000], fee: 0, travel: 400, travelKind: 'europe', tv: true, oom: true
        },
        world: {
            id: 'world', name: 'Championnat du Monde Atlas', tier: 'world', kind: 'knockout', city: 'Londres', venue: 'Arène Thamesbank',
            field: 64, oomSpots: 56, challengeSpots: 8,
            legs: [5, 6, 6, 7, 8, 9],
            prize: [7500, 15000, 25000, 50000, 100000, 200000, 500000], fee: 0, travel: 250, travelKind: 'europe', tv: true, oom: true
        }
    };

    /* Villes / salles des éditions (fictives pour les salles). */
    const VENUES = {
        regional: [
            { city: 'Lens', venue: 'Salle des fêtes Jean-Bart', name: 'Open de l’Artois' },
            { city: 'Arras', venue: 'Halle aux grains', name: 'Open des Beffrois' },
            { city: 'Béthune', venue: 'Foyer municipal', name: 'Open du Bassin' },
            { city: 'Douai', venue: 'Salle Gayant', name: 'Open de la Scarpe' }
        ],
        regionalMajor: { city: 'Lille', venue: 'Palais des Congrès du Nord', name: 'Grand Open du Nord' },
        school: { city: 'Wigan', venue: 'Hall Riverside', name: 'École Atlas' },
        challenge: ['Milton Keynes', 'Hildesheim', 'Barnsley', 'Wieze', 'Leicester', 'Coventry', 'Venlo', 'Crewe', 'Halle', 'Doncaster'],
        serie: ['Leicester', 'Barnsley', 'Hildesheim', 'Wigan', 'Milton Keynes', 'Coventry', 'Crawley', 'Bolton', 'Reading', 'Derby'],
        europa: [
            { city: 'Rotterdam', name: 'Atlas Europa de Rotterdam', country: 'NL' },
            { city: 'Vienne', name: 'Atlas Europa de Vienne', country: 'AT' }
        ],
        /* Pays des villes (codes de DP.CareerContent.countries) */
        cityCountry: {
            'Lens': 'FR', 'Arras': 'FR', 'Béthune': 'FR', 'Douai': 'FR', 'Lille': 'FR',
            'Wigan': 'ENG', 'Leicester': 'ENG', 'Barnsley': 'ENG', 'Milton Keynes': 'ENG', 'Coventry': 'ENG',
            'Crawley': 'ENG', 'Bolton': 'ENG', 'Reading': 'ENG', 'Derby': 'ENG', 'Crewe': 'ENG', 'Doncaster': 'ENG', 'Londres': 'ENG',
            'Hildesheim': 'DE', 'Halle': 'DE', 'Wieze': 'BE', 'Venlo': 'NL', 'Rotterdam': 'NL', 'Vienne': 'AT'
        }
    };

    /* ---------- Calendriers ----------
       Chaque semaine : { key, tpl, title, ...} ; key stable d'une saison à l'autre (OoM glissant). */
    function serieWeek(n) { return { key: 'serie_' + String(n).padStart(2, '0'), tpl: 'serie', idx: n }; }
    function challengeWeek(n) { return { key: 'challenge_' + String(n).padStart(2, '0'), tpl: 'challenge', idx: n }; }
    const CALENDARS = {
        prologue: [
            { key: 'bar_league', tpl: 'bar_league', idx: 1 }
        ],
        act1: [
            { key: 'league_1', tpl: 'league_night', idx: 1 },
            { key: 'open_1', tpl: 'regional_open', idx: 0 },
            { key: 'league_2', tpl: 'league_night', idx: 2 },
            { key: 'open_2', tpl: 'regional_open', idx: 1 },
            { key: 'free', tpl: null },
            { key: 'open_3', tpl: 'regional_open', idx: 2 },
            { key: 'league_3', tpl: 'league_night', idx: 3 },
            { key: 'open_major', tpl: 'regional_major', idx: 0 }
        ],
        school: [
            { key: 'school_1', tpl: 'school_day', idx: 1 },
            { key: 'school_2', tpl: 'school_day', idx: 2 },
            { key: 'school_3', tpl: 'school_day', idx: 3 },
            { key: 'school_4', tpl: 'school_day', idx: 4 }
        ],
        pro: [
            serieWeek(1), serieWeek(2), { key: 'free', tpl: null }, serieWeek(3),
            { key: 'europa_1', tpl: 'europa', idx: 0 }, serieWeek(4), serieWeek(5), { key: 'free', tpl: null },
            serieWeek(6), { key: 'europa_2', tpl: 'europa', idx: 1 }, serieWeek(7), serieWeek(8),
            { key: 'free', tpl: null }, serieWeek(9), serieWeek(10), { key: 'world', tpl: 'world', idx: 0 }
        ],
        challenge: [
            challengeWeek(1), challengeWeek(2), challengeWeek(3), { key: 'free', tpl: null },
            challengeWeek(4), challengeWeek(5), challengeWeek(6), { key: 'free', tpl: null },
            challengeWeek(7), challengeWeek(8), challengeWeek(9), challengeWeek(10)
        ]
    };

    /* ---------- Économie / statut ---------- */
    const ECONOMY = {
        schoolFee: 450,
        schoolTravel: 80,
        loanOnce: true,            // la patronne du bar peut avancer les frais de l'École une fois
        allowDebtTiers: ['pro', 'challenge'],   // voyages à crédit autorisés pour ces statuts
        debtRepayShare: 0.5        // part des gains qui rembourse une avance
    };
    const STATUS = {
        cardSeasons: 2,            // carte valable 2 saisons
        keepCardRank: 64,          // top 64 OoM à l'expiration
        schoolDayCards: 1,         // 1 carte par journée
        schoolRankCards: 8,        // + 8 premiers du classement à points (hors vainqueurs)
        challengeCards: 2,         // top 2 OoM Challenge
        proPoolTarget: 84,         // nombre visé de titulaires de carte dans le monde
        schoolExPros: 8,           // inscrits à l'École : ex-pros (au plus)
        schoolChallengers: 5      // + joueurs du Challenge (tirés au hasard), le reste = meilleurs amateurs
    };

    /* ---------- Monde ---------- */
    const WORLD = {
        /* Fourchettes de niveau (doc §15) */
        levels: {
            bar: [36, 54], regional: [46, 64], school: [56, 80],
            challenge: [62, 82], pro: [64, 92], top16: [94, 104]
        },
        counts: { pro: 84, challenge: 76, amateur: 64, bar: 9 },
        /* Amorce : prize money fictif pour les 2 saisons précédentes */
        seedSeasons: 2,
        progression: { youngAge: 26, youngGain: [1, 4], oldAge: 37, oldLoss: [0, 3], noise: 1.5, karimGain: [3, 7] }
    };

    /* Styles du joueur → styles DP.AI (choix de cibles et sensibilité à la pression). */
    const PLAYER_AI_STYLE = { scorer: 'scoreur', finisher: 'finisseur', metronome: 'régulier', iceman: 'régulier' };

    /* ---------- Simulation rapide (événements sans le joueur) ----------
       Probabilité de gagner un leg selon l'écart de moyenne, calibrée sur DP.AI.simulateMatch. */
    const FAST_SIM = { legScale: 13, formSd: 3.2 };

    /* ---------- Actes / chapitres ---------- */
    const CHAPTERS = {
        prologue: { act: 0, title: 'Prologue — Jeudi soir',
            text: 'Une cible, une ardoise, des pintes. Ce soir, la Ligue du jeudi décide qui garde sa place dans l’équipe du Zinc.' },
        act1: { act: 1, title: 'Acte 1 — La Route',
            text: 'Huit semaines d’opens régionaux et de soirées de ligue. Au bout : l’École Atlas. L’inscription coûte 450 €.' },
        school: { act: 2, title: 'Acte 2 — L’École',
            text: 'Quatre journées à élimination directe. Une carte pro au vainqueur de chaque journée, et aux huit meilleurs du classement.' },
        pro: { act: 3, title: 'Acte 3 — La Carte',
            text: 'Te voilà sur le circuit. Série Atlas, Atlas Europa, Mondial. Pour garder ta carte : top 64 de l’Ordre du Mérite.' },
        challenge: { act: 2, title: 'Le circuit Challenge',
            text: 'Pas de carte cette fois. Dix tournois Challenge : les deux premiers du classement décrochent une carte.' },
        scene: { act: 4, title: 'Acte 4 — La Scène',
            text: 'Ta carte est renouvelée. Les caméras commencent à te connaître. Maintenant, il faut gagner.' }
    };

    DP.CareerData = {
        VERSION: 1,
        SAVE_KEY: 'dp2.career.slot1',
        skills: SKILLS,
        skillWeights: SKILL_WEIGHTS,
        xp: XP,
        theory: THEORY,
        proven: PROVEN,
        gauges: GAUGES,
        roundNames: ROUND_NAMES,
        events: EVENTS,
        venues: VENUES,
        calendars: CALENDARS,
        economy: ECONOMY,
        status: STATUS,
        world: WORLD,
        playerAiStyle: PLAYER_AI_STYLE,
        fastSim: FAST_SIM,
        chapters: CHAPTERS
    };
})(window.DP);
