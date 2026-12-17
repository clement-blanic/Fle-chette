/* DARTS PRO v2 — Studio voix : le joueur enregistre la voix de l'arbitre.
   Propriétaire : équipe Son. Voir ARCHITECTURE.md.

   Fenêtre superposée autonome (n'utilise pas les écrans de DP.UI) :
   DP.VoiceStudio.open() / close() / isOpen().
   Micro : getUserMedia + MediaRecorder. Stockage et effet : DP.VoicePack. Lecture : DP.Audio.
*/
(function (DP) {
    'use strict';
    if (!DP) return;

    const esc = (s) => (DP.util && DP.util.escapeHtml ? DP.util.escapeHtml(s == null ? '' : s) : String(s == null ? '' : s));
    const VP = () => DP.VoicePack;
    const MAX_SEC = 8;

    const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
    const ICON = {
        back: svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
        rec: svg('<circle cx="12" cy="12" r="6.5" fill="currentColor"/>'),
        stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
        play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
        trash: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
        mic: svg('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')
    };

    let el = null;
    let sel = 0;
    let rec = null;            // prise en cours
    let busy = false;          // décodage / sauvegarde en cours
    let clearArmed = 0;
    let autoPlay = true;
    const mic = { stream: null, actx: null, analyser: null, buf: null, raf: 0 };
    const offs = [];

    const items = () => (VP() ? VP().items : []);
    const itemAt = (i) => items()[i] || null;

    /* ------------------------------------------------------------------ */
    /* Gabarit                                                             */
    /* ------------------------------------------------------------------ */
    function tpl() {
        const fx = VP().getFx();
        const slider = (k, label, hint) => `
            <label class="vs-slider">
                <span class="vs-slider-top"><span class="vs-slider-label">${label}</span><output data-out="${k}">${fx[k]}</output></span>
                <input type="range" min="0" max="100" step="1" value="${fx[k]}" data-fx="${k}" aria-label="${label}">
                <span class="vs-slider-hint">${hint}</span>
            </label>`;
        return `
        <div class="vs-panel panel panel--wide" role="dialog" aria-modal="true" aria-labelledby="vs-title">
            <header class="panel-head">
                <button type="button" class="btn btn--ghost btn--icon" data-vs="close" aria-label="Fermer le studio voix">${ICON.back}</button>
                <h2 class="panel-title" id="vs-title">Studio voix</h2>
                <span class="vs-count" data-ref="count"></span>
            </header>
            <div class="vs-body">
                <aside class="vs-side">
                    <p class="vs-intro">Prêtez votre voix à l’arbitre. Le jeu la transforme en voix de retransmission : plus grave, micro d’arène, écho de grande salle. Ce qui n’est pas enregistré reste dit par la voix de synthèse.</p>
                    <div class="vs-box">
                        <div class="vs-box-title">Micro</div>
                        <div class="vs-meter" aria-hidden="true"><span data-ref="meter"></span></div>
                        <p class="vs-msg" data-ref="micmsg" role="status">Le micro sera activé au premier enregistrement.</p>
                        <button type="button" class="btn btn--sm" data-vs="mic">${ICON.mic}<span>Activer le micro</span></button>
                    </div>
                    <div class="vs-box">
                        <div class="vs-box-title">Effet « voix d’arbitre »</div>
                        ${slider('grave', 'Grave', 'Voix plus basse et plus pleine, sans ralentir.')}
                        ${slider('salle', 'Salle', 'Réverbération et écho de la sono.')}
                        ${slider('micro', 'Micro', 'Présence, compression et grain de la sono.')}
                        <button type="button" class="btn btn--ghost btn--sm" data-vs="fx-default">Réglage par défaut</button>
                    </div>
                    <div class="vs-box">
                        <div class="vs-box-title">Tester une annonce</div>
                        <div class="vs-test">
                            <select class="input vs-select" data-ref="tkey" aria-label="Annonce à tester">
                                <option value="score">Score d’une volée</option>
                                <option value="require">Il vous faut…</option>
                                <option value="gameOn">Game on</option>
                                <option value="bust">Bust</option>
                                <option value="leg">Manche gagnée</option>
                                <option value="match">Match gagné</option>
                                <option value="nine">Neuf fléchettes</option>
                            </select>
                            <input class="input vs-num" type="number" min="0" max="180" value="137" data-ref="tnum" aria-label="Nombre">
                            <button type="button" class="btn btn--sm" data-vs="test">${ICON.play}<span>Écouter</span></button>
                        </div>
                        <p class="vs-msg" data-ref="testmsg"></p>
                    </div>
                    <p class="vs-keys"><b>Espace</b> enregistrer / arrêter (puis élément suivant) · <b>↑ ↓</b> choisir · <b>Entrée</b> écouter avec l’effet · <b>R</b> écouter brut · <b>Suppr</b> effacer la prise · <b>Échap</b> fermer</p>
                    <p class="vs-tips">Conseils : pièce calme, 15 à 20 cm du micro, une seconde de silence avant de parler. Jouez l’arbitre : posé, articulé, puissant. Les nombres se disent d’un ton d’annonce neutre, sans pause.</p>
                </aside>
                <section class="vs-list" data-ref="list" aria-label="Phrases à enregistrer"></section>
            </div>
            <footer class="panel-foot vs-foot">
                <p class="vs-status" data-ref="status" role="status"></p>
                <button type="button" class="switch-btn vs-auto" role="switch" data-vs="auto" aria-checked="true" aria-label="Réécoute automatique après chaque prise"><span class="switch" aria-hidden="true"><span></span></span><span class="vs-auto-txt">Réécoute auto</span></button>
                <button type="button" class="btn btn--sm" data-vs="export">Exporter</button>
                <button type="button" class="btn btn--sm" data-vs="import">Importer</button>
                <input type="file" accept=".json,application/json" data-ref="file" hidden>
                <button type="button" class="btn btn--sm btn--danger" data-vs="clear"><span data-ref="cleartxt">Tout effacer</span></button>
                <button type="button" class="btn btn--primary" data-vs="close">Terminé</button>
            </footer>
        </div>`;
    }

    function tplList() {
        const V = VP();
        let idx = 0;
        return V.groups.map((g) => {
            const c = V.count(g.id);
            const rows = g.items.map((it) => {
                const i = idx++;
                const has = V.has(it.id);
                const ready = V.isReady(it.id);
                const isRec = rec && rec.id === it.id;
                return `
                <div class="vs-row${i === sel ? ' is-sel' : ''}${has ? ' is-done' : ''}${isRec ? ' is-rec' : ''}" data-idx="${i}" data-id="${esc(it.id)}">
                    <span class="vs-dot" aria-hidden="true"></span>
                    <span class="vs-txt">
                        <span class="vs-phrase">${esc(it.text)}</span>
                        ${it.hint ? `<span class="vs-hint">${esc(it.hint)}</span>` : ''}
                    </span>
                    <span class="vs-acts">
                        <button type="button" class="btn btn--sm vs-recbtn" data-vs="rec" aria-label="${isRec ? 'Arrêter' : 'Enregistrer'} : ${esc(it.text)}">${isRec ? ICON.stop : ICON.rec}<span>${isRec ? 'Arrêter' : (has ? 'Refaire' : 'Enregistrer')}</span></button>
                        <button type="button" class="btn btn--ghost btn--sm" data-vs="raw"${has ? '' : ' disabled'} aria-label="Réécouter brut : ${esc(it.text)}">Brut</button>
                        <button type="button" class="btn btn--ghost btn--sm" data-vs="fx"${ready ? '' : ' disabled'} aria-label="Réécouter avec l’effet : ${esc(it.text)}">${ICON.play}<span>Effet</span></button>
                        <button type="button" class="btn btn--ghost btn--icon btn--sm" data-vs="del"${has ? '' : ' disabled'} aria-label="Supprimer : ${esc(it.text)}">${ICON.trash}</button>
                    </span>
                </div>`;
            }).join('');
            return `
            <div class="vs-group">
                <div class="vs-group-head">
                    <span class="vs-group-title">${esc(g.label)}</span>
                    <span class="vs-group-count${c.recorded === c.total ? ' is-full' : ''}">${c.recorded}/${c.total}</span>
                </div>
                <p class="vs-group-hint">${esc(g.hint)}</p>
                ${rows}
            </div>`;
        }).join('');
    }

    const $ = (ref) => el && el.querySelector(`[data-ref="${ref}"]`);

    function refresh() {
        if (!el) return;
        const list = $('list');
        const top = list.scrollTop;
        list.innerHTML = tplList();
        list.scrollTop = top;
        const V = VP();
        const all = V.count(), ess = V.count('essentiel'), nb = V.count('nombres');
        $('count').innerHTML = `<b>${all.recorded}/${all.total}</b> enregistrés · Essentiel ${ess.recorded}/${ess.total} · Nombres ${nb.recorded}/${nb.total}`;
    }

    function status(msg, kind) {
        const s = $('status');
        if (!s) return;
        s.textContent = msg || '';
        s.dataset.kind = kind || '';
    }

    function micMsg(msg, kind) {
        const m = $('micmsg');
        if (!m) return;
        m.textContent = msg;
        m.dataset.kind = kind || '';
    }

    function select(i, scroll) {
        const n = items().length;
        if (!n) return;
        sel = (i + n) % n;
        if (!el) return;
        el.querySelectorAll('.vs-row').forEach((r) => r.classList.toggle('is-sel', Number(r.dataset.idx) === sel));
        const row = el.querySelector(`.vs-row[data-idx="${sel}"]`);
        if (row && scroll !== false && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    }

    /* Prochain élément non enregistré après `from` (sinon le suivant). */
    function nextTodo(from) {
        const list = items(), n = list.length;
        for (let k = 1; k <= n; k++) {
            const i = (from + k) % n;
            if (!VP().has(list[i].id)) return i;
        }
        return (from + 1) % n;
    }

    /* ------------------------------------------------------------------ */
    /* Micro                                                               */
    /* ------------------------------------------------------------------ */
    function micError(e) {
        const name = e && e.name;
        if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
            return 'Accès au micro refusé. Autorisez le micro pour ce site (icône à gauche de l’adresse), puis réessayez.';
        }
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
            return 'Aucun micro détecté. Branchez un micro ou un casque-micro, puis réessayez.';
        }
        if (name === 'NotReadableError' || name === 'TrackStartError') {
            return 'Le micro est déjà utilisé par une autre application. Fermez-la, puis réessayez.';
        }
        return 'Impossible d’ouvrir le micro.';
    }

    function ensureMic() {
        if (mic.stream) return Promise.resolve(true);
        const md = navigator.mediaDevices;
        if (!md || typeof md.getUserMedia !== 'function') {
            micMsg('Ce navigateur ne permet pas d’enregistrer ici. Ouvrez le jeu depuis une adresse sécurisée (https ou localhost) dans un navigateur récent.', 'err');
            return Promise.resolve(false);
        }
        if (typeof window.MediaRecorder !== 'function') {
            micMsg('L’enregistrement audio n’est pas pris en charge par ce navigateur.', 'err');
            return Promise.resolve(false);
        }
        micMsg('Autorisez l’accès au micro dans la fenêtre du navigateur…');
        return md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
            .then((stream) => {
                if (!el) { stream.getTracks().forEach((t) => t.stop()); return false; }
                mic.stream = stream;
                const AC = window.AudioContext || window.webkitAudioContext;
                try {
                    mic.actx = new AC();
                    const src = mic.actx.createMediaStreamSource(stream);
                    mic.analyser = mic.actx.createAnalyser();
                    mic.analyser.fftSize = 1024;
                    mic.buf = new Float32Array(mic.analyser.fftSize);
                    src.connect(mic.analyser);
                    meterLoop();
                } catch (e) { console.warn('[studio voix] vumètre', e); }
                const track = stream.getAudioTracks()[0];
                micMsg('Micro prêt' + (track && track.label ? ' : ' + track.label : '') + '.', 'ok');
                const b = el.querySelector('[data-vs="mic"]');
                if (b) b.hidden = true;
                return true;
            })
            .catch((e) => {
                micMsg(micError(e), 'err');
                return false;
            });
    }

    function meterLoop() {
        if (!mic.analyser || !el) return;
        mic.analyser.getFloatTimeDomainData(mic.buf);
        let peak = 0, sum = 0;
        for (let i = 0; i < mic.buf.length; i++) { const v = mic.buf[i]; sum += v * v; if (Math.abs(v) > peak) peak = Math.abs(v); }
        const rms = Math.sqrt(sum / mic.buf.length);
        const db = 20 * Math.log10(rms + 1e-6);
        const w = Math.max(0, Math.min(1, (db + 60) / 54));
        const m = $('meter');
        if (m) {
            m.style.width = (w * 100).toFixed(1) + '%';
            m.parentNode.classList.toggle('is-hot', peak > 0.97);
        }
        mic.raf = requestAnimationFrame(meterLoop);
    }

    function releaseMic() {
        cancelAnimationFrame(mic.raf);
        if (mic.stream) mic.stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignore */ } });
        if (mic.actx) { try { mic.actx.close(); } catch (e) { /* ignore */ } }
        mic.stream = mic.actx = mic.analyser = mic.buf = null;
    }

    /* ------------------------------------------------------------------ */
    /* Enregistrement                                                      */
    /* ------------------------------------------------------------------ */
    function pickMime() {
        const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
        if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
        return list.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
    }

    function startRec(i) {
        if (rec || busy) return;
        const it = itemAt(i);
        if (!it) return;
        select(i);
        if (DP.Audio && DP.Audio.stopVoice) DP.Audio.stopVoice();
        ensureMic().then((ok) => {
            if (!ok || !el || rec) return;
            const mime = pickMime();
            let mr;
            try { mr = new MediaRecorder(mic.stream, mime ? { mimeType: mime } : undefined); } catch (e) {
                status('Impossible de démarrer l’enregistrement.', 'err');
                return;
            }
            const r = { id: it.id, idx: i, mr, chunks: [], advance: false, discard: false, t0: Date.now(), timer: 0 };
            mr.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
            mr.onstop = () => finishRec(r);
            try { mr.start(); } catch (e) { status('Impossible de démarrer l’enregistrement.', 'err'); return; }
            rec = r;
            r.timer = setTimeout(() => { if (rec === r) stopRec(true); }, MAX_SEC * 1000);
            status(`Enregistrement : « ${it.text} »… (Espace pour arrêter)`, 'rec');
            refresh();
        });
    }

    function stopRec(advance, discard) {
        const r = rec;
        if (!r) return;
        r.advance = !!advance;
        r.discard = !!discard;
        clearTimeout(r.timer);
        rec = null;
        try { if (r.mr.state !== 'inactive') r.mr.stop(); else finishRec(r); } catch (e) { finishRec(r); }
        if (el) refresh();
    }

    function decode(arrayBuf) {
        const ctx = mic.actx;
        if (!ctx) return Promise.reject(new Error('pas de contexte audio'));
        return new Promise((resolve, reject) => {
            const p = ctx.decodeAudioData(arrayBuf, resolve, reject);
            if (p && p.then) p.then(resolve, reject);
        });
    }

    function finishRec(r) {
        if (r.done) return;
        r.done = true;
        if (r.discard || !el) return;
        const it = VP().item(r.id);
        const blob = new Blob(r.chunks, { type: (r.mr && r.mr.mimeType) || 'audio/webm' });
        if (!blob.size) { status('Rien n’a été enregistré. Réessayez.', 'err'); return; }
        busy = true;
        status('Traitement de la prise…');
        blob.arrayBuffer().then(decode).then((ab) => {
            const len = ab.length, chs = ab.numberOfChannels;
            const mono = new Float32Array(len);
            for (let c = 0; c < chs; c++) { const d = ab.getChannelData(c); for (let i = 0; i < len; i++) mono[i] += d[i] / chs; }
            return VP().save(r.id, mono, ab.sampleRate);
        }).then((res) => {
            busy = false;
            if (!el) return;
            if (!res.ok) {
                status(res.reason === 'silence' ? 'Rien entendu : rapprochez-vous du micro et parlez plus fort.'
                    : res.reason === 'long' ? `Prise trop longue (${MAX_SEC} s maximum).` : 'Prise refusée.', 'err');
                refresh();
                return;
            }
            status(`Enregistré : « ${it.text} » (${res.duration.toFixed(1).replace('.', ',')} s).`, 'ok');
            if (autoPlay) playFx(r.id);
            if (r.advance) select(nextTodo(r.idx));
            refresh();
        }).catch((e) => {
            busy = false;
            console.warn('[studio voix] prise', e);
            status('La prise n’a pas pu être décodée ou sauvegardée. Réessayez.', 'err');
        });
    }

    /* ------------------------------------------------------------------ */
    /* Lecture                                                             */
    /* ------------------------------------------------------------------ */
    function played(res) {
        if (!res) status('Lecture impossible : le son du jeu n’est pas disponible.', 'err');
        else if (res.muted) status('Le son du jeu est coupé : activez « Effets sonores » dans les Options.', 'err');
    }

    function playFx(id) {
        const buf = VP().getBuffer(id);
        if (!buf) { status(VP().has(id) ? 'Traitement de l’effet en cours, réessayez dans un instant.' : 'Pas encore enregistré.'); return; }
        played(DP.Audio && DP.Audio.playVoice ? DP.Audio.playVoice([buf]) : null);
    }

    function playRaw(id) {
        const buf = VP().getRawBuffer(id);
        if (!buf) { status('Pas encore enregistré.'); return; }
        played(DP.Audio && DP.Audio.playVoice ? DP.Audio.playVoice([buf], { raw: true }) : null);
    }

    function testAnnounce() {
        const key = $('tkey').value;
        let n = Math.round(Number($('tnum').value) || 0);
        n = Math.max(0, Math.min(180, n));
        $('tnum').value = n;
        const args = key === 'require' ? ['', Math.max(2, Math.min(170, n))] : key === 'leg' ? ['', n] : [n];
        const V = VP();
        const d = V.describe(key, args);
        const name = (id) => { const it = V.item(id); return it ? '« ' + it.text + ' »' : id; };
        const msg = $('testmsg');
        if (d.steps) {
            const plan = V.plan(key, args);
            msg.dataset.kind = 'ok';
            msg.textContent = 'Fragments : ' + d.steps.map((s) => name(s.id)).join(' + ');
            if (plan) played(DP.Audio && DP.Audio.playVoice ? DP.Audio.playVoice(plan) : null);
            else status('Traitement de l’effet en cours, réessayez dans un instant.');
        } else {
            msg.dataset.kind = 'err';
            msg.textContent = 'Il manque : ' + d.missing.filter((x, i, a) => a.indexOf(x) === i).map(name).join(', ') +
                '. En match, cette annonce sera dite par la voix de synthèse.';
            if (DP.Audio && DP.Audio.announce) DP.Audio.announce(key, args);
        }
    }

    /* ------------------------------------------------------------------ */
    /* Actions                                                             */
    /* ------------------------------------------------------------------ */
    function removeAt(i) {
        const it = itemAt(i);
        if (!it || !VP().has(it.id)) return;
        VP().remove(it.id).then(() => status(`Prise effacée : « ${it.text} ».`)).catch(() => status('Effacement impossible.', 'err'));
    }

    function doExport() {
        if (!VP().count().recorded) { status('Rien à exporter pour l’instant.'); return; }
        try {
            const blob = VP().exportPack();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'darts-pro-voix.json';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            status('Pack de voix exporté (darts-pro-voix.json).', 'ok');
        } catch (e) {
            console.warn('[studio voix] export', e);
            status('Export impossible.', 'err');
        }
    }

    function doImport(file) {
        if (!file) return;
        status('Import en cours…');
        const read = file.text ? file.text() : new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.onerror = () => rej(fr.error);
            fr.readAsText(file);
        });
        read.then((txt) => VP().importPack(txt)).then((n) => {
            status(`${n} enregistrement${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.`, 'ok');
            syncSliders();
        }).catch((e) => status(e && e.message ? e.message : 'Import impossible.', 'err'));
    }

    function doClear(btn) {
        const txt = $('cleartxt');
        if (clearArmed && Date.now() - clearArmed < 4000) {
            clearArmed = 0;
            if (txt) txt.textContent = 'Tout effacer';
            VP().clear().then(() => status('Toutes les prises ont été effacées.', 'ok')).catch(() => status('Effacement impossible.', 'err'));
            return;
        }
        if (!VP().count().recorded) { status('Aucune prise à effacer.'); return; }
        clearArmed = Date.now();
        if (txt) txt.textContent = 'Confirmer : tout effacer';
        status('Cliquez à nouveau pour effacer définitivement toutes les prises.', 'err');
        setTimeout(() => {
            if (clearArmed && Date.now() - clearArmed >= 3900 && txt) { clearArmed = 0; txt.textContent = 'Tout effacer'; }
        }, 4000);
        if (btn && btn.focus) btn.focus();
    }

    function syncSliders() {
        if (!el) return;
        const fx = VP().getFx();
        el.querySelectorAll('[data-fx]').forEach((r) => { r.value = fx[r.dataset.fx]; });
        el.querySelectorAll('[data-out]').forEach((o) => { o.textContent = fx[o.dataset.out]; });
    }

    function onClick(e) {
        const b = e.target.closest('[data-vs]');
        const row = e.target.closest('.vs-row');
        if (row && !b) { select(Number(row.dataset.idx), false); return; }
        if (!b || b.disabled) return;
        const i = row ? Number(row.dataset.idx) : sel;
        const it = itemAt(i);
        switch (b.dataset.vs) {
            case 'close': close(); break;
            case 'mic': ensureMic(); break;
            case 'rec':
                if (rec && rec.id === (it && it.id)) stopRec(false);
                else { if (rec) stopRec(false, true); startRec(i); }
                break;
            case 'raw': select(i, false); playRaw(it.id); break;
            case 'fx': select(i, false); playFx(it.id); break;
            case 'del': select(i, false); removeAt(i); break;
            case 'fx-default': VP().setFx(VP().FX_DEFAULT); syncSliders(); status('Effet remis au réglage par défaut.'); break;
            case 'test': testAnnounce(); break;
            case 'auto':
                autoPlay = !autoPlay;
                b.setAttribute('aria-checked', String(autoPlay));
                break;
            case 'export': doExport(); break;
            case 'import': $('file').click(); break;
            case 'clear': doClear(b); break;
            default: break;
        }
    }

    function onInput(e) {
        const t = e.target;
        if (t && t.dataset && t.dataset.fx) {
            const k = t.dataset.fx, v = Number(t.value);
            const o = el.querySelector(`[data-out="${k}"]`);
            if (o) o.textContent = v;
            VP().setFx({ [k]: v });
        }
    }

    function onChange(e) {
        const t = e.target;
        if (t && t.dataset && t.dataset.ref === 'file') { doImport(t.files && t.files[0]); t.value = ''; }
        if (t && t.dataset && t.dataset.ref === 'tkey') {
            const k = t.value;
            $('tnum').disabled = !(k === 'score' || k === 'require' || k === 'leg');
        }
    }

    function onKey(e) {
        if (!el) return;
        const t = e.target;
        const typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
        const k = e.key;
        let handled = true;
        if (k === 'Escape') {
            if (rec) stopRec(false, true); else close();
        } else if (typing) {
            if (k === 'Enter' && t.dataset && t.dataset.ref === 'tnum') testAnnounce();
            else handled = false;
        } else if (k === ' ' || k === 'Spacebar') {
            if (e.repeat) { /* touche maintenue : ignorée */ }
            else if (rec) stopRec(true);
            else startRec(sel);
        } else if (k === 'ArrowDown') {
            if (!rec) select(sel + 1);
        } else if (k === 'ArrowUp') {
            if (!rec) select(sel - 1);
        } else if (k === 'Enter') {
            if (t && t.tagName === 'BUTTON' && !t.closest('.vs-row')) handled = false;
            else { const it = itemAt(sel); if (it) playFx(it.id); }
        } else if (k === 'r' || k === 'R') {
            const it = itemAt(sel); if (it) playRaw(it.id);
        } else if (k === 'Delete' || k === 'Backspace') {
            if (!rec) removeAt(sel);
        } else handled = false;
        // La fenêtre est modale : les raccourcis du jeu (Échap = retour, etc.) ne doivent pas réagir
        e.stopPropagation();
        if (handled) e.preventDefault();
    }

    /* ------------------------------------------------------------------ */
    /* Ouverture / fermeture                                               */
    /* ------------------------------------------------------------------ */
    function open() {
        if (el) return;
        if (!VP()) return;
        if (DP.Audio && DP.Audio.init) { try { DP.Audio.init(); } catch (e) { /* ignore */ } }
        el = document.createElement('div');
        el.className = 'vs';
        el.innerHTML = tpl();
        document.body.appendChild(el);
        el.addEventListener('click', onClick);
        el.addEventListener('input', onInput);
        el.addEventListener('change', onChange);
        window.addEventListener('keydown', onKey, true);
        if (DP.bus) {
            offs.push(DP.bus.on('voice:changed', refresh));
            offs.push(DP.bus.on('voice:processed', refresh));
        }
        const start = VP().count().recorded ? nextTodo(-1) : 0;
        sel = start;
        refresh();
        if (!VP().isSupported()) status('Stockage local indisponible dans ce navigateur : les prises ne pourront pas être conservées.', 'err');
        VP().load().then(() => { if (el) { refresh(); select(sel); } });
        const first = el.querySelector('[data-vs="close"]');
        if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
        if (DP.bus) DP.bus.emit('ui:overlay', { name: 'voice-studio', open: true });
    }

    function close() {
        if (!el) return;
        if (rec) stopRec(false, true);
        if (DP.Audio && DP.Audio.stopVoice) DP.Audio.stopVoice();
        releaseMic();
        window.removeEventListener('keydown', onKey, true);
        offs.splice(0).forEach((off) => { try { off(); } catch (e) { /* ignore */ } });
        el.remove();
        el = null;
        clearArmed = 0;
        if (DP.bus) DP.bus.emit('ui:overlay', { name: 'voice-studio', open: false });
    }

    DP.VoiceStudio = { open, close, isOpen: () => !!el };
})(window.DP);
