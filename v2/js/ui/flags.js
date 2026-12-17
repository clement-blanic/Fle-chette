/* DARTS PRO v2 — Drapeaux en SVG inline (aucun emoji : ils ne s'affichent pas partout).
   DP.Flags.svg(code) → chaîne <svg> au format 3:2. Codes : ceux de DP.CareerContent.countries. */
(function (DP) {
    'use strict';

    const W = 30, H = 20;
    const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
    const vTri = (a, b, c) => rect(0, 0, 10, H, a) + rect(10, 0, 10, H, b) + rect(20, 0, 10, H, c);
    const hTri = (a, b, c) => rect(0, 0, W, 6.67, a) + rect(0, 6.67, W, 6.67, b) + rect(0, 13.33, W, 6.67, c);
    const nordic = (bg, cross, inner) => rect(0, 0, W, H, bg) + rect(8, 0, 5, H, cross) + rect(0, 7.5, W, 5, cross)
        + (inner ? rect(9.5, 0, 2, H, inner) + rect(0, 9, W, 2, inner) : '');
    const star = (cx, cy, r, fill) => {
        let d = '';
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r;
            d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ' ' + (cy + Math.sin(a) * rr).toFixed(2);
        }
        return `<path d="${d}Z" fill="${fill}"/>`;
    };
    /* Union Jack simplifié dans un canton (Australie, Nouvelle-Zélande) */
    const unionCanton = `<g><rect width="15" height="10" fill="#012169"/>`
        + `<path d="M0 0L15 10M15 0L0 10" stroke="#fff" stroke-width="2"/>`
        + `<path d="M0 0L15 10M15 0L0 10" stroke="#c8102e" stroke-width="0.8"/>`
        + `<path d="M7.5 0V10M0 5H15" stroke="#fff" stroke-width="3"/>`
        + `<path d="M7.5 0V10M0 5H15" stroke="#c8102e" stroke-width="1.6"/></g>`;

    const FLAGS = {
        FR: vTri('#002395', '#fff', '#ed2939'),
        BE: vTri('#000', '#fdda24', '#ef3340'),
        IT: vTri('#009246', '#fff', '#ce2b37'),
        IE: vTri('#169b62', '#fff', '#ff883e'),
        NL: hTri('#ae1c28', '#fff', '#21468b'),
        DE: hTri('#000', '#dd0000', '#ffce00'),
        AT: hTri('#c8102e', '#fff', '#c8102e'),
        ES: rect(0, 0, W, H, '#aa151b') + rect(0, 5, W, 10, '#f1bf00'),
        PT: rect(0, 0, W, H, '#da291c') + rect(0, 0, 12, H, '#046a38')
            + '<circle cx="12" cy="10" r="3.6" fill="#ffe900" stroke="#000" stroke-width=".3"/>'
            + '<rect x="10.4" y="8" width="3.2" height="3.8" rx=".6" fill="#da291c" stroke="#fff" stroke-width=".5"/>',
        CH: rect(0, 0, W, H, '#d52b1e') + rect(13, 4, 4, 12, '#fff') + rect(9, 8, 12, 4, '#fff'),
        PL: rect(0, 0, W, 10, '#fff') + rect(0, 10, W, 10, '#dc143c'),
        SE: nordic('#006aa7', '#fecc00'),
        ENG: rect(0, 0, W, H, '#fff') + rect(13, 0, 4, H, '#ce1124') + rect(0, 8, W, 4, '#ce1124'),
        SCO: rect(0, 0, W, H, '#0065bd') + '<path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="3.6"/>',
        WAL: rect(0, 0, W, 10, '#fff') + rect(0, 10, W, 10, '#00b140')
            + '<path d="M8 13c2-4 6-5 9-3l3-2 1 2 3-1-2 3c1 2 0 4-2 4l-1 2h-2l1-2c-3 0-6 0-8 1l-1 2H7l1-3c-1 0-1-2 0-3z" fill="#d30731"/>',
        NIR: rect(0, 0, W, H, '#fff') + rect(13, 0, 4, H, '#c8102e') + rect(0, 8, W, 4, '#c8102e')
            + star(15, 10, 3.4, '#fff') + '<circle cx="15" cy="10.3" r="1.3" fill="#c8102e"/>',
        US: (() => {
            let s = '';
            for (let i = 0; i < 13; i++) s += rect(0, i * (H / 13), W, H / 13, i % 2 ? '#fff' : '#b22234');
            s += rect(0, 0, 12, H * 7 / 13, '#3c3b6e');
            for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) s += `<circle cx="${1.4 + c * 2.3}" cy="${1.3 + r * 2.5}" r=".55" fill="#fff"/>`;
            return s;
        })(),
        CA: rect(0, 0, W, H, '#fff') + rect(0, 0, 7.5, H, '#d80621') + rect(22.5, 0, 7.5, H, '#d80621')
            + '<path d="M15 4l1.2 2.4 1.6-.6-.5 3.4 2-1.6.6 1.4 2-.3-.9 2.5 1 .6-3.6 2.4.4 1.3-3.2-.4V18h-1.2v-2.9l-3.2.4.4-1.3-3.6-2.4 1-.6-.9-2.5 2 .3.6-1.4 2 1.6-.5-3.4 1.6.6z" fill="#d80621"/>',
        BR: rect(0, 0, W, H, '#009c3b') + '<path d="M15 2.2L27.5 10 15 17.8 2.5 10z" fill="#ffdf00"/>'
            + '<circle cx="15" cy="10" r="4.6" fill="#002776"/>'
            + '<path d="M10.6 9.2c3-.9 6.4-.5 8.8 1" stroke="#fff" stroke-width=".7" fill="none"/>',
        AU: rect(0, 0, W, H, '#012169') + unionCanton + star(7.5, 15.5, 2.2, '#fff')
            + star(23, 4, 1.1, '#fff') + star(20, 9, 1.1, '#fff') + star(26, 8.5, 1.1, '#fff') + star(23, 16, 1.2, '#fff'),
        NZ: rect(0, 0, W, H, '#00247d') + unionCanton
            + star(23, 4.5, 1.3, '#cc142b') + star(20, 9.5, 1.3, '#cc142b') + star(26, 8.5, 1.2, '#cc142b') + star(23, 16, 1.4, '#cc142b'),
        JP: rect(0, 0, W, H, '#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>',
        ZA: rect(0, 0, W, 10, '#e03c31') + rect(0, 10, W, 10, '#001489')
            + '<path d="M0 0L13 10 0 20" fill="#fff"/><path d="M0 2.4L10 10 0 17.6z" fill="#ffb81c"/>'
            + '<path d="M0 3.8L8.2 10 0 16.2z" fill="#000"/>'
            + '<path d="M2 0L15 7.6H30V12.4H15L2 20H5L16.2 11.8H30V8.2H16.2L5 0z" fill="#fff"/>'
            + '<path d="M3.4 0L15.5 8.8H30V11.2H15.5L3.4 20" fill="none" stroke="#007749" stroke-width="2.4"/>'
    };

    /* Royaume-Uni complet et alias de codes (données de démo, autres modules) */
    FLAGS.GB = '<g transform="scale(2)">' + unionCanton + '</g>';
    const ALIAS = { SC: 'SCO', SCT: 'SCO', WLS: 'WAL', UK: 'GB', 'GB-ENG': 'ENG', 'GB-SCT': 'SCO', 'GB-WLS': 'WAL', 'GB-NIR': 'NIR' };
    const resolve = (code) => (code && ALIAS[code]) || code;

    /* Logos des styles de jeu (assets/styles/*.webp). Accepte l'id carrière, le libellé
       ou le style IA (scoreur, finisseur, régulier…). */
    const STYLE_ALIAS = {
        scorer: 'scorer', marqueur: 'scorer', scoreur: 'scorer', showman: 'scorer', 'irrégulier': 'scorer',
        finisher: 'finisher', finisseur: 'finisher',
        metronome: 'metronome', 'métronome': 'metronome', 'régulier': 'metronome',
        iceman: 'iceman', 'tête froide': 'iceman', nerveux: 'iceman', cold: 'iceman'
    };
    const STYLE_LABEL = { scorer: 'Marqueur', finisher: 'Finisseur', metronome: 'Métronome', iceman: 'Tête froide' };
    DP.StyleLogos = {
        id(style) { return (style && STYLE_ALIAS[String(style).toLowerCase()]) || null; },
        label(style) { const id = this.id(style); return id ? STYLE_LABEL[id] : ''; },
        img(style, cls) {
            const id = this.id(style);
            return id ? `<img class="style-logo ${cls || ''}" src="assets/styles/${id}.webp" alt="${STYLE_LABEL[id]}" title="Style : ${STYLE_LABEL[id]}" decoding="async">` : '';
        }
    };

    DP.Flags = {
        has(code) { return Object.prototype.hasOwnProperty.call(FLAGS, resolve(code)); },
        /* SVG du drapeau ; repli : pastille de la couleur donnée. */
        svg(code, fallbackColor) {
            const body = FLAGS[resolve(code)] || rect(0, 0, W, H, fallbackColor || '#5b6472');
            return `<svg class="flag-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${body}</svg>`;
        }
    };
})(window.DP);
