/* ==========================================================================
   CONFIGURATION OFFICIELLE DE LA CIBLE & TABLES DE CHECKOUT
   ========================================================================== */
const DARTBOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const RINGS = {
    INNER_BULL: 0.042,   // 50 pts (Double Bull)
    OUTER_BULL: 0.105,   // 25 pts (Single Bull)
    TRIPLE_IN:  0.575,
    TRIPLE_OUT: 0.640,   // Anneau Triple
    DOUBLE_IN:  0.935,
    DOUBLE_OUT: 1.000    // Anneau Double
};

const CHECKOUT_CHART = {
    170: "T20 - T20 - Bull", 167: "T20 - T19 - Bull", 164: "T20 - T18 - Bull",
    161: "T20 - T17 - Bull", 160: "T20 - T20 - D20", 158: "T20 - T20 - D19",
    157: "T20 - T19 - D20", 156: "T20 - T20 - D18", 155: "T20 - T19 - D19",
    154: "T20 - T18 - D20", 153: "T20 - T19 - D18", 152: "T20 - T20 - D16",
    151: "T20 - T17 - D20", 150: "T20 - T18 - D18", 140: "T20 - T20 - D10",
    130: "T20 - T20 - D5",  121: "T20 - T11 - D14", 120: "T20 - 20 - D20",
    110: "T20 - 10 - D20",  100: "T20 - D20",       90: "T18 - D18",
    85: "T15 - D20",        81: "T19 - D12",        80: "T20 - D10",
    76: "T20 - D8",         72: "T16 - D12",        70: "T18 - D8",
    68: "T20 - D4",         65: "25 - D20",         64: "T16 - D8",
    60: "20 - D20",         58: "18 - D20",         56: "16 - D20",
    54: "14 - D20",         52: "12 - D20",         50: "Bull (50)",
    48: "16 - D16",         46: "6 - D20",          44: "12 - D16",
    42: "10 - D16",         40: "D20",              38: "D19",
    36: "D18",              34: "D17",              32: "D16",
    30: "D15",              28: "D14",              26: "D13",
    24: "D12",              22: "D11",              20: "D10",
    18: "D9",               16: "D8",               14: "D7",
    12: "D6",               10: "D5",               8: "D4",
    6: "D3",                4: "D2",                2: "D1"
};

function getCheckoutAdvice(score, doubleOut) {
    if (score <= 1 && doubleOut) return null;
    if (score > 170) return null;
    if (!doubleOut) {
        if (score <= 20) return `Simple ${score}`;
        if (score === 25) return "Bull 25";
        if (score === 50) return "Bullseye 50";
        if (score <= 60 && score % 3 === 0) return `T${score / 3}`;
        if (score <= 40 && score % 2 === 0) return `D${score / 2}`;
    }
    if (CHECKOUT_CHART[score]) return CHECKOUT_CHART[score];
    if (score < 40 && score % 2 === 1) return `1 - D${(score - 1) / 2}`;
    if (score > 40 && score < 60) return `${score - 40} - D20`;
    if (score > 60 && score <= 99) {
        const rem = score - 60;
        if (rem % 2 === 0 && rem <= 40) return `T20 - D${rem / 2}`;
        return `T19 - ${score - 57}`;
    }
    return null;
}

/* ==========================================================================
   THÈMES VISUELS (CIBLES & FLÉCHETTES)
   ========================================================================== */
const BOARD_THEMES = {
    pro: {
        surroundInner: '#141b2d',
        surroundOuter: '#060911',
        surroundBorder: '#e11d48',
        singleDark: '#0f141c',
        singleLight: '#f3ead8',
        ringRed: '#e11d48',
        ringGreen: '#10b981',
        wireColor: 'rgba(226, 232, 240, 0.7)',
        numberColor: '#ffffff',
        sponsors: ['GUINNESS-ISH', 'WIN-A-MAX', 'BET-CLAC', 'HEINE-KEN-PAS']
    },
    pub: {
        surroundInner: '#2e1d12',
        surroundOuter: '#140c06',
        surroundBorder: '#d97706',
        singleDark: '#1c1613',
        singleLight: '#e6d2b5',
        ringRed: '#b91c1c',
        ringGreen: '#15803d',
        wireColor: 'rgba(217, 119, 6, 0.75)',
        numberColor: '#fcd34d',
        sponsors: ['KRONEN-BOURRE', 'DESPERA-DOS', 'FDJ JETS', 'GUINNESS-ISH']
    },
    cyber: {
        surroundInner: '#0f0722',
        surroundOuter: '#05020d',
        surroundBorder: '#06b6d4',
        singleDark: '#090d16',
        singleLight: '#1e293b',
        ringRed: '#ec4899',
        ringGreen: '#06b6d4',
        wireColor: 'rgba(103, 232, 249, 0.8)',
        numberColor: '#22d3ee',
        sponsors: ['UNIBET-ÏSE', 'WIN-A-MAX', 'BET-CLAC', 'HEINE-KEN-PAS']
    },
    office: {
        surroundInner: '#334155',
        surroundOuter: '#1e293b',
        surroundBorder: '#3b82f6',
        singleDark: '#cbd5e1',
        singleLight: '#ffffff',
        ringRed: '#ef4444',
        ringGreen: '#2563eb',
        wireColor: 'rgba(71, 85, 105, 0.85)',
        numberColor: '#fef08a',
        sponsors: ['TICKET RESTO', 'PAUSE CAFÉ', 'BET-CLAC', 'KRONEN-BOURRE']
    }
};

// Répliques humoristiques pour le Drunk Mode
const DRUNK_QUIPS = [
    "Pourquoi y'a deux cibles ?!",
    "Vise celle du milieu !",
    "Qui a fait bouger le Triple 20 ?!",
    "Encore une Guinness-ish Patron !",
    "La cible tangue comme un bateau...",
    "Je vois 60 au lieu de 20, tout va bien !"
];


