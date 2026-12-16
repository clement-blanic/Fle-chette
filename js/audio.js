// =========================================================
// AUDIO ENGINE (Synthesized Darts Sounds, Warm Arena & FR Commentator)
// =========================================================

class SoundFX {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.masterGain = null;
        this.ambienceGain = null;
        this.reverbNode = null;
        this.pinkNoiseBuffer = null;

        // Warm arena / broadcast bed state
        this.crowdAmbienceEnabled = true;
        this.crowdAmbienceActive = false;
        this.ambienceNodes = null;
        this.tensionLevel = 0;

        // Natural FR sports commentator state
        this.commentatorEnabled = true;
        this.lastCommentaryTime = 0;
        this.lastPhraseKey = '';
        this.cachedFrVoice = null;
        this.tickerTimer = null;

        // Init voices list listener if supported
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.onvoiceschanged = () => {
                this.cachedFrVoice = null;
                this.pickBestNaturalVoice();
            };
        }
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            this.ctx = new AudioContext();

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.82;
            this.masterGain.connect(this.ctx.destination);

            this.ambienceGain = this.ctx.createGain();
            this.ambienceGain.gain.value = this.enabled && this.crowdAmbienceEnabled ? 0.55 : 0.0001;
            this.ambienceGain.connect(this.masterGain);

            this.createPinkNoiseBuffer();
            this.createArenaReverb();
            this.pickBestNaturalVoice();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    createPinkNoiseBuffer() {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * 4;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
            b6 = white * 0.115926;
        }
        this.pinkNoiseBuffer = buffer;
    }

    createArenaReverb() {
        if (!this.ctx) return;
        const length = Math.floor(this.ctx.sampleRate * 1.15);
        const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
            const data = impulse.getChannelData(c);
            for (let i = 0; i < length; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8) * 0.25;
            }
        }
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = impulse;
        const reverbGain = this.ctx.createGain();
        reverbGain.gain.value = 0.14;
        this.reverbNode.connect(reverbGain);
        reverbGain.connect(this.masterGain);
    }

    // ---------------------------------------------------------
    // WARM LOW-FATIGUE ARENA / BROADCAST BED (Zero Hiss)
    // ---------------------------------------------------------
    startCrowdAmbience() {
        this.init();
        if (!this.ctx || !this.enabled || !this.crowdAmbienceEnabled || this.crowdAmbienceActive) return;

        const now = this.ctx.currentTime;

        // 1. Sub-warm room presence (strictly low-passed <= 155 Hz, zero hiss)
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this.pinkNoiseBuffer;
        noiseSrc.loop = true;

        const subLowpass = this.ctx.createBiquadFilter();
        subLowpass.type = 'lowpass';
        subLowpass.frequency.setValueAtTime(155, now);
        subLowpass.Q.value = 0.55;

        const roomGain = this.ctx.createGain();
        roomGain.gain.setValueAtTime(0.0001, now);
        roomGain.gain.linearRampToValueAtTime(0.035, now + 1.6);

        noiseSrc.connect(subLowpass);
        subLowpass.connect(roomGain);
        roomGain.connect(this.ambienceGain);
        noiseSrc.start(now);

        // 2. Gentle warm TV broadcast lounge pad (filtered sine chord)
        const padFilter = this.ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(320, now);
        padFilter.Q.value = 0.5;

        const padGain = this.ctx.createGain();
        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.018, now + 2.0);

        padFilter.connect(padGain);
        padGain.connect(this.ambienceGain);

        const chordFreqs = [110.0, 164.81, 220.0]; // Soft A2 - E3 - A3 warmth
        const oscs = chordFreqs.map(freq => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            osc.connect(padFilter);
            osc.start(now);
            return osc;
        });

        // Ultra-slow warm breathing LFO on pad gain
        const breathLfo = this.ctx.createOscillator();
        breathLfo.type = 'sine';
        breathLfo.frequency.value = 0.11;
        const breathDepth = this.ctx.createGain();
        breathDepth.gain.value = 0.004;
        breathLfo.connect(breathDepth);
        breathDepth.connect(padGain.gain);
        breathLfo.start(now);

        this.ambienceNodes = {
            noiseSrc,
            roomGain,
            padGain,
            oscs,
            breathLfo
        };
        this.crowdAmbienceActive = true;
    }

    ensureAmbienceStarted() {
        this.init();
        if (this.enabled && this.crowdAmbienceEnabled && !this.crowdAmbienceActive) {
            this.startCrowdAmbience();
        }
    }

    stopCrowdAmbience() {
        if (!this.crowdAmbienceActive || !this.ambienceNodes || !this.ctx) return;
        const now = this.ctx.currentTime;
        const nodes = this.ambienceNodes;

        try {
            nodes.roomGain.gain.cancelScheduledValues(now);
            nodes.roomGain.gain.setValueAtTime(Math.max(0.0001, nodes.roomGain.gain.value), now);
            nodes.roomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

            nodes.padGain.gain.cancelScheduledValues(now);
            nodes.padGain.gain.setValueAtTime(Math.max(0.0001, nodes.padGain.gain.value), now);
            nodes.padGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        } catch (e) {}

        setTimeout(() => {
            try { nodes.noiseSrc.stop(); } catch (e) {}
            try { nodes.breathLfo.stop(); } catch (e) {}
            if (nodes.oscs) {
                nodes.oscs.forEach(o => { try { o.stop(); } catch (e) {} });
            }
        }, 520);

        this.ambienceNodes = null;
        this.crowdAmbienceActive = false;
    }

    toggleCrowdAmbience() {
        this.crowdAmbienceEnabled = !this.crowdAmbienceEnabled;
        if (this.crowdAmbienceEnabled && this.enabled) {
            if (this.ambienceGain && this.ctx) {
                this.ambienceGain.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.2);
            }
            this.startCrowdAmbience();
        } else {
            this.stopCrowdAmbience();
        }
        return this.crowdAmbienceEnabled;
    }

    togglePubAmbience() {
        return this.toggleCrowdAmbience();
    }

    setCrowdTension(isHighTension) {
        this.tensionLevel = isHighTension ? 1 : 0;
        if (!this.ctx || !this.ambienceNodes) return;
        const now = this.ctx.currentTime;
        const targetRoom = isHighTension ? 0.048 : 0.035;
        const targetPad = isHighTension ? 0.024 : 0.018;
        this.ambienceNodes.roomGain.gain.setTargetAtTime(targetRoom, now, 0.8);
        this.ambienceNodes.padGain.gain.setTargetAtTime(targetPad, now, 0.8);
    }

    // ---------------------------------------------------------
    // SUPPORTER REACTIONS (Soft, Warm Claps & Cheers <= 780Hz)
    // ---------------------------------------------------------
    playSupportersReaction(level = 'normal') {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        if (level === 'epic' || level === 'VICTORY' || level === 'T20_DOUBLE') {
            this.playRealisticApplause(16, 2.2, 0.24);
            this.playCrowdRoar(2.0, 0.16);
        } else if (level === 'great' || level === 'BIG_TURN' || level === 'BULL') {
            this.playRealisticApplause(10, 1.5, 0.17);
            this.playCrowdRoar(1.3, 0.11);
        } else if (level === 'gasp' || level === 'BUST' || level === 'BOUNCE') {
            this.playCrowdGasp();
        } else {
            this.playRealisticApplause(6, 0.85, 0.12);
        }
    }

    playRealisticApplause(clapCount = 10, duration = 1.4, baseVol = 0.18) {
        if (!this.enabled || !this.ctx || !this.pinkNoiseBuffer) return;
        const now = this.ctx.currentTime;

        for (let i = 0; i < clapCount; i++) {
            const delay = Math.random() * duration * 0.72;
            const clapTime = now + delay;

            const src = this.ctx.createBufferSource();
            src.buffer = this.pinkNoiseBuffer;
            src.playbackRate.value = 0.82 + Math.random() * 0.32;

            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(520 + Math.random() * 240, clapTime); // Warm clap body, never harsh
            bp.Q.value = 1.4;

            const g = this.ctx.createGain();
            const amp = baseVol * (0.45 + Math.random() * 0.55) / Math.sqrt(clapCount);
            g.gain.setValueAtTime(0.0001, clapTime);
            g.gain.exponentialRampToValueAtTime(Math.max(0.001, amp), clapTime + 0.009);
            g.gain.exponentialRampToValueAtTime(0.0001, clapTime + 0.065 + Math.random() * 0.045);

            src.connect(bp);
            bp.connect(g);
            g.connect(this.masterGain);
            if (this.reverbNode) g.connect(this.reverbNode);

            src.start(clapTime, Math.random() * 1.5, 0.14);
        }
    }

    playCrowdRoar(duration = 1.6, peakVol = 0.14) {
        if (!this.enabled || !this.ctx || !this.pinkNoiseBuffer) return;
        const now = this.ctx.currentTime;

        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuffer;
        src.loop = true;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(280, now);
        lp.frequency.exponentialRampToValueAtTime(760, now + duration * 0.35);
        lp.frequency.exponentialRampToValueAtTime(320, now + duration);
        lp.Q.value = 1.1;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peakVol, now + duration * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        if (this.reverbNode) g.connect(this.reverbNode);

        src.start(now);
        src.stop(now + duration + 0.05);
    }

    playCrowdGasp() {
        if (!this.enabled || !this.ctx || !this.pinkNoiseBuffer) return;
        const now = this.ctx.currentTime;

        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuffer;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(680, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.55);
        lp.Q.value = 1.5;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

        src.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        src.start(now, Math.random(), 0.65);
    }

    playStadiumDrums() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const hits = [0, 0.22, 0.44];
        hits.forEach((offset, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(idx === 2 ? 125 : 95, now + offset);
            osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.16);
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.linearRampToValueAtTime(0.24, now + offset + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + offset);
            osc.stop(now + offset + 0.25);
        });
    }

    // ---------------------------------------------------------
    // NATURAL FRENCH SPORTS COMMENTATOR
    // ---------------------------------------------------------
    pickBestNaturalVoice() {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
        if (this.cachedFrVoice) return this.cachedFrVoice;

        const voices = window.speechSynthesis.getVoices() || [];
        if (voices.length === 0) return null;

        const roboticBlacklist = [
            'zarvox', 'trinoids', 'bells', 'boing', 'bubbles', 'cellos',
            'deranged', 'good news', 'bad news', 'hysterical', 'organ',
            'whisper', 'albert', 'fred', 'junior', 'kathy', 'princess',
            'ralph', 'bahh', 'jester', 'superstar', 'wobble'
        ];

        const frVoices = voices.filter(v => {
            const lang = (v.lang || '').toLowerCase();
            const name = (v.name || '').toLowerCase();
            const isFr = lang.startsWith('fr');
            const isRobotic = roboticBlacklist.some(bad => name.includes(bad));
            return isFr && !isRobotic;
        });

        if (frVoices.length === 0) return null;

        const preferredKeywords = [
            'google français', 'microsoft denise', 'microsoft henri',
            'natural', 'premium', 'enhanced', 'amélioré', 'thomas',
            'audrey', 'amelie', 'amélie', 'aurelie', 'aurélie', 'daniel', 'remy'
        ];

        let best = frVoices[0];
        let bestScore = -1;

        for (const v of frVoices) {
            const name = (v.name || '').toLowerCase();
            const lang = (v.lang || '').toLowerCase();
            let score = 0;
            if (lang === 'fr-fr' || lang === 'fr_fr') score += 10;
            if (!v.localService) score += 5; // Cloud/neural voices tend to sound much smoother
            preferredKeywords.forEach((kw, idx) => {
                if (name.includes(kw)) score += 30 - idx;
            });
            if (score > bestScore) {
                bestScore = score;
                best = v;
            }
        }

        this.cachedFrVoice = best;
        return best;
    }

    showCommentaryTicker(text) {
        if (typeof document === 'undefined') return;
        const ticker = document.getElementById('commentary-ticker');
        const textEl = document.getElementById('commentary-ticker-text');
        if (!ticker || !textEl) return;

        textEl.textContent = text;
        ticker.classList.remove('opacity-0', 'translate-y-2');
        ticker.classList.add('opacity-100', 'translate-y-0');

        if (this.tickerTimer) clearTimeout(this.tickerTimer);
        this.tickerTimer = setTimeout(() => {
            ticker.classList.remove('opacity-100', 'translate-y-0');
            ticker.classList.add('opacity-0', 'translate-y-2');
        }, 4200);
    }

    speakCommentary(eventType, ctx = {}) {
        const phrases = {
            MATCH_START: [
                'Bienvenue sur le circuit pro ! {player} affronte {opp} ce soir.',
                'Place au spectacle ! {player} face à {opp}, que le meilleur gagne.',
                'Le duel est lancé entre {player} et {opp} !',
                'Ambiance électrique ce soir pour ce duel entre {player} et {opp}.'
            ],
            '180': [
                'Cent quatre-vingts ! Quelle volée absolument monumentale de {player} !',
                'Trois fois triple vingt ! {player} fait lever toute la salle avec ce cent quatre-vingts !',
                'Magnifique cent quatre-vingts signé {player} ! La précision est chirurgicale.',
                'Et c’est un maximum ! Cent quatre-vingts parfait pour {player} !'
            ],
            '3TRIPLES': [
                'Trois triples dans la même volée ! Quel festival de {player} !',
                'Superbe régularité de {player} avec trois triples consécutifs !',
                'Quel bras ! {player} enchaîne trois triples avec un sang-froid exemplaire.'
            ],
            HIGH_SCORE: [
                'Grosse volée à {score} points pour {player} !',
                'Superbe série de {player}, {score} points au compteur !',
                'Solide visite de {player} avec {score} points bien construits.'
            ],
            DOUBLE_TRIPLE: [
                'Deux triples sur cette volée pour {player}, très propre !',
                '{player} trouve deux fois le triple, belle cadence !',
                'Quelle justesse de {player}, déjà deux triples dans ce tour.'
            ],
            TRIPLE_20: [
                'Plein cœur du triple vingt pour {player}.',
                'Superbe fléchette dans le triple vingt !',
                'En plein dans la cible, triple vingt très propre.'
            ],
            CHECKOUT_RANGE: [
                '{player} entre dans la zone de finition, plus que {target} à effacer.',
                'Attention, {target} points restants pour {player}, l’occasion de conclure approche.',
                'Finition à {target} points désormais en ligne de mire pour {player}.'
            ],
            MISSED_DOUBLE: [
                'Oh, juste à côté du double pour {player} ! La tension monte.',
                'Ça frôle le fil du double pour {player}, il faudra revenir au prochain tour.',
                'Le double se refuse d’un millimètre à {player}.'
            ],
            BUST: [
                'Aïe, c’est dépassé pour {player}, le score revient au début du tour.',
                'Dommage, bust de {player} sur cette tentative.',
                'Trop gourmand sur cette fléchette, volée annulée pour {player}.'
            ],
            LEG_WON: [
                'C’est dedans ! {player} remporte cette manche avec autorité !',
                'Superbe finition ! La manche revient à {player} !',
                'Quelle classe sur le double ! {player} prend cette manche.'
            ],
            MATCH_WON: [
                'Victoire de {player} ! Quel match maîtrisé de bout en bout face à {opp} !',
                'C’est terminé ! {player} s’impose avec panache devant le public !',
                'Match et victoire pour {player} ! Le public salue une prestation solide.'
            ],
            MATCH_LOST: [
                '{opp} conclut et s’impose sur ce duel. {player} reviendra plus fort.',
                'Victoire pour {opp} aujourd’hui, un duel très disputé jusqu’au bout.',
                '{opp} rafle la mise sur la ligne d’arrivée.'
            ],
            AI_BIG: [
                'Réponse immédiate de {opp} avec une grosse volée à {score} points !',
                '{opp} maintient la pression avec {score} points !',
                'Belle réplique de {opp}, {score} points inscrits.'
            ],
            AI_LEG: [
                '{opp} valide son double et empoche cette manche.',
                '{opp} ne tremble pas sur la finition et prend le point.'
            ],
            DRILL_GOOD: [
                'Très belle fléchette à l’entraînement !',
                'Propre, le geste est fluide !',
                'Dans le mille, continuez sur ce rythme.'
            ],
            DRILL_COMPLETE: [
                'Séance d’entraînement terminée, beau travail technique !',
                'Fin de l’exercice ! Les automatismes rentrent bien.'
            ]
        };

        const pool = phrases[eventType];
        if (!pool || pool.length === 0) return;

        const priorityEvents = new Set([
            '180', '3TRIPLES', 'LEG_WON', 'MATCH_WON', 'MATCH_LOST', 'MATCH_START', 'DRILL_COMPLETE'
        ]);
        const isPriority = priorityEvents.has(eventType);
        const now = Date.now();

        if (!isPriority && (now - this.lastCommentaryTime < 2200)) {
            return;
        }

        let idx = Math.floor(Math.random() * pool.length);
        let key = `${eventType}_${idx}`;
        if (pool.length > 1 && key === this.lastPhraseKey) {
            idx = (idx + 1) % pool.length;
            key = `${eventType}_${idx}`;
        }
        this.lastPhraseKey = key;

        const player = ctx.player || 'le joueur';
        const opp = ctx.opp || 'son adversaire';
        const score = ctx.score != null ? String(ctx.score) : '';
        const target = ctx.target != null ? String(ctx.target) : '';

        const text = pool[idx]
            .replace(/\{player\}/g, player)
            .replace(/\{opp\}/g, opp)
            .replace(/\{score\}/g, score)
            .replace(/\{target\}/g, target);

        this.lastCommentaryTime = now;
        this.showCommentaryTicker(text);

        if (!this.enabled || !this.commentatorEnabled) return;
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

        try {
            if (!isPriority && window.speechSynthesis.speaking) {
                return;
            }
            if (isPriority) {
                window.speechSynthesis.cancel();
            }

            const utt = new SpeechSynthesisUtterance(text);
            const voice = this.pickBestNaturalVoice();
            if (voice) utt.voice = voice;
            utt.lang = 'fr-FR';
            utt.pitch = 1.0;
            utt.rate = 1.04;
            utt.volume = 0.88;
            window.speechSynthesis.speak(utt);
        } catch (e) {}
    }

    toggleCommentator() {
        this.commentatorEnabled = !this.commentatorEnabled;
        if (!this.commentatorEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        return this.commentatorEnabled;
    }

    announceEpicCall(type = '180') {
        const pName = (typeof state !== 'undefined' && state.players && state.players[state.currentPlayer])
            ? state.players[state.currentPlayer].name
            : 'Le lanceur';
        const oppName = (typeof state !== 'undefined' && state.players)
            ? (state.players[state.currentPlayer === 0 ? 1 : 0]?.name || 'son adversaire')
            : 'son adversaire';

        if (type === '180') {
            this.speakCommentary('180', { player: pName, opp: oppName });
        } else if (type === 'GAME SHOT' || type === 'FINISH') {
            this.speakCommentary('MATCH_WON', { player: pName, opp: oppName });
        } else if (type === '3 TRIPLES' || type === '3TRIPLES') {
            this.speakCommentary('3TRIPLES', { player: pName, opp: oppName });
        }
    }

    // ---------------------------------------------------------
    // CORE DART & GAMEPLAY SOUNDS
    // ---------------------------------------------------------
    playThud(multiplier = 1, isBull = false) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isBull ? 130 : (multiplier === 3 ? 112 : 92), now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.08);
        gain.gain.setValueAtTime(multiplier > 1 ? 0.36 : 0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);

        if (multiplier === 3 || isBull) {
            const chime = this.ctx.createOscillator();
            const chimeGain = this.ctx.createGain();
            chime.type = 'sine';
            chime.frequency.setValueAtTime(isBull ? 880 : 660, now);
            chime.frequency.exponentialRampToValueAtTime(isBull ? 1175 : 880, now + 0.12);
            chimeGain.gain.setValueAtTime(0.09, now);
            chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
            chime.connect(chimeGain);
            chimeGain.connect(this.masterGain);
            if (this.reverbNode) chimeGain.connect(this.reverbNode);
            chime.start(now);
            chime.stop(now + 0.19);
        } else if (multiplier === 2) {
            const ping = this.ctx.createOscillator();
            const pingGain = this.ctx.createGain();
            ping.type = 'triangle';
            ping.frequency.setValueAtTime(520, now);
            pingGain.gain.setValueAtTime(0.06, now);
            pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
            ping.connect(pingGain);
            pingGain.connect(this.masterGain);
            ping.start(now);
            ping.stop(now + 0.12);
        }
    }

    playWhoosh() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx || !this.pinkNoiseBuffer) return;

        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuffer;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(340, now);
        bp.frequency.exponentialRampToValueAtTime(760, now + 0.09);
        bp.Q.value = 1.6;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.masterGain);
        src.start(now, Math.random(), 0.13);
    }

    playBounceOut() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.17);
        this.playCrowdGasp();
    }

    playBust() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const freqs = [240, 185];
        freqs.forEach((f, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + idx * 0.11);
            gain.gain.setValueAtTime(0.16, now + idx * 0.11);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.18);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + idx * 0.11);
            osc.stop(now + idx * 0.11 + 0.19);
        });
        this.playCrowdGasp();
    }

    play180() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(n, now + idx * 0.08);
            gain.gain.setValueAtTime(0.18, now + idx * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.35);
            osc.connect(gain);
            gain.connect(this.masterGain);
            if (this.reverbNode) gain.connect(this.reverbNode);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.38);
        });

        this.playStadiumDrums();
        this.playSupportersReaction('epic');
    }

    playVictory() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        melody.forEach((n, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(n, now + i * 0.095);
            gain.gain.setValueAtTime(0.17, now + i * 0.095);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.095 + 0.48);
            osc.connect(gain);
            gain.connect(this.masterGain);
            if (this.reverbNode) gain.connect(this.reverbNode);
            osc.start(now + i * 0.095);
            osc.stop(now + i * 0.095 + 0.5);
        });

        this.playRealisticApplause(18, 2.5, 0.25);
        this.playCrowdRoar(2.2, 0.16);
    }

    playCashRegister() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [987.77, 1318.51].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.07);
            gain.gain.setValueAtTime(0.14, now + idx * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.22);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + idx * 0.07);
            osc.stop(now + idx * 0.07 + 0.24);
        });
    }

    playLevelUp() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [440, 554.37, 659.25, 880].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.085);
            gain.gain.setValueAtTime(0.15, now + idx * 0.085);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.3);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + idx * 0.085);
            osc.stop(now + idx * 0.085 + 0.32);
        });
    }

    playGlassClink() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        [2150, 2820].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.035);
            gain.gain.setValueAtTime(0.08, now + idx * 0.035);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.035 + 0.22);
            osc.connect(gain);
            gain.connect(this.masterGain);
            if (this.reverbNode) gain.connect(this.reverbNode);
            osc.start(now + idx * 0.035);
            osc.stop(now + idx * 0.035 + 0.24);
        });
    }

    setEnabled(val) {
        this.enabled = Boolean(val);
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(this.enabled ? 0.82 : 0.0001, this.ctx.currentTime, 0.05);
        }
        if (!this.enabled) {
            this.stopCrowdAmbience();
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                try { window.speechSynthesis.cancel(); } catch (e) {}
            }
        } else if (this.crowdAmbienceEnabled) {
            this.startCrowdAmbience();
        }
        return this.enabled;
    }

    toggleSound() {
        return this.setEnabled(!this.enabled);
    }
}

const sfx = new SoundFX();
