/* DARTS PRO v2 — Démarrage. Propriétaire : producteur. */
(function (DP) {
    'use strict';

    function boot() {
        const canvas = document.getElementById('board-canvas');
        if (canvas && DP.Render) DP.Render.init(canvas);
        if (canvas && DP.Aim) DP.Aim.attach(canvas);
        if (DP.UI) DP.UI.init();
        if (DP.Career && DP.Career.load) DP.Career.load();
        if (DP.CareerUI && DP.CareerUI.init) DP.CareerUI.init();

        // L'audio ne peut démarrer qu'après un geste de l'utilisateur
        const unlockAudio = () => {
            if (DP.Audio) DP.Audio.init();
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
        window.addEventListener('pointerdown', unlockAudio);
        window.addEventListener('keydown', unlockAudio);

        if (DP.UI) DP.UI.show('menu');
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(window.DP);
