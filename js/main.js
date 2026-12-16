/* ==========================================================================
   INITIALISATION ET POINT D'ENTRÉE DU JEU
   ========================================================================== */

window.addEventListener('resize', resizeCanvas);

window.onload = function () {
    resizeCanvas();
    resetGame(false);
    if (typeof updateUI === 'function') updateUI();
    if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
    requestAnimationFrame(animate);
};

