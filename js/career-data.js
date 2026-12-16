/* ==========================================================================
   DONNÉES DU MODE CARRIÈRE PRO ("PRO DARTS TOUR")
   Nationalités, Archétypes, Top 64 Mondial, Tournois 24 Semaines,
   Entraînements, Sponsors, Staff, Pro-Shop & Événements Narratifs
   ========================================================================== */

const CAREER_COUNTRIES = [
    { code: 'FR', name: 'France',         flag: '🇫🇷', region: 'EU_WEST',       homeCity: 'Paris' },
    { code: 'BE', name: 'Belgique',       flag: '🇧🇪', region: 'EU_WEST',       homeCity: 'Anvers' },
    { code: 'NL', name: 'Pays-Bas',       flag: '🇳🇱', region: 'EU_WEST',       homeCity: 'Rotterdam' },
    { code: 'DE', name: 'Allemagne',      flag: '🇩🇪', region: 'EU_WEST',       homeCity: 'Munich' },
    { code: 'ES', name: 'Espagne',        flag: '🇪🇸', region: 'EU_WEST',       homeCity: 'Madrid' },
    { code: 'IT', name: 'Italie',         flag: '🇮🇹', region: 'EU_WEST',       homeCity: 'Milan' },
    { code: 'ENG', name: 'Angleterre',    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', region: 'UK_IE',         homeCity: 'Londres' },
    { code: 'SCO', name: 'Écosse',        flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', region: 'UK_IE',         homeCity: 'Glasgow' },
    { code: 'WAL', name: 'Pays de Galles',flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', region: 'UK_IE',         homeCity: 'Cardiff' },
    { code: 'IE', name: 'Irlande',        flag: '🇮🇪', region: 'UK_IE',         homeCity: 'Dublin' },
    { code: 'PL', name: 'Pologne',        flag: '🇵🇱', region: 'EU_NORTH_EAST', homeCity: 'Varsovie' },
    { code: 'SE', name: 'Suède',          flag: '🇸🇪', region: 'EU_NORTH_EAST', homeCity: 'Stockholm' },
    { code: 'US', name: 'États-Unis',     flag: '🇺🇸', region: 'AMERICAS',      homeCity: 'Las Vegas' },
    { code: 'CA', name: 'Canada',         flag: '🇨🇦', region: 'AMERICAS',      homeCity: 'Toronto' },
    { code: 'BR', name: 'Brésil',         flag: '🇧🇷', region: 'AMERICAS',      homeCity: 'São Paulo' },
    { code: 'AU', name: 'Australie',      flag: '🇦🇺', region: 'APAC',          homeCity: 'Melbourne' },
    { code: 'JP', name: 'Japon',          flag: '🇯🇵', region: 'APAC',          homeCity: 'Tokyo' },
    { code: 'ZA', name: 'Afrique du Sud', flag: '🇿🇦', region: 'APAC',          homeCity: 'Le Cap' }
];

const CAREER_REGION_LABELS = {
    EU_WEST: 'Europe de l\'Ouest',
    UK_IE: 'Royaume-Uni & Irlande',
    EU_NORTH_EAST: 'Europe Nord & Est',
    AMERICAS: 'Amériques',
    APAC: 'Asie-Pacifique & Afrique'
};

const CAREER_ARCHETYPES = [
    {
        id: 'surgeon',
        name: 'Le Chirurgien',
        icon: '🎯',
        badge: 'PRÉCISION',
        color: 'amber',
        tagline: 'Un geste millimétré qui resserre chaque groupement.',
        baseAttributes: { stability: 41, mental: 36, velocity: 36, clutch: 39, resistance: 34 },
        talentName: 'Poignet Verrouillé',
        talentDesc: '-7% de tremblement et de dispersion sur tous les lancers.',
        perk: { stabilityMult: 0.93 }
    },
    {
        id: 'iceman',
        name: 'Iceman',
        icon: '❄️',
        badge: 'CLUTCH',
        color: 'cyan',
        tagline: 'Imperturbable sous pression quand le checkout approche.',
        baseAttributes: { stability: 36, mental: 41, velocity: 35, clutch: 41, resistance: 34 },
        talentName: "Nerfs d'Acier",
        talentDesc: 'Zone verte élargie et sang-froid accru en checkout.',
        perk: { clutchBonus: 0.08, focusWindowBonus: 0.8 }
    },
    {
        id: 'metronome',
        name: 'Le Métronome',
        icon: '⚡',
        badge: 'CADENCE',
        color: 'emerald',
        tagline: 'Un rythme fluide et inusable même en tournoi long.',
        baseAttributes: { stability: 37, mental: 36, velocity: 42, clutch: 36, resistance: 37 },
        talentName: 'Flow Continu',
        talentDesc: 'Jauge Focus 7% plus lente et +6 Énergie après chaque victoire.',
        perk: { focusSlowBonus: 0.93, winEnergyBonus: 6 }
    },
    {
        id: 'showman',
        name: 'Showman de Pub',
        icon: '🔥',
        badge: 'CHARISME',
        color: 'rose',
        tagline: 'Adoré du public, aimant à sponsors et roi des fins de soirée.',
        baseAttributes: { stability: 35, mental: 37, velocity: 36, clutch: 35, resistance: 43 },
        talentName: 'Chouchou du Public',
        talentDesc: '+35% de Fans gagnés et +20% sur les primes de sponsors.',
        perk: { fansMult: 1.35, sponsorBonusMult: 1.20 }
    }
];

const CAREER_ORIGINS = [
    {
        id: 'pub_kid',
        name: 'Enfant du Pub',
        badge: 'POPULAIRE',
        tagline: 'Élevé devant la cible du bar familial.',
        bonusText: '+2 Finition · +40 Fans · Hype 20',
        startCash: 100,
        startFans: 40,
        startHype: 20,
        startHealth: 96,
        attrMods: { clutch: 2 },
        perk: { fansMult: 1.12 }
    },
    {
        id: 'academy',
        name: "Prodige d'Académie",
        badge: 'TECHNIQUE',
        tagline: 'Repéré très jeune en club fédéral.',
        bonusText: '+2 Stabilité · +2 Mental · +15% XP',
        startCash: 110,
        startFans: 15,
        startHype: 12,
        startHealth: 100,
        attrMods: { stability: 2, mental: 2 },
        perk: { xpMult: 1.15 }
    },
    {
        id: 'worker',
        name: 'Autodidacte',
        badge: 'MENTAL',
        tagline: 'Entraînement chaque soir après le travail.',
        bonusText: '+3 Résistance · +10 Confiance · -10% fatigue',
        startCash: 90,
        startFans: 10,
        startHype: 8,
        startHealth: 100,
        startMorale: 85,
        attrMods: { resistance: 3 },
        perk: { energyCostMult: 0.90 }
    },
    {
        id: 'outsider',
        name: 'Pari de Rue',
        badge: 'AUDACIEUX',
        tagline: 'Roi des défis sous pression et des paris fous.',
        bonusText: '+180 € · +3 Finition · +20% Offres Éclair',
        startCash: 180,
        startFans: 25,
        startHype: 24,
        startHealth: 92,
        attrMods: { clutch: 3 },
        perk: { offerCashMult: 1.20 }
    }
];

const CAREER_AGENTS = [
    {
        id: 'childhood',
        name: "Ami d'enfance",
        badge: 'LOYAL',
        tagline: 'Protège ton équilibre et ton moral en tournée.',
        bonusText: '+4 Confiance/sem. · -20% chute après défaite',
        perk: { weeklyMorale: 4, lossMoraleMult: 0.80 }
    },
    {
        id: 'shark',
        name: 'Requin du Circuit',
        badge: 'BUSINESS',
        tagline: 'Déniche de gros cachets et fait monter le buzz.',
        bonusText: '+30% Cash Offres Éclair · +20% Hype',
        perk: { offerCashMult: 1.30, hypeMult: 1.20 }
    },
    {
        id: 'mentor',
        name: 'Ancien Pro',
        badge: 'MENTOR',
        tagline: 'Ancien quart-de-finaliste qui guide ta progression.',
        bonusText: '+18% XP · +1 pt attribut · Protège la santé',
        perk: { xpMult: 1.18, startSkillPoints: 1, injuryResist: 0.45 }
    }
];

const CAREER_KEY_MOMENT_SCORES = [76, 82, 88, 96, 100, 104, 110, 116, 121, 126, 132, 138, 141, 148, 156, 160, 164, 170];

const CAREER_AVATARS = [
    { id: 'fa-crosshairs', label: 'Mire' },
    { id: 'fa-crown',      label: 'Couronne' },
    { id: 'fa-bolt',       label: 'Éclair' },
    { id: 'fa-fire',       label: 'Flamme' },
    { id: 'fa-skull',      label: 'Skull' },
    { id: 'fa-dragon',     label: 'Dragon' },
    { id: 'fa-star',       label: 'Étoile' },
    { id: 'fa-shield-halved', label: 'Bouclier' }
];

const CAREER_ACCENTS = [
    { id: 'amber',   name: 'Ambre Or',    hex: '#f59e0b', gradient: 'from-amber-500 to-orange-600' },
    { id: 'emerald', name: 'Émeraude',    hex: '#10b981', gradient: 'from-emerald-500 to-teal-600' },
    { id: 'cyan',    name: 'Cyber Cyan',  hex: '#06b6d4', gradient: 'from-cyan-500 to-blue-600' },
    { id: 'rose',    name: 'Rubis',       hex: '#f43f5e', gradient: 'from-rose-500 to-red-600' },
    { id: 'violet',  name: 'Royal',       hex: '#8b5cf6', gradient: 'from-violet-500 to-purple-600' },
    { id: 'yellow',  name: 'Légende',     hex: '#eab308', gradient: 'from-yellow-400 to-amber-600' }
];

const CAREER_RANDOM_NICKNAMES = [
    'The Sniper', 'Le Métronome', 'Iceman', 'The Viper', 'Bulletproof',
    'King of 180', 'El Matador', 'Nightmare', 'The Machine', 'Double Trouble',
    'The Phoenix', 'Golden Arm', 'Thunderbolt', 'Silent Killer', 'The Maestro',
    'Voltage', 'The Cobra', 'Checkmate', 'Neon Ace', 'The Shark'
];

const CAREER_ATTRIBUTES_META = {
    stability: {
        key: 'stability',
        name: 'STABILITÉ',
        subtitle: "Poignet d'Acier",
        icon: 'fa-hand-fist',
        color: 'amber',
        desc: 'Réduit le tremblement du réticule et la dispersion aléatoire à chaque lancer.'
    },
    mental: {
        key: 'mental',
        name: 'MENTAL',
        subtitle: 'Sang-Froid',
        icon: 'fa-brain',
        color: 'emerald',
        desc: 'Agrandit la zone verte de la jauge Focus et limite la pression sous 100 pts.'
    },
    velocity: {
        key: 'velocity',
        name: 'CADENCE',
        subtitle: 'Contrôle Focus',
        icon: 'fa-gauge-high',
        color: 'cyan',
        desc: 'Ralentit et fluidifie la montée de la jauge Focus pour viser le vert facilement.'
    },
    clutch: {
        key: 'clutch',
        name: 'FINITION',
        subtitle: 'Tueur de Doubles',
        icon: 'fa-bullseye',
        color: 'rose',
        desc: 'Précision accrue et fenêtre Focus élargie en situation de Checkout (<= 170 et Doubles).'
    },
    resistance: {
        key: 'resistance',
        name: 'RÉSISTANCE',
        subtitle: 'Endurance & Pub',
        icon: 'fa-bolt',
        color: 'fuchsia',
        desc: 'Réduit la fatigue en tournoi (-coût énergie) et atténue le tangage en Drunk Mode.'
    }
};

const CAREER_RANKING_SIZE = 500;

const REPUTATION_RANKS = [
    { minRank: 351, maxRank: 500, title: 'Amateur de Pub',               badge: '🍺' },
    { minRank: 201, maxRank: 350, title: 'Compétiteur Régional',         badge: '🍻' },
    { minRank: 129, maxRank: 200, title: 'Espoir Challenge Tour',        badge: '🎯' },
    { minRank: 97,  maxRank: 128, title: 'Pro Challenge Tour (Card)',    badge: '💼' },
    { minRank: 65,  maxRank: 96,  title: 'Membre Pro Tour',              badge: '🏅' },
    { minRank: 33,  maxRank: 64,  title: 'Qualifié Ally Pally',          badge: '🌟' },
    { minRank: 17,  maxRank: 32,  title: 'Star Internationale',          badge: '⚡' },
    { minRank: 9,   maxRank: 16,  title: 'Élite Mondiale',               badge: '🔥' },
    { minRank: 2,   maxRank: 8,   title: 'Top 8 Mondial',                badge: '💎' },
    { minRank: 1,   maxRank: 1,   title: 'Numéro 1 Mondial',             badge: '👑' }
];

const CAREER_STAR_TIERS = [
    {
        stars: 1, title: 'Amateur de Pub', badge: '🍺', color: 'text-slate-300',
        trainCap: 56, cashMult: 1.0, fansMult: 1.0,
        req: null,
        promoReward: null,
        desc: 'Début du grind dans les pubs de quartier. Travaillez vos bases et décrochez vos premières victoires.'
    },
    {
        stars: 2, title: 'Espoir Challenge Tour', badge: '🎯', color: 'text-emerald-300',
        trainCap: 68, cashMult: 1.10, fansMult: 1.08,
        req: { ovr: 50, maxRank: 300, wins: 3, titles: 0, majorTitle: false },
        promoReward: { cash: 350, fans: 120, skillPoints: 2 },
        desc: '+10% Cash tournois • Plafond entraînement 68/99.'
    },
    {
        stars: 3, title: 'Titulaire Pro Tour', badge: '🏅', color: 'text-cyan-300',
        trainCap: 79, cashMult: 1.18, fansMult: 1.15,
        req: { ovr: 65, maxRank: 128, wins: 8, titles: 1, majorTitle: false },
        promoReward: { cash: 900, fans: 300, skillPoints: 2 },
        desc: '+18% Cash & +15% Fans • Plafond entraînement 79/99.'
    },
    {
        stars: 4, title: 'Superstar des Majeurs', badge: '🔥', color: 'text-amber-300',
        trainCap: 88, cashMult: 1.28, fansMult: 1.25,
        req: { ovr: 78, maxRank: 48, wins: 18, titles: 3, majorTitle: false },
        promoReward: { cash: 2500, fans: 700, skillPoints: 3 },
        desc: '+28% Cash & +25% Fans • Plafond entraînement 88/99.'
    },
    {
        stars: 5, title: 'Légende Mondiale', badge: '👑', color: 'text-yellow-300',
        trainCap: 95, cashMult: 1.40, fansMult: 1.40,
        req: { ovr: 88, maxRank: 10, wins: 30, titles: 5, majorTitle: true },
        promoReward: { cash: 8000, fans: 2000, skillPoints: 4 },
        desc: '+40% Cash & +40% Fans • Statut Légende & plafond 95/99.'
    }
];

/* 199 Pros IA répartis sur les 18 nationalités (le joueur commence #200) */
const CAREER_PRO_ROSTER_SEED = [
    // Top 8 (OVR 87-95)
    { id: 'ai_1',  firstName: 'Luke',      lastName: 'Vance',       nickname: 'The Nuke',       countryCode: 'ENG', baseOvr: 95, style: 'aggressive', initialPoints: 48500 },
    { id: 'ai_2',  firstName: 'Michael',   lastName: 'Van Berg',    nickname: 'Mighty Mike',    countryCode: 'NL',  baseOvr: 94, style: 'scorer',     initialPoints: 45200 },
    { id: 'ai_3',  firstName: 'Luke',      lastName: 'Humfrey',     nickname: 'Cool Hand',      countryCode: 'ENG', baseOvr: 92, style: 'balanced',   initialPoints: 42100 },
    { id: 'ai_4',  firstName: 'Gerwyn',    lastName: 'Pricey',      nickname: 'The Glacier',    countryCode: 'WAL', baseOvr: 91, style: 'aggressive', initialPoints: 38900 },
    { id: 'ai_5',  firstName: 'Peter',     lastName: 'Wrighton',    nickname: 'Neon Snake',     countryCode: 'SCO', baseOvr: 90, style: 'finisher',   initialPoints: 35600 },
    { id: 'ai_6',  firstName: 'Rob',       lastName: 'Crossley',    nickname: 'Voltage',        countryCode: 'ENG', baseOvr: 89, style: 'finisher',   initialPoints: 33200 },
    { id: 'ai_7',  firstName: 'Jonny',     lastName: 'Claydon',     nickname: 'The Ferret',     countryCode: 'WAL', baseOvr: 88, style: 'balanced',   initialPoints: 30400 },
    { id: 'ai_8',  firstName: 'Dave',      lastName: 'Chisney',     nickname: 'Chizzy',         countryCode: 'ENG', baseOvr: 87, style: 'scorer',     initialPoints: 28100 },

    // Rangs 9-24 (OVR 76-86)
    { id: 'ai_9',  firstName: 'Dimitri',   lastName: 'Van Bergh',   nickname: 'DreamMaker',     countryCode: 'BE',  baseOvr: 86, style: 'scorer',     initialPoints: 26300 },
    { id: 'ai_10', firstName: 'Gary',      lastName: 'Anders',      nickname: 'Flying Scotsman',countryCode: 'SCO', baseOvr: 85, style: 'scorer',     initialPoints: 24800 },
    { id: 'ai_11', firstName: 'Damon',     lastName: 'Hetao',       nickname: 'The Heat',       countryCode: 'AU',  baseOvr: 85, style: 'balanced',   initialPoints: 23400 },
    { id: 'ai_12', firstName: 'Danny',     lastName: 'Noppertje',   nickname: 'The Freeze',     countryCode: 'NL',  baseOvr: 84, style: 'finisher',   initialPoints: 21900 },
    { id: 'ai_13', firstName: 'Gabriel',   lastName: 'Clemens',     nickname: 'German Giant',   countryCode: 'DE',  baseOvr: 83, style: 'scorer',     initialPoints: 20500 },
    { id: 'ai_14', firstName: 'Krzysztof', lastName: 'Rataj',       nickname: 'Polish Eagle',   countryCode: 'PL',  baseOvr: 83, style: 'finisher',   initialPoints: 19200 },
    { id: 'ai_15', firstName: 'Josh',      lastName: 'Rockson',     nickname: 'Rocky',          countryCode: 'ENG', baseOvr: 82, style: 'aggressive', initialPoints: 18100 },
    { id: 'ai_16', firstName: 'Dirk',      lastName: 'Van Duijven', nickname: 'Aubergenius',    countryCode: 'NL',  baseOvr: 82, style: 'scorer',     initialPoints: 17000 },
    { id: 'ai_17', firstName: 'Martin',    lastName: 'Schindler',   nickname: 'The Wall',       countryCode: 'DE',  baseOvr: 81, style: 'balanced',   initialPoints: 15900 },
    { id: 'ai_18', firstName: 'Thibault',  lastName: 'Laurent',     nickname: 'Le Tricolore',   countryCode: 'FR',  baseOvr: 80, style: 'balanced',   initialPoints: 14900 },
    { id: 'ai_19', firstName: 'Daryl',     lastName: 'Gurney',      nickname: 'SuperChin',      countryCode: 'IE',  baseOvr: 80, style: 'aggressive', initialPoints: 14000 },
    { id: 'ai_20', firstName: 'Mike',      lastName: 'De Decker',   nickname: 'The Real Deal',  countryCode: 'BE',  baseOvr: 79, style: 'scorer',     initialPoints: 13200 },
    { id: 'ai_21', firstName: 'Simon',     lastName: 'Whitlock',    nickname: 'The Wizard',     countryCode: 'AU',  baseOvr: 78, style: 'finisher',   initialPoints: 12500 },
    { id: 'ai_22', firstName: 'William',   lastName: "O'Connor",    nickname: 'The Magpie',     countryCode: 'IE',  baseOvr: 78, style: 'balanced',   initialPoints: 11800 },
    { id: 'ai_23', firstName: 'Jose',      lastName: 'De Sousa',    nickname: 'Special One',    countryCode: 'ES',  baseOvr: 77, style: 'scorer',     initialPoints: 11200 },
    { id: 'ai_24', firstName: 'Alan',      lastName: 'Soutar',      nickname: 'Soots',          countryCode: 'SCO', baseOvr: 76, style: 'finisher',   initialPoints: 10600 },

    // Rangs 25-48 (OVR 63-75)
    { id: 'ai_25', firstName: 'Seigo',     lastName: 'Asada',       nickname: 'The Ninja',      countryCode: 'JP',  baseOvr: 75, style: 'finisher',   initialPoints: 9900 },
    { id: 'ai_26', firstName: 'Matt',      lastName: 'Campbell',    nickname: 'Ginja Ninja',    countryCode: 'CA',  baseOvr: 75, style: 'balanced',   initialPoints: 9300 },
    { id: 'ai_27', firstName: 'Danny',     lastName: 'Baggish',     nickname: 'Gambler',        countryCode: 'US',  baseOvr: 74, style: 'aggressive', initialPoints: 8700 },
    { id: 'ai_28', firstName: 'Jeffrey',   lastName: 'De Zwaan',    nickname: 'Black Cobra',    countryCode: 'NL',  baseOvr: 74, style: 'scorer',     initialPoints: 8200 },
    { id: 'ai_29', firstName: 'Boris',     lastName: 'Moreau',      nickname: 'Le Métronome',   countryCode: 'FR',  baseOvr: 73, style: 'finisher',   initialPoints: 7700 },
    { id: 'ai_30', firstName: 'Ricky',     lastName: 'Evans',       nickname: 'Rapid',          countryCode: 'ENG', baseOvr: 73, style: 'aggressive', initialPoints: 7200 },
    { id: 'ai_31', firstName: 'Ricardo',   lastName: 'Pietreczko',  nickname: 'Pikachu',        countryCode: 'DE',  baseOvr: 72, style: 'finisher',   initialPoints: 6700 },
    { id: 'ai_32', firstName: 'Jeff',      lastName: 'Smith',       nickname: 'The Silencer',   countryCode: 'CA',  baseOvr: 72, style: 'balanced',   initialPoints: 6250 },
    { id: 'ai_33', firstName: 'Cristo',    lastName: 'Reyes',       nickname: 'El Spartan',     countryCode: 'ES',  baseOvr: 71, style: 'scorer',     initialPoints: 5800 },
    { id: 'ai_34', firstName: 'Devon',     lastName: 'Petersen',    nickname: 'African Warrior',countryCode: 'ZA',  baseOvr: 71, style: 'aggressive', initialPoints: 5400 },
    { id: 'ai_35', firstName: 'Oskar',     lastName: 'Lukasiak',    nickname: 'Viking',         countryCode: 'SE',  baseOvr: 70, style: 'balanced',   initialPoints: 5000 },
    { id: 'ai_36', firstName: 'Keane',     lastName: 'Barry',       nickname: 'Dynamite',       countryCode: 'IE',  baseOvr: 70, style: 'scorer',     initialPoints: 4650 },
    { id: 'ai_37', firstName: 'Jules',     lastName: 'Van Dongen',  nickname: 'Dutch Dragon',   countryCode: 'US',  baseOvr: 69, style: 'balanced',   initialPoints: 4300 },
    { id: 'ai_38', firstName: 'Mikuru',    lastName: 'Suzuki',      nickname: 'Miracle',        countryCode: 'JP',  baseOvr: 69, style: 'finisher',   initialPoints: 4000 },
    { id: 'ai_39', firstName: 'Jim',       lastName: 'Williams',    nickname: 'The Quiff',      countryCode: 'WAL', baseOvr: 68, style: 'balanced',   initialPoints: 3750 },
    { id: 'ai_40', firstName: 'Sebastian', lastName: 'Bialecki',    nickname: 'Bolt',           countryCode: 'PL',  baseOvr: 68, style: 'aggressive', initialPoints: 3500 },
    { id: 'ai_41', firstName: 'Diogo',     lastName: 'Portela',     nickname: 'Brazilliant',    countryCode: 'BR',  baseOvr: 67, style: 'balanced',   initialPoints: 3250 },
    { id: 'ai_42', firstName: 'Michele',   lastName: 'Turetta',     nickname: 'Il Cecchino',    countryCode: 'IT',  baseOvr: 67, style: 'finisher',   initialPoints: 3000 },
    { id: 'ai_43', firstName: 'Kim',       lastName: 'Huybrechts',  nickname: 'The Hurricane',  countryCode: 'BE',  baseOvr: 66, style: 'scorer',     initialPoints: 2800 },
    { id: 'ai_44', firstName: 'Fabien',    lastName: 'Garnier',     nickname: 'Le DRH',         countryCode: 'FR',  baseOvr: 66, style: 'balanced',   initialPoints: 2600 },
    { id: 'ai_45', firstName: 'Daniel',    lastName: 'Larsson',     nickname: 'Nordic Arrow',   countryCode: 'SE',  baseOvr: 65, style: 'finisher',   initialPoints: 2450 },
    { id: 'ai_46', firstName: 'Leonard',   lastName: 'Gates',       nickname: 'Soulger',        countryCode: 'US',  baseOvr: 65, style: 'aggressive', initialPoints: 2300 },
    { id: 'ai_47', firstName: 'Cameron',   lastName: 'Menzies',     nickname: 'Cammy',          countryCode: 'SCO', baseOvr: 64, style: 'scorer',     initialPoints: 2150 },
    { id: 'ai_48', firstName: 'Gordon',    lastName: 'Mathers',     nickname: 'GG',             countryCode: 'AU',  baseOvr: 63, style: 'balanced',   initialPoints: 2000 },

    // Rangs 49-63 (OVR 50-62)
    { id: 'ai_49', firstName: 'Toni',      lastName: 'Alcinas',     nickname: 'El Samurai',     countryCode: 'ES',  baseOvr: 62, style: 'finisher',   initialPoints: 1820 },
    { id: 'ai_50', firstName: 'Andrea',    lastName: 'Micheletti',  nickname: 'Gladiatore',     countryCode: 'IT',  baseOvr: 61, style: 'balanced',   initialPoints: 1650 },
    { id: 'ai_51', firstName: 'Radek',     lastName: 'Szaganski',   nickname: 'The Bullet',     countryCode: 'PL',  baseOvr: 60, style: 'scorer',     initialPoints: 1480 },
    { id: 'ai_52', firstName: 'Nick',      lastName: 'Kenny',       nickname: 'The Dragon',     countryCode: 'WAL', baseOvr: 59, style: 'balanced',   initialPoints: 1320 },
    { id: 'ai_53', firstName: 'Ryusei',    lastName: 'Azemoto',     nickname: 'Tokyo Drift',    countryCode: 'JP',  baseOvr: 59, style: 'finisher',   initialPoints: 1180 },
    { id: 'ai_54', firstName: 'Shaun',     lastName: 'Narain',      nickname: 'Maple Leaf',     countryCode: 'CA',  baseOvr: 58, style: 'balanced',   initialPoints: 1050 },
    { id: 'ai_55', firstName: 'Bruno',     lastName: 'Rangel',      nickname: 'Samba Dart',     countryCode: 'BR',  baseOvr: 57, style: 'aggressive', initialPoints: 920 },
    { id: 'ai_56', firstName: 'Johan',     lastName: 'Engstrom',    nickname: 'Ice Arrow',      countryCode: 'SE',  baseOvr: 56, style: 'balanced',   initialPoints: 800 },
    { id: 'ai_57', firstName: 'Carl',      lastName: 'Gabriel',     nickname: 'Cape Storm',     countryCode: 'ZA',  baseOvr: 55, style: 'scorer',     initialPoints: 680 },
    { id: 'ai_58', firstName: 'Brian',     lastName: 'Raman',       nickname: 'The Riddler',    countryCode: 'BE',  baseOvr: 55, style: 'balanced',   initialPoints: 570 },
    { id: 'ai_59', firstName: 'Steve',     lastName: 'Lennon',      nickname: 'Scuba',          countryCode: 'IE',  baseOvr: 54, style: 'finisher',   initialPoints: 460 },
    { id: 'ai_60', firstName: 'Max',       lastName: 'Hopp',        nickname: 'Maximiser',      countryCode: 'DE',  baseOvr: 53, style: 'balanced',   initialPoints: 360 },
    { id: 'ai_61', firstName: 'Jean-Mi',   lastName: 'Bernard',     nickname: 'La Pinte',       countryCode: 'FR',  baseOvr: 52, style: 'aggressive', initialPoints: 260 },
    { id: 'ai_62', firstName: 'Gégé',      lastName: 'Dupont',      nickname: 'Du PMU',         countryCode: 'FR',  baseOvr: 51, style: 'balanced',   initialPoints: 170 },
    { id: 'ai_63', firstName: 'Tommy',     lastName: 'Olsen',       nickname: 'Local Legend',   countryCode: 'ENG', baseOvr: 50, style: 'balanced',   initialPoints: 90 }
];

/* Génération déterministe des 436 pros supplémentaires (ai_64 -> ai_499) pour atteindre un Top 500 complet */
(function seedExtendedTop500Roster() {
    const firstNames = [
        'Lucas', 'Liam', 'Noah', 'Oliver', 'Mateo', 'Hugo', 'Dylan', 'Nathan', 'Kieran', 'Callum',
        'Sander', 'Jeroen', 'Niels', 'Tobias', 'Lukas', 'Felix', 'Marco', 'Lorenzo', 'Tomasz', 'Jakub',
        'Henrik', 'Axel', 'Connor', 'Ryan', 'Rafael', 'Thiago', 'Haruto', 'Ren', 'Pieter', 'Willem',
        'Arthur', 'Baptiste', 'Owen', 'Gareth', 'Sean', 'Declan', 'Viktor', 'Filip', 'Adrian', 'Sergio',
        'Enzo', 'Clément', 'Benoît', 'Théo', 'Jamie', 'Lewis', 'Reece', 'Ben', 'Sven', 'Mikkel',
        'Jan', 'Piotr', 'Marek', 'Kenji', 'Yuki', 'Sam'
    ];
    const lastNames = [
        'Walker', 'Bennett', 'Hughes', 'Morgan', 'Foster', 'Vermeer', 'Bakker', 'Janssen', 'Koster', 'Peeters',
        'Maes', 'Becker', 'Weber', 'Hoffman', 'Richter', 'Morel', 'Lefevre', 'Girard', 'Mercier', 'Navarro',
        'Romero', 'Conti', 'Ricci', 'Kowalski', 'Nowak', 'Lindqvist', 'Bergstrom', 'Murphy', 'Byrne', 'Campbell',
        'Stewart', 'Miller', 'Taylor', 'Silva', 'Costa', 'Sato', 'Takahashi', 'Botha', 'Kruger', 'Tremblay',
        'Laurent', 'Fontaine', 'Rousseau', 'Cooper', 'Edwards', 'Harrison', 'Nolan', 'Quinn', 'Hansen', 'Nielsen',
        'Keller', 'Vogel', 'Novak', 'Watanabe', 'Ito', 'Clark'
    ];
    const nicknames = [
        'Precision', 'Flash', 'Razor', 'Ace', 'Comet', 'Titan', 'Spark', 'Phantom', 'Ranger', 'Bullet',
        'Falcon', 'Dynamo', 'Hammer', 'Shadow', 'Blaze', 'Vortex', 'Striker', 'Cobra', 'Maverick', 'Rocket',
        'Pulse', 'Glacier', 'Knight', 'Bandit', 'Apex', 'Legend', 'Storm', 'Arrow', 'Viper', 'Maestro',
        'Dagger', 'Laser', 'Wolf', 'Hawk', 'Spectre', 'Nova', 'Thunder', 'Rogue', 'Fury', 'Orbit',
        'Mirage', 'Sniper', 'Drifter', 'Tornado', 'Phoenix', 'Turbo'
    ];
    const styles = ['scorer', 'finisher', 'balanced', 'aggressive'];
    const countries = CAREER_COUNTRIES.map(c => c.code);

    for (let idx = 64; idx <= 499; idx++) {
        const offset = idx - 64; // 0 .. 435 (436 joueurs)
        const fn = firstNames[(offset * 7 + 3) % firstNames.length];
        const ln = lastNames[(offset * 11 + 5) % lastNames.length];
        const nnIdx = (offset * 5 + 1) % nicknames.length;
        const nnCycle = Math.floor(offset / nicknames.length);
        const nn = nnCycle > 0 ? `${nicknames[nnIdx]} ${nnCycle + 1}` : nicknames[nnIdx];
        const cc = countries[(offset * 3 + 2) % countries.length];
        const style = styles[offset % styles.length];

        let baseOvr = 50;
        let initialPoints = 100;
        if (idx <= 105) {
            // 42 pros Pro Tour / Tour Card (OVR 66-76, pts 8400 -> 2900)
            const t = (idx - 64) / 41;
            baseOvr = Math.round(76 - t * 10);
            initialPoints = Math.round(8400 - t * 5500);
        } else if (idx <= 199) {
            // 94 pros Challenge Tour (OVR 54-66, pts 2850 -> 750)
            const t = (idx - 106) / 93;
            baseOvr = Math.round(66 - t * 12);
            initialPoints = Math.round(2850 - t * 2100);
        } else if (idx <= 349) {
            // 150 pros Circuit Régional (OVR 43-54, pts 740 -> 190)
            const t = (idx - 200) / 149;
            baseOvr = Math.round(54 - t * 11);
            initialPoints = Math.round(740 - t * 550);
        } else {
            // 150 pros Circuit Amateur / Pubs (OVR 33-43, pts 185 -> 5)
            const t = (idx - 350) / 149;
            baseOvr = Math.round(43 - t * 10);
            initialPoints = Math.round(185 - t * 180);
        }

        CAREER_PRO_ROSTER_SEED.push({
            id: `ai_${idx}`,
            firstName: fn,
            lastName: ln,
            nickname: nn,
            countryCode: cc,
            baseOvr,
            style,
            initialPoints
        });
    }
})();

/* Catalogue des Tournois Officiels du Pro Darts Tour */
const CAREER_TOURNAMENTS_CATALOG = {
    // --- TIER LOCAL (Pub / Amateur, drawSize 4, BO3) ---
    pmu_gare: {
        id: 'pmu_gare', name: 'Coupe du PMU de la Gare', badge: '🍺', tier: 'local',
        city: 'Paris', countryCode: 'FR', region: 'EU_WEST',
        drawSize: 4, startingScore: 301, doubleOut: true, legsByRound: [2, 2],
        entryFee: 0, minRank: null, energyCost: 14, boardSkin: 'pub',
        prizeByRound: [0, 90, 260], meritByRound: [0, 120, 350], fansWin: 70, xpWin: 200,
        desc: 'Tournoi de quartier en 301 Double Out (2 manches gagnantes) pour forger vos premiers doubles.'
    },
    pub_camden: {
        id: 'pub_camden', name: 'Camden Pub Classic', badge: '🎯', tier: 'local',
        city: 'Londres', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 4, startingScore: 301, doubleOut: true, legsByRound: [2, 3],
        entryFee: 0, minRank: null, energyCost: 15, boardSkin: 'pub',
        prizeByRound: [0, 110, 340], meritByRound: [0, 150, 420], fansWin: 85, xpWin: 230,
        desc: 'Ambiance pub londonien authentique avec finition Double Out et finale en 3 manches gagnantes.'
    },
    brasserie_flamande: {
        id: 'brasserie_flamande', name: 'Open Brasserie Flamande', badge: '🍻', tier: 'local',
        city: 'Anvers', countryCode: 'BE', region: 'EU_WEST',
        drawSize: 4, startingScore: 501, doubleOut: true, legsByRound: [2, 3],
        entryFee: 0, minRank: null, energyCost: 15, boardSkin: 'pub',
        prizeByRound: [0, 130, 380], meritByRound: [0, 175, 480], fansWin: 95, xpWin: 250,
        desc: 'Un classique du Benelux en 501 Double Out où les amateurs défient les espoirs.'
    },
    openspace_cup: {
        id: 'openspace_cup', name: "L'Open-Space Cup", badge: '💼', tier: 'local',
        city: 'Milan', countryCode: 'IT', region: 'EU_WEST',
        drawSize: 4, startingScore: 501, doubleOut: false, legsByRound: [2, 2],
        entryFee: 0, minRank: null, energyCost: 14, boardSkin: 'office',
        prizeByRound: [0, 145, 420], meritByRound: [0, 190, 500], fansWin: 105, xpWin: 260,
        desc: 'Tournoi corporatif en 501 Simple (2 manches gagnantes), parfait pour travailler le scoring.'
    },
    tokyo_neon_pub: {
        id: 'tokyo_neon_pub', name: 'Tokyo Soft-Neon Cup', badge: '🏮', tier: 'local',
        city: 'Tokyo', countryCode: 'JP', region: 'APAC',
        drawSize: 4, startingScore: 501, doubleOut: true, legsByRound: [2, 3],
        entryFee: 0, minRank: null, energyCost: 16, boardSkin: 'cyber',
        prizeByRound: [0, 155, 440], meritByRound: [0, 200, 520], fansWin: 120, xpWin: 280,
        desc: 'Soirée cyber-fléchettes à Shibuya face à des joueurs rapides et précis.'
    },
    regional_lyon: {
        id: 'regional_lyon', name: 'Open Régional de Lyon', badge: '🦁', tier: 'local',
        city: 'Lyon', countryCode: 'FR', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 0, minRank: null, energyCost: 19, boardSkin: 'pub',
        prizeByRound: [0, 140, 320, 680], meritByRound: [0, 140, 320, 680], fansWin: 140, xpWin: 320,
        desc: 'Grand tournoi régional français à 8 joueurs idéal pour grimper vers le Top 300.'
    },
    regional_manchester: {
        id: 'regional_manchester', name: 'Northern Counties Open', badge: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', tier: 'local',
        city: 'Manchester', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 30, minRank: null, energyCost: 20, boardSkin: 'pub',
        prizeByRound: [0, 160, 360, 760], meritByRound: [0, 160, 360, 760], fansWin: 165, xpWin: 350,
        desc: 'Tournoi britannique très disputé à 8 joueurs pour passer un cap.'
    },

    // --- TIER CHALLENGE TOUR (drawSize 8-16, 501 Double Out, BO3/BO5) ---
    challenge_rotterdam: {
        id: 'challenge_rotterdam', name: 'Challenge Tour Rotterdam', badge: '🌷', tier: 'challenge',
        city: 'Rotterdam', countryCode: 'NL', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 100, minRank: null, energyCost: 22, boardSkin: 'pro',
        prizeByRound: [0, 220, 520, 1050], meritByRound: [0, 260, 650, 1300], fansWin: 210, xpWin: 450,
        desc: 'Le tremplin néerlandais vers le circuit pro. 8 joueurs, 501 Double Out.'
    },
    challenge_glasgow: {
        id: 'challenge_glasgow', name: 'Scottish Challenge Open', badge: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', tier: 'challenge',
        city: 'Glasgow', countryCode: 'SCO', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 120, minRank: 320, energyCost: 23, boardSkin: 'pro',
        prizeByRound: [0, 260, 600, 1200], meritByRound: [0, 300, 720, 1450], fansWin: 240, xpWin: 490,
        desc: 'Public écossais bouillant et adversaires coriaces (Top 320 requis).'
    },
    challenge_vegas: {
        id: 'challenge_vegas', name: 'Las Vegas Desert Open', badge: '🎰', tier: 'challenge',
        city: 'Las Vegas', countryCode: 'US', region: 'AMERICAS',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 150, minRank: 220, energyCost: 24, boardSkin: 'cyber',
        prizeByRound: [0, 300, 700, 1400], meritByRound: [0, 340, 800, 1600], fansWin: 290, xpWin: 540,
        desc: 'Étape américaine spectaculaire sous les néons du Strip (Top 220 requis).'
    },
    challenge_madrid: {
        id: 'challenge_madrid', name: 'Iberian Challenge Masters', badge: '☀️', tier: 'challenge',
        city: 'Madrid', countryCode: 'ES', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3],
        entryFee: 130, minRank: 280, energyCost: 23, boardSkin: 'pro',
        prizeByRound: [0, 280, 650, 1300], meritByRound: [0, 320, 760, 1500], fansWin: 250, xpWin: 510,
        desc: 'Étape du sud de l\'Europe très disputée pour viser la Tour Card Top 128.'
    },
    q_school_open: {
        id: 'q_school_open', name: 'Q-School — Course Tour Card', badge: '🎫', tier: 'challenge',
        city: 'Milton Keynes', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 16, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3, 3],
        entryFee: 180, minRank: null, energyCost: 28, boardSkin: 'pro',
        prizeByRound: [0, 220, 520, 1100, 2400], meritByRound: [0, 260, 580, 1200, 2500], fansWin: 500, xpWin: 820,
        desc: 'Tableau marathon à 16 joueurs ! L\'accès royal pour bondir vers le Top 128 mondial.'
    },
    allypally_qualif: {
        id: 'allypally_qualif', name: 'Qualifs Dernière Chance Ally Pally', badge: '🎟️', tier: 'challenge',
        city: 'Milton Keynes', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 200, minRank: null, energyCost: 26, boardSkin: 'pro',
        grantsWildcard: true,
        prizeByRound: [0, 340, 800, 1800], meritByRound: [0, 400, 950, 2000], fansWin: 450, xpWin: 700,
        desc: 'Dernier ticket d\'entrée ! Le vainqueur décroche une Wildcard directe pour Ally Pally !'
    },

    // --- TIER PRO TOUR / EUROPEAN TOUR (drawSize 8-16, 501 DO BO3/BO5) ---
    pro_munich: {
        id: 'pro_munich', name: 'German Darts Grand Prix', badge: '🇩🇪', tier: 'pro',
        city: 'Munich', countryCode: 'DE', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 350, minRank: 160, energyCost: 27, boardSkin: 'pro',
        prizeByRound: [100, 650, 1500, 3200], meritByRound: [0, 650, 1600, 3200], fansWin: 550, xpWin: 900,
        desc: 'Étape phare de l\'European Tour devant 4 000 supporters bavarois (Top 160).'
    },
    pro_amsterdam: {
        id: 'pro_amsterdam', name: 'Dutch Darts Championship', badge: '🇳🇱', tier: 'pro',
        city: 'Amsterdam', countryCode: 'NL', region: 'EU_WEST',
        drawSize: 16, startingScore: 501, doubleOut: true, legsByRound: [2, 2, 3, 4],
        entryFee: 380, minRank: 160, energyCost: 30, boardSkin: 'pro',
        prizeByRound: [120, 550, 1300, 2800, 5600], meritByRound: [0, 500, 1150, 2400, 4800], fansWin: 850, xpWin: 1250,
        desc: 'Grand Open européen à 16 joueurs au cœur des Pays-Bas (Top 160 requis).'
    },
    pro_paris: {
        id: 'pro_paris', name: 'French Darts Trophy', badge: '🗼', tier: 'pro',
        city: 'Paris', countryCode: 'FR', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 350, minRank: 128, energyCost: 27, boardSkin: 'pro',
        prizeByRound: [100, 700, 1650, 3500], meritByRound: [0, 720, 1750, 3500], fansWin: 620, xpWin: 950,
        desc: 'Le Zénith de Paris vibre au rythme des 180 sur le Pro Tour (Top 128).'
    },
    pro_melbourne: {
        id: 'pro_melbourne', name: 'Australian Darts Masters', badge: '🦘', tier: 'pro',
        city: 'Melbourne', countryCode: 'AU', region: 'APAC',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 400, minRank: 112, energyCost: 29, boardSkin: 'pro',
        prizeByRound: [120, 800, 1900, 4000], meritByRound: [0, 800, 1950, 3900], fansWin: 680, xpWin: 1050,
        desc: 'Grande tournée pacifique réservée aux joueurs confirmés du Top 112.'
    },
    pro_warsaw: {
        id: 'pro_warsaw', name: 'Poland Darts Open', badge: '🦅', tier: 'pro',
        city: 'Varsovie', countryCode: 'PL', region: 'EU_NORTH_EAST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 400, minRank: 96, energyCost: 28, boardSkin: 'pro',
        prizeByRound: [120, 820, 1950, 4200], meritByRound: [0, 850, 2000, 4100], fansWin: 700, xpWin: 1100,
        desc: 'Tournoi élite d\'Europe de l\'Est avec les meilleurs marqueurs du Top 96.'
    },

    // --- TIER MAJORS (drawSize 8-16, prestigieux, BO5/BO9) ---
    major_uk_open: {
        id: 'major_uk_open', name: 'UK Open — Minehead', badge: '🏆', tier: 'major',
        city: 'Londres', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 450, minRank: 128, energyCost: 30, boardSkin: 'pro',
        prizeByRound: [250, 1400, 3200, 7500], meritByRound: [0, 1300, 3100, 6500], fansWin: 1300, xpWin: 1600,
        desc: 'La "FA Cup des fléchettes" : tirage ouvert au Top 128 et format long !'
    },
    major_euro: {
        id: 'major_euro', name: 'European Championship', badge: '🇪🇺', tier: 'major',
        city: 'Munich', countryCode: 'DE', region: 'EU_WEST',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 600, minRank: 64, energyCost: 31, boardSkin: 'pro',
        prizeByRound: [350, 1900, 4500, 10000], meritByRound: [0, 1800, 4000, 8000], fansWin: 1800, xpWin: 2000,
        desc: 'Le sommet du circuit européen réservé au Top 64 mondial.'
    },
    major_matchplay: {
        id: 'major_matchplay', name: 'World Matchplay', badge: '☀️', tier: 'major',
        city: 'Blackpool', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 750, minRank: 48, energyCost: 32, boardSkin: 'pro',
        prizeByRound: [450, 2600, 6200, 14000], meritByRound: [0, 2300, 5200, 10500], fansWin: 2400, xpWin: 2400,
        desc: 'Les mythiques Winter Gardens de Blackpool. Top 48 mondial requis.'
    },
    major_grandprix: {
        id: 'major_grandprix', name: 'World Grand Prix', badge: '⚡', tier: 'major',
        city: 'Dublin', countryCode: 'IE', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 850, minRank: 32, energyCost: 32, boardSkin: 'pro',
        prizeByRound: [500, 3000, 7200, 16000], meritByRound: [0, 2700, 6000, 12000], fansWin: 2800, xpWin: 2700,
        desc: 'Majeur irlandais de très haut vol réservé à l\'élite mondiale (Top 32).'
    },
    major_masters: {
        id: 'major_masters', name: 'The Masters Invitational (Top 16)', badge: '💎', tier: 'major',
        city: 'Édimbourg', countryCode: 'SCO', region: 'UK_IE',
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 4, 5],
        entryFee: 900, minRank: 16, energyCost: 34, boardSkin: 'pro',
        prizeByRound: [900, 3800, 9000, 20000], meritByRound: [0, 3200, 7200, 15000], fansWin: 3800, xpWin: 3400,
        desc: 'Le tournoi le plus exclusif du circuit : réservé au Top 16 mondial en BO9 en finale !'
    },
    major_grand_slam: {
        id: 'major_grand_slam', name: 'Grand Slam of Darts', badge: '🔥', tier: 'major',
        city: 'Wolverhampton', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 16, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4, 5],
        entryFee: 800, minRank: 32, energyCost: 35, boardSkin: 'pro',
        prizeByRound: [600, 2200, 5500, 11500, 24000], meritByRound: [0, 1600, 3600, 7400, 14500], fansWin: 3400, xpWin: 3100,
        desc: 'Majeur marathon à 16 joueurs (Top 32) avec finale en 5 manches gagnantes !'
    },
    major_worldcup: {
        id: 'major_worldcup', name: 'World Cup of Darts (Nations)', badge: '🌍', tier: 'major',
        city: 'Francfort', countryCode: 'DE', region: 'EU_WEST', isWorldCup: true,
        drawSize: 8, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 300, minRank: 112, energyCost: 29, boardSkin: 'pro',
        prizeByRound: [400, 2200, 5200, 12000], meritByRound: [0, 1900, 4400, 9000], fansWin: 3500, xpWin: 2300,
        desc: 'Représentez votre nation ! 8 pays s\'affrontent pour soulever la Coupe du Monde des Nations.'
    },

    // --- NOUVEAUX TOURNOIS 301 (RAPIDES & NERVEUX) ---
    blitz_barcelone: {
        id: 'blitz_barcelone', name: 'Open Blitz de Barcelone (301)', badge: '🔥', tier: 'local',
        city: 'Barcelone', countryCode: 'ES', region: 'EU_WEST',
        drawSize: 4, startingScore: 301, doubleOut: true, legsByRound: [2, 3],
        entryFee: 0, minRank: null, energyCost: 13, boardSkin: 'pub',
        prizeByRound: [0, 125, 360], meritByRound: [0, 165, 450], fansWin: 90, xpWin: 240,
        desc: 'Format express 301 Double Out sous le soleil catalan : chaque fléchette compte dès l\'entame.'
    },
    challenge_dublin_301: {
        id: 'challenge_dublin_301', name: 'Dublin 301 Fast Cup', badge: '🍀', tier: 'challenge',
        city: 'Dublin', countryCode: 'IE', region: 'UK_IE',
        drawSize: 8, startingScore: 301, doubleOut: true, legsByRound: [2, 3, 3],
        entryFee: 110, minRank: 350, energyCost: 20, boardSkin: 'pub',
        prizeByRound: [0, 240, 560, 1150], meritByRound: [0, 280, 680, 1380], fansWin: 225, xpWin: 470,
        desc: 'Tournoi à 8 joueurs en 301 Double Out très rythmé en Irlande (Top 350 requis).'
    },
    challenge_berlin_301: {
        id: 'challenge_berlin_301', name: 'Berlin Neon 301 Sprint', badge: '⚡', tier: 'challenge',
        city: 'Berlin', countryCode: 'DE', region: 'EU_WEST',
        drawSize: 8, startingScore: 301, doubleOut: false, legsByRound: [2, 2, 3],
        entryFee: 130, minRank: 260, energyCost: 21, boardSkin: 'cyber',
        prizeByRound: [0, 270, 620, 1280], meritByRound: [0, 310, 740, 1480], fansWin: 260, xpWin: 520,
        desc: 'Sprint spectaculaire en 301 Simple Out à Berlin : priorité au scoring explosif (Top 260 requis).'
    },
    pro_antwerp_301: {
        id: 'pro_antwerp_301', name: 'Antwerp 301 Speed Masters', badge: '💨', tier: 'pro',
        city: 'Anvers', countryCode: 'BE', region: 'EU_WEST',
        drawSize: 8, startingScore: 301, doubleOut: true, legsByRound: [3, 3, 4],
        entryFee: 320, minRank: 140, energyCost: 25, boardSkin: 'pro',
        prizeByRound: [100, 680, 1550, 3300], meritByRound: [0, 680, 1650, 3300], fansWin: 580, xpWin: 920,
        desc: 'Étape Pro Tour en 301 Double Out : des manches courtes à haute tension face au Top 140.'
    },
    major_speed_championship: {
        id: 'major_speed_championship', name: 'World 301 Shootout (Majeur)', badge: '⚡', tier: 'major',
        city: 'Rotterdam', countryCode: 'NL', region: 'EU_WEST',
        drawSize: 8, startingScore: 301, doubleOut: true, legsByRound: [3, 4, 5],
        entryFee: 650, minRank: 64, energyCost: 29, boardSkin: 'pro',
        prizeByRound: [400, 2200, 5200, 11500], meritByRound: [0, 2000, 4500, 9200], fansWin: 2100, xpWin: 2200,
        desc: 'Le grand Majeur de vitesse en 301 Double Out réservé au Top 64 mondial (finale en 5 manches).'
    },

    // --- CHAMPIONNAT DU MONDE ALLY PALLY (Semaine 24, drawSize 16, BO5/BO7) ---
    worlds_allypally: {
        id: 'worlds_allypally', name: 'Championnat du Monde Ally Pally', badge: '👑', tier: 'worlds',
        city: 'Londres', countryCode: 'ENG', region: 'UK_IE',
        drawSize: 16, startingScore: 501, doubleOut: true, legsByRound: [3, 3, 4, 4],
        entryFee: 1000, minRank: 64, allowWildcard: true, energyCost: 36, boardSkin: 'pro',
        grantsLegendTrophy: true,
        prizeByRound: [750, 4200, 9500, 18000, 35000],
        meritByRound: [0, 3200, 7200, 13000, 22000],
        fansWin: 6000, xpWin: 4800,
        desc: 'Le Graal absolu de la fléchette à Alexandra Palace ! Top 64 ou Wildcard.'
    }
};

/* Tactiques de Match d'Avant-Duel */
const CAREER_MATCH_TACTICS = [
    {
        id: 'balanced',
        icon: '🎯',
        label: 'Équilibré',
        shortDesc: 'Style naturel sans compromis',
        detail: 'Aucun bonus ni malus particulier. Idéal pour lire votre adversaire.'
    },
    {
        id: 'aggressive',
        icon: '🔥',
        label: 'Offensif T20',
        shortDesc: '+4 Stabilité (>170) • -3 Mental (≤100)',
        detail: '+4 Stabilité sur le gros scoring, mais -3 Mental sous 100 pts. +15% Fans en cas de victoire.'
    },
    {
        id: 'clutch',
        icon: '❄️',
        label: 'Sang-Froid',
        shortDesc: '+5 Finition & +3 Mental (≤170) • -3 Stabilité',
        detail: 'Précision chirurgicale sur les checkouts (≤170), mais -3 Stabilité sur la phase de descente.'
    }
];

/* Calendrier de 24 semaines (Saison Complète) */
const CAREER_SEASON_CALENDAR = [
    { week: 1,  phase: 'Ouverture de Saison', title: 'Premiers Lancers',         events: ['pmu_gare', 'pub_camden'] },
    { week: 2,  phase: 'Tournée Régionale',   title: 'Circuit Régional',         events: ['brasserie_flamande', 'regional_lyon', 'challenge_rotterdam'] },
    { week: 3,  phase: 'Tournée Régionale',   title: 'Open Corporatif & Blitz',  events: ['openspace_cup', 'blitz_barcelone', 'challenge_glasgow'] },
    { week: 4,  phase: 'Tournée Régionale',   title: 'Cap sur l\'International', events: ['tokyo_neon_pub', 'regional_manchester', 'challenge_madrid'] },
    { week: 5,  phase: 'Pré-Major',           title: 'Dernier Réglage',          events: ['challenge_dublin_301', 'challenge_vegas', 'pro_munich'] },
    { week: 6,  phase: 'MAJEUR #1',           title: 'Semaine du UK Open',       events: ['major_uk_open', 'pub_camden'], isMajorWeek: true },

    { week: 7,  phase: 'Printemps Pro',       title: 'Reprise & Sprint 301',     events: ['brasserie_flamande', 'challenge_berlin_301', 'pro_paris'] },
    { week: 8,  phase: 'Course Tour Card',    title: 'Q-School & Europe',        events: ['q_school_open', 'pro_warsaw'] },
    { week: 9,  phase: 'Pré-Major',           title: 'Cap sur Munich',           events: ['openspace_cup', 'challenge_madrid', 'pro_munich'] },
    { week: 10, phase: 'MAJEUR #2',           title: 'Semaine Européenne',       events: ['major_euro', 'challenge_rotterdam'], isMajorWeek: true },
    { week: 11, phase: 'Tournée d\'Été',      title: 'Pacifique & Speed 301',    events: ['tokyo_neon_pub', 'pro_antwerp_301', 'pro_melbourne'] },
    { week: 12, phase: 'Tournée d\'Été',      title: 'Mi-Saison',                events: ['pmu_gare', 'challenge_glasgow', 'pro_amsterdam'] },

    { week: 13, phase: 'Pré-Major',           title: 'Chauffe pour Blackpool',   events: ['challenge_dublin_301', 'challenge_vegas', 'pro_warsaw'] },
    { week: 14, phase: 'MAJEUR #3',           title: 'Semaine World Matchplay',  events: ['major_matchplay', 'challenge_glasgow'], isMajorWeek: true },
    { week: 15, phase: 'MASTERS TOP 16',      title: 'The Masters & Capitales',  events: ['major_masters', 'pro_paris', 'brasserie_flamande'], isMajorWeek: true },
    { week: 16, phase: 'Fin d\'Été',          title: 'Circuit Intensif',         events: ['q_school_open', 'challenge_madrid', 'pro_melbourne'] },
    { week: 17, phase: 'MAJEUR 301',          title: 'World 301 Shootout',       events: ['major_speed_championship', 'pub_camden', 'pro_munich'], isMajorWeek: true },
    { week: 18, phase: 'MAJEUR #4',           title: 'Semaine World Grand Prix', events: ['major_grandprix', 'challenge_rotterdam'], isMajorWeek: true },

    { week: 19, phase: 'Automne Décisif',     title: 'Course au Top 64',         events: ['regional_lyon', 'challenge_vegas', 'pro_warsaw'] },
    { week: 20, phase: 'GRAND SLAM',          title: 'Grand Slam of Darts',      events: ['major_grand_slam', 'challenge_glasgow', 'pro_paris'], isMajorWeek: true },
    { week: 21, phase: 'COUPE DES NATIONS',   title: 'World Cup of Darts',       events: ['major_worldcup', 'pro_antwerp_301', 'pmu_gare'], isMajorWeek: true },
    { week: 22, phase: 'Sprint Final',        title: 'Derniers Points Merit',    events: ['challenge_madrid', 'pro_amsterdam', 'pro_munich'] },
    { week: 23, phase: 'Qualifications',      title: 'Qualifs Ally Pally',       events: ['allypally_qualif', 'challenge_berlin_301', 'pro_melbourne'] },
    { week: 24, phase: 'APOTHÉOSE MONDIALE',  title: 'Ally Pally — Championnat du Monde', events: ['worlds_allypally', 'tokyo_neon_pub'], isMajorWeek: true, isWorldsWeek: true }
];

/* Programmes d'entraînement hebdomadaires */
const CAREER_TRAINING_PROGRAMS = [
    {
        id: 'triples',
        name: 'Atelier Triples 20',
        icon: '🎯',
        cost: 0,
        energyCost: 10,
        moraleDelta: 5,
        xpGain: 160,
        fansGain: 15,
        statGain: 'stability',
        playableDrill: { type: 'scoring', label: 'Défi 9 Fléchettes (Scoring)', bronze: 140, silver: 240, gold: 340 },
        nextMatchBonus: { label: '+3 Stabilité (Prochain Match)', stability: 3, mental: 0, velocity: 0, clutch: 0 },
        desc: 'Séances de groupement sur le T20. +1 Stabilité permanent (jusqu\'à 90).'
    },
    {
        id: 'checkouts',
        name: 'Séance Finition & Doubles',
        icon: '💥',
        cost: 0,
        energyCost: 10,
        moraleDelta: 4,
        xpGain: 160,
        fansGain: 15,
        statGain: 'clutch',
        playableDrill: { type: 'checkout', label: 'Défi 9 Fléchettes (Doubles)', bronze: 1, silver: 3, gold: 5 },
        nextMatchBonus: { label: '+4 Finition (Prochain Match)', stability: 0, mental: 0, velocity: 0, clutch: 4 },
        desc: 'Travail intensif des doubles (D20, D16, Bull). +1 Finition permanent (jusqu\'à 90).'
    },
    {
        id: 'speed_301',
        name: 'Chrono 301 Express (9 fl.)',
        icon: '⚡',
        cost: 0,
        energyCost: 10,
        moraleDelta: 6,
        xpGain: 170,
        fansGain: 20,
        statGain: 'mental',
        playableDrill: { type: 'speed301', label: 'Défi 301 Express (9 fl.)', bronze: 165, silver: 235, gold: 301 },
        nextMatchBonus: { label: '+3 Mental & +2 Finition (Prochain Match)', stability: 0, mental: 3, velocity: 0, clutch: 2 },
        desc: 'Effacez 301 points en 9 fléchettes maximum. +1 Mental permanent et rythme 301.'
    },
    {
        id: 'mental_camp',
        name: 'Stage Préparation Mentale',
        icon: '🧠',
        cost: 150,
        energyCost: 5,
        moraleDelta: 16,
        xpGain: 240,
        fansGain: 25,
        statGain: 'mental',
        nextMatchBonus: { label: '+4 Mental (Prochain Match)', stability: 0, mental: 4, velocity: 0, clutch: 0 },
        desc: 'Coaching gestion du stress. +1 Mental permanent et +16% Moral.'
    },
    {
        id: 'pro_sparring',
        name: 'Sparring avec un Pro',
        icon: '🏟️',
        cost: 300,
        energyCost: 16,
        moraleDelta: 8,
        xpGain: 380,
        fansGain: 90,
        statGain: 'velocity',
        nextMatchBonus: { label: '+3 Cadence & +2 Stabilité', stability: 2, mental: 0, velocity: 3, clutch: 0 },
        desc: 'Match d\'entraînement face à un Pro. +1 Cadence permanent et +90 Fans.'
    }
];

/* Formules de Négociation de Contrat Sponsor */
const CAREER_SPONSOR_NEGOTIATIONS = [
    {
        id: 'safe',
        icon: '🛡️',
        label: 'Sécurisé (Fixe+)',
        shortDesc: '+45% Salaire/sem & Signature • -20% Prime/match',
        weeklyMult: 1.45,
        signingMult: 1.35,
        matchMult: 0.80,
        bonusMult: 0.85,
        targetMult: 1.0
    },
    {
        id: 'standard',
        icon: '⚖️',
        label: 'Équilibré',
        shortDesc: 'Conditions officielles de la marque',
        weeklyMult: 1.0,
        signingMult: 1.0,
        matchMult: 1.0,
        bonusMult: 1.0,
        targetMult: 1.0
    },
    {
        id: 'performance',
        icon: '🔥',
        label: 'Performance (Risque)',
        shortDesc: '+40% Prime/match & Bonus final • Objectif +25%',
        weeklyMult: 0.65,
        signingMult: 0.70,
        matchMult: 1.40,
        bonusMult: 1.35,
        targetMult: 1.25
    }
];

/* Sponsors de Carrière (10 Marques avec Salaires, Bonus Signature & Perks Passifs) */
const CAREER_SPONSORS = [
    {
        id: 'pub_darts_club',
        name: 'Association Pub Darts',
        icon: '🎯',
        tier: 'Local',
        category: 'Association',
        minFans: 0,
        minRank: null,
        signingBonus: 60,
        weeklyRetainer: 30,
        durationWeeks: 8,
        matchPay: 45,
        goalType: 'wins',
        goalTarget: 2,
        goalLabel: 'Remporter 2 matchs',
        completionBonus: 260,
        perkLabel: '+12% XP en tournoi',
        perk: { xpMult: 1.12 },
        desc: 'Premier partenariat idéal dès le niveau 1★ pour financer vos inscriptions.'
    },
    {
        id: 'houblon',
        name: 'Brasserie du Houblon',
        icon: '🍺',
        tier: 'Local',
        category: 'Brasserie',
        minFans: 100,
        minRank: null,
        signingBonus: 110,
        weeklyRetainer: 45,
        durationWeeks: 8,
        matchPay: 80,
        goalType: 'wins',
        goalTarget: 3,
        goalLabel: 'Remporter 3 matchs',
        completionBonus: 450,
        perkLabel: '+15% Fans en match',
        perk: { fansMult: 1.15 },
        desc: 'Sponsor local chaleureux, parfait pour faire grimper votre cote populaire.'
    },
    {
        id: 'cafe_express',
        name: 'Café-Bar L’Express 301',
        icon: '☕',
        tier: 'Régional',
        category: 'Boisson',
        minFans: 250,
        minRank: 320,
        signingBonus: 160,
        weeklyRetainer: 65,
        durationWeeks: 8,
        matchPay: 120,
        goalType: 'high_checkouts',
        goalTarget: 2,
        goalLabel: 'Réussir 2 checkouts >= 60 pts',
        completionBonus: 700,
        perkLabel: '+2 Finition en match',
        perk: { clutch: 2 },
        desc: 'Spécialiste des formats rapides 301 qui aiguise votre finition.'
    },
    {
        id: 'betclac',
        name: 'Bet-Clac Sports',
        icon: '🎲',
        tier: 'Challenge',
        category: 'Paris Sportifs',
        minFans: 500,
        minRank: 150,
        signingBonus: 260,
        weeklyRetainer: 95,
        durationWeeks: 9,
        matchPay: 180,
        goalType: 'tons',
        goalTarget: 6,
        goalLabel: 'Réussir 6 volées à 100+ pts',
        completionBonus: 1100,
        perkLabel: '+10% Gains tournois',
        perk: { cashMult: 1.10 },
        desc: 'Bookmaker officiel des soirées fléchettes télévisées.'
    },
    {
        id: 'targetx',
        name: 'Target-X Tungsten',
        icon: '🔩',
        tier: 'Pro Tour',
        category: 'Équipementier',
        minFans: 1500,
        minRank: 110,
        signingBonus: 480,
        weeklyRetainer: 150,
        durationWeeks: 10,
        matchPay: 320,
        goalType: 'titles',
        goalTarget: 1,
        goalLabel: 'Remporter 1 titre de tournoi',
        completionBonus: 2200,
        perkLabel: '+2 Stabilité en match',
        perk: { stability: 2 },
        desc: 'Équipementier pro offrant un réglage de canons sur mesure.'
    },
    {
        id: 'aero_flights',
        name: 'Aéro-Flight Lab',
        icon: '🪶',
        tier: 'Pro Tour',
        category: 'Ingénierie',
        minFans: 2500,
        minRank: 96,
        signingBonus: 620,
        weeklyRetainer: 190,
        durationWeeks: 10,
        matchPay: 410,
        goalType: 'wins',
        goalTarget: 4,
        goalLabel: 'Remporter 4 matchs officiels',
        completionBonus: 2900,
        perkLabel: '+2 Mental & +10% XP',
        perk: { mental: 2, xpMult: 1.10 },
        desc: 'Laboratoire aérodynamique stabilisant votre trajectoire et votre calme.'
    },
    {
        id: 'winamax',
        name: 'Win-A-Max Pro',
        icon: '💎',
        tier: 'Majeur',
        category: 'Gaming Pro',
        minFans: 4000,
        minRank: 64,
        signingBonus: 900,
        weeklyRetainer: 260,
        durationWeeks: 10,
        matchPay: 550,
        goalType: 'ton40s',
        goalTarget: 3,
        goalLabel: 'Réussir 3 volées à 140+ pts',
        completionBonus: 4000,
        perkLabel: '+20% Fans & +10% Gains',
        perk: { fansMult: 1.20, cashMult: 1.10 },
        desc: 'Contrat prestigieux pour les gros scoreurs du circuit mondial.'
    },
    {
        id: 'redbulls',
        name: 'Red-Bullseye Energy',
        icon: '⚡',
        tier: 'Élite',
        category: 'Énergie',
        minFans: 9000,
        minRank: 32,
        signingBonus: 1500,
        weeklyRetainer: 420,
        durationWeeks: 12,
        matchPay: 900,
        goalType: 'wins',
        goalTarget: 5,
        goalLabel: 'Remporter 5 matchs officiels',
        completionBonus: 6500,
        perkLabel: '+4% Énergie/sem. & +15% XP',
        perk: { energyWeekly: 4, xpMult: 1.15 },
        desc: 'Partenaire mondial des stars du Top 32 avec suivi énergétique hebdomadaire.'
    },
    {
        id: 'chronos_tv',
        name: 'Chronos Broadcast TV',
        icon: '📺',
        tier: 'Élite',
        category: 'Média TV',
        minFans: 12000,
        minRank: 24,
        signingBonus: 2000,
        weeklyRetainer: 560,
        durationWeeks: 12,
        matchPay: 1150,
        goalType: 'titles',
        goalTarget: 1,
        goalLabel: 'Soulever 1 trophée sur le circuit',
        completionBonus: 8500,
        perkLabel: '+30% Fans & +2 Mental',
        perk: { fansMult: 1.30, mental: 2 },
        desc: 'Diffuseur officiel mettant vos duels en prime time devant des millions de fans.'
    },
    {
        id: 'royalcrown',
        name: 'Royal Ally Watches',
        icon: '👑',
        tier: 'Légende',
        category: 'Haute Horlogerie',
        minFans: 18000,
        minRank: 16,
        signingBonus: 3000,
        weeklyRetainer: 780,
        durationWeeks: 12,
        matchPay: 1500,
        goalType: 'major_wins',
        goalTarget: 1,
        goalLabel: 'Gagner 1 match en Majeur / Worlds',
        completionBonus: 12000,
        perkLabel: '+2 Stab, +2 Fin, +15% Gains',
        perk: { stability: 2, clutch: 2, cashMult: 1.15 },
        desc: 'Maison horlogère de luxe réservée à l\'élite mondiale.'
    }
];

/* Staff & Entourage (Niveaux 0 -> 3) */
const CAREER_STAFF = {
    coach: {
        key: 'coach',
        name: 'Coach Technique',
        icon: '🎯',
        color: 'amber',
        costs: [600, 1800, 4500],
        levelEffects: ['+15% XP gagné en match & training', '+30% XP gagné en match & training', '+50% XP gagné en match & training'],
        desc: 'Optimise votre mécanique de lancer et accélère la prise de niveaux.'
    },
    psychologist: {
        key: 'psychologist',
        name: 'Préparateur Mental',
        icon: '🧠',
        color: 'emerald',
        costs: [500, 1500, 3800],
        levelEffects: ['+4 Moral/sem. & -25% perte défaite', '+8 Moral/sem. & -45% perte défaite', '+14 Moral/sem. & -65% perte défaite'],
        desc: 'Maintient votre confiance au sommet même après une défaite serrée.'
    },
    physio: {
        key: 'physio',
        name: 'Kiné & Prépa Physique',
        icon: '💪',
        color: 'cyan',
        costs: [500, 1600, 4000],
        levelEffects: ['-12% fatigue tournoi & +4 Énergie/sem.', '-24% fatigue tournoi & +8 Énergie/sem.', '-35% fatigue tournoi & +13 Énergie/sem.'],
        desc: 'Préserve votre bras lanceur sur les longs tournois internationaux.'
    },
    agent: {
        key: 'agent',
        name: 'Agent & Relations Médias',
        icon: '💼',
        color: 'amber',
        costs: [550, 1700, 4200],
        levelEffects: ['+12% revenus Sponsors & +10% Fans', '+22% Sponsors, +18% Fans & 3e slot Sponsor', '+35% Sponsors, +30% Fans & -25% frais tournois'],
        desc: 'Négocie de meilleurs contrats, attire les sponsors et réduit vos frais d\'inscription.'
    }
};

/* Catalogue Pro-Shop enrichi (Bonus échelle /99) */
const PRO_SHOP_CATALOG = {
    barrels: [
        {
            id: 'barrel_copper', category: 'barrel', name: 'Cuivre (Base)', icon: '🥉', price: 0,
            bonuses: { stability: 0, mental: 0, velocity: 0, clutch: 0, resistance: 0 },
            bonusLabel: 'Standard (Base)',
            desc: 'Canon en laiton classique de pub. Équilibré pour débuter.'
        },
        {
            id: 'barrel_brass_pro', category: 'barrel', name: 'Laiton Compétition', icon: '🔸', price: 200,
            bonuses: { stability: 2, mental: 0, velocity: 0, clutch: 0, resistance: 0 },
            bonusLabel: '+2 Stabilité',
            desc: 'Rainures antidérapantes offrant une première prise en main sérieuse.'
        },
        {
            id: 'barrel_tungsten', category: 'barrel', name: 'Tungstène 85%', icon: '🔩', price: 500,
            bonuses: { stability: 4, mental: 0, velocity: 0, clutch: 0, resistance: 0 },
            bonusLabel: '+4 Stabilité',
            desc: 'Fût haute densité ultra-fin réduisant le tremblement et la dispersion.'
        },
        {
            id: 'barrel_titanium', category: 'barrel', name: 'Titane Aéro', icon: '🚀', price: 850,
            bonuses: { stability: 2, mental: 0, velocity: 4, clutch: 0, resistance: 0 },
            bonusLabel: '+4 Cadence, +2 Stabilité',
            desc: 'Profil équilibré au laser qui ralentit et stabilise la jauge Focus.'
        },
        {
            id: 'barrel_tungsten95', category: 'barrel', name: 'Tungstène 95% Pro', icon: '💠', price: 1800,
            bonuses: { stability: 6, mental: 0, velocity: 0, clutch: 3, resistance: 0 },
            bonusLabel: '+6 Stabilité, +3 Finition',
            desc: 'Usinage de calibre circuit professionnel pour resserrer vos groupements.'
        },
        {
            id: 'barrel_gold_sig', category: 'barrel', name: 'Édition Or Signature', icon: '👑', price: 4500,
            bonuses: { stability: 7, mental: 0, velocity: 5, clutch: 5, resistance: 0 },
            bonusLabel: '+7 Stab, +5 Cad, +5 Fin',
            desc: 'Le Graal des canons : équilibre absolu pour conquérir Ally Pally.'
        }
    ],
    flights: [
        {
            id: 'flight_standard', category: 'flight', name: 'Plastique Standard', icon: '🪁', price: 0,
            bonuses: { stability: 0, mental: 0, velocity: 0, clutch: 0, resistance: 0 },
            bonusLabel: 'Standard (Base)',
            desc: 'Ailettes 100 microns réglementaires.'
        },
        {
            id: 'flight_holo', category: 'flight', name: 'Slim Holographique', icon: '✨', price: 250,
            bonuses: { stability: 0, mental: 3, velocity: 0, clutch: 0, resistance: 0 },
            bonusLabel: '+3 Mental',
            desc: 'Découpe profilée qui élargit la fenêtre verte de la jauge Focus.'
        },
        {
            id: 'flight_carbon', category: 'flight', name: 'Carbone Rigide', icon: '🛡️', price: 550,
            bonuses: { stability: 5, mental: 0, velocity: -2, clutch: 0, resistance: 0 },
            bonusLabel: '+5 Stabilité, -2 Cadence',
            desc: 'Ailettes rigides en fibre de carbone verrouillant le réticule.'
        },
        {
            id: 'flight_kflex', category: 'flight', name: 'K-Flex Intégré', icon: '💠', price: 1400,
            bonuses: { stability: 0, mental: 5, velocity: 0, clutch: 3, resistance: 0 },
            bonusLabel: '+5 Mental, +3 Finition',
            desc: 'Système monobloc à 90° parfait utilisé sur le Pro Tour.'
        },
        {
            id: 'flight_allypally', category: 'flight', name: 'Ailettes Ally Pally', icon: '🏆', price: 3200,
            bonuses: { stability: 0, mental: 7, velocity: 0, clutch: 5, resistance: 0 },
            bonusLabel: '+7 Mental, +5 Finition',
            desc: 'Ailettes dorées de grand soir : sérénité maximale sur les doubles.'
        }
    ],
    shafts: [
        {
            id: 'shaft_nylon', category: 'shaft', name: 'Nylon & Pointe Lisse', icon: '📍', price: 0,
            bonuses: { stability: 0, mental: 0, velocity: 0, clutch: 0, resistance: 0 },
            bounceReduction: 0,
            bonusLabel: 'Standard (Base)',
            desc: 'Pointes standard de série. Risque normal de rebond sur le fil.'
        },
        {
            id: 'shaft_microgrip', category: 'shaft', name: 'Pointe Micro-Grip', icon: '🪡', price: 400,
            bonuses: { stability: 0, mental: 0, velocity: 0, clutch: 2, resistance: 0 },
            bounceReduction: 0.20,
            bonusLabel: '+2 Finition, -20% Rebonds',
            desc: 'Pointes texturées qui mordent le sisal près des fils métalliques.'
        },
        {
            id: 'shaft_titanium', category: 'shaft', name: 'Tiges Titane Pro', icon: '⚙️', price: 1200,
            bonuses: { stability: 3, mental: 0, velocity: 3, clutch: 0, resistance: 0 },
            bounceReduction: 0.40,
            bonusLabel: '+3 Stab, +3 Cad, -40% Rebonds',
            desc: 'Tiges usinées réduisant les déviations aérodynamiques et les bounce-outs.'
        },
        {
            id: 'shaft_swiss', category: 'shaft', name: 'Pointes Laser Swiss', icon: '💎', price: 2800,
            bonuses: { stability: 3, mental: 0, velocity: 0, clutch: 5, resistance: 0 },
            bounceReduction: 0.60,
            bonusLabel: '+5 Fin, +3 Stab, -60% Rebonds',
            desc: 'Technologie Swiss Point anti-rebond : quasiment aucun bounce-out.'
        }
    ],
    accessories: [
        {
            id: 'acc_chalk', category: 'accessory', name: 'Magnésie de Doigts', icon: '💨', price: 120,
            consumableType: 'chalk', consumableAmount: 3,
            bonusLabel: '+4 Mental (3 matchs)',
            desc: 'Grip sec et assuré sur les fléchettes décisives (+3 matchs d\'effet).'
        },
        {
            id: 'acc_energy', category: 'accessory', name: 'Boisson Énergisante Pro', icon: '⚡', price: 150,
            consumableType: 'energy', consumableAmount: 35,
            bonusLabel: '+35 Énergie instant',
            desc: 'Boost immédiat d\'énergie pour enchaîner un tournoi sans fatigue.'
        },
        {
            id: 'acc_cryo', category: 'accessory', name: 'Séance Cryo & Spa', icon: '❄️', price: 400,
            consumableType: 'cryo', consumableAmount: 55,
            bonusLabel: '+55 Énergie & +18 Moral',
            desc: 'Récupération complète du bras lanceur et remise en confiance totale.'
        }
    ]
};

/* Événements Narratifs & Décisions (Conférence de Presse, Agent, Médias, Rivalité) */
const CAREER_EVENTS = [
    {
        id: 'press_confident_win',
        category: 'press',
        trigger: 'post_win',
        icon: '🎙️',
        speaker: 'Conférence de Presse TV',
        title: 'Micro tendu après votre victoire !',
        description: "Le journaliste de DartsTV vous demande si vous pensez avoir le niveau pour bousculer le Top 16 dès cette saison.",
        choices: [
            {
                label: "« Je suis là pour prendre la place de #1 ! »",
                tag: 'Audacieux',
                hint: '+Fans, +Moral, crée de l\'attente',
                effects: { fans: 180, morale: 10, xp: 60, cash: 0, energy: 0, makeRival: true, newsText: "déclare viser le sommet mondial dès cette saison !" },
                outcomeText: "Votre déclaration choc enflamme les réseaux sociaux et fait grimper votre cote auprès du public !"
            },
            {
                label: "« Respect à mon adversaire, je progresse match après match. »",
                tag: 'Modeste',
                hint: '+XP, +Moral stable, respect du circuit',
                effects: { fans: 80, morale: 6, xp: 110, cash: 0, energy: 0, newsText: "salue son adversaire avec classe après son succès." },
                outcomeText: "Les analystes saluent votre maturité professionnelle. Vous gagnez un précieux bonus d'expérience."
            },
            {
                label: "« Demandez plutôt à mon sponsor ce qu'il en pense ! »",
                tag: 'Business',
                hint: '+Cash immédiat, +Fans modérés',
                effects: { fans: 60, morale: 2, xp: 40, cash: 180, energy: 0, newsText: "soigne son image commerciale devant les caméras." },
                outcomeText: "Votre agent jubile : une prime média de 180 € tombe directement dans votre cagnotte."
            }
        ]
    },
    {
        id: 'press_title_glory',
        category: 'press',
        trigger: 'post_title',
        icon: '🏆',
        speaker: 'Interview du Champion',
        title: 'Le Trophée entre vos mains !',
        description: "Les confettis retombent sur la scène. Comment souhaitez-vous célébrer ce titre devant les caméras ?",
        choices: [
            {
                label: "Tournée générale avec les supporters !",
                tag: 'Showman',
                hint: '++Fans, +Moral, -10 Énergie',
                effects: { fans: 380, morale: 14, xp: 90, cash: -60, energy: -10, newsText: "célèbre son trophée au milieu des fans en délire !" },
                outcomeText: "Le public scande votre nom ! Vous perdez un peu d'énergie mais votre popularité explose."
            },
            {
                label: "Analyse technique à froid avec le staff",
                tag: 'Pro',
                hint: '++XP, +Moral, préserve Énergie',
                effects: { fans: 140, morale: 8, xp: 240, cash: 0, energy: 5, newsText: "affiche un professionnalisme glacial après son sacre." },
                outcomeText: "Vous capitalisez immédiatement sur votre titre pour perfectionner votre technique (+240 XP)."
            },
            {
                label: "Séance photo & shooting partenaire",
                tag: 'VIP',
                hint: '+Cash bonus, +Fans',
                effects: { fans: 190, morale: 6, xp: 80, cash: 350, energy: -4, newsText: "enchaîne les shootings VIP trophée en main." },
                outcomeText: "Les médias s'arrachent vos clichés : +350 € de droits d'image."
            }
        ]
    },
    {
        id: 'press_tough_loss',
        category: 'press',
        trigger: 'post_loss',
        icon: '📉',
        speaker: 'Zone Mixte',
        title: 'Réaction à chaud après la défaite',
        description: "La défaite est dure à avaler. Les caméras attendent votre réaction avant de quitter la salle.",
        choices: [
            {
                label: "« Je retourne m'entraîner dès ce soir. »",
                tag: 'Déterminé',
                hint: '+XP, +Moral, -6 Énergie',
                effects: { fans: 90, morale: 10, xp: 140, cash: 0, energy: -6, newsText: "promet de revenir plus fort dès la semaine prochaine." },
                outcomeText: "Votre rage de vaincre impressionne le public et restaure votre confiance."
            },
            {
                label: "« Le public était incroyable, merci à eux. »",
                tag: 'Fair-Play',
                hint: '+Fans, +Moral',
                effects: { fans: 150, morale: 8, xp: 60, cash: 0, energy: 0, newsText: "remercie chaleureusement le public malgré l'élimination." },
                outcomeText: "Belle sportivité : même dans la défaite, vous gagnez de nouveaux supporters."
            },
            {
                label: "Couper court et rentrer se reposer",
                tag: 'Récupération',
                hint: '+12 Énergie, pas de gain média',
                effects: { fans: 0, morale: 2, xp: 30, cash: 0, energy: 12, newsText: "file directement au vestiaire pour récupérer." },
                outcomeText: "Vous évitez la fatigue médiatique et préservez votre bras pour le prochain tournoi."
            }
        ]
    },
    {
        id: 'agent_exhibition',
        category: 'agent',
        trigger: 'weekly',
        icon: '🤝',
        speaker: 'Votre Agent',
        title: 'Invitation à une soirée Exhibition',
        description: "Un club privé vous propose un cachet garanti de 350 € pour disputer un mini-show ce week-end.",
        choices: [
            {
                label: "Accepter l'exhibition",
                tag: 'Cash & Fans',
                hint: '+350€, +160 Fans, -14 Énergie',
                effects: { cash: 350, fans: 160, energy: -14, morale: 6, xp: 80, newsText: "fait le spectacle lors d'une soirée exhibition à guichets fermés." },
                outcomeText: "Soirée lucrative et applaudissements nourris, au prix d'un peu de fatigue."
            },
            {
                label: "Décliner pour garder le bras frais",
                tag: 'Discipline',
                hint: '+12 Énergie, +5 Moral',
                effects: { cash: 0, fans: 0, energy: 12, morale: 5, xp: 40, newsText: "privilégie sa préparation physique avant la prochaine étape." },
                outcomeText: "Vous êtes à 100% de vos moyens physiques pour attaquer la semaine."
            }
        ]
    },
    {
        id: 'rival_trash_talk',
        category: 'rival',
        trigger: 'weekly',
        icon: '🔥',
        speaker: 'Réseaux Sociaux',
        title: 'Pique d\'un adversaire sur les réseaux !',
        description: "Un joueur du circuit laisse entendre que votre classement actuel est surtout dû à un tableau favorable.",
        choices: [
            {
                label: "Répondre avec humour et défi",
                tag: 'Show',
                hint: '+220 Fans, +8 Moral, +2 Mental prochain match',
                effects: { fans: 220, morale: 8, xp: 50, cash: 0, energy: 0, nextMatchBonus: { label: '+2 Mental (Défi)', stability: 0, mental: 2, clutch: 0 }, newsText: "réplique avec panache à une provocation sur les réseaux !" },
                outcomeText: "Les fans adorent cette rivalité naissante et vous abordez le prochain match gonflé à bloc !"
            },
            {
                label: "Ignorer et répondre sur la cible",
                tag: 'Glacial',
                hint: '+120 XP, +1 Stabilité prochain match',
                effects: { fans: 60, morale: 5, xp: 120, cash: 0, energy: 0, nextMatchBonus: { label: '+1 Stabilité (Focus)', stability: 1, mental: 0, clutch: 0 }, newsText: "reste imperturbable face aux provocations." },
                outcomeText: "Votre calme olympien renforce votre concentration pour le prochain tournoi."
            }
        ]
    },
    {
        id: 'media_clinic',
        category: 'media',
        trigger: 'weekly',
        icon: '📺',
        speaker: 'Académie Nationale',
        title: 'Masterclass avec des jeunes espoirs',
        description: "La fédération vous invite à animer un atelier fléchettes pour les jeunes de votre région.",
        choices: [
            {
                label: "Participer bénévolement",
                tag: 'Populaire',
                hint: '+250 Fans, +12 Moral, -8 Énergie',
                effects: { fans: 250, morale: 12, xp: 90, cash: 0, energy: -8, newsText: "inspire la relève lors d'un atelier fédéral." },
                outcomeText: "Un moment humain fort qui vous attire la sympathie de tout le pays !"
            },
            {
                label: "Envoyer un message vidéo & rester s'entraîner",
                tag: 'Focus',
                hint: '+110 XP, +50 Fans',
                effects: { fans: 50, morale: 3, xp: 110, cash: 0, energy: -2, newsText: "adresse un message d'encouragement avant sa séance d'entraînement." },
                outcomeText: "Compromis efficace entre image publique et travail technique."
            }
        ]
    },
    {
        id: 'physio_alert',
        category: 'agent',
        trigger: 'weekly',
        icon: '🩺',
        speaker: 'Équipe Médicale',
        title: 'Légère raideur au coude lanceur',
        description: "L'enchaînement des matchs commence à tirer sur votre avant-bras. Que décidez-vous ?",
        choices: [
            {
                label: "Séance ostéo express (120 €)",
                tag: 'Soin Pro',
                hint: '-120€, +25 Énergie, +6 Moral',
                effects: { cash: -120, fans: 0, energy: 25, morale: 6, xp: 30, newsText: "investit dans une séance de soin préventif." },
                outcomeText: "Votre bras retrouve toute sa souplesse immédiatement !"
            },
            {
                label: "Glace & étirements maison (Gratuit)",
                tag: 'Prudent',
                hint: '+10 Énergie, gratuit',
                effects: { cash: 0, fans: 0, energy: 10, morale: 0, xp: 40, newsText: "gère sa récupération avec des étirements ciblés." },
                outcomeText: "Suffisant pour limiter la gêne sans toucher au budget."
            }
        ]
    },
    {
        id: 'pub_challenge_night',
        category: 'media',
        trigger: 'weekly',
        icon: '🍺',
        speaker: 'Soirée des Champions',
        title: 'Défi "9-Darts" dans un pub partenaire',
        description: "Un pub historique vous met au défi de battre le record de la maison devant une foule en liesse.",
        choices: [
            {
                label: "Relever le défi devant la foule !",
                tag: 'Spectacle',
                hint: '+200€, +180 Fans, -10 Énergie',
                effects: { cash: 200, fans: 180, energy: -10, morale: 10, xp: 100, newsText: "enflamme un pub historique lors d'un défi spécial." },
                outcomeText: "Ambiance incroyable ! Vous repartez avec le cachet et une belle cote de popularité."
            },
            {
                label: "Rester concentré sur le circuit officiel",
                tag: 'Sérieux',
                hint: '+80 XP, +8 Énergie',
                effects: { cash: 0, fans: 20, energy: 8, morale: 2, xp: 80, newsText: "garde toute son énergie pour le classement Order of Merit." },
                outcomeText: "Vous arrivez frais et dispos pour l'étape de la semaine."
            }
        ]
    },
    {
        id: 'equipment_prototype',
        category: 'sponsor',
        trigger: 'weekly',
        icon: '🔬',
        speaker: 'Ingénieur Aéro',
        title: 'Test de fûts prototypes',
        description: "Un fabricant vous propose d'essayer un alliage équilibré en avant-première lors d'une session privée.",
        choices: [
            {
                label: "Tester les prototypes en studio",
                tag: 'Tech',
                hint: '+150 XP, +3 Stabilité prochain match, -6 Énergie',
                effects: { cash: 0, fans: 40, energy: -6, morale: 5, xp: 150, nextMatchBonus: { label: '+3 Stabilité (Proto)', stability: 3, mental: 0, clutch: 0 }, newsText: "collabore sur de nouveaux fûts haute précision." },
                outcomeText: "Le grip est surprenant ! Vos groupements gagnent en régularité pour le prochain match."
            },
            {
                label: "Rester fidèle à vos fléchettes actuelles",
                tag: 'Constance',
                hint: '+60 XP, +4 Moral',
                effects: { cash: 0, fans: 15, energy: 0, morale: 4, xp: 60, newsText: "privilégie la confiance dans son matériel éprouvé." },
                outcomeText: "Pas de risque inutile : vos repères restent intacts."
            }
        ]
    },
    {
        id: 'tv_podcast',
        category: 'media',
        trigger: 'post_win',
        icon: '🎙️',
        speaker: 'On the Oche Podcast',
        title: 'Invitation plateau après votre succès',
        description: "Les consultants veulent débriefer votre victoire en direct devant 40 000 auditeurs.",
        choices: [
            {
                label: "Partager vos secrets de finition",
                tag: 'Charisme',
                hint: '+280 Fans, +150€, +6 Moral',
                effects: { cash: 150, fans: 280, energy: -4, morale: 6, xp: 70, newsText: "séduit le public dans le célèbre podcast du circuit." },
                outcomeText: "Votre aisance au micro fait exploser votre cote de popularité !"
            },
            {
                label: "Garder le mystère et filer récupérer",
                tag: 'Discret',
                hint: '+10 Énergie, +80 XP',
                effects: { cash: 0, fans: 40, energy: 10, morale: 2, xp: 80, newsText: "préfère la discrétion pour préparer le prochain tour." },
                outcomeText: "Récupération maximale avant les matchs décisifs."
            }
        ]
    },
    {
        id: 'rival_press_duel',
        category: 'rival',
        trigger: 'weekly',
        icon: '🔥',
        speaker: 'Conférence de Presse',
        title: 'Un rival doute de votre mental',
        description: "Un concurrent direct affirme que vous craquez quand il faut conclure sur les doubles.",
        choices: [
            {
                label: "Promettre un finish clinique !",
                tag: 'Confiance',
                hint: '+190 Fans, +4 Finition prochain match',
                effects: { cash: 0, fans: 190, energy: 0, morale: 8, xp: 90, nextMatchBonus: { label: '+4 Finition (Défi)', stability: 0, mental: 0, clutch: 4 }, newsText: "lance un avertissement clair sur ses qualités de finisseur." },
                outcomeText: "La pression vous galvanise : vos doubles seront redoutables."
            },
            {
                label: "Sourire calmement face aux caméras",
                tag: 'Sang-froid',
                hint: '+3 Mental prochain match, +80 XP',
                effects: { cash: 0, fans: 70, energy: 4, morale: 5, xp: 80, nextMatchBonus: { label: '+3 Mental (Zen)', stability: 0, mental: 3, clutch: 0 }, newsText: "répond par un calme glacial aux piques d'un rival." },
                outcomeText: "Vous restez imperturbable, votre zone Focus semble plus large que jamais."
            }
        ]
    },
    {
        id: 'charity_exhibition',
        category: 'media',
        trigger: 'post_title',
        icon: '🤝',
        speaker: 'Fondation Sport',
        title: 'Match d’exhibition caritatif',
        description: "Votre récent titre attire les projecteurs : on vous propose un duel amical pour une bonne cause.",
        choices: [
            {
                label: "Jouer le jeu à fond devant les fans",
                tag: 'Légende',
                hint: '+450 Fans, +15 Moral, -8 Énergie',
                effects: { cash: 0, fans: 450, energy: -8, morale: 15, xp: 140, newsText: "offre un spectacle mémorable lors d'un gala caritatif." },
                outcomeText: "Standing ovation ! Votre aura sur le circuit grandit d'un coup."
            },
            {
                label: "Faire un don de 200€ et remercier",
                tag: 'Généreux',
                hint: '-200€, +320 Fans, +6 Énergie',
                effects: { cash: -200, fans: 320, energy: 6, morale: 10, xp: 80, newsText: "soutient généreusement une cause locale." },
                outcomeText: "Geste très apprécié qui préserve aussi votre fraîcheur physique."
            }
        ]
    },
    {
        id: 'travel_delay',
        category: 'agent',
        trigger: 'weekly',
        icon: '✈️',
        speaker: 'Logistique Tour',
        title: 'Vol retardé avant l’étape',
        description: "Votre vol vers la ville du tournoi accuse quatre heures de retard. Comment gérer l'attente ?",
        choices: [
            {
                label: "Prendre le salon VIP pour se reposer (90€)",
                tag: 'Confort',
                hint: '-90€, +12 Énergie, +5 Moral',
                effects: { cash: -90, fans: 0, energy: 12, morale: 5, xp: 30, newsText: "gère sereinement les aléas des déplacements pro." },
                outcomeText: "Vous arrivez reposé et prêt à en découdre sur la scène."
            },
            {
                label: "Étudier les checkouts sur tablette",
                tag: 'Studieux',
                hint: '+130 XP, -4 Énergie',
                effects: { cash: 0, fans: 0, energy: -4, morale: 2, xp: 130, newsText: "met à profit son temps de trajet pour réviser ses tables de finition." },
                outcomeText: "Quelques heures de sommeil en moins, mais vos combinaisons sont limpides."
            }
        ]
    },
    {
        id: 'comeback_pep_talk',
        category: 'agent',
        trigger: 'post_loss',
        icon: '💪',
        speaker: 'Votre Coach',
        title: 'Analyse vidéo après la défaite',
        description: "Cette défaite laisse un goût amer, mais votre coach a repéré un détail clé dans votre geste.",
        choices: [
            {
                label: "Travailler le relâchement immédiatement",
                tag: 'Réaction',
                hint: '+180 XP, +3 Stabilité prochain match',
                effects: { cash: 0, fans: 30, energy: -5, morale: 8, xp: 180, nextMatchBonus: { label: '+3 Stabilité (Correction)', stability: 3, mental: 0, clutch: 0 }, newsText: "corrige un détail technique juste après une défaite." },
                outcomeText: "Le déclic est immédiat ! Vous avez hâte de rejouer."
            },
            {
                label: "Couper 24h pour vider la tête",
                tag: 'Sagesse',
                hint: '+18 Énergie, +10 Moral',
                effects: { cash: 0, fans: 0, energy: 18, morale: 10, xp: 50, newsText: "prend du recul pour repartir sur des bases fraîches." },
                outcomeText: "La pression retombe et l'envie revient naturellement."
            }
        ]
    },
    {
        id: 'sponsor_shoot',
        category: 'sponsor',
        trigger: 'weekly',
        icon: '📸',
        speaker: 'Partenaire Commercial',
        title: 'Tournage d’un spot publicitaire',
        description: "Une marque souhaite tourner une courte vidéo promotionnelle avec vous avant le tournoi de la semaine.",
        choices: [
            {
                label: "Faire le tournage complet (Cachet garanti)",
                tag: 'Business',
                hint: '+280€, +210 Fans, -8 Énergie',
                effects: { cash: 280, fans: 210, energy: -8, morale: 5, xp: 50, newsText: "tourne une campagne publicitaire remarquée par les fans." },
                outcomeText: "Le tournage est un succès : un joli cachet et de nouveaux supporters !"
            },
            {
                label: "Envoyer une courte vidéo depuis l’entraînement",
                tag: 'Équilibre',
                hint: '+110€, +80 XP',
                effects: { cash: 110, fans: 65, energy: -2, morale: 3, xp: 80, newsText: "concilie obligations médias et préparation sérieuse." },
                outcomeText: "Votre professionnalisme satisfait la marque sans entamer votre fraîcheur."
            }
        ]
    },
    {
        id: 'sponsor_bonus_challenge',
        category: 'sponsor',
        trigger: 'post_win',
        icon: '💼',
        speaker: 'Responsable Sponsoring',
        title: 'Prime média après votre victoire',
        description: "Vos récents résultats attirent les caméras ! Un sponsor propose un bonus d'interview à chaud.",
        choices: [
            {
                label: "Mettre en avant votre matériel et vos partenaires",
                tag: 'Sponsor+',
                hint: '+240€, +90 Fans',
                effects: { cash: 240, fans: 90, energy: -3, morale: 5, xp: 45, newsText: "valorise ses sponsors en interview d'après-match." },
                outcomeText: "Vos sponsors adorent votre loyauté et versent une prime immédiate !"
            },
            {
                label: "Dédier la victoire au public et à l'équipe",
                tag: 'Populaire',
                hint: '+220 Fans, +8 Moral, +70 XP',
                effects: { cash: 40, fans: 220, energy: 0, morale: 8, xp: 70, newsText: "remercie chaleureusement les supporters après sa victoire." },
                outcomeText: "Le public scande votre nom et votre capital sympathie s'envole !"
            }
        ]
    },
    {
        id: 'tv_301_hype',
        category: 'media',
        trigger: 'weekly',
        icon: '⚡',
        speaker: 'Darts TV Studio',
        title: 'Focus sur les formats rapides 301',
        description: "La chaîne prépare un sujet spécial sur la montée en puissance des tournois 301 express.",
        choices: [
            {
                label: "Faire une démonstration de checkout 301 en direct",
                tag: 'Spectacle',
                hint: '+160€, +170 Fans, +2 Finition prochain match',
                effects: { cash: 160, fans: 170, energy: -5, morale: 6, xp: 90, nextMatchBonus: { label: '+2 Finition (Show TV 301)', stability: 0, mental: 0, clutch: 2 }, newsText: "fait le show en direct sur le format 301." },
                outcomeText: "Démonstration clinique en plateau ! Votre confiance sur les doubles est au top."
            },
            {
                label: "Analyser les statistiques du circuit à l'antenne",
                tag: 'Analyste',
                hint: '+140 XP, +80 Fans',
                effects: { cash: 70, fans: 80, energy: 0, morale: 4, xp: 140, newsText: "impressionne les consultants par son sens tactique." },
                outcomeText: "Votre lecture du jeu impressionne tout le studio !"
            }
        ]
    },
    {
        id: 'flash_dubai_gala',
        category: 'flash_offer',
        trigger: 'flash_offer',
        icon: '✈️',
        speaker: 'Offre Éclair · Dubaï',
        title: 'Gala privé sous les projecteurs de Dubaï',
        description: "Un promoteur vous offre un gros chèque pour un show ce week-end, mais le vol aller-retour va entamer votre fraîcheur.",
        choices: [
            {
                label: "Accepter le chèque et prendre l'avion",
                tag: 'Offre Éclair',
                hint: '++Cash · +14 Hype · -20 Forme · -6 Santé',
                effects: { cash: 950, fans: 220, hype: 14, energy: -20, health: -6, morale: 6, xp: 70, newsText: "s'offre une escapade dorée au gala de Dubaï !" },
                outcomeText: "Les projecteurs et le cachet sont énormes, même si le décalage horaire pèse sur le bras."
            },
            {
                label: "Rester s'entraîner en Europe pour le classement",
                tag: 'Sportif',
                hint: '+150 XP · +8 Confiance · préserve la forme',
                effects: { cash: 0, fans: 30, hype: -2, energy: 5, health: 4, morale: 8, xp: 150, newsText: "décline l'argent facile pour privilégier le classement mondial." },
                outcomeText: "Les puristes saluent votre sérieux. Vous gagnez un beau bloc d'expérience."
            }
        ]
    },
    {
        id: 'flash_beer_ad',
        category: 'flash_offer',
        trigger: 'flash_offer',
        icon: '🍺',
        speaker: 'Offre Éclair · TV',
        title: 'Publicité décalée pour une brasserie',
        description: "Une marque veut tourner un spot humoristique avec vous en peignoir devant une cible. Le buzz est garanti.",
        choices: [
            {
                label: "Jouer le jeu et tourner la pub",
                tag: 'Buzz',
                hint: '+420 € · +18 Hype · +250 Fans · -8 Forme',
                effects: { cash: 420, fans: 250, hype: 18, energy: -8, morale: -4, xp: 50, newsText: "crée le buzz avec une pub totalement décalée !" },
                outcomeText: "La vidéo tourne en boucle sur les réseaux : votre notoriété s'envole d'un coup."
            },
            {
                label: "Refuser pour garder une image sérieuse",
                tag: 'Image Pro',
                hint: '+8 Confiance · +90 XP',
                effects: { cash: 0, fans: 20, hype: -2, energy: 4, morale: 8, xp: 90, newsText: "refuse une pub potache pour rester concentré sur le jeu." },
                outcomeText: "Votre sérieux rassure les consultants : votre confiance reste intacte."
            }
        ]
    },
    {
        id: 'flash_underground_bet',
        category: 'flash_offer',
        trigger: 'flash_offer',
        icon: '🎲',
        speaker: 'Offre Éclair · Backstage',
        title: 'Défi à gros enjeux dans l\'arrière-salle',
        description: "Deux pros vous provoquent sur un 301 sec à 220 € la mise. Si vous gagnez, le pactole est énorme.",
        choices: [
            {
                label: "Tenter le quitte ou double (Risque 60/40)",
                tag: 'Risque',
                hint: '60% : ++Cash, +18 Hype · 40% : -220 €, -10 Confiance',
                risk: {
                    chance: 0.60,
                    successText: "Checkout clinique au buzzer ! Vous raflez la mise et tout le vestiaire en parle.",
                    failText: "Le double vous échappe d'un millimètre... Vous laissez 220 € sur la table.",
                    successEffects: { cash: 850, fans: 120, hype: 18, energy: -8, health: 0, morale: 10, xp: 140, newsText: "remporte un défi backstage fou face aux cadors !" },
                    failEffects: { cash: -220, fans: -20, hype: 4, energy: -10, health: -8, morale: -10, xp: 60, newsText: "perd un pari tendu en coulisses après le tournoi." }
                }
            },
            {
                label: "Décliner et préserver votre capital",
                tag: 'Sage',
                hint: '+6 Santé · +60 XP',
                effects: { cash: 0, fans: 0, hype: 0, energy: 6, health: 6, morale: 2, xp: 60, newsText: "évite les paris inutiles en coulisses." },
                outcomeText: "Zéro risque inutile : vous gardez vos économies et votre énergie."
            }
        ]
    },
    {
        id: 'flash_custom_tungsten',
        category: 'flash_offer',
        trigger: 'flash_offer',
        icon: '🎯',
        speaker: 'Offre Éclair · Artisan',
        title: 'Série limitée à ton nom chez un fabricant',
        description: "Un artisan anglais veut sortir 500 coffrets avec ton surnom dès cette semaine.",
        choices: [
            {
                label: "Signer le contrat express",
                tag: 'Cash & Gear',
                hint: '+550 € · +12 Hype · +3 Finition prochain match',
                effects: { cash: 550, fans: 140, hype: 12, energy: -4, morale: -5, xp: 75, nextMatchBonus: { label: '+3 Finition (Proto)', stability: 0, mental: 0, clutch: 3 }, newsText: "lance une édition limitée de fléchettes à son effigie." },
                outcomeText: "Les coffrets partent en quelques heures et le nouvel équilibre du fût vous donne confiance sur les doubles."
            },
            {
                label: "Attendre d'avoir un plus gros statut",
                tag: 'Patience',
                hint: '+8 Confiance · +80 XP',
                effects: { cash: 0, fans: 20, hype: 0, energy: 0, morale: 8, xp: 80, newsText: "repousse les sollicitations commerciales pour se concentrer sur le terrain." },
                outcomeText: "Vous gardez vos repères actuels sans céder à la précipitation."
            }
        ]
    },
    {
        id: 'life_party_eve',
        category: 'life',
        trigger: 'weekly',
        icon: '🍻',
        speaker: 'Vie du Circuit',
        title: 'Troisième mi-temps animée à l\'hôtel',
        description: "Les autres joueurs célèbrent un anniversaire au pub du coin la veille du tournoi. Y allez-vous ?",
        choices: [
            {
                label: "Sortir avec le groupe pour décompresser",
                tag: 'Ambiance',
                hint: '+14 Confiance · +12 Hype · -18 Forme · -7 Santé',
                effects: { cash: -70, fans: 90, hype: 12, energy: -18, health: -7, morale: 14, xp: 50, newsText: "met l'ambiance au pub des joueurs avant l'étape." },
                outcomeText: "Soirée mémorable ! La tête est légère, mais le réveil pique un peu."
            },
            {
                label: "Rester au calme et dormir tôt",
                tag: 'Hygiène',
                hint: '+14 Forme · +10 Santé · -4 Hype',
                effects: { cash: 0, fans: 0, hype: -4, energy: 14, health: 10, morale: 4, xp: 60, newsText: "s'impose une discipline de fer loin des soirées du circuit." },
                outcomeText: "Nuit complète et bras frais : vous êtes prêt physiquement."
            }
        ]
    },
    {
        id: 'life_elbow_strain',
        category: 'health',
        trigger: 'weekly',
        icon: '🩹',
        speaker: 'Alerte Physique',
        title: 'Douleur au coude au réveil',
        description: "Une inflammation tire sur le tendon quand vous armez le bras. Comment réagissez-vous ?",
        choices: [
            {
                label: "Serrer les dents sous strap (Risque 55/45)",
                tag: 'Risque',
                hint: '55% : +120 XP, +3 Finition · 45% : Blessure 2 sem.',
                risk: {
                    chance: 0.55,
                    successText: "L'échauffement passe la douleur : vous gardez du rythme et gagnez en dureté mentale.",
                    failText: "Mauvais calcul : la tendinite s'aggrave (2 semaines de gêne).",
                    successEffects: { cash: 0, fans: 60, hype: 4, energy: -6, health: -4, morale: 6, xp: 120, nextMatchBonus: { label: '+3 Finition (Mental)', stability: 0, mental: 0, clutch: 3 }, newsText: "serre les dents malgré une gêne au coude." },
                    failEffects: { cash: 0, fans: 0, hype: -2, energy: -10, health: -14, morale: -6, injuryWeeks: 2, xp: 40, newsText: "souffre d'une tendinite au coude qui gêne son geste." }
                }
            },
            {
                label: "Payer un spécialiste & soigner (150 €)",
                tag: 'Soin',
                hint: '-150 € · +22 Santé · +12 Forme',
                effects: { cash: -150, fans: 0, hype: 0, energy: 12, health: 22, injuryWeeks: 0, morale: 5, xp: 40, newsText: "prend soin de son bras lanceur chez un kiné spécialisé." },
                outcomeText: "Séance efficace : l'inflammation disparaît et votre santé remonte vite."
            }
        ]
    },
    {
        id: 'life_move_london',
        category: 'life',
        trigger: 'weekly',
        icon: '🎓',
        speaker: 'Choix de Carrière',
        title: 'Stage intensif près de Londres',
        description: "Un ancien champion organise 4 jours d'entraînement à huis clos près d'Alexandra Palace.",
        choices: [
            {
                label: "Financer le stage (320 €)",
                tag: 'Progrès',
                hint: '-320 € · +1 Mental permanent · +220 XP · +10 Hype',
                effects: { cash: -320, fans: 80, hype: 10, energy: -10, health: 0, morale: 6, xp: 220, statBoost: { key: 'mental', amount: 1 }, newsText: "part s'entraîner à Londres auprès des cadors." },
                outcomeText: "Immersion totale ! Votre sang-froid progresse durablement (+1 Mental)."
            },
            {
                label: "Rester en famille pour souffler",
                tag: 'Équilibre',
                hint: '+14 Confiance · +12 Santé',
                effects: { cash: 0, fans: 0, hype: -2, energy: 10, health: 12, morale: 14, xp: 50, newsText: "recharge ses batteries auprès de ses proches." },
                outcomeText: "Vous retrouvez le sourire et un équilibre mental précieux."
            }
        ]
    },
    {
        id: 'life_fan_encounter',
        category: 'life',
        trigger: 'post_loss',
        icon: '🤝',
        speaker: 'Sortie de Salle',
        title: 'Un jeune fan vous attend sous la pluie',
        description: "Malgré la défaite, un gamin tend son jeu de fléchettes pour un autographe et une photo.",
        choices: [
            {
                label: "Prendre 20 minutes pour discuter et signer",
                tag: 'Cœur',
                hint: '+240 Fans · +12 Hype · +10 Confiance',
                effects: { cash: 0, fans: 240, hype: 12, energy: -4, health: 2, morale: 10, xp: 60, newsText: "prend le temps avec un jeune fan malgré sa défaite." },
                outcomeText: "La scène devient virale : tout le circuit salue votre classe."
            },
            {
                label: "Signer vite et filer récupérer",
                tag: 'Pressé',
                hint: '+10 Forme · -6 Hype',
                effects: { cash: 0, fans: -20, hype: -6, energy: 10, health: 4, morale: 0, xp: 30, newsText: "quitte rapidement la salle après son élimination." },
                outcomeText: "Vous récupérez plus vite, même si certains supporters restent déçus."
            }
        ]
    },
    {
        id: 'rival_secret_practice',
        category: 'rival',
        trigger: 'post_win',
        icon: '🎯',
        speaker: 'Vestiaire',
        title: 'Session d\'entraînement privée face à un rival',
        description: "Votre adversaire du jour vous propose de rester 1 heure après la fermeture pour bosser les doubles ensemble.",
        choices: [
            {
                label: "Accepter le duel d'entraînement",
                tag: 'Technique',
                hint: '+210 XP · +3 Stabilité prochain match · +6 Hype · -10 Forme',
                effects: { cash: 0, fans: 70, hype: 6, energy: -10, health: 0, morale: 6, xp: 210, nextMatchBonus: { label: '+3 Stabilité (Duel)', stability: 3, mental: 0, clutch: 0 }, newsText: "enchaîne une session secrète à huis clos." },
                outcomeText: "Une heure intense sans caméras qui affûte vos groupements."
            },
            {
                label: "Garder vos secrets et rentrer",
                tag: 'Prudent',
                hint: '+8 Confiance · +6 Forme',
                effects: { cash: 0, fans: 0, hype: 0, energy: 6, health: 4, morale: 8, xp: 60, newsText: "préfère garder ses réglages secrets." },
                outcomeText: "Pas de carte dévoilée, et vous gardez de la fraîcheur."
            }
        ]
    },
    {
        id: 'life_media_clash',
        category: 'press',
        trigger: 'post_win',
        icon: '🎙️',
        speaker: 'Plateau TV',
        title: 'Un consultant doute de votre plafond',
        description: "En direct, un ancien joueur déclare que vous n'avez pas encore les épaules pour le Top 16.",
        choices: [
            {
                label: "Répliquer sèchement devant les caméras",
                tag: 'Clash TV',
                hint: '+20 Hype · +260 Fans · +6 Confiance',
                effects: { cash: 0, fans: 260, hype: 20, energy: -4, health: 0, morale: 6, xp: 75, makeRival: true, newsText: "recadre un consultant TV en direct !" },
                outcomeText: "La séquence fait le tour des réseaux en 10 minutes : votre cote explose."
            },
            {
                label: "Sourire et laisser parler les résultats",
                tag: 'Classe',
                hint: '+130 XP · +10 Confiance · +4 Santé',
                effects: { cash: 0, fans: 90, hype: 4, energy: 2, health: 4, morale: 10, xp: 130, newsText: "répond par un sourire glacial aux critiques TV." },
                outcomeText: "Calme olympien : vous transformez la critique en motivation."
            }
        ]
    }
];

/* Succès / Trophées Spéciaux de Carrière (12) */
const CAREER_ACHIEVEMENTS = [
    { id: 'first_win',    icon: '🎯', title: 'Premier Sang',          desc: 'Remporter votre premier match officiel en carrière.', xp: 120, cash: 100 },
    { id: 'first_title',  icon: '🏆', title: 'Premier Trophée',       desc: 'Soulever un titre de tournoi.',                        xp: 250, cash: 300 },
    { id: 'hit_180',      icon: '💯', title: '180 Club',              desc: 'Réussir un maximum 180 en match officiel.',             xp: 220, cash: 250 },
    { id: 'ton_checkout', icon: '⚡', title: 'Finisseur d’Élite',     desc: 'Réussir un checkout de 100 ou plus.',                  xp: 240, cash: 280 },
    { id: 'win_streak_5', icon: '🔥', title: 'Série Infernale',       desc: 'Enchaîner 5 victoires consécutives.',                  xp: 280, cash: 350 },
    { id: 'rival_slayer', icon: '⚔️', title: 'Roi du Duel',           desc: 'Battre un rival déclaré sur la scène.',                xp: 260, cash: 300 },
    { id: 'top_100',      icon: '📈', title: 'Entrée dans le Top 100',desc: 'Atteindre le Top 100 du classement mondial.',          xp: 300, cash: 400 },
    { id: 'top_32',       icon: '🌍', title: 'Tête de Série Top 32',  desc: 'Intégrer le Top 32 mondial Order of Merit.',           xp: 450, cash: 750 },
    { id: 'top_10',       icon: '💎', title: 'Gratin Mondial Top 10', desc: 'Entrer dans le Top 10 mondial.',                       xp: 700, cash: 1500 },
    { id: 'major_winner', icon: '🌟', title: 'Champion Majeur',       desc: 'Remporter un tournoi de catégorie Majeur.',            xp: 800, cash: 2000 },
    { id: 'gold_drill',   icon: '🥇', title: 'Perfection à l’Atelier',desc: 'Obtenir une médaille d’Or sur un atelier 9 fléchettes.',xp: 220, cash: 200 },
    { id: 'world_champ',  icon: '👑', title: 'Roi d’Ally Pally',      desc: 'Remporter le Championnat du Monde à Londres.',         xp: 1500, cash: 5000 }
];

/* Défis Bonus Pré-Match (6) */
const CAREER_MATCH_CHALLENGES = [
    { id: 'avg_55',       icon: '📊', label: 'Moyenne >= 55 pts',             metric: 'avg3',         target: 55,  cash: 160, xp: 140, fans: 45 },
    { id: 'one_ton',      icon: '💥', label: 'Réussir au moins 2 volées 100+', metric: 'tons',         target: 2,   cash: 180, xp: 150, fans: 55 },
    { id: 'hit_t20_2',    icon: '🎯', label: 'Planter au moins 2 Triples 20', metric: 'triple20s',    target: 2,   cash: 170, xp: 145, fans: 50 },
    { id: 'best_turn_100',icon: '🚀', label: 'Claquer une volée à 100+ pts',  metric: 'bestTurn',     target: 100, cash: 150, xp: 130, fans: 40 },
    { id: 'checkout_60',  icon: '⚡', label: 'Checkout gagnant >= 60 pts',    metric: 'winCheckout',  target: 60,  cash: 240, xp: 200, fans: 80 },
    { id: 'dominant_win', icon: '👑', label: 'Gagner le match',               metric: 'winMatch',     target: 1,   cash: 130, xp: 110, fans: 35 }
];

/* Répliques de Rivalité avant match */
const CAREER_RIVAL_QUOTES = [
    "Tu prends des points contre les amateurs, mais ce soir la scène m'appartient.",
    "J'ai déjà repéré ton point faible sur les doubles. Bonne chance...",
    "Nos derniers duels ont laissé des traces. Ce soir on règle ça sur la cible !",
    "Le public scande ton nom, mais c'est moi qui vais soulever ce trophée.",
    "Ne cligne pas des yeux sur le T20, je compte boucler ça en deux temps.",
    "Rien de personnel, mais tu es sur ma route vers le sommet du classement !"
];
