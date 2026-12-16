/* DARTS PRO v2 — Constantes de jeu : géométrie de la cible et routes de checkout.
   Propriétaire : équipe gameplay. Voir ARCHITECTURE.md.
   Les globales DARTBOARD_NUMBERS et RINGS (héritées de la v1) restent disponibles ;
   tout est aussi exposé sur DP.Const. */

/* Ordre des secteurs dans le sens horaire, en partant du haut (le 20). */
const DARTBOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

/* Rayons normalisés (1.0 = bord extérieur de l'anneau double). */
const RINGS = {
    INNER_BULL: 0.042,   // BULL (50)
    OUTER_BULL: 0.105,   // 25
    TRIPLE_IN:  0.575,
    TRIPLE_OUT: 0.640,
    DOUBLE_IN:  0.935,
    DOUBLE_OUT: 1.000
};

/* Routes de checkout standard (double out, 3 fléchettes) pour tous les scores finissables.
   Simples notés "20", 25 = bull extérieur, BULL = 50. Impossibles : 159, 162, 163, 165, 166, 168, 169. */
const CHECKOUT_TABLE = {
    170: 'T20 T20 BULL', 167: 'T20 T19 BULL', 164: 'T20 T18 BULL', 161: 'T20 T17 BULL',
    160: 'T20 T20 D20', 158: 'T20 T20 D19', 157: 'T20 T19 D20', 156: 'T20 T20 D18',
    155: 'T20 T19 D19', 154: 'T20 T18 D20', 153: 'T20 T19 D18', 152: 'T20 T20 D16',
    151: 'T20 T17 D20', 150: 'T20 T18 D18', 149: 'T20 T19 D16', 148: 'T20 T16 D20',
    147: 'T20 T17 D18', 146: 'T20 T18 D16', 145: 'T20 T15 D20', 144: 'T20 T20 D12',
    143: 'T20 T17 D16', 142: 'T20 T14 D20', 141: 'T20 T19 D12', 140: 'T20 T20 D10',
    139: 'T20 T13 D20', 138: 'T20 T18 D12', 137: 'T20 T19 D10', 136: 'T20 T20 D8',
    135: 'T20 T17 D12', 134: 'T20 T14 D16', 133: 'T20 T19 D8', 132: 'T20 T16 D12',
    131: 'T20 T13 D16', 130: 'T20 T18 D8', 129: 'T19 T16 D12', 128: 'T18 T14 D16',
    127: 'T20 T17 D8', 126: 'T19 T19 D6', 125: '25 T20 D20', 124: 'T20 T16 D8',
    123: 'T19 T16 D9', 122: 'T18 T20 D4', 121: 'T20 T11 D14', 120: 'T20 20 D20',
    119: 'T19 T12 D13', 118: 'T20 18 D20', 117: 'T20 17 D20', 116: 'T20 16 D20',
    115: 'T20 15 D20', 114: 'T20 14 D20', 113: 'T20 13 D20', 112: 'T20 12 D20',
    111: 'T20 11 D20', 110: 'T20 BULL', 109: 'T20 9 D20', 108: 'T20 16 D16',
    107: 'T19 BULL', 106: 'T20 10 D18', 105: 'T20 13 D16', 104: 'T18 BULL',
    103: 'T19 10 D18', 102: 'T20 10 D16', 101: 'T17 BULL', 100: 'T20 D20',
    99: 'T19 10 D16', 98: 'T20 D19', 97: 'T19 D20', 96: 'T20 D18',
    95: 'T19 D19', 94: 'T18 D20', 93: 'T19 D18', 92: 'T20 D16',
    91: 'T17 D20', 90: 'T20 D15', 89: 'T19 D16', 88: 'T16 D20',
    87: 'T17 D18', 86: 'T18 D16', 85: 'T15 D20', 84: 'T20 D12',
    83: 'T17 D16', 82: 'BULL D16', 81: 'T19 D12', 80: 'T20 D10',
    79: 'T19 D11', 78: 'T18 D12', 77: 'T19 D10', 76: 'T20 D8',
    75: 'T17 D12', 74: 'T14 D16', 73: 'T19 D8', 72: 'T16 D12',
    71: 'T13 D16', 70: 'T18 D8', 69: 'T19 D6', 68: 'T20 D4',
    67: 'T17 D8', 66: 'T10 D18', 65: 'T19 D4', 64: 'T16 D8',
    63: 'T13 D12', 62: 'T10 D16', 61: 'T15 D8', 60: '20 D20',
    59: '19 D20', 58: '18 D20', 57: '17 D20', 56: '16 D20',
    55: '15 D20', 54: '14 D20', 53: '13 D20', 52: '12 D20',
    51: '11 D20', 50: 'BULL', 49: '9 D20', 48: '16 D16',
    47: '15 D16', 46: '6 D20', 45: '13 D16', 44: '4 D20',
    43: '3 D20', 42: '10 D16', 41: '9 D16', 40: 'D20',
    39: '7 D16', 38: 'D19', 37: '5 D16', 36: 'D18',
    35: '3 D16', 34: 'D17', 33: '1 D16', 32: 'D16',
    31: '15 D8', 30: 'D15', 29: '13 D8', 28: 'D14',
    27: '11 D8', 26: 'D13', 25: '9 D8', 24: 'D12',
    23: '7 D8', 22: 'D11', 21: '5 D8', 20: 'D10',
    19: '3 D8', 18: 'D9', 17: '1 D8', 16: 'D8',
    15: '7 D4', 14: 'D7', 13: '5 D4', 12: 'D6',
    11: '3 D4', 10: 'D5', 9: '1 D4', 8: 'D4',
    7: '3 D2', 6: 'D3', 5: '1 D2', 4: 'D2',
    3: '1 D1', 2: 'D1'
};

(function (DP) {
    'use strict';
    DP.Const = {
        DARTBOARD_NUMBERS,
        RINGS,
        CHECKOUT_TABLE,
        SECTOR_DEG: 18,
        /* Rayon de visée par défaut d'un simple : partie extérieure (la plus large). */
        SINGLE_AIM_RADIUS: 0.79,
        /* Demi-épaisseur d'un fil : une fléchette posée là peut rebondir. */
        WIRE_HALF_WIDTH: 0.0045,
        /* Probabilité de rebond d'une fléchette posée pile sur un fil. */
        BOUNCE_CHANCE: 0.025,
        CRICKET_NUMBERS: [20, 19, 18, 17, 16, 15, 25],
        ATC_SEQUENCE: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25]
    };
})(window.DP);
