/* ==========================================================================
   SYSTÈME DE CARRIÈRE PRO ("PRO DARTS TOUR" v2)
   Création de joueur, Nationalité, Top 64 Mondial, Calendrier 24 Semaines,
   Tableaux à élimination directe, Sponsors, Staff, Pro-Shop & Événements
   ========================================================================== */

class CareerSystem {
    constructor() {
        this.storageKey = 'neon_darts_pro_career_v2';
        this.legacyStorageKey = 'neon_darts_pro_career_v1';
        this.savesMetaKey = 'neon_darts_pro_saves_meta_v1';
        this.slotPrefix = 'neon_darts_pro_career_slot_';
        this.maxSaveSlots = 4;
        this.activeSlotId = 'slot_1';
        this.showSaveManager = false;
        this.activeTab = 'dashboard'; // 'dashboard', 'calendar', 'rankings', 'profile', 'shop'
        this.subTabs = { profile: 'attributes', shop: 'gear', calendarQuarter: 0 };
        this.showTrainingPanel = false;
        this.rankingFilter = 'all';   // 'all', 'top16', 'top64', 'top128', 'top250', 'region', 'rivals', 'around'
        this.rankingMode = 'merit';   // 'merit' | 'race'
        this.rankingPage = 1;
        this.selectedMatchTactic = 'balanced';
        this.selectedSponsorTerm = 'standard';
        this.calendarFilter = 'all';
        this.sponsorFilter = 'all';
        this.rankingSearch = '';
        this.selectedProfileId = null;
        this.lastMatchRewards = null;
        this.data = this.getEmptyData();
        this.load();
    }

    getEmptyData() {
        return {
            schemaVersion: 9,
            hasCareer: false,
            player: {
                firstName: 'Alex',
                lastName: 'Mercier',
                nickname: 'The Sniper',
                countryCode: 'FR',
                region: 'EU_WEST',
                age: 17,
                startAge: 17,
                hand: 'Droite',
                archetypeId: 'surgeon',
                originId: 'pub_kid',
                agentId: 'childhood',
                avatar: 'fa-crosshairs',
                accentColor: 'amber',
                level: 1,
                xp: 0,
                skillPoints: 1,
                cash: 80,
                fans: 10,
                starTier: 1,
                energy: 100,
                morale: 75,
                health: 100,
                hype: 15,
                injuryWeeks: 0,
                retired: false,
                retirementSummary: null,
                attributes: {
                    stability: 38,
                    mental: 36,
                    velocity: 36,
                    clutch: 38,
                    resistance: 35
                },
                ownedItems: ['barrel_copper', 'flight_standard', 'shaft_nylon'],
                equipped: {
                    barrel: 'barrel_copper',
                    flight: 'flight_standard',
                    shaft: 'shaft_nylon',
                    chalkMatchesLeft: 0,
                    nextMatchBonus: null
                },
                staff: {
                    coach: 0,
                    psychologist: 0,
                    physio: 0,
                    agent: 0
                },
                trophies: [],
                hasLegendTrophy: false,
                allyPallyWildcard: false,
                rivals: [],
                achievements: [],
                h2h: {},
                records: {
                    matchesPlayed: 0,
                    matchesWon: 0,
                    tournamentsWon: 0,
                    bestAvg: 0,
                    highestCheckout: 0,
                    total180s: 0,
                    totalTons: 0,
                    totalT20s: 0,
                    winStreak: 0,
                    bestWinStreak: 0,
                    goldDrillsCompleted: 0,
                    careerEarnings: 0,
                    bestRank: typeof CAREER_RANKING_SIZE !== 'undefined' ? CAREER_RANKING_SIZE : 200
                }
            },
            season: {
                year: 1,
                week: 1,
                maxWeeks: 24,
                seasonEarnings: 0,
                seasonTitles: 0,
                seasonWins: 0,
                seasonLosses: 0
            },
            seasonGoals: [],
            seasonHistory: [],
            rankings: [],
            activeTournament: null,
            sponsors: {
                active: [],
                completedTotal: 0,
                loyalty: {},
                promoUsedWeek: 0,
                totalEarned: 0
            },
            pendingInvitation: null,
            recentMatches: [],
            pendingEvent: null,
            lastEventOutcome: null,
            pendingSeasonSummary: null,
            newsFeed: [],
            careerTimeline: [],
            socialFeed: []
        };
    }

    // Getter de compatibilité pour les accès hérités
    get profile() {
        const p = this.data.player;
        return {
            playerName: this.getShortDisplayName(),
            level: p.level,
            xp: p.xp,
            skillPoints: p.skillPoints,
            cash: p.cash,
            attributes: p.attributes,
            equipped: p.equipped,
            hasLegendTrophy: p.hasLegendTrophy,
            stats: p.records
        };
    }

    getLegacyV1Profile() {
        try {
            const raw = window.localStorage ? window.localStorage.getItem(this.legacyStorageKey) : null;
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    getSlotStorageKey(slotId = this.activeSlotId) {
        return `${this.slotPrefix}${slotId}`;
    }

    getSaveMeta() {
        try {
            const raw = window.localStorage ? window.localStorage.getItem(this.savesMetaKey) : null;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    return {
                        activeSlotId: parsed.activeSlotId || 'slot_1',
                        slots: parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {}
                    };
                }
            }
        } catch (e) {}
        return { activeSlotId: 'slot_1', slots: {} };
    }

    setSaveMeta(meta) {
        try {
            if (window.localStorage) {
                window.localStorage.setItem(this.savesMetaKey, JSON.stringify(meta));
            }
        } catch (e) {}
    }

    load() {
        try {
            const metaRaw = window.localStorage ? window.localStorage.getItem(this.savesMetaKey) : null;
            if (!metaRaw && window.localStorage) {
                const legacyV2Raw = window.localStorage.getItem(this.storageKey);
                if (legacyV2Raw) {
                    window.localStorage.setItem(this.getSlotStorageKey('slot_1'), legacyV2Raw);
                    this.setSaveMeta({ activeSlotId: 'slot_1', slots: { slot_1: { updatedAt: Date.now() } } });
                } else {
                    this.setSaveMeta({ activeSlotId: 'slot_1', slots: {} });
                }
            }

            const meta = this.getSaveMeta();
            this.activeSlotId = meta.activeSlotId || 'slot_1';

            const raw = window.localStorage ? window.localStorage.getItem(this.getSlotStorageKey(this.activeSlotId)) : null;
            if (raw) {
                this.data = this.hydrateCareerData(JSON.parse(raw));
            } else {
                this.data = this.getEmptyData();
            }
        } catch (e) {
            this.data = this.getEmptyData();
        }
        this.syncPlayerNameWithState();
    }

    hydrateCareerData(parsed) {
        const empty = this.getEmptyData();
        this.data = {
            ...empty,
            ...parsed,
            player: {
                ...empty.player,
                ...(parsed.player || {}),
                attributes: { ...empty.player.attributes, ...(parsed.player?.attributes || {}) },
                equipped: { ...empty.player.equipped, ...(parsed.player?.equipped || {}) },
                staff: { ...empty.player.staff, ...(parsed.player?.staff || {}) },
                records: { ...empty.player.records, ...(parsed.player?.records || {}) },
                ownedItems: Array.isArray(parsed.player?.ownedItems) ? parsed.player.ownedItems : empty.player.ownedItems,
                trophies: Array.isArray(parsed.player?.trophies) ? parsed.player.trophies : [],
                rivals: Array.isArray(parsed.player?.rivals) ? parsed.player.rivals : [],
                achievements: Array.isArray(parsed.player?.achievements) ? parsed.player.achievements : [],
                h2h: parsed.player?.h2h || {}
            },
            season: { ...empty.season, ...(parsed.season || {}) },
            seasonGoals: Array.isArray(parsed.seasonGoals) ? parsed.seasonGoals : [],
            seasonHistory: Array.isArray(parsed.seasonHistory) ? parsed.seasonHistory : [],
            sponsors: {
                ...empty.sponsors,
                ...(parsed.sponsors || {}),
                active: Array.isArray(parsed.sponsors?.active) ? parsed.sponsors.active : [],
                loyalty: (parsed.sponsors && parsed.sponsors.loyalty && typeof parsed.sponsors.loyalty === 'object') ? parsed.sponsors.loyalty : {}
            },
            pendingInvitation: parsed.pendingInvitation || null,
            recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches : [],
            rankings: Array.isArray(parsed.rankings) ? parsed.rankings : [],
            newsFeed: Array.isArray(parsed.newsFeed) ? parsed.newsFeed : [],
            careerTimeline: Array.isArray(parsed.careerTimeline) ? parsed.careerTimeline : [],
            socialFeed: Array.isArray(parsed.socialFeed) ? parsed.socialFeed : []
        };

        this.data.sponsors.active = this.data.sponsors.active
            .filter(c => c && c.id)
            .map(c => {
                const sp = CAREER_SPONSORS.find(x => x.id === c.id);
                if (!sp) return c;
                return {
                    id: c.id,
                    termId: c.termId || 'standard',
                    progress: typeof c.progress === 'number' ? c.progress : 0,
                    target: typeof c.target === 'number' ? c.target : sp.goalTarget,
                    matchPay: typeof c.matchPay === 'number' ? c.matchPay : sp.matchPay,
                    weeklyRetainer: typeof c.weeklyRetainer === 'number' ? c.weeklyRetainer : (sp.weeklyRetainer || 0),
                    completionBonus: typeof c.completionBonus === 'number' ? c.completionBonus : sp.completionBonus,
                    weeksLeft: typeof c.weeksLeft === 'number' ? c.weeksLeft : (sp.durationWeeks || 8),
                    durationWeeks: typeof c.durationWeeks === 'number' ? c.durationWeeks : (sp.durationWeeks || 8),
                    trust: typeof c.trust === 'number' ? c.trust : 70
                };
            });

        // Migrations non destructives ordonnées (v2 -> v3 -> v4 -> v5 -> v6)
        let migrated = false;
        const currentVer = Number(this.data.schemaVersion) || 1;

        if (currentVer < 3) {
            const attrs = this.data.player.attributes;
            ['stability', 'mental', 'velocity', 'clutch', 'resistance'].forEach(k => {
                const v = Number(attrs[k]) || 2;
                if (v <= 15) {
                    attrs[k] = Math.min(90, Math.max(46, Math.round(44 + v * 4.2)));
                }
            });
            this.data.player.skillPoints = Math.max(this.data.player.skillPoints || 0, 3);
            this.data.schemaVersion = 3;
            migrated = true;
        }

        if (currentVer < 4) {
            if (this.data.hasCareer) {
                if (!Array.isArray(this.data.rankings) || this.data.rankings.length === 0) {
                    this.initRankings(0);
                } else {
                    const existingIds = new Set(this.data.rankings.map(r => r.id));
                    CAREER_PRO_ROSTER_SEED.forEach(pro => {
                        if (!existingIds.has(pro.id)) {
                            this.data.rankings.push({
                                id: pro.id,
                                isPlayer: false,
                                firstName: pro.firstName,
                                lastName: pro.lastName,
                                nickname: pro.nickname,
                                countryCode: pro.countryCode,
                                ovr: pro.baseOvr,
                                style: pro.style,
                                points: pro.initialPoints,
                                prevRank: CAREER_RANKING_SIZE,
                                seasonTitles: 0
                            });
                        }
                    });
                    this.recalculateRankings(false);
                }
                if (this.data.player.records.matchesPlayed === 0 || this.data.player.records.bestRank === 64) {
                    this.data.player.records.bestRank = this.getRankInfo().rank;
                }
                this.addNews(
                    '🌍',
                    `Extension du circuit : Top ${CAREER_RANKING_SIZE} Mondial !`,
                    '136 nouveaux pros rejoignent le classement. Votre sauvegarde et vos points sont conservés.',
                    true
                );
            }
            this.data.schemaVersion = 4;
            migrated = true;
        }

        if (currentVer < 5) {
            if (!Array.isArray(this.data.player.achievements)) this.data.player.achievements = [];
            if (!Array.isArray(this.data.seasonHistory)) this.data.seasonHistory = [];
            if (typeof this.data.player.records.goldDrillsCompleted !== 'number') {
                this.data.player.records.goldDrillsCompleted = 0;
            }
            if (this.data.hasCareer && (!Array.isArray(this.data.seasonGoals) || this.data.seasonGoals.length === 0)) {
                this.recalculateRankings(false);
                this.generateSeasonGoals();
            }
            if (this.data.hasCareer) {
                this.checkAchievements({ silent: true });
            }
            this.data.schemaVersion = 5;
            migrated = true;
        }

        if (currentVer < 6) {
            if (typeof this.data.player.starTier !== 'number') {
                this.data.player.starTier = 1;
            }
            if (this.data.hasCareer) {
                this.recalculateRankings(false);
                this.syncStarTierSilent();
            }
            this.data.schemaVersion = 6;
            migrated = true;
        }

        if (currentVer < 7) {
            if (this.data.hasCareer) {
                if (!Array.isArray(this.data.rankings) || this.data.rankings.length === 0) {
                    this.initRankings(0);
                } else {
                    const existingIds = new Set(this.data.rankings.map(r => r.id));
                    CAREER_PRO_ROSTER_SEED.forEach(pro => {
                        if (!existingIds.has(pro.id)) {
                            this.data.rankings.push({
                                id: pro.id,
                                isPlayer: false,
                                firstName: pro.firstName,
                                lastName: pro.lastName,
                                nickname: pro.nickname,
                                countryCode: pro.countryCode,
                                ovr: pro.baseOvr,
                                style: pro.style,
                                points: pro.initialPoints,
                                seasonPoints: 0,
                                prevRank: CAREER_RANKING_SIZE,
                                seasonTitles: 0
                            });
                        }
                    });
                    this.data.rankings.forEach(r => {
                        if (typeof r.seasonPoints !== 'number') r.seasonPoints = 0;
                    });
                    this.recalculateRankings(false);
                }
                if (this.data.player.records.matchesPlayed === 0 && this.data.player.records.bestRank === 200) {
                    this.data.player.records.bestRank = this.getRankInfo().rank;
                }
                this.syncStarTierSilent();
                this.addNews(
                    '🌍',
                    `Expansion Mondiale : Top ${CAREER_RANKING_SIZE} & Nouveaux Majeurs !`,
                    '300 nouveaux pros rejoignent le circuit avec tableaux à têtes de série, tactiques de match et Race Saison.',
                    true
                );
            }
            this.data.schemaVersion = 7;
            migrated = true;
        }

        if (currentVer < 8) {
            if (this.data.hasCareer) {
                this.addNews(
                    '💼',
                    'Nouveautés : Sponsors Pro, Agent, Showmatchs & Circuit 301 !',
                    'Négociez vos contrats sponsors, engagez un Agent et disputez 5 nouveaux tournois 301.',
                    true
                );
            }
            this.data.schemaVersion = 8;
            migrated = true;
        }

        if (currentVer < 9) {
            const p = this.data.player;
            if (!p.startAge) p.startAge = p.age || 18;
            if (typeof p.health !== 'number') p.health = 100;
            if (typeof p.hype !== 'number') p.hype = Math.min(100, Math.round(12 + Math.sqrt(p.fans || 0) * 0.6));
            if (!p.originId) p.originId = 'pub_kid';
            if (!p.agentId) p.agentId = 'childhood';
            if (typeof p.injuryWeeks !== 'number') p.injuryWeeks = 0;
            if (typeof p.retired !== 'boolean') p.retired = false;
            if (this.data.hasCareer && this.data.careerTimeline.length === 0) {
                this.addTimelineMilestone(`Débuts pros à ${p.startAge} ans`, 'Entrée sur le Pro Darts Tour.');
            }
            if (this.data.hasCareer && this.data.socialFeed.length === 0) {
                this.addSocialPost('@DartsTV_FR', 'Presse', `Nouveau départ : ${this.getShortDisplayName()} vise les sommets !`, 'Actu');
            }
            this.data.schemaVersion = 9;
            migrated = true;
        }

        if (this.data.hasCareer && this.data.rankings.length === 0) {
            this.initRankings(0);
            migrated = true;
        }

        if (migrated) {
            if (this.data.hasCareer) this.recalculateRankings(false);
            this.save();
        }
        return this.data;
    }

    save() {
        try {
            if (window.localStorage) {
                const slotKey = this.getSlotStorageKey(this.activeSlotId);
                window.localStorage.setItem(slotKey, JSON.stringify(this.data));
                const meta = this.getSaveMeta();
                meta.activeSlotId = this.activeSlotId;
                if (this.data.hasCareer) {
                    meta.slots[this.activeSlotId] = { updatedAt: Date.now() };
                } else {
                    delete meta.slots[this.activeSlotId];
                }
                this.setSaveMeta(meta);
            }
        } catch (e) {}
    }

    getAllSaveSlotsSummary() {
        const meta = this.getSaveMeta();
        const summaries = [];
        for (let i = 1; i <= this.maxSaveSlots; i++) {
            const slotId = `slot_${i}`;
            const isActive = slotId === this.activeSlotId;
            let rawData = null;
            if (isActive) {
                rawData = this.data;
            } else {
                try {
                    const raw = window.localStorage ? window.localStorage.getItem(this.getSlotStorageKey(slotId)) : null;
                    if (raw) rawData = JSON.parse(raw);
                } catch (e) {}
            }

            if (!rawData || !rawData.hasCareer) {
                summaries.push({
                    slotId,
                    slotNumber: i,
                    isEmpty: true,
                    isActive
                });
            } else {
                const p = rawData.player || {};
                const s = rawData.season || { year: 1, week: 1 };
                const c = CAREER_COUNTRIES.find(x => x.code === p.countryCode) || CAREER_COUNTRIES[0];
                const ovr = this.getOVR(rawData);
                const starInfo = this.getStarRatingInfo(rawData);
                const rankIdx = Array.isArray(rawData.rankings) ? rawData.rankings.findIndex(r => r && r.isPlayer) : -1;
                const rank = rankIdx >= 0 ? rankIdx + 1 : CAREER_RANKING_SIZE;
                summaries.push({
                    slotId,
                    slotNumber: i,
                    isEmpty: false,
                    isActive,
                    displayName: p.nickname ? `${p.firstName} "${p.nickname}"` : `${p.firstName || 'Joueur'} ${p.lastName || ''}`,
                    countryFlag: c.flag,
                    ovr,
                    starRating: starInfo.stars,
                    starsString: starInfo.starsString,
                    starTitle: starInfo.currentTier.title,
                    rank,
                    seasonYear: s.year || 1,
                    seasonWeek: s.week || 1,
                    cash: p.cash || 0,
                    trophiesCount: Array.isArray(p.trophies) ? p.trophies.length : 0,
                    updatedAt: meta.slots[slotId]?.updatedAt || 0
                });
            }
        }
        return summaries;
    }

    switchSaveSlot(slotId) {
        if (!slotId) return false;
        if (this.data.hasCareer) {
            this.save();
        }
        this.activeSlotId = slotId;
        const meta = this.getSaveMeta();
        meta.activeSlotId = slotId;
        this.setSaveMeta(meta);

        try {
            const raw = window.localStorage ? window.localStorage.getItem(this.getSlotStorageKey(slotId)) : null;
            this.data = raw ? this.hydrateCareerData(JSON.parse(raw)) : this.getEmptyData();
        } catch (e) {
            this.data = this.getEmptyData();
        }

        if (typeof state !== 'undefined') {
            state.careerMatch = null;
            state.matchChallenge = null;
            state.trainingDrill = null;
            state.activeTournamentId = null;
            if (state.mode === 'ai-career') {
                state.mode = 'ai-2';
            }
        }
        this.showSaveManager = false;
        this.activeTab = 'dashboard';
        this.syncPlayerNameWithState();
        if (typeof updateUI === 'function') updateUI();
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        return true;
    }

    deleteSaveSlot(slotId, keepActiveForNew = false) {
        if (!slotId) return false;
        try {
            if (window.localStorage) {
                window.localStorage.removeItem(this.getSlotStorageKey(slotId));
            }
            const meta = this.getSaveMeta();
            delete meta.slots[slotId];

            if (slotId === this.activeSlotId) {
                let nextSlot = slotId;
                if (!keepActiveForNew) {
                    const otherOccupied = Object.keys(meta.slots).find(k => k !== slotId);
                    if (otherOccupied) nextSlot = otherOccupied;
                }
                meta.activeSlotId = nextSlot;
                this.activeSlotId = nextSlot;
                this.setSaveMeta(meta);

                const raw = (!keepActiveForNew && window.localStorage) ? window.localStorage.getItem(this.getSlotStorageKey(nextSlot)) : null;
                this.data = raw ? this.hydrateCareerData(JSON.parse(raw)) : this.getEmptyData();

                if (typeof state !== 'undefined') {
                    state.careerMatch = null;
                    state.matchChallenge = null;
                    state.trainingDrill = null;
                    state.activeTournamentId = null;
                }
                this.syncPlayerNameWithState();
                if (typeof updateUI === 'function') updateUI();
                if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
            } else {
                this.setSaveMeta(meta);
            }
        } catch (e) {}

        if (typeof renderCareerHub === 'function') renderCareerHub();
        return true;
    }

    syncPlayerNameWithState() {
        if (typeof state !== 'undefined' && state.players && state.players[0]) {
            state.players[0].name = this.data.hasCareer ? this.getShortDisplayName() : 'JOUEUR 1';
        }
    }

    /* ======================================================================
       CRÉATION & RÉINITIALISATION DE CARRIÈRE
       ====================================================================== */
    createCareer(formConfig = {}, importLegacy = false) {
        const empty = this.getEmptyData();
        const country = this.getCountry(formConfig.countryCode || 'FR');
        const archetype = CAREER_ARCHETYPES.find(a => a.id === formConfig.archetypeId) || CAREER_ARCHETYPES[0];
        const origin = (typeof CAREER_ORIGINS !== 'undefined' && CAREER_ORIGINS.find(o => o.id === formConfig.originId)) || (typeof CAREER_ORIGINS !== 'undefined' ? CAREER_ORIGINS[0] : null);
        const agent = (typeof CAREER_AGENTS !== 'undefined' && CAREER_AGENTS.find(ag => ag.id === formConfig.agentId)) || (typeof CAREER_AGENTS !== 'undefined' ? CAREER_AGENTS[0] : null);

        const firstName = (formConfig.firstName || 'Alex').trim().slice(0, 16) || 'Alex';
        const lastName = (formConfig.lastName || 'Mercier').trim().slice(0, 16) || 'Mercier';
        const nickname = (formConfig.nickname || 'The Sniper').trim().slice(0, 20) || 'The Sniper';
        const startAge = Math.min(30, Math.max(16, parseInt(formConfig.age, 10) || 17));

        this.data = empty;
        this.data.hasCareer = true;
        this.data.player.firstName = firstName;
        this.data.player.lastName = lastName;
        this.data.player.nickname = nickname;
        this.data.player.countryCode = country.code;
        this.data.player.region = country.region;
        this.data.player.age = startAge;
        this.data.player.startAge = startAge;
        this.data.player.hand = formConfig.hand === 'Gauche' ? 'Gauche' : 'Droite';
        this.data.player.archetypeId = archetype.id;
        this.data.player.originId = origin ? origin.id : 'pub_kid';
        this.data.player.agentId = agent ? agent.id : 'childhood';
        this.data.player.avatar = formConfig.avatar || 'fa-crosshairs';
        this.data.player.accentColor = formConfig.accentColor || archetype.color || 'amber';
        this.data.player.attributes = { ...archetype.baseAttributes };
        if (origin && origin.attrMods) {
            Object.keys(origin.attrMods).forEach(k => {
                if (typeof this.data.player.attributes[k] === 'number') {
                    this.data.player.attributes[k] = Math.min(99, this.data.player.attributes[k] + origin.attrMods[k]);
                }
            });
        }
        this.data.player.skillPoints = 1 + ((agent && agent.perk && agent.perk.startSkillPoints) || 0);
        this.data.player.cash = (origin && origin.startCash) || 80;
        this.data.player.fans = (origin && origin.startFans) || 10;
        this.data.player.hype = (origin && origin.startHype) || 15;
        this.data.player.health = (origin && origin.startHealth) || 100;
        this.data.player.morale = (origin && origin.startMorale) || 75;
        this.data.player.injuryWeeks = 0;
        this.data.player.retired = false;
        this.data.player.retirementSummary = null;
        this.data.player.starTier = 1;

        if (importLegacy) {
            const leg = this.getLegacyV1Profile();
            if (leg) {
                this.data.player.level = Math.min(20, Math.max(1, leg.level || 1));
                this.data.player.cash = Math.max(80, leg.cash || 300);
                this.data.player.skillPoints = Math.max(1, (leg.skillPoints || 0) + (leg.level || 1));
                if (leg.hasLegendTrophy) this.data.player.hasLegendTrophy = true;
            }
        }

        this.initRankings(0);
        this.recalculateRankings(false);
        this.generateSeasonGoals();
        this.subTabs.calendarQuarter = 0;
        this.showTrainingPanel = false;
        this.showSaveManager = false;

        this.addTimelineMilestone(
            `Débuts pros à ${startAge} ans`,
            `${origin ? origin.name : archetype.name} · Agent : ${agent ? agent.name : 'Standard'}`
        );
        this.addSocialPost(
            '@DartsTV_FR',
            'Presse',
            `Un nouveau visage de ${startAge} ans débarque sur le circuit : ${firstName} "${nickname}" ${lastName} (${origin ? origin.name : archetype.name}).`,
            'Recrue'
        );
        this.addNews(
            '🆕',
            `${country.flag} ${firstName} "${nickname}" ${lastName} débarque sur le circuit à ${startAge} ans !`,
            `${origin ? origin.name + ' · ' : ''}${archetype.name} · Objectif : gravir le Top ${CAREER_RANKING_SIZE}.`,
            true
        );

        this.activeTab = 'dashboard';
        this.syncPlayerNameWithState();
        this.save();

        if (typeof sfx !== 'undefined') sfx.playLevelUp();
        if (typeof updateUI === 'function') updateUI();
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
    }

    resetCareer() {
        this.deleteSaveSlot(this.activeSlotId, true);
    }

    initRankings(playerInitialPoints = 0) {
        const list = CAREER_PRO_ROSTER_SEED.map((pro, idx) => ({
            id: pro.id,
            isPlayer: false,
            firstName: pro.firstName,
            lastName: pro.lastName,
            nickname: pro.nickname,
            countryCode: pro.countryCode,
            ovr: pro.baseOvr,
            style: pro.style,
            points: pro.initialPoints,
            seasonPoints: 0,
            prevRank: idx + 1,
            seasonTitles: 0
        }));

        list.push({
            id: 'player',
            isPlayer: true,
            firstName: this.data.player.firstName,
            lastName: this.data.player.lastName,
            nickname: this.data.player.nickname,
            countryCode: this.data.player.countryCode,
            ovr: this.getOVR(),
            style: this.data.player.archetypeId,
            points: playerInitialPoints,
            seasonPoints: 0,
            prevRank: CAREER_RANKING_SIZE,
            seasonTitles: this.data.season.seasonTitles || 0
        });

        this.data.rankings = list;
        this.recalculateRankings(false);
    }

    recalculateRankings(trackPrev = true) {
        if (!Array.isArray(this.data.rankings) || this.data.rankings.length === 0) return;

        if (trackPrev) {
            this.data.rankings.forEach((r, idx) => {
                r.prevRank = idx + 1;
            });
        }

        const pEntry = this.data.rankings.find(r => r.isPlayer);
        if (pEntry) {
            pEntry.firstName = this.data.player.firstName;
            pEntry.lastName = this.data.player.lastName;
            pEntry.nickname = this.data.player.nickname;
            pEntry.countryCode = this.data.player.countryCode;
            pEntry.ovr = this.getOVR();
            pEntry.seasonTitles = this.data.season.seasonTitles;
        }

        this.data.rankings.sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            if (b.ovr !== a.ovr) return b.ovr - a.ovr;
            return a.isPlayer ? -1 : 1;
        });

        const newRank = this.getRankInfo().rank;
        if (newRank < (this.data.player.records.bestRank || CAREER_RANKING_SIZE)) {
            this.data.player.records.bestRank = newRank;
        }
    }

    /* ======================================================================
       HELPERS IDENTITÉ, OVR, RÉPUTATION & ATTRIBUTS
       ====================================================================== */
    getCountry(code = this.data.player.countryCode) {
        return CAREER_COUNTRIES.find(c => c.code === code) || CAREER_COUNTRIES[0];
    }

    getArchetype(id = this.data.player.archetypeId) {
        return CAREER_ARCHETYPES.find(a => a.id === id) || CAREER_ARCHETYPES[0];
    }

    getOrigin(id = this.data.player.originId) {
        if (typeof CAREER_ORIGINS === 'undefined') return { id: 'pub_kid', name: 'Enfant du Pub', badge: 'POPULAIRE', tagline: '', bonusText: '', perk: {} };
        return CAREER_ORIGINS.find(o => o.id === id) || CAREER_ORIGINS[0];
    }

    getAgent(id = this.data.player.agentId) {
        if (typeof CAREER_AGENTS === 'undefined') return { id: 'childhood', name: "Ami d'enfance", badge: 'LOYAL', tagline: '', bonusText: '', perk: {} };
        return CAREER_AGENTS.find(a => a.id === id) || CAREER_AGENTS[0];
    }

    getAgePhase(age = this.data.player.age) {
        const a = Number(age) || 18;
        if (a <= 22) {
            return { id: 'prodigy', label: 'Jeune Prodige', color: 'text-emerald-300', xpMult: 1.25, recoveryDelta: 5, clutchBonus: 0, desc: '+25% XP & récupération rapide' };
        }
        if (a <= 33) {
            return { id: 'prime', label: 'Apogée (Prime)', color: 'text-amber-300', xpMult: 1.0, recoveryDelta: 0, clutchBonus: 1, desc: 'Pleine maîtrise technique' };
        }
        if (a <= 39) {
            return { id: 'veteran', label: 'Vétéran', color: 'text-sky-300', xpMult: 0.85, recoveryDelta: -4, clutchBonus: 3, desc: '+3 Finition · récupération plus lente' };
        }
        return { id: 'twilight', label: 'Crépuscule', color: 'text-rose-300', xpMult: 0.68, recoveryDelta: -8, clutchBonus: 3, desc: 'Dernières saisons avant la retraite' };
    }

    addSocialPost(handle, role, text, tag = '') {
        if (!Array.isArray(this.data.socialFeed)) this.data.socialFeed = [];
        this.data.socialFeed.unshift({
            id: `soc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            week: (this.data.season && this.data.season.week) || 1,
            year: (this.data.season && this.data.season.year) || 1,
            age: (this.data.player && this.data.player.age) || 17,
            handle,
            role,
            text,
            tag
        });
        if (this.data.socialFeed.length > 15) {
            this.data.socialFeed.length = 15;
        }
    }

    addTimelineMilestone(title, detail = '') {
        if (!Array.isArray(this.data.careerTimeline)) this.data.careerTimeline = [];
        const year = (this.data.season && this.data.season.year) || 1;
        const alreadySameSeason = this.data.careerTimeline.some(m => m.title === title && m.year === year);
        if (alreadySameSeason) return;
        this.data.careerTimeline.push({
            age: (this.data.player && this.data.player.age) || 17,
            year,
            week: (this.data.season && this.data.season.week) || 1,
            title,
            detail
        });
    }

    adjustHype(delta) {
        if (!delta) return 0;
        const agentPerk = this.getAgent().perk || {};
        const scaled = delta > 0 ? Math.round(delta * (agentPerk.hypeMult || 1.0)) : delta;
        const cur = typeof this.data.player.hype === 'number' ? this.data.player.hype : 15;
        this.data.player.hype = Math.max(0, Math.min(100, cur + scaled));
        return scaled;
    }

    getAccent(id = this.data.player.accentColor) {
        return CAREER_ACCENTS.find(a => a.id === id) || CAREER_ACCENTS[0];
    }

    getDisplayName() {
        const p = this.data.player;
        return `${p.firstName} "${p.nickname}" ${p.lastName}`;
    }

    getShortDisplayName() {
        const p = this.data.player;
        return p.nickname ? `${p.firstName} "${p.nickname}"` : `${p.firstName} ${p.lastName}`;
    }

    getRankInfo() {
        const idx = this.data.rankings.findIndex(r => r.isPlayer);
        const rank = idx >= 0 ? idx + 1 : CAREER_RANKING_SIZE;
        const entry = idx >= 0 ? this.data.rankings[idx] : { points: 0, prevRank: CAREER_RANKING_SIZE };
        const diff = (entry.prevRank || rank) - rank;
        return {
            rank,
            points: entry.points || 0,
            prevRank: entry.prevRank || rank,
            diff
        };
    }

    getPlayerRankById(playerId) {
        if (!playerId || playerId === 'player') return this.getRankInfo().rank;
        const idx = this.data.rankings.findIndex(r => r.id === playerId);
        return idx >= 0 ? idx + 1 : CAREER_RANKING_SIZE;
    }

    getReputation() {
        if (this.data.player.hasLegendTrophy) {
            return { title: "Légende d'Ally Pally", badge: '👑' };
        }
        const rank = this.getRankInfo().rank;
        for (let i = REPUTATION_RANKS.length - 1; i >= 0; i--) {
            const tier = REPUTATION_RANKS[i];
            if (rank >= tier.minRank && rank <= tier.maxRank) {
                return tier;
            }
        }
        return REPUTATION_RANKS[0];
    }

    findShopItem(itemId) {
        const all = [
            ...PRO_SHOP_CATALOG.barrels,
            ...PRO_SHOP_CATALOG.flights,
            ...PRO_SHOP_CATALOG.shafts,
            ...PRO_SHOP_CATALOG.accessories
        ];
        return all.find(it => it.id === itemId) || null;
    }

    getEquipmentBonuses(dataObj = this.data) {
        const bonuses = { stability: 0, mental: 0, velocity: 0, clutch: 0, resistance: 0, bounceReduction: 0 };
        const eq = (dataObj && dataObj.player && dataObj.player.equipped) ? dataObj.player.equipped : {};
        const items = [this.findShopItem(eq.barrel), this.findShopItem(eq.flight), this.findShopItem(eq.shaft)];

        items.forEach(item => {
            if (!item) return;
            if (item.bonuses) {
                Object.keys(bonuses).forEach(k => {
                    if (k !== 'bounceReduction') bonuses[k] += item.bonuses[k] || 0;
                });
            }
            if (item.bounceReduction) {
                bonuses.bounceReduction = Math.max(bonuses.bounceReduction, item.bounceReduction);
            }
        });

        if ((eq.chalkMatchesLeft || 0) > 0) {
            bonuses.mental += 4;
        }
        if (eq.nextMatchBonus) {
            bonuses.stability += eq.nextMatchBonus.stability || 0;
            bonuses.mental += eq.nextMatchBonus.mental || 0;
            bonuses.velocity += eq.nextMatchBonus.velocity || 0;
            bonuses.clutch += eq.nextMatchBonus.clutch || 0;
        }
        return bonuses;
    }

    getEffectiveAttributes(dataObj = this.data) {
        const base = (dataObj && dataObj.player && dataObj.player.attributes) ? dataObj.player.attributes : {};
        const bon = this.getEquipmentBonuses(dataObj);
        return {
            stability: Math.min(99, Math.max(25, (base.stability || 38) + bon.stability)),
            mental: Math.min(99, Math.max(25, (base.mental || 36) + bon.mental)),
            velocity: Math.min(99, Math.max(25, (base.velocity || 36) + bon.velocity)),
            clutch: Math.min(99, Math.max(25, (base.clutch || 38) + bon.clutch)),
            resistance: Math.min(99, Math.max(25, (base.resistance || 35) + bon.resistance))
        };
    }

    getOVR(dataObj = this.data) {
        if (!dataObj || !dataObj.hasCareer) return 38;
        const eff = this.getEffectiveAttributes(dataObj);
        return Math.min(99, Math.max(30, Math.round(
            eff.stability * 0.30 +
            eff.clutch * 0.25 +
            eff.mental * 0.20 +
            eff.velocity * 0.15 +
            eff.resistance * 0.10
        )));
    }

    getXpThreshold(lvl = this.data.player.level) {
        if (lvl >= 50) return 999999;
        return Math.round(280 + (lvl - 1) * 185 + Math.pow(lvl - 1, 1.5) * 55);
    }

    evaluateEligibleStarTier(dataObj = this.data) {
        if (!dataObj || !dataObj.hasCareer || typeof CAREER_STAR_TIERS === 'undefined') return 1;
        const p = dataObj.player || {};
        const ovr = this.getOVR(dataObj);
        const rec = p.records || {};
        const trophies = Array.isArray(p.trophies) ? p.trophies : [];
        const hasMajorOrWorlds = trophies.some(t => t && (t.tier === 'major' || t.tier === 'worlds')) || !!p.hasLegendTrophy;

        const rIdx = Array.isArray(dataObj.rankings) ? dataObj.rankings.findIndex(r => r && r.isPlayer) : -1;
        const rank = rIdx >= 0 ? rIdx + 1 : CAREER_RANKING_SIZE;
        const wins = rec.matchesWon || 0;
        const titles = rec.tournamentsWon || 0;

        let eligible = 1;
        CAREER_STAR_TIERS.forEach(tier => {
            if (!tier.req) return;
            const r = tier.req;
            const majorOk = !r.majorTitle || hasMajorOrWorlds || titles >= 6;
            if (ovr >= r.ovr && rank <= r.maxRank && wins >= r.wins && titles >= r.titles && majorOk) {
                eligible = Math.max(eligible, tier.stars);
            }
        });
        return Math.max(p.starTier || 1, eligible);
    }

    getStarRatingInfo(dataObj = this.data) {
        const tiers = typeof CAREER_STAR_TIERS !== 'undefined' ? CAREER_STAR_TIERS : [];
        const p = (dataObj && dataObj.player) || {};
        const stars = Math.min(5, Math.max(1, p.starTier || 1));
        const currentTier = tiers.find(t => t.stars === stars) || tiers[0] || {
            stars: 1, title: 'Amateur de Pub', badge: '🍺', color: 'text-slate-300', trainCap: 56, cashMult: 1.0, fansMult: 1.0, desc: ''
        };
        const nextTier = tiers.find(t => t.stars === stars + 1) || null;
        const starsString = '★'.repeat(stars) + '☆'.repeat(5 - stars);

        const checks = [];
        if (nextTier && nextTier.req && dataObj && dataObj.hasCareer) {
            const ovr = this.getOVR(dataObj);
            const rec = p.records || {};
            const trophies = Array.isArray(p.trophies) ? p.trophies : [];
            const hasMajorOrWorlds = trophies.some(t => t && (t.tier === 'major' || t.tier === 'worlds')) || !!p.hasLegendTrophy;
            const rIdx = Array.isArray(dataObj.rankings) ? dataObj.rankings.findIndex(r => r && r.isPlayer) : -1;
            const rank = rIdx >= 0 ? rIdx + 1 : CAREER_RANKING_SIZE;
            const r = nextTier.req;

            checks.push({ label: `OVR ${ovr}/${r.ovr}`, ok: ovr >= r.ovr });
            checks.push({ label: `Rang #${rank} / Top ${r.maxRank}`, ok: rank <= r.maxRank });
            if (r.wins > 0) checks.push({ label: `Victoires ${rec.matchesWon || 0}/${r.wins}`, ok: (rec.matchesWon || 0) >= r.wins });
            if (r.titles > 0) checks.push({ label: `Titres ${rec.tournamentsWon || 0}/${r.titles}`, ok: (rec.tournamentsWon || 0) >= r.titles });
            if (r.majorTitle) {
                const ok = hasMajorOrWorlds || (rec.tournamentsWon || 0) >= 6;
                checks.push({ label: '1 Titre Majeur (ou 6 titres)', ok });
            }
        }

        return { stars, starsString, currentTier, nextTier, checks };
    }

    syncStarTierSilent() {
        if (!this.data.hasCareer) return 1;
        const eligible = this.evaluateEligibleStarTier(this.data);
        this.data.player.starTier = eligible;
        return eligible;
    }

    checkStarPromotion(silent = false) {
        if (!this.data.hasCareer || typeof CAREER_STAR_TIERS === 'undefined') return null;
        const current = this.data.player.starTier || 1;
        const eligible = this.evaluateEligibleStarTier(this.data);
        if (eligible <= current) return null;

        let latestPromoted = null;
        for (let s = current + 1; s <= eligible; s++) {
            const tier = CAREER_STAR_TIERS.find(t => t.stars === s);
            if (!tier) continue;
            this.data.player.starTier = s;
            if (!silent && tier.promoReward) {
                this.data.player.cash += tier.promoReward.cash || 0;
                this.data.player.fans += tier.promoReward.fans || 0;
                this.data.player.skillPoints += tier.promoReward.skillPoints || 0;
                this.addNews(
                    tier.badge,
                    `PROMOTION ${s}★ : ${tier.title} !`,
                    `+${tier.promoReward.cash}€, +${tier.promoReward.fans} Fans, +${tier.promoReward.skillPoints} pts attribut • Plafond entraînement ${tier.trainCap}/99`,
                    true
                );
            }
            latestPromoted = tier;
        }
        if (!silent && latestPromoted && typeof sfx !== 'undefined') {
            setTimeout(() => sfx.playLevelUp(), 450);
        }
        return latestPromoted;
    }

    getFormStatus() {
        const e = this.data.player.energy;
        const m = this.data.player.morale;
        if (e < 30) return { label: 'Épuisé', color: 'text-red-400', badge: '😫', ovrMod: -5 };
        if (e >= 75 && m >= 75) return { label: 'En Feu', color: 'text-emerald-400', badge: '🔥', ovrMod: +3 };
        if (m < 35) return { label: 'Doute', color: 'text-amber-400', badge: '😟', ovrMod: -2 };
        return { label: 'Stable', color: 'text-cyan-300', badge: '✅', ovrMod: 0 };
    }

    /* Modificateurs physiques directs appliqués au tir du Joueur 1 (Échelle /99) */
    getPhysicsModifiers(playerScore = 501, isCareerMatch = false) {
        const hasCareer = !!this.data.hasCareer;
        const baseEff = hasCareer
            ? this.getEffectiveAttributes()
            : { stability: 66, mental: 66, velocity: 66, clutch: 66, resistance: 66 };
        const eff = { ...baseEff };
        if (isCareerMatch && hasCareer) {
            const spPerks = this.getActiveSponsorPerks();
            if (spPerks.stability) eff.stability = Math.min(99, eff.stability + spPerks.stability);
            if (spPerks.mental) eff.mental = Math.min(99, eff.mental + spPerks.mental);
            if (spPerks.clutch) eff.clutch = Math.min(99, eff.clutch + spPerks.clutch);
            const agePhase = this.getAgePhase();
            if (agePhase.clutchBonus) eff.clutch = Math.min(99, eff.clutch + agePhase.clutchBonus);
        }
        if (isCareerMatch && typeof state !== 'undefined' && state.careerMatch && state.careerMatch.tactic) {
            const tac = state.careerMatch.tactic;
            if (tac === 'aggressive') {
                if (playerScore > 170) eff.stability = Math.min(99, eff.stability + 4);
                if (playerScore <= 100 && playerScore > 0) eff.mental = Math.max(25, eff.mental - 3);
            } else if (tac === 'clutch') {
                if (playerScore <= 170 && playerScore > 0) {
                    eff.clutch = Math.min(99, eff.clutch + 5);
                    eff.mental = Math.min(99, eff.mental + 3);
                } else {
                    eff.stability = Math.max(25, eff.stability - 3);
                }
            }
        }
        const bon = hasCareer ? this.getEquipmentBonuses() : { bounceReduction: 0 };
        const perk = hasCareer ? (this.getArchetype().perk || {}) : {};

        const norm = v => Math.max(0, Math.min(1, (v - 30) / 69));

        let baseSpread = (0.102 - norm(eff.stability) * 0.086) * (perk.stabilityMult || 1.0);
        let swayIdle = (0.098 - norm(eff.stability) * 0.066) * (perk.stabilityMult || 1.0);
        let swayCharge = (0.062 - norm(eff.stability) * 0.046) * (perk.stabilityMult || 1.0);
        const stabilityFactor = Math.max(0.32, 1.32 - norm(eff.stability) * 0.92) * (perk.stabilityMult || 1.0);

        let focusGreenHalfWindow = 3.6 + norm(eff.mental) * 6.0 + (perk.focusWindowBonus || 0);
        let focusChargeSpeed = (3.70 - norm(eff.velocity) * 1.70) * (perk.focusSlowBonus || 1.0);

        const isUnderPressure = playerScore <= 100 && playerScore > 0;
        let pressureMultiplier = isUnderPressure ? Math.max(1.0, 1.48 - norm(eff.mental) * 0.45) : 1.0;

        if (isCareerMatch && typeof state !== 'undefined' && state.careerMatch &&
            (state.careerMatch.isRival || state.careerMatch.roundName === 'Finale') &&
            playerScore <= 170) {
            pressureMultiplier += 0.08;
        }

        // Finition (Clutch) active en zone de checkout (<= 170) et doublée sur finish direct (<= 50)
        const isCheckoutZone = playerScore <= 170 && playerScore > 0;
        const isDirectFinish = playerScore === 50 || (playerScore <= 40 && playerScore % 2 === 0);
        let clutchMultiplier = 1.0;
        let clutchWindowBonus = 0;

        if (isCheckoutZone) {
            if (eff.clutch < 60 && isDirectFinish) {
                clutchMultiplier = 1.0 + ((60 - eff.clutch) / 20) * 0.14;
            } else if (eff.clutch >= 60) {
                const intensity = isDirectFinish ? 1.0 : 0.55;
                const clutchFactor = Math.max(0, (eff.clutch - 60) / 39);
                clutchMultiplier = Math.max(0.62, 1.0 - (clutchFactor * 0.34 + (perk.clutchBonus || 0)) * intensity);
                clutchWindowBonus = Math.min(2.2, clutchFactor * 2.2 * intensity);
            }
        }

        // Fatigue, blessure & pleine forme en match Carrière officiel
        if (isCareerMatch && hasCareer) {
            if (this.data.player.energy < 35) {
                baseSpread *= 1.22;
                swayCharge *= 1.25;
                focusChargeSpeed *= 1.12;
            } else if (this.data.player.energy >= 75 && this.data.player.morale >= 75) {
                baseSpread *= 0.92;
                focusGreenHalfWindow += 0.7;
            }
            if ((this.data.player.injuryWeeks || 0) > 0 || (this.data.player.health || 100) < 45) {
                baseSpread *= 1.13;
                swayCharge *= 1.15;
            }
        }

        const drunkResistanceFactor = Math.max(0.22, 1.12 - norm(eff.resistance) * 0.82);

        return {
            eff,
            baseSpread,
            swayIdle,
            swayCharge,
            stabilityFactor,
            focusGreenHalfWindow: focusGreenHalfWindow + clutchWindowBonus,
            isUnderPressure,
            pressureMultiplier,
            clutchMultiplier,
            clutchWindowBonus,
            focusChargeSpeed,
            drunkResistanceFactor,
            bounceReduction: bon.bounceReduction || 0
        };
    }

    /* ======================================================================
       CALENDRIER, ÉLIGIBILITÉ & GÉNÉRATION DE TOURNOI (BRACKET)
       ====================================================================== */
    getWeekSchedule(week = this.data.season.week) {
        return CAREER_SEASON_CALENDAR.find(w => w.week === week) || CAREER_SEASON_CALENDAR[0];
    }

    getTournamentById(id) {
        return CAREER_TOURNAMENTS_CATALOG[id] || null;
    }

    getTournamentLocationBonus(tournament) {
        if (!tournament) return { isHomeCountry: false, isSameRegion: false, label: 'International', fansMult: 1.0 };
        if (tournament.countryCode === this.data.player.countryCode) {
            return { isHomeCountry: true, isSameRegion: true, label: 'À domicile (+40% Fans)', fansMult: 1.4 };
        }
        if (tournament.region === this.data.player.region) {
            return { isHomeCountry: false, isSameRegion: true, label: 'Même région (+20% Fans)', fansMult: 1.2 };
        }
        return { isHomeCountry: false, isSameRegion: false, label: 'Tournée Internationale', fansMult: 1.0 };
    }

    getEffectiveTournamentEntryFee(tournament) {
        if (!tournament || !tournament.entryFee) return 0;
        const agentLvl = (this.data.player && this.data.player.staff && this.data.player.staff.agent) || 0;
        const discount = agentLvl >= 3 ? 0.75 : 1.0;
        return Math.round(tournament.entryFee * discount);
    }

    getTournamentEligibility(tournament) {
        const rank = this.getRankInfo().rank;
        const cash = this.data.player.cash;
        const energy = this.data.player.energy;
        const entryFee = this.getEffectiveTournamentEntryFee(tournament);
        const hasWildcard = !!(tournament.allowWildcard && this.data.player.allyPallyWildcard);

        const meetsRank = !tournament.minRank || rank <= tournament.minRank || hasWildcard;
        const meetsCash = cash >= entryFee;
        const meetsEnergy = energy >= 10;

        let lockReason = '';
        if (!meetsRank) {
            lockReason = tournament.allowWildcard
                ? `Top ${tournament.minRank} ou Wildcard requis (Actuel: #${rank})`
                : `Top ${tournament.minRank} mondial requis (Actuel: #${rank})`;
        } else if (!meetsCash) {
            lockReason = `Inscription ${entryFee} € (Fonds insuffisants)`;
        } else if (!meetsEnergy) {
            lockReason = `Énergie trop basse (< 10%) : reposez-vous !`;
        }

        return {
            meetsRank,
            meetsCash,
            meetsEnergy,
            hasWildcard,
            entryFee,
            canEnter: meetsRank && meetsCash && meetsEnergy,
            lockReason
        };
    }

    getAdjustedTournamentEnergyCost(tournament) {
        const base = tournament.energyCost || 16;
        const res = this.data.player.attributes.resistance || 50;
        const physioLvl = this.data.player.staff.physio || 0;
        const loc = this.getTournamentLocationBonus(tournament);

        const resNorm = Math.max(0, Math.min(1, (res - 40) / 59));
        const resMult = Math.max(0.70, 1.0 - resNorm * 0.28);
        const physioMult = [1.0, 0.88, 0.76, 0.65][physioLvl] || 1.0;
        const travelMult = loc.isHomeCountry ? 0.85 : (loc.isSameRegion ? 0.95 : 1.05);
        const originMult = (this.getOrigin().perk && this.getOrigin().perk.energyCostMult) || 1.0;

        return Math.max(8, Math.round(base * resMult * physioMult * travelMult * originMult));
    }

    selectTournamentOpponents(tournament) {
        const needed = tournament.drawSize - 1;
        const aiPool = this.data.rankings.filter(r => !r.isPlayer);

        if (tournament.isWorldCup) {
            const byCountry = new Map();
            aiPool.forEach(p => {
                if (p.countryCode === this.data.player.countryCode) return;
                if (!byCountry.has(p.countryCode) || p.ovr > byCountry.get(p.countryCode).ovr) {
                    byCountry.set(p.countryCode, p);
                }
            });
            const candidates = Array.from(byCountry.values()).sort((a, b) => b.ovr - a.ovr);
            const chosen = [];
            const topPool = candidates.slice(0, Math.min(12, candidates.length));
            while (chosen.length < needed && topPool.length > 0) {
                const idx = Math.floor(Math.random() * topPool.length);
                chosen.push(topPool.splice(idx, 1)[0]);
            }
            return chosen;
        }

        let pool = [];
        if (tournament.tier === 'local') {
            const stars = this.getStarRatingInfo().stars;
            pool = stars === 1 ? aiPool.slice(330, 499) : aiPool.slice(230, 440);
        } else if (tournament.tier === 'challenge') {
            pool = aiPool.slice(125, 290);
        } else if (tournament.tier === 'pro') {
            pool = aiPool.slice(48, 160);
        } else if (tournament.tier === 'major') {
            const cap = tournament.minRank ? Math.max(16, tournament.minRank) : 64;
            pool = aiPool.slice(0, Math.min(aiPool.length, cap));
        } else {
            pool = aiPool.slice(0, 64);
        }

        if (pool.length < needed) {
            pool = aiPool.slice(-Math.max(needed, 16));
        }

        const shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled.slice(0, needed);
    }

    toParticipantObj(rankingEntry, worldRank) {
        if (!rankingEntry || rankingEntry.isPlayer) {
            return {
                id: 'player',
                isPlayer: true,
                name: this.getShortDisplayName(),
                fullName: this.getDisplayName(),
                countryCode: this.data.player.countryCode,
                ovr: this.getOVR(),
                style: this.data.player.archetypeId,
                worldRank,
                seed: worldRank
            };
        }
        return {
            id: rankingEntry.id,
            isPlayer: false,
            name: `${rankingEntry.firstName} "${rankingEntry.nickname}"`,
            fullName: `${rankingEntry.firstName} "${rankingEntry.nickname}" ${rankingEntry.lastName}`,
            countryCode: rankingEntry.countryCode,
            ovr: rankingEntry.ovr,
            style: rankingEntry.style,
            worldRank,
            seed: worldRank
        };
    }

    enterTournament(tournamentId) {
        if (this.data.activeTournament && !this.data.activeTournament.finished) return false;

        const tournament = this.getTournamentById(tournamentId);
        if (!tournament) return false;

        const elig = this.getTournamentEligibility(tournament);
        if (!elig.canEnter) return false;

        if (elig.entryFee > 0) {
            this.data.player.cash -= elig.entryFee;
        }

        const opponents = this.selectTournamentOpponents(tournament);
        const playerRank = this.getRankInfo().rank;

        const participants = [
            this.toParticipantObj(null, playerRank),
            ...opponents.map(op => {
                const rIdx = this.data.rankings.findIndex(r => r.id === op.id);
                return this.toParticipantObj(op, rIdx >= 0 ? rIdx + 1 : CAREER_RANKING_SIZE);
            })
        ];

        // Seeding officiel selon le classement mondial
        participants.sort((a, b) => (a.worldRank || 999) - (b.worldRank || 999));
        participants.forEach((p, idx) => {
            p.seed = idx + 1;
        });

        const seedPairs = tournament.drawSize === 4
            ? [[0, 3], [1, 2]]
            : tournament.drawSize === 8
                ? [[0, 7], [3, 4], [2, 5], [1, 6]]
                : [[0, 15], [7, 8], [4, 11], [3, 12], [2, 13], [5, 10], [6, 9], [1, 14]];

        const roundNames = tournament.drawSize === 4
            ? ['Demi-Finale', 'Finale']
            : tournament.drawSize === 8
            ? ['Quart de Finale', 'Demi-Finale', 'Finale']
            : ['Huitième de Finale', 'Quart de Finale', 'Demi-Finale', 'Finale'];

        const round0 = seedPairs.map((pair, idx) => ({
            matchId: `r0_m${idx}`,
            p1: participants[pair[0]],
            p2: participants[pair[1]],
            p1Legs: 0,
            p2Legs: 0,
            winnerId: null
        }));

        this.data.activeTournament = {
            tournamentId: tournament.id,
            name: tournament.name,
            badge: tournament.badge,
            tier: tournament.tier,
            city: tournament.city,
            countryCode: tournament.countryCode,
            region: tournament.region,
            isWorldCup: !!tournament.isWorldCup,
            drawSize: tournament.drawSize,
            currentRoundIndex: 0,
            roundNames,
            rounds: [round0],
            eliminated: false,
            finished: false,
            championId: null,
            playerWinsInTourney: 0,
            upsetMeritBonus: 0,
            rewardsClaimed: false,
            lastMatchSummary: null
        };

        this.addNews(
            tournament.badge,
            `${this.getShortDisplayName()} engagé à : ${tournament.name}`,
            `${tournament.city} (${this.getCountry(tournament.countryCode).flag}) • ${tournament.drawSize} joueurs • ${tournament.startingScore} ${tournament.doubleOut ? 'Double Out' : 'Simple'}`,
            tournament.tier === 'major' || tournament.tier === 'worlds'
        );

        this.activeTab = 'calendar';
        this.save();

        if (typeof sfx !== 'undefined') sfx.playCashRegister();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') showCareerToast(`${tournament.badge} Inscrit à : ${tournament.name}`, 'info');
        return true;
    }

    getCurrentPlayerMatch() {
        const at = this.data.activeTournament;
        if (!at || at.finished || at.eliminated) return null;
        const round = at.rounds[at.currentRoundIndex];
        if (!round) return null;
        return round.find(m => !m.winnerId && ((m.p1 && m.p1.isPlayer) || (m.p2 && m.p2.isPlayer))) || null;
    }

    setMatchTactic(tacticId) {
        this.selectedMatchTactic = tacticId || 'balanced';
        if (typeof renderCareerHub === 'function') renderCareerHub();
    }

    getMatchStakes(tournament, roundIdx, roundName, opponent) {
        if (!tournament || !opponent) return null;
        const playerRank = this.getRankInfo().rank;
        const oppRank = this.getPlayerRankById(opponent.id);
        const playerOvr = this.getOVR();
        const isFinal = roundName === 'Finale';
        const isRival = Array.isArray(this.data.player.rivals) && this.data.player.rivals.includes(opponent.id);
        const topMerit = (tournament.meritByRound && tournament.meritByRound[tournament.meritByRound.length - 1]) || 0;

        if (isFinal && tournament.tier === 'worlds') {
            return { tag: '👑 FINALE MONDIALE', desc: 'Le titre suprême d’Ally Pally est en jeu !', colorClass: 'bg-yellow-500/20 border-yellow-400/60 text-yellow-200' };
        }
        if (isFinal && tournament.tier === 'major') {
            return { tag: '👑 FINALE MAJEURE', desc: `Titre de Majeur & +${topMerit.toLocaleString('fr-FR')} pts Merit !`, colorClass: 'bg-amber-500/20 border-amber-400/60 text-amber-200' };
        }
        if (isFinal) {
            return { tag: '🏆 FINALE DU TOURNOI', desc: 'Une victoire pour soulever le trophée !', colorClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300' };
        }
        if (isRival) {
            return { tag: '🔥 CHOC DE RIVALITÉ', desc: '+40% Fans & +120 XP bonus en cas de victoire.', colorClass: 'bg-red-500/20 border-red-500/50 text-red-200' };
        }
        if (tournament.id === 'q_school_open' || tournament.grantsWildcard) {
            return { tag: '🎟️ ENJEU QUALIFICATION', desc: 'Match décisif pour accélérer vers le circuit élite.', colorClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200' };
        }
        if (Math.abs(oppRank - playerRank) <= 6) {
            return { tag: `⚔️ DUEL DIRECT (#${playerRank} vs #${oppRank})`, desc: 'Adversaire à portée immédiate au classement mondial.', colorClass: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200' };
        }
        if ((opponent.ovr || 50) >= playerOvr + 5 || oppRank < playerRank - 25) {
            return { tag: '⚡ DÉFI GÉANT', desc: 'Bonus ELO d’exploit garanti en cas de victoire !', colorClass: 'bg-purple-500/20 border-purple-400/50 text-purple-200' };
        }
        return null;
    }

    getRankingGapSummary() {
        const rankInfo = this.getRankInfo();
        const pts = rankInfo.points || 0;
        const rank = rankInfo.rank;
        const targets = [
            { targetRank: 250, label: 'Top 250 Challenge' },
            { targetRank: 128, label: 'Top 128 Tour Card' },
            { targetRank: 64, label: 'Top 64 Ally Pally' },
            { targetRank: 16, label: 'Top 16 Élite' },
            { targetRank: 1, label: '#1 Mondial' }
        ];
        const nextGoal = targets.find(t => rank > t.targetRank);
        if (!nextGoal) {
            return { label: '👑 Vous êtes #1 Mondial !', gap: 0, targetRank: 1 };
        }
        const entryAtTarget = this.data.rankings[nextGoal.targetRank - 1];
        const targetPts = entryAtTarget ? (entryAtTarget.points || 0) : 0;
        const gap = Math.max(1, targetPts - pts + 1);
        return { label: nextGoal.label, gap, targetRank: nextGoal.targetRank };
    }

    /* ======================================================================
       LANCEMENT OU SIMULATION D'UN MATCH DE TOURNOI
       ====================================================================== */
    playCurrentTournamentMatch() {
        const at = this.data.activeTournament;
        const match = this.getCurrentPlayerMatch();
        if (!at || !match) return false;

        const tournament = this.getTournamentById(at.tournamentId);
        if (!tournament) return false;

        const opponent = match.p1.isPlayer ? match.p2 : match.p1;
        const legsToWin = tournament.legsByRound[at.currentRoundIndex] || 1;
        const roundName = at.roundNames[at.currentRoundIndex] || 'Match';
        const isRival = this.data.player.rivals.includes(opponent.id);
        const opponentRank = this.getPlayerRankById(opponent.id);
        const challenge = this.getCurrentMatchChallenge();
        const tactic = this.selectedMatchTactic || 'balanced';
        const stakes = this.getMatchStakes(tournament, at.currentRoundIndex, roundName, opponent);

        state.careerMatch = {
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            badge: tournament.badge,
            tier: tournament.tier,
            roundName,
            opponent,
            opponentRank,
            isRival,
            tactic,
            stakes,
            isWorldCup: !!tournament.isWorldCup,
            boardSkin: tournament.boardSkin || 'pro',
            legsToWin,
            startingScore: tournament.startingScore,
            doubleOut: tournament.doubleOut
        };
        state.matchChallenge = challenge ? { ...challenge } : null;
        state.trainingDrill = null;

        state.activeTournamentId = tournament.id;
        state.startingScore = tournament.startingScore;
        state.doubleOut = tournament.doubleOut;
        state.legsToWin = legsToWin;
        state.mode = 'ai-career';

        if (typeof selectBoardSkin === 'function' && tournament.boardSkin) {
            selectBoardSkin(tournament.boardSkin);
        }

        state.players[0].name = this.getShortDisplayName();
        state.players[0].isAI = false;

        const oppCountry = this.getCountry(opponent.countryCode);
        state.players[1].name = `${oppCountry.flag} ${opponent.name}`;
        state.players[1].isAI = true;
        state.players[1].aiOvr = opponent.ovr;
        state.players[1].aiStyle = opponent.style || 'balanced';
        state.players[1].aiLevel = opponent.ovr >= 84 ? 3 : opponent.ovr >= 66 ? 2 : 1;

        if (typeof closeCareerHub === 'function') {
            closeCareerHub();
        }

        resetGame(true);

        if (typeof sfx !== 'undefined' && typeof sfx.speakCommentary === 'function') {
            sfx.speakCommentary('MATCH_START', {
                player: this.getShortDisplayName(),
                opp: opponent.name
            });
        }

        if (typeof triggerTvBanner === 'function') {
            const playerRank = this.getRankInfo().rank;
            triggerTvBanner(
                `${tournament.badge} ${tournament.name.toUpperCase()} — ${roundName.toUpperCase()}`,
                `${this.getCountry().flag} ${this.getShortDisplayName()} (#${playerRank}) VS ${oppCountry.flag} ${opponent.name} (#${opponentRank})${isRival ? ' 🔥 RIVALITÉ' : ''}`
            );
        }
        return true;
    }

    playKeyMomentMatch() {
        const at = this.data.activeTournament;
        const match = this.getCurrentPlayerMatch();
        if (!at || !match) return false;

        const tournament = this.getTournamentById(at.tournamentId);
        if (!tournament) return false;

        const opponent = match.p1.isPlayer ? match.p2 : match.p1;
        const legsToWin = tournament.legsByRound[at.currentRoundIndex] || 1;
        const roundName = at.roundNames[at.currentRoundIndex] || 'Match';
        const isRival = this.data.player.rivals.includes(opponent.id);
        const opponentRank = this.getPlayerRankById(opponent.id);
        const tactic = this.selectedMatchTactic || 'balanced';
        const stakes = this.getMatchStakes(tournament, at.currentRoundIndex, roundName, opponent);

        state.careerMatch = {
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            badge: tournament.badge,
            tier: tournament.tier,
            roundName,
            opponent,
            opponentRank,
            isRival,
            tactic,
            stakes,
            isKeyMoment: true,
            keyMomentLabel: 'Manche décisive · Money-Time',
            isWorldCup: !!tournament.isWorldCup,
            boardSkin: tournament.boardSkin || 'pro',
            legsToWin,
            startingScore: tournament.startingScore,
            doubleOut: tournament.doubleOut
        };
        state.matchChallenge = null;
        state.trainingDrill = null;
        state.activeTournamentId = tournament.id;
        state.startingScore = tournament.startingScore;
        state.doubleOut = tournament.doubleOut;
        state.legsToWin = legsToWin;
        state.mode = 'ai-career';

        if (typeof selectBoardSkin === 'function' && tournament.boardSkin) {
            selectBoardSkin(tournament.boardSkin);
        }

        state.players[0].name = this.getShortDisplayName();
        state.players[0].isAI = false;

        const oppCountry = this.getCountry(opponent.countryCode);
        state.players[1].name = `${oppCountry.flag} ${opponent.name}`;
        state.players[1].isAI = true;
        state.players[1].aiOvr = opponent.ovr;
        state.players[1].aiStyle = opponent.style || 'balanced';
        state.players[1].aiLevel = opponent.ovr >= 84 ? 3 : opponent.ovr >= 66 ? 2 : 1;

        if (typeof closeCareerHub === 'function') {
            closeCareerHub();
        }

        resetGame(true);

        const decLegs = Math.max(0, legsToWin - 1);
        const pool = (typeof CAREER_KEY_MOMENT_SCORES !== 'undefined' && CAREER_KEY_MOMENT_SCORES.length > 0)
            ? CAREER_KEY_MOMENT_SCORES
            : [82, 96, 100, 116, 121, 132, 141, 160];
        const filteredPool = tournament.startingScore === 301 ? pool.filter(v => v <= 141) : pool;
        const activePool = filteredPool.length > 0 ? filteredPool : pool;
        const p1Score = activePool[Math.floor(Math.random() * activePool.length)];
        const oppScore = Math.max(40, Math.min(180, p1Score + Math.round((this.getOVR() - (opponent.ovr || 60)) * 0.8 + (Math.random() - 0.45) * 44)));

        state.players[0].legsWon = decLegs;
        state.players[1].legsWon = decLegs;
        state.players[0].score = p1Score;
        state.players[1].score = oppScore;
        state.turnStartScore = p1Score;

        const priorDarts = Math.max(9, (decLegs * 2 + 1) * 9);
        const priorPointsP1 = Math.max(180, (tournament.startingScore - p1Score) + decLegs * tournament.startingScore);
        const priorPointsP2 = Math.max(180, (tournament.startingScore - oppScore) + decLegs * tournament.startingScore);
        state.players[0].dartsThrown = priorDarts;
        state.players[0].totalPoints = priorPointsP1;
        state.players[1].dartsThrown = priorDarts;
        state.players[1].totalPoints = priorPointsP2;

        if (typeof updateUI === 'function') updateUI();
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
        if (typeof updateInstructionBanner === 'function') {
            updateInstructionBanner(`Moment Clé (${decLegs}-${decLegs}) · Finis à <strong class="text-emerald-400">${p1Score} pts</strong> avant ${escapeHtml(opponent.name)} !`);
        }
        if (typeof sfx !== 'undefined') {
            if (typeof sfx.setCrowdTension === 'function') sfx.setCrowdTension(true);
            if (typeof sfx.speakCommentary === 'function') {
                sfx.speakCommentary('CHECKOUT_RANGE', { player: this.getShortDisplayName(), target: p1Score });
            }
        }
        if (typeof triggerTvBanner === 'function') {
            triggerTvBanner(
                `MOMENT CLÉ — ${roundName.toUpperCase()}`,
                `${decLegs}-${decLegs} · ${p1Score} pts pour gagner face à ${opponent.name}`
            );
        }
        return true;
    }

    simulateCurrentTournamentMatch() {
        const at = this.data.activeTournament;
        const match = this.getCurrentPlayerMatch();
        if (!at || !match) return null;

        const tournament = this.getTournamentById(at.tournamentId);
        const opponent = match.p1.isPlayer ? match.p2 : match.p1;
        const legsToWin = tournament.legsByRound[at.currentRoundIndex] || 1;
        const form = this.getFormStatus();

        const effectiveOvr = this.getOVR() + form.ovrMod;
        const diff = effectiveOvr - opponent.ovr;
        const winProb = Math.min(0.92, Math.max(0.08, 1 / (1 + Math.exp(-diff / 9.5))));
        const playerWon = Math.random() < winProb;

        const loserLegs = Math.floor(Math.random() * legsToWin);
        const pLegs = playerWon ? legsToWin : loserLegs;
        const oppLegs = playerWon ? loserLegs : legsToWin;

        const baseAvg = Math.max(38, Math.min(106, 40 + (effectiveOvr - 45) * 1.1 + (Math.random() - 0.5) * 10));
        const syntheticStats = {
            avg3: Number(baseAvg.toFixed(1)),
            bestTurn: playerWon ? (Math.random() < 0.3 ? 180 : (Math.random() < 0.5 ? 140 : 100)) : 100,
            tons: Math.floor(1 + Math.random() * 3),
            ton40s: Math.random() < 0.45 ? 1 : 0,
            max180s: Math.random() < (effectiveOvr >= 75 ? 0.28 : 0.08) ? 1 : 0,
            highestCheckout: playerWon ? (Math.random() < 0.35 ? 104 : 64) : 0,
            triple20s: Math.floor(1 + Math.random() * 4),
            bullseyes: Math.random() < 0.2 ? 1 : 0,
            simulated: true
        };

        const rewards = this.resolvePlayerTournamentMatch(playerWon, pLegs, oppLegs, syntheticStats);

        if (typeof sfx !== 'undefined') {
            if (playerWon) sfx.playVictory();
            else sfx.playBust();
        }
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        return rewards;
    }

    simulateAIMatch(p1, p2, legsToWin) {
        const diff = (p1.ovr || 65) - (p2.ovr || 65);
        const p1WinProb = Math.min(0.90, Math.max(0.10, 1 / (1 + Math.exp(-diff / 9))));
        const p1Wins = Math.random() < p1WinProb;
        const loserLegs = Math.floor(Math.random() * legsToWin);
        return {
            winner: p1Wins ? p1 : p2,
            p1Legs: p1Wins ? legsToWin : loserLegs,
            p2Legs: p1Wins ? loserLegs : legsToWin
        };
    }

    calculateUpsetMeritBonus(tournament, opponent) {
        if (!tournament || !opponent) return 0;
        const playerOvr = this.getOVR();
        const oppOvr = opponent.ovr || 60;
        const playerRank = this.getRankInfo().rank;
        const oppRank = this.getPlayerRankById(opponent.id);

        if (oppOvr >= playerOvr + 3 || oppRank < playerRank - 8) {
            const baseByTier = { local: 25, challenge: 60, pro: 120, major: 250, worlds: 400 };
            const base = baseByTier[tournament.tier] || 25;
            const mult = (oppOvr - playerOvr) >= 7 ? 1.25 : 1.0;
            return Math.round(base * mult);
        }
        return 0;
    }

    calculateFirstRoundMeritPenalty(tournament, opponent, isForfeit = false) {
        const pEntry = this.data.rankings.find(r => r.isPlayer);
        const currentPts = pEntry ? (pEntry.points || 0) : 0;
        if (currentPts <= 0) return 0;

        const baseByTier = { local: 20, challenge: 60, pro: 140, major: 260, worlds: 400 };
        const base = baseByTier[tournament.tier] || 20;
        const ovrDiff = this.getOVR() - ((opponent && opponent.ovr) || 60);

        let mult = 1.0;
        if (isForfeit) {
            mult = 1.5;
        } else if (ovrDiff >= 4) {
            mult = 1.45;
        } else if (ovrDiff <= -6) {
            mult = tournament.tier === 'local' ? 0 : 0.4;
        }

        const penalty = Math.min(currentPts, Math.round(base * mult));
        return penalty > 0 ? -penalty : 0;
    }

    resolvePlayerTournamentMatch(playerWon, pLegs, oppLegs, matchStats = {}) {
        const at = this.data.activeTournament;
        const match = this.getCurrentPlayerMatch();
        if (!at || !match) return null;

        const tournament = this.getTournamentById(at.tournamentId);
        const opponent = match.p1.isPlayer ? match.p2 : match.p1;
        const roundIdx = at.currentRoundIndex;
        const legsToWin = tournament.legsByRound[roundIdx] || 1;
        const roundName = at.roundNames[roundIdx] || 'Match';
        const isFinal = roundIdx >= at.roundNames.length - 1;
        const isMajorOrWorlds = tournament.tier === 'major' || tournament.tier === 'worlds';

        if (match.p1.isPlayer) {
            match.p1Legs = pLegs;
            match.p2Legs = oppLegs;
            match.winnerId = playerWon ? 'player' : opponent.id;
        } else {
            match.p1Legs = oppLegs;
            match.p2Legs = pLegs;
            match.winnerId = playerWon ? 'player' : opponent.id;
        }

        const currentRound = at.rounds[roundIdx];
        currentRound.forEach(m => {
            if (m.winnerId) return;
            const sim = this.simulateAIMatch(m.p1, m.p2, legsToWin);
            m.p1Legs = sim.p1Legs;
            m.p2Legs = sim.p2Legs;
            m.winnerId = sim.winner.id;
        });

        const h2h = this.data.player.h2h[opponent.id] || { wins: 0, losses: 0, name: opponent.name };
        if (playerWon) h2h.wins++;
        else h2h.losses++;
        this.data.player.h2h[opponent.id] = h2h;

        if ((h2h.wins + h2h.losses >= 2 || isFinal) && !this.data.player.rivals.includes(opponent.id)) {
            this.data.player.rivals.push(opponent.id);
        }

        const rec = this.data.player.records;
        rec.matchesPlayed++;
        if (playerWon) {
            rec.matchesWon++;
            rec.winStreak++;
            if (rec.winStreak > rec.bestWinStreak) rec.bestWinStreak = rec.winStreak;
            this.data.season.seasonWins++;
        } else {
            rec.winStreak = 0;
            this.data.season.seasonLosses++;
        }
        if ((matchStats.avg3 || 0) > rec.bestAvg) rec.bestAvg = matchStats.avg3;
        if ((matchStats.highestCheckout || 0) > rec.highestCheckout) rec.highestCheckout = matchStats.highestCheckout;
        rec.total180s += matchStats.max180s || 0;
        rec.totalTons += matchStats.tons || 0;
        rec.totalT20s += matchStats.triple20s || 0;

        const energyCost = Math.round(this.getAdjustedTournamentEnergyCost(tournament) / at.roundNames.length) + 4;
        const archPerk = this.getArchetype().perk || {};
        const winEnergyGain = playerWon ? (archPerk.winEnergyBonus || 0) : 0;
        this.data.player.energy = Math.max(0, Math.min(100, this.data.player.energy - energyCost + winEnergyGain));

        const psychLvl = this.data.player.staff.psychologist || 0;
        const lossReduction = [1.0, 0.75, 0.55, 0.35][psychLvl] || 1.0;
        const agentPerk = this.getAgent().perk || {};
        const moraleDelta = playerWon
            ? (isFinal ? 14 : 7)
            : -Math.round(8 * lossReduction * (agentPerk.lossMoraleMult || 1.0));
        this.data.player.morale = Math.max(10, Math.min(100, this.data.player.morale + moraleDelta));

        if (this.data.player.energy < 25) {
            const healthLoss = Math.round(3 * (1 - (agentPerk.injuryResist || 0)));
            this.data.player.health = Math.max(15, (this.data.player.health ?? 100) - Math.max(1, healthLoss));
        }

        if (this.data.player.equipped.chalkMatchesLeft > 0) {
            this.data.player.equipped.chalkMatchesLeft--;
        }
        this.data.player.equipped.nextMatchBonus = null;

        const isForfeit = !!matchStats.isForfeit;
        const sponsorRes = this.processSponsorsMatch(playerWon, matchStats, isFinal && playerWon, isMajorOrWorlds, isForfeit);

        const spPerks = this.getActiveSponsorPerks();
        const originPerk = this.getOrigin().perk || {};
        const agePhase = this.getAgePhase();
        const agentLvl = this.data.player.staff.agent || 0;
        const agentFansMult = [1.0, 1.10, 1.18, 1.30][agentLvl] || 1.0;

        let prizeGained = sponsorRes.cashGained;
        let meritGained = 0;
        let fansGained = 0;
        let xpGained = 0;
        let wonTournament = false;
        let unlockedWildcard = false;
        let wonLegendTrophyNow = false;
        const locBonus = this.getTournamentLocationBonus(tournament);
        const starInfo = this.getStarRatingInfo();
        const starCashMult = (starInfo.currentTier && starInfo.currentTier.cashMult) || 1.0;
        const starFansMult = (starInfo.currentTier && starInfo.currentTier.fansMult) || 1.0;
        const cashRewardMult = starCashMult * (spPerks.cashMult || 1.0);
        const fansMult = locBonus.fansMult * (archPerk.fansMult || 1.0) * (originPerk.fansMult || 1.0) * starFansMult * (spPerks.fansMult || 1.0) * agentFansMult;

        if (playerWon) {
            at.playerWinsInTourney++;
            const matchUpset = this.calculateUpsetMeritBonus(tournament, opponent);
            at.upsetMeritBonus = (at.upsetMeritBonus || 0) + matchUpset;

            if (!isFinal) {
                const nextRound = [];
                for (let i = 0; i < currentRound.length; i += 2) {
                    const mA = currentRound[i];
                    const mB = currentRound[i + 1];
                    const wA = mA.winnerId === mA.p1.id ? mA.p1 : mA.p2;
                    const wB = mB.winnerId === mB.p1.id ? mB.p1 : mB.p2;
                    nextRound.push({
                        matchId: `r${roundIdx + 1}_m${i / 2}`,
                        p1: wA,
                        p2: wB,
                        p1Legs: 0,
                        p2Legs: 0,
                        winnerId: null
                    });
                }
                at.rounds.push(nextRound);
                at.currentRoundIndex++;

                xpGained = Math.round((tournament.xpWin * 0.35) + (matchStats.avg3 || 40) * 0.8);
                fansGained = Math.round((tournament.fansWin * 0.25) * fansMult);
            } else {
                wonTournament = true;
                at.finished = true;
                at.championId = 'player';
                at.rewardsClaimed = true;

                const roundRewardIdx = at.playerWinsInTourney;
                const baseTourneyPrize = tournament.prizeByRound[roundRewardIdx] || tournament.prizeByRound[tournament.prizeByRound.length - 1];
                const tourneyPrize = Math.round(baseTourneyPrize * cashRewardMult);
                meritGained = (tournament.meritByRound[roundRewardIdx] || tournament.meritByRound[tournament.meritByRound.length - 1]) + (at.upsetMeritBonus || 0);
                prizeGained += tourneyPrize;
                xpGained = tournament.xpWin + Math.round((matchStats.avg3 || 45));
                fansGained = Math.round(tournament.fansWin * fansMult);

                rec.tournamentsWon++;
                this.data.season.seasonTitles++;
                this.data.player.trophies.push({
                    id: tournament.id,
                    name: tournament.name,
                    badge: tournament.badge,
                    tier: tournament.tier,
                    season: this.data.season.year,
                    week: this.data.season.week
                });

                if (tournament.grantsWildcard && !this.data.player.allyPallyWildcard) {
                    this.data.player.allyPallyWildcard = true;
                    unlockedWildcard = true;
                }
                if (tournament.grantsLegendTrophy && !this.data.player.hasLegendTrophy) {
                    this.data.player.hasLegendTrophy = true;
                    wonLegendTrophyNow = true;
                }

                this.addNews(
                    tournament.badge,
                    `CHAMPION ! ${this.getShortDisplayName()} remporte ${tournament.name} !`,
                    `Victoire en finale face à ${opponent.name} (${pLegs}-${oppLegs}) • +${tourneyPrize}€ • +${meritGained} pts Merit`,
                    true
                );
            }
        } else {
            at.eliminated = true;
            at.finished = true;
            at.rewardsClaimed = true;

            this.finishRemainingAIRounds(at, tournament);

            const roundRewardIdx = at.playerWinsInTourney;
            let tourneyPrize = 0;

            if (roundRewardIdx === 0) {
                meritGained = this.calculateFirstRoundMeritPenalty(tournament, opponent, isForfeit);
                if (isForfeit) {
                    tourneyPrize = 0;
                    xpGained = 0;
                    fansGained = -Math.min(this.data.player.fans, 20);
                } else {
                    tourneyPrize = Math.round((tournament.prizeByRound[0] || 0) * cashRewardMult);
                    xpGained = Math.max(30, Math.round(tournament.xpWin * 0.12));
                    fansGained = 0;
                }
            } else {
                tourneyPrize = isForfeit ? 0 : Math.round((tournament.prizeByRound[roundRewardIdx] || 0) * cashRewardMult);
                meritGained = (tournament.meritByRound[roundRewardIdx] || 0) + (at.upsetMeritBonus || 0);
                xpGained = isForfeit ? 0 : Math.max(70, Math.round(tournament.xpWin * (0.2 + roundRewardIdx * 0.15)));
                fansGained = isForfeit ? 0 : Math.round((20 + roundRewardIdx * 35) * fansMult);
            }

            prizeGained += tourneyPrize;
            const meritText = meritGained > 0 ? `+${meritGained}` : String(meritGained);

            this.addNews(
                '📊',
                `${this.getShortDisplayName()} éliminé en ${roundName} (${tournament.name})`,
                `Défaite ${pLegs}-${oppLegs} contre ${opponent.name} • Gains : +${tourneyPrize}€ & ${meritText} pts Merit`,
                false
            );
        }

        const coachLvl = this.data.player.staff.coach || 0;
        const xpMult = ([1.0, 1.15, 1.30, 1.50][coachLvl] || 1.0)
            * (spPerks.xpMult || 1.0)
            * (originPerk.xpMult || 1.0)
            * (agentPerk.xpMult || 1.0)
            * (agePhase.xpMult || 1.0);
        xpGained = Math.round(xpGained * xpMult);

        // Bonus tactique Offensif T20 (+15% Fans sur victoire)
        const activeTactic = (typeof state !== 'undefined' && state.careerMatch && state.careerMatch.tactic)
            ? state.careerMatch.tactic
            : (this.selectedMatchTactic || 'balanced');
        if (playerWon && activeTactic === 'aggressive' && fansGained > 0) {
            fansGained = Math.round(fansGained * 1.15);
        }

        // Bonus de rivalité si le joueur bat un rival déclaré
        const wasRivalMatch = this.data.player.rivals.includes(opponent.id);
        let rivalBonusApplied = false;
        if (playerWon && wasRivalMatch) {
            rivalBonusApplied = true;
            fansGained += Math.max(40, Math.round(fansGained * 0.4));
            xpGained += 120;
            this.addNews('🔥', `Duel de rivaux remporté contre ${opponent.name} !`, `+40% Fans & +120 XP bonus de prestige.`, true);
        }

        // Évaluation du Défi Bonus Pré-Match
        const challenge = at.currentChallenge || this.getCurrentMatchChallenge();
        let challengeResult = null;
        if (challenge && !matchStats.simulated) {
            let achieved = false;
            if (challenge.metric === 'avg3') achieved = (matchStats.avg3 || 0) >= challenge.target;
            else if (challenge.metric === 'tons') achieved = (matchStats.tons || 0) >= challenge.target;
            else if (challenge.metric === 'triple20s') achieved = (matchStats.triple20s || 0) >= challenge.target;
            else if (challenge.metric === 'bestTurn') achieved = (matchStats.bestTurn || 0) >= challenge.target;
            else if (challenge.metric === 'winCheckout') achieved = playerWon && (matchStats.highestCheckout || 0) >= challenge.target;
            else if (challenge.metric === 'winMatch') achieved = playerWon;

            if (achieved) {
                prizeGained += challenge.cash;
                xpGained += challenge.xp;
                fansGained += challenge.fans;
                challengeResult = { completed: true, label: challenge.label, cash: challenge.cash, xp: challenge.xp, fans: challenge.fans };
                this.addNews(challenge.icon, `Défi bonus validé : ${challenge.label}`, `+${challenge.cash}€, +${challenge.xp} XP, +${challenge.fans} Fans`, false);
            } else {
                challengeResult = { completed: false, label: challenge.label };
            }
        }
        at.currentChallenge = null;

        this.data.player.cash += prizeGained;
        rec.careerEarnings += prizeGained;
        this.data.season.seasonEarnings += prizeGained;
        this.data.player.fans = Math.max(0, this.data.player.fans + fansGained);
        this.data.player.xp += xpGained;

        const prevRank = this.getRankInfo().rank;
        const pEntry = this.data.rankings.find(r => r.isPlayer);
        if (pEntry) {
            pEntry.points = Math.max(0, (pEntry.points || 0) + meritGained);
            pEntry.seasonPoints = Math.max(0, (pEntry.seasonPoints || 0) + meritGained);
        }
        this.recalculateRankings(true);
        const newRank = this.getRankInfo().rank;

        this.recordRecentMatch({
            won: playerWon,
            opponentName: opponent.name,
            score: `${pLegs}-${oppLegs}`,
            avg3: Number((matchStats.avg3 || 0).toFixed(1)),
            tournamentName: tournament.name,
            badge: tournament.badge,
            roundName
        });

        this.updateSeasonGoalsProgress();
        const unlockedAchievements = this.checkAchievements({
            didBeatRival: playerWon && wasRivalMatch,
            wonMajor: wonTournament && isMajorOrWorlds,
            wonWorlds: wonTournament && !!tournament.grantsLegendTrophy,
            matchStats
        });

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const promotedStarTier = this.checkStarPromotion(false);

        const isKeyMomentWin = !!(typeof state !== 'undefined' && state.careerMatch && state.careerMatch.isKeyMoment && playerWon);
        const wasUpset = playerWon && ((opponent.ovr || 60) >= this.getOVR() + 4);
        if (wonTournament) {
            this.adjustHype(isMajorOrWorlds ? 12 : 8);
            this.addSocialPost('@DartsTV_FR', 'Titre', `SACRE ! ${this.getShortDisplayName()} soulève ${tournament.name} (${pLegs}-${oppLegs}) !`, 'Champion');
            if (this.data.player.records.tournamentsWon === 1) {
                this.addTimelineMilestone(`1er titre à ${this.data.player.age} ans`, tournament.name);
            }
            if (tournament.grantsLegendTrophy) {
                this.addTimelineMilestone(`Champion du Monde Ally Pally (${this.data.player.age} ans)`, `Victoire en finale face à ${opponent.name}`);
            } else if (tournament.tier === 'major') {
                this.addTimelineMilestone(`Vainqueur Majeur : ${tournament.name}`, `À ${this.data.player.age} ans`);
            }
        } else if (playerWon) {
            this.adjustHype(wasUpset || wasRivalMatch ? 5 : 2);
            if (isKeyMomentWin) {
                this.addSocialPost('@OnTheOche', 'Money-Time', `Quel sang-froid ! ${this.getShortDisplayName()} claque le checkout décisif face à ${opponent.name}.`, 'Clutch');
            } else if (wasUpset) {
                this.addSocialPost('@DartsRadar', 'Exploit', `Sensation ! #${newRank} ${this.getShortDisplayName()} sort ${opponent.name} (${opponent.ovr} OVR) !`, 'Upset');
            } else if ((matchStats.max180s || 0) > 0) {
                this.addSocialPost('@FansArena', 'Public', `180 maximum et victoire pour ${this.getShortDisplayName()} ! La salle est en feu.`, '180');
            }
        } else {
            if (at.playerWinsInTourney === 0) {
                this.adjustHype(-4);
                this.addSocialPost('@DartsPress', 'Presse', `Grosse déception : ${this.getShortDisplayName()} tombe dès son entrée à ${tournament.name}.`, 'Doute');
            }
        }

        if (newRank <= 1 && prevRank > 1) {
            this.addTimelineMilestone(`Numéro 1 Mondial à ${this.data.player.age} ans`, 'Sommet de l’Order of Merit atteint.');
            this.addSocialPost('@DartsTV_FR', 'Historique', `NOUVEAU #1 MONDIAL ! ${this.getShortDisplayName()} prend le trône !`, '#1');
        } else if (newRank <= 16 && prevRank > 16) {
            this.addTimelineMilestone(`Entrée dans le Top 16 (${this.data.player.age} ans)`, `Rang #${newRank} mondial.`);
        } else if (newRank <= 64 && prevRank > 64) {
            this.addTimelineMilestone(`Qualifié Top 64 Ally Pally (${this.data.player.age} ans)`, `Rang #${newRank} mondial.`);
        } else if (newRank <= 128 && prevRank > 128) {
            this.addTimelineMilestone(`Carte Pro Top 128 (${this.data.player.age} ans)`, `Rang #${newRank} mondial.`);
        }

        if (wonTournament) {
            this.queueRandomEvent('post_title', opponent);
        } else if (!playerWon && Math.random() < 0.72) {
            this.queueRandomEvent('post_loss', opponent);
        } else if (playerWon && Math.random() < 0.50) {
            this.queueRandomEvent('post_win', opponent);
        }

        at.lastMatchSummary = {
            playerWon,
            opponentName: opponent.name,
            opponentCountry: opponent.countryCode,
            roundName,
            scoreText: `${pLegs} - ${oppLegs}`,
            prizeGained,
            meritGained,
            upsetMeritBonus: at.upsetMeritBonus || 0,
            fansGained,
            xpGained,
            wonTournament
        };

        this.save();

        if (typeof sfx !== 'undefined') {
            if (prizeGained > 0) setTimeout(() => sfx.playCashRegister(), 350);
            if (levelsGained > 0) setTimeout(() => sfx.playLevelUp(), 850);
        }
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();

        this.lastMatchRewards = {
            isCareerMatch: true,
            didPlayerWin: playerWon,
            tournamentName: tournament.name,
            roundName,
            opponentName: opponent.name,
            scoreText: `${pLegs} - ${oppLegs}`,
            wonTournament,
            eliminated: at.eliminated,
            cashGained: prizeGained,
            sponsorBonusCash: sponsorRes.bonusCash,
            sponsorCompletedNames: sponsorRes.completedNames,
            meritGained,
            upsetMeritBonus: at.upsetMeritBonus || 0,
            fansGained,
            xpGained,
            levelsGained,
            newLevel: this.data.player.level,
            skillPointsAvailable: this.data.player.skillPoints,
            prevRank,
            newRank,
            unlockedWildcard,
            wonLegendTrophyNow,
            challengeResult,
            rivalBonusApplied,
            unlockedAchievements,
            promotedStarTier
        };
        return this.lastMatchRewards;
    }

    finishRemainingAIRounds(at, tournament) {
        let rIdx = at.currentRoundIndex;
        while (rIdx < at.roundNames.length - 1) {
            const curRound = at.rounds[rIdx];
            const nextRound = [];
            const nextLegs = tournament.legsByRound[rIdx + 1] || 2;
            for (let i = 0; i < curRound.length; i += 2) {
                const mA = curRound[i];
                const mB = curRound[i + 1];
                const wA = mA.winnerId === mA.p1.id ? mA.p1 : mA.p2;
                const wB = mB.winnerId === mB.p1.id ? mB.p1 : mB.p2;
                const sim = this.simulateAIMatch(wA, wB, nextLegs);
                nextRound.push({
                    matchId: `r${rIdx + 1}_m${i / 2}`,
                    p1: wA,
                    p2: wB,
                    p1Legs: sim.p1Legs,
                    p2Legs: sim.p2Legs,
                    winnerId: sim.winner.id
                });
            }
            at.rounds.push(nextRound);
            rIdx++;
        }

        const finalRound = at.rounds[at.rounds.length - 1];
        if (finalRound && finalRound[0] && finalRound[0].winnerId) {
            const champId = finalRound[0].winnerId;
            at.championId = champId;
            const champEntry = this.data.rankings.find(r => r.id === champId);
            if (champEntry) {
                const topMerit = tournament.meritByRound[tournament.meritByRound.length - 1] || 500;
                champEntry.points += topMerit;
                champEntry.seasonPoints = (champEntry.seasonPoints || 0) + topMerit;
                champEntry.seasonTitles = (champEntry.seasonTitles || 0) + 1;
                this.addNews(
                    tournament.badge,
                    `${champEntry.firstName} "${champEntry.nickname}" remporte ${tournament.name}`,
                    `Le pro ${this.getCountry(champEntry.countryCode).flag} s'offre +${topMerit} pts Order of Merit.`,
                    tournament.tier === 'major' || tournament.tier === 'worlds'
                );
            }
        }
    }

    finishTournamentAndAdvanceWeek() {
        if (!this.data.activeTournament || !this.data.activeTournament.finished) return false;
        this.data.activeTournament = null;
        this.advanceWeek(true);
        return true;
    }

    forfeitTournament() {
        const at = this.data.activeTournament;
        if (!at) return;

        if (typeof state !== 'undefined' && state.careerMatch) {
            state.careerMatch = null;
            state.activeTournamentId = null;
            if (typeof changeGameMode === 'function') {
                changeGameMode('ai-2');
            }
        }

        if (!at.finished) {
            const match = this.getCurrentPlayerMatch();
            if (match) {
                this.resolvePlayerTournamentMatch(false, 0, 1, { isForfeit: true, avg3: 0, highestCheckout: 0, tons: 0, ton40s: 0, max180s: 0, triple20s: 0 });
            } else {
                at.finished = true;
                at.eliminated = true;
            }
        }
        this.data.activeTournament = null;
        this.advanceWeek(true);
    }

    /* ======================================================================
       ENTRAÎNEMENT, REPOS & AVANCEMENT DE SEMAINE / SAISON
       ====================================================================== */
    doTraining(programId) {
        if (this.data.activeTournament) return false;
        const prog = CAREER_TRAINING_PROGRAMS.find(p => p.id === programId);
        if (!prog) return false;
        if (this.data.player.cash < prog.cost) return false;
        if (this.data.player.energy < prog.energyCost) return false;

        this.data.player.cash -= prog.cost;
        this.data.player.energy = Math.max(0, this.data.player.energy - prog.energyCost);
        this.data.player.morale = Math.min(100, this.data.player.morale + prog.moraleDelta);
        this.data.player.fans += prog.fansGain || 0;
        this.data.player.equipped.nextMatchBonus = prog.nextMatchBonus ? { ...prog.nextMatchBonus } : null;

        let statRaisedText = '';
        const trainCap = this.getStarRatingInfo().currentTier.trainCap || 56;
        if (prog.statGain && typeof this.data.player.attributes[prog.statGain] === 'number' && this.data.player.attributes[prog.statGain] < trainCap) {
            this.data.player.attributes[prog.statGain]++;
            const meta = CAREER_ATTRIBUTES_META[prog.statGain];
            statRaisedText = meta ? ` • +1 ${meta.name} permanent` : '';
            this.recalculateRankings(false);
        }

        const coachLvl = this.data.player.staff.coach || 0;
        const xpMult = [1.0, 1.15, 1.30, 1.50][coachLvl] || 1.0;
        const xpGain = Math.round(prog.xpGain * xpMult);
        this.data.player.xp += xpGain;

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const promotedStarTier = this.checkStarPromotion(false);

        this.showTrainingPanel = false;
        this.addNews(prog.icon, `Entraînement : ${prog.name}`, `+${xpGain} XP${statRaisedText}`, false);

        if (typeof sfx !== 'undefined') {
            if (levelsGained > 0) sfx.playLevelUp();
            else sfx.playThud(3, false, true);
        }

        this.advanceWeek(false);
        return true;
    }

    doRestWeek() {
        if (this.data.activeTournament) return false;
        const physioBonus = [0, 4, 8, 13][this.data.player.staff.physio || 0] || 0;
        this.data.player.energy = Math.min(100, this.data.player.energy + 38 + physioBonus);
        this.data.player.morale = Math.min(100, this.data.player.morale + 14);
        this.data.player.health = Math.min(100, (this.data.player.health ?? 100) + 18);
        this.data.player.injuryWeeks = Math.max(0, (this.data.player.injuryWeeks || 0) - 2);
        this.addNews('🛋️', 'Semaine de récupération complète', `Forme ${this.data.player.energy}% · Santé ${this.data.player.health}%`, false);
        this.advanceWeek(false);
        if (typeof showCareerToast === 'function') {
            showCareerToast(`Repos : Forme ${this.data.player.energy}% · Santé ${this.data.player.health}%`, 'info');
        }
        return true;
    }

    advanceWeek(playedTournamentThisWeek = false) {
        const physioLvl = this.data.player.staff.physio || 0;
        const psychLvl = this.data.player.staff.psychologist || 0;
        const agePhase = this.getAgePhase();
        const agentPerk = this.getAgent().perk || {};

        const passiveEnergy = Math.max(4, ([10, 14, 18, 23][physioLvl] || 10) + (agePhase.recoveryDelta || 0));
        const passiveMorale = ([0, 4, 8, 14][psychLvl] || 0) + (agentPerk.weeklyMorale || 0);

        this.data.player.energy = Math.min(100, this.data.player.energy + passiveEnergy);
        this.data.player.morale = Math.min(100, this.data.player.morale + passiveMorale);
        this.data.player.injuryWeeks = Math.max(0, (this.data.player.injuryWeeks || 0) - 1);

        if (this.data.player.energy < 22) {
            const penalty = Math.max(1, Math.round(4 * (1 - (agentPerk.injuryResist || 0))));
            this.data.player.health = Math.max(15, (this.data.player.health ?? 100) - penalty);
        } else if (this.data.player.energy >= 60) {
            this.data.player.health = Math.min(100, (this.data.player.health ?? 100) + 4);
        }

        this.processWeeklySponsors();

        const weekInfo = this.getWeekSchedule(this.data.season.week);
        const majorBoost = weekInfo.isMajorWeek ? 2.4 : 1.0;
        this.data.rankings.forEach(r => {
            if (r.isPlayer) return;
            if (Math.random() < 0.25) {
                const baseGain = r.ovr >= 75
                    ? (r.ovr - 45) * 9
                    : r.ovr >= 58
                        ? (r.ovr - 40) * 4.5
                        : Math.max(10, (r.ovr - 28) * 1.4);
                const gain = Math.max(10, Math.round(baseGain * (0.65 + Math.random() * 0.75) * majorBoost));
                r.points += gain;
                r.seasonPoints = (r.seasonPoints || 0) + gain;
            }
        });
        this.recalculateRankings(true);

        if (this.data.season.week >= this.data.season.maxWeeks) {
            const rank = this.getRankInfo().rank;
            const endBonus = rank === 1 ? 18000 : rank <= 8 ? 10000 : rank <= 16 ? 6000 : rank <= 32 ? 3500 : rank <= 64 ? 1800 : rank <= 128 ? 900 : rank <= 250 ? 500 : 250;
            this.data.player.cash += endBonus;
            this.data.player.records.careerEarnings += endBonus;
            this.data.season.seasonEarnings += endBonus;

            this.data.pendingSeasonSummary = {
                year: this.data.season.year,
                finalRank: rank,
                points: this.getRankInfo().points,
                titles: this.data.season.seasonTitles,
                wins: this.data.season.seasonWins,
                losses: this.data.season.seasonLosses,
                earnings: this.data.season.seasonEarnings,
                endBonus
            };
            this.save();
            if (typeof renderCareerHub === 'function') renderCareerHub();
            if (typeof updateUI === 'function') updateUI();
            return;
        }

        this.data.season.week++;

        if (this.data.pendingInvitation && this.data.pendingInvitation.week < this.data.season.week) {
            this.data.pendingInvitation = null;
        }

        if (!this.data.pendingEvent && (!playedTournamentThisWeek || Math.random() < 0.65)) {
            if (Math.random() < 0.65) {
                const hype = this.data.player.hype ?? 15;
                const flashWeight = (this.data.player.agentId === 'shark' || hype >= 40) ? 0.52 : 0.36;
                this.queueRandomEvent(Math.random() < flashWeight ? 'flash_offer' : 'weekly');
            }
        }

        const agentLvl = this.data.player.staff.agent || 0;
        const inviteChance = [0.35, 0.48, 0.62, 0.78][agentLvl] || 0.35;
        if (!this.data.pendingInvitation && !this.data.activeTournament && this.data.season.week < this.data.season.maxWeeks) {
            if (Math.random() < inviteChance) {
                this.generateWeeklyInvitation();
            }
        }

        this.save();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
    }

    startNextSeason() {
        if (!this.data.pendingSeasonSummary) return;

        if (!Array.isArray(this.data.seasonHistory)) this.data.seasonHistory = [];
        this.data.seasonHistory.unshift({ ...this.data.pendingSeasonSummary });
        if (this.data.seasonHistory.length > 10) this.data.seasonHistory.length = 10;

        this.data.rankings.forEach(r => {
            r.points = Math.round(r.points * 0.75);
            r.seasonPoints = 0;
            r.seasonTitles = 0;
        });

        this.data.season.year++;
        this.data.season.week = 1;
        this.data.season.seasonEarnings = 0;
        this.data.season.seasonTitles = 0;
        this.data.season.seasonWins = 0;
        this.data.season.seasonLosses = 0;
        this.data.player.age++;
        this.data.player.allyPallyWildcard = false;
        this.data.player.energy = 100;
        this.data.player.morale = Math.max(70, this.data.player.morale);
        this.data.player.health = Math.min(100, (this.data.player.health ?? 85) + 15);
        this.data.player.injuryWeeks = 0;
        this.data.pendingSeasonSummary = null;

        const ageNow = this.data.player.age;
        if (ageNow <= 22) {
            const keys = ['stability', 'mental', 'velocity', 'clutch', 'resistance'];
            const eligible = keys.filter(k => (this.data.player.attributes[k] || 50) < 88);
            if (eligible.length > 0) {
                const pick = eligible[Math.floor(Math.random() * eligible.length)];
                this.data.player.attributes[pick]++;
                const meta = CAREER_ATTRIBUTES_META[pick];
                this.addSocialPost('@DartsLab', 'Progression', `À ${ageNow} ans, ${this.getShortDisplayName()} continue de progresser (+1 ${meta ? meta.name : pick}).`, 'Prodige');
            }
        } else if (ageNow === 23) {
            this.addTimelineMilestone(`Entrée dans l'Apogée (23 ans)`, 'Pleine maturité sur le circuit.');
        } else if (ageNow >= 35 && ageNow <= 39) {
            if ((this.data.player.health ?? 100) < 85 && (this.data.player.staff.physio || 0) < 2 && this.data.player.attributes.resistance > 35) {
                this.data.player.attributes.resistance--;
            }
            if (this.data.player.attributes.clutch < 99) {
                this.data.player.attributes.clutch++;
            }
        } else if (ageNow >= 40) {
            const dropKey = Math.random() < 0.5 ? 'stability' : 'resistance';
            if ((this.data.player.attributes[dropKey] || 40) > 35) {
                this.data.player.attributes[dropKey]--;
            }
            this.addSocialPost('@DartsTV_FR', 'Vétéran', `À ${ageNow} ans, ${this.getShortDisplayName()} entame une nouvelle saison d'expérience.`, 'Longévité');
        }

        this.recalculateRankings(false);
        this.generateSeasonGoals();
        this.addNews(
            '🎆',
            `SAISON ${this.data.season.year} LANCÉE (${ageNow} ans)`,
            `75% des points Order of Merit conservés • Actuellement #${this.getRankInfo().rank} mondial.`,
            true
        );

        this.save();
        if (typeof sfx !== 'undefined') sfx.playLevelUp();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
    }

    computeDestinyVerdict() {
        const p = this.data.player;
        const rec = p.records || {};
        const trophies = Array.isArray(p.trophies) ? p.trophies : [];
        const majors = trophies.filter(t => t && (t.tier === 'major' || t.tier === 'worlds')).length;
        const bestRank = rec.bestRank || CAREER_RANKING_SIZE;
        const titles = trophies.length;

        if (p.hasLegendTrophy && bestRank === 1) {
            return {
                grade: 'S+',
                title: "Légende Immortelle d'Ally Pally",
                badgeColor: 'bg-amber-400 text-slate-950',
                quote: "Numéro 1 mondial et champion du monde : ton nom restera gravé à jamais dans l'histoire du circuit."
            };
        }
        if (p.hasLegendTrophy || majors >= 2 || bestRank <= 4) {
            return {
                grade: 'S',
                title: 'Icône du Circuit Mondial',
                badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-400/50',
                quote: "Un palmarès gigantesque et des soirées mémorables devant des milliers de fans."
            };
        }
        if (majors >= 1 || bestRank <= 32 || titles >= 4) {
            return {
                grade: 'A',
                title: 'Patron des Grandes Scènes',
                badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50',
                quote: "Respecté par tout le vestiaire, redouté dans chaque grand tournoi."
            };
        }
        if (bestRank <= 128 || titles >= 1) {
            return {
                grade: 'B',
                title: 'Guerrier du Pro Tour',
                badgeColor: 'bg-sky-500/20 text-sky-300 border border-sky-400/50',
                quote: "Une carrière solide bâtie à la sueur du front, des pubs jusqu'au circuit professionnel."
            };
        }
        return {
            grade: 'C',
            title: 'Légende des Pubs du Quartier',
            badgeColor: 'bg-slate-800 text-slate-200 border border-slate-600',
            quote: "Pas de couronne mondiale, mais des souvenirs impérissables autour du comptoir."
        };
    }

    retireCareer() {
        if (!this.data.hasCareer) return false;
        const p = this.data.player;
        const rec = p.records || {};
        const trophies = Array.isArray(p.trophies) ? p.trophies : [];
        const majors = trophies.filter(t => t && (t.tier === 'major' || t.tier === 'worlds')).length;

        this.addTimelineMilestone(`Retraite à ${p.age} ans`, `${trophies.length} titre(s) · Meilleur rang #${rec.bestRank || CAREER_RANKING_SIZE}`);
        const verdict = this.computeDestinyVerdict();

        p.retired = true;
        p.retirementSummary = {
            verdict,
            startAge: p.startAge || 17,
            endAge: p.age || 18,
            seasonsPlayed: this.data.season.year || 1,
            bestRank: rec.bestRank || CAREER_RANKING_SIZE,
            titles: trophies.length,
            majors,
            matchesWon: rec.matchesWon || 0,
            matchesPlayed: rec.matchesPlayed || 0,
            total180s: rec.total180s || 0,
            highestCheckout: rec.highestCheckout || 0,
            bestAvg: rec.bestAvg || 0,
            careerEarnings: rec.careerEarnings || 0,
            fans: p.fans || 0,
            timeline: [...(this.data.careerTimeline || [])]
        };

        this.data.activeTournament = null;
        this.data.pendingSeasonSummary = null;
        this.data.pendingEvent = null;
        this.data.lastEventOutcome = null;
        this.data.pendingInvitation = null;

        this.save();
        if (typeof sfx !== 'undefined') sfx.playLevelUp();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        return true;
    }

    /* ======================================================================
       DÉFIS PRÉ-MATCH, OBJECTIFS DE SAISON, SUCCÈS & ATELIERS JOUABLES
       ====================================================================== */
    getCurrentMatchChallenge() {
        const at = this.data.activeTournament;
        if (!at || at.finished || at.eliminated) return null;
        if (typeof CAREER_MATCH_CHALLENGES === 'undefined' || CAREER_MATCH_CHALLENGES.length === 0) return null;
        if (at.currentChallenge && at.currentChallenge.roundIndex === at.currentRoundIndex) {
            return at.currentChallenge;
        }
        const seed = (at.tournamentId.length * 7 + at.currentRoundIndex * 13 + this.data.season.week) % CAREER_MATCH_CHALLENGES.length;
        const chosen = CAREER_MATCH_CHALLENGES[seed];
        at.currentChallenge = { ...chosen, roundIndex: at.currentRoundIndex };
        return at.currentChallenge;
    }

    getRivalQuote(opponentId) {
        if (typeof CAREER_RIVAL_QUOTES === 'undefined' || CAREER_RIVAL_QUOTES.length === 0) return '';
        let sum = 0;
        for (let i = 0; i < (opponentId || '').length; i++) sum += opponentId.charCodeAt(i);
        return CAREER_RIVAL_QUOTES[(sum + this.data.season.week) % CAREER_RIVAL_QUOTES.length];
    }

    generateSeasonGoals() {
        const rank = this.getRankInfo().rank;
        const goals = [];

        if (rank <= 16) {
            goals.push({
                id: 'goal_rank',
                label: rank <= 3 ? 'Terminer #1 Mondial' : 'Intégrer le Top 8 Mondial',
                type: 'rank',
                target: rank <= 3 ? 1 : 8,
                current: rank,
                rewardCash: 3500,
                rewardXp: 900,
                rewardSkillPoints: 2,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_titles',
                label: 'Remporter 2 titres cette saison',
                type: 'seasonTitles',
                target: 2,
                current: this.data.season.seasonTitles || 0,
                rewardCash: 2500,
                rewardXp: 700,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_wins',
                label: 'Gagner 14 matchs en saison',
                type: 'seasonWins',
                target: 14,
                current: this.data.season.seasonWins || 0,
                rewardCash: 1600,
                rewardXp: 500,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
        } else if (rank <= 64) {
            const targetRank = Math.max(16, Math.min(32, rank - 15));
            goals.push({
                id: 'goal_rank',
                label: `Atteindre le Top ${targetRank} Mondial`,
                type: 'rank',
                target: targetRank,
                current: rank,
                rewardCash: 1400,
                rewardXp: 550,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_titles',
                label: 'Soulever 1 trophée cette saison',
                type: 'seasonTitles',
                target: 1,
                current: this.data.season.seasonTitles || 0,
                rewardCash: 1200,
                rewardXp: 450,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_wins',
                label: 'Gagner 10 matchs en saison',
                type: 'seasonWins',
                target: 10,
                current: this.data.season.seasonWins || 0,
                rewardCash: 900,
                rewardXp: 400,
                rewardSkillPoints: 0,
                completed: false,
                claimed: false
            });
        } else {
            const step = rank > 300 ? 90 : rank > 150 ? 50 : 30;
            const targetRank = Math.max(40, rank - step);
            goals.push({
                id: 'goal_rank',
                label: `Atteindre le Top ${targetRank} Mondial`,
                type: 'rank',
                target: targetRank,
                current: rank,
                rewardCash: 650,
                rewardXp: 350,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_wins',
                label: 'Gagner 6 matchs en saison',
                type: 'seasonWins',
                target: 6,
                current: this.data.season.seasonWins || 0,
                rewardCash: 450,
                rewardXp: 280,
                rewardSkillPoints: 1,
                completed: false,
                claimed: false
            });
            goals.push({
                id: 'goal_tons',
                label: 'Cumuler 10 volées à 100+ pts',
                type: 'totalTons',
                target: (this.data.player.records.totalTons || 0) + 10,
                baseVal: this.data.player.records.totalTons || 0,
                current: 0,
                rewardCash: 350,
                rewardXp: 240,
                rewardSkillPoints: 0,
                completed: false,
                claimed: false
            });
        }

        this.data.seasonGoals = goals;
        this.updateSeasonGoalsProgress();
    }

    updateSeasonGoalsProgress() {
        if (!Array.isArray(this.data.seasonGoals)) return;
        const rank = this.getRankInfo().rank;
        this.data.seasonGoals.forEach(g => {
            if (g.type === 'rank') {
                g.current = rank;
                if (rank <= g.target) g.completed = true;
            } else if (g.type === 'seasonTitles') {
                g.current = this.data.season.seasonTitles || 0;
                if (g.current >= g.target) g.completed = true;
            } else if (g.type === 'seasonWins') {
                g.current = this.data.season.seasonWins || 0;
                if (g.current >= g.target) g.completed = true;
            } else if (g.type === 'totalTons') {
                const total = this.data.player.records.totalTons || 0;
                g.current = Math.max(0, total - (g.baseVal || 0));
                if (total >= g.target) g.completed = true;
            }
        });
    }

    claimSeasonGoal(goalId) {
        const goal = (this.data.seasonGoals || []).find(g => g.id === goalId);
        if (!goal || !goal.completed || goal.claimed) return false;
        goal.claimed = true;

        this.data.player.cash += goal.rewardCash || 0;
        this.data.player.xp += goal.rewardXp || 0;
        this.data.player.skillPoints += goal.rewardSkillPoints || 0;

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const promotedStarTier = this.checkStarPromotion(false);

        this.addNews(
            '🎯',
            `Objectif de saison validé : ${goal.label}`,
            `+${goal.rewardCash}€, +${goal.rewardXp} XP${goal.rewardSkillPoints ? `, +${goal.rewardSkillPoints} pt attribut` : ''}`,
            true
        );
        this.save();
        if (typeof sfx !== 'undefined') {
            if (levelsGained > 0 || goal.rewardSkillPoints > 0) sfx.playLevelUp();
            else sfx.playCashRegister();
        }
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') {
            showCareerToast(`🎯 Objectif validé : +${goal.rewardCash || 0}€ • +${goal.rewardXp || 0} XP`, 'success');
        }
        return true;
    }

    checkAchievements(ctx = {}) {
        if (typeof CAREER_ACHIEVEMENTS === 'undefined') return [];
        if (!Array.isArray(this.data.player.achievements)) this.data.player.achievements = [];
        const owned = new Set(this.data.player.achievements);
        const rec = this.data.player.records;
        const rank = this.getRankInfo().rank;

        const rules = {
            first_win: rec.matchesWon >= 1,
            first_title: rec.tournamentsWon >= 1,
            hit_180: rec.total180s >= 1,
            ton_checkout: rec.highestCheckout >= 100,
            win_streak_5: rec.bestWinStreak >= 5,
            rival_slayer: !!ctx.didBeatRival,
            top_100: rank <= 100 || rec.bestRank <= 100,
            top_32: rank <= 32 || rec.bestRank <= 32,
            top_10: rank <= 10 || rec.bestRank <= 10,
            major_winner: !!ctx.wonMajor || this.data.player.trophies.some(t => t.tier === 'major' || t.tier === 'worlds'),
            gold_drill: (rec.goldDrillsCompleted || 0) >= 1,
            world_champ: !!ctx.wonWorlds || !!this.data.player.hasLegendTrophy
        };

        const newlyUnlocked = [];
        CAREER_ACHIEVEMENTS.forEach(ach => {
            if (!owned.has(ach.id) && rules[ach.id]) {
                owned.add(ach.id);
                this.data.player.achievements.push(ach.id);
                newlyUnlocked.push(ach);
                if (!ctx.silent) {
                    this.data.player.cash += ach.cash;
                    this.data.player.xp += ach.xp;
                    this.addNews(ach.icon, `Succès débloqué : ${ach.title}`, `${ach.desc} (+${ach.cash}€, +${ach.xp} XP)`, true);
                }
            }
        });
        return newlyUnlocked;
    }

    startPlayableTrainingDrill(programId) {
        if (this.data.activeTournament) return false;
        const prog = CAREER_TRAINING_PROGRAMS.find(p => p.id === programId);
        if (!prog || !prog.playableDrill) return false;
        if (this.data.player.cash < prog.cost || this.data.player.energy < prog.energyCost) return false;

        const drillCfg = prog.playableDrill;
        state.careerMatch = null;
        state.matchChallenge = null;
        state.activeTournamentId = null;
        state.mode = 'solo';
        state.startingScore = drillCfg.type === 'speed301' ? 301 : 501;
        state.doubleOut = false;
        state.legsToWin = 1;

        state.trainingDrill = {
            programId: prog.id,
            programName: prog.name,
            icon: prog.icon,
            statGain: prog.statGain,
            type: drillCfg.type,
            dartsMax: 9,
            dartsThrown: 0,
            scoreTotal: 0,
            doublesHit: 0,
            targets: [20, 16, 18, 12, 10, 8, 25, 20, 16],
            currentTargetIndex: 0,
            bronze: drillCfg.bronze,
            silver: drillCfg.silver,
            gold: drillCfg.gold
        };

        state.players[0].name = this.getShortDisplayName();
        state.players[0].isAI = false;

        if (typeof closeCareerHub === 'function') closeCareerHub();
        resetGame(true);

        if (typeof sfx !== 'undefined' && typeof sfx.speakCommentary === 'function') {
            sfx.speakCommentary('DRILL_GOOD', { player: this.getShortDisplayName() });
        }
        if (typeof triggerTvBanner === 'function') {
            triggerTvBanner(
                `${prog.icon} ${prog.name.toUpperCase()}`,
                `${drillCfg.label} • Or : ${drillCfg.gold}${drillCfg.type === 'checkout' ? ' doubles' : ' pts'}`
            );
        }
        return true;
    }

    finishTrainingDrill(drillResult) {
        const prog = CAREER_TRAINING_PROGRAMS.find(p => p.id === drillResult.programId);
        if (!prog) return null;

        const metric = drillResult.type === 'checkout' ? drillResult.doublesHit : drillResult.scoreTotal;
        let medal = 'none';
        let statGainQty = 1;
        let cashBonus = 0;
        let xpMultMedal = 1.0;

        if (metric >= drillResult.gold) {
            medal = 'gold';
            statGainQty = 2;
            cashBonus = 150;
            xpMultMedal = 2.0;
        } else if (metric >= drillResult.silver) {
            medal = 'silver';
            statGainQty = 1;
            cashBonus = 75;
            xpMultMedal = 1.45;
        } else if (metric >= drillResult.bronze) {
            medal = 'bronze';
            statGainQty = 1;
            cashBonus = 30;
            xpMultMedal = 1.15;
        }

        this.data.player.cash = Math.max(0, this.data.player.cash - prog.cost + cashBonus);
        this.data.player.energy = Math.max(0, this.data.player.energy - prog.energyCost);
        this.data.player.morale = Math.min(100, this.data.player.morale + prog.moraleDelta + (medal === 'gold' ? 6 : 0));
        this.data.player.fans += (prog.fansGain || 0) + (medal === 'gold' ? 35 : medal === 'silver' ? 15 : 0);
        this.data.player.equipped.nextMatchBonus = prog.nextMatchBonus ? { ...prog.nextMatchBonus } : null;

        let statRaisedText = '';
        const starCap = this.getStarRatingInfo().currentTier.trainCap || 56;
        if (prog.statGain && typeof this.data.player.attributes[prog.statGain] === 'number') {
            const cap = medal === 'gold' ? Math.min(96, starCap + 4) : starCap;
            const before = this.data.player.attributes[prog.statGain];
            const after = Math.min(cap, before + statGainQty);
            const delta = Math.max(0, after - before);
            this.data.player.attributes[prog.statGain] = after;
            const meta = CAREER_ATTRIBUTES_META[prog.statGain];
            if (delta > 0 && meta) {
                statRaisedText = `+${delta} ${meta.name} permanent`;
            }
            this.recalculateRankings(false);
        }

        if (medal === 'gold') {
            this.data.player.records.goldDrillsCompleted = (this.data.player.records.goldDrillsCompleted || 0) + 1;
        }

        const coachLvl = this.data.player.staff.coach || 0;
        const xpCoachMult = [1.0, 1.15, 1.30, 1.50][coachLvl] || 1.0;
        const xpGain = Math.round(prog.xpGain * xpCoachMult * xpMultMedal);
        this.data.player.xp += xpGain;

        const unlockedAchievements = this.checkAchievements({});

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const promotedStarTier = this.checkStarPromotion(false);

        const medalLabel = medal === 'gold' ? '🥇 Médaille d’OR' : medal === 'silver' ? '🥈 Médaille d’ARGENT' : medal === 'bronze' ? '🥉 Médaille de BRONZE' : 'Séance terminée';
        this.showTrainingPanel = false;
        this.addNews(prog.icon, `Atelier : ${prog.name} (${medalLabel})`, `${metric} ${drillResult.type === 'checkout' ? 'doubles' : 'pts'} • +${xpGain} XP${statRaisedText ? ' • ' + statRaisedText : ''}`, medal === 'gold');

        this.advanceWeek(false);

        if (typeof sfx !== 'undefined') {
            if (levelsGained > 0) setTimeout(() => sfx.playLevelUp(), 650);
            else sfx.playVictory();
        }

        return {
            isCareerMatch: false,
            isTrainingDrill: true,
            drillName: prog.name,
            medal,
            medalLabel,
            metricLabel: drillResult.type === 'checkout'
                ? `${metric}/9 doubles`
                : drillResult.type === 'speed301'
                    ? (metric >= 301 ? '301 terminé !' : `${metric}/301 pts (${Math.max(0, 301 - metric)} restants)`)
                    : `${metric} pts en 9 fléchettes`,
            statRaisedText,
            cashGained: cashBonus,
            xpGained: xpGain,
            levelsGained,
            newLevel: this.data.player.level,
            unlockedAchievements,
            promotedStarTier
        };
    }

    /* ======================================================================
       SPONSORS, STAFF, ÉVÉNEMENTS NARRATIFS, PRO-SHOP & ATTRIBUTS
       ====================================================================== */
    setSponsorTerm(termId) {
        this.selectedSponsorTerm = termId || 'standard';
        if (typeof renderCareerHub === 'function') renderCareerHub();
    }

    getMaxSponsorSlots() {
        const stars = this.getStarRatingInfo().stars;
        const rank = this.getRankInfo().rank;
        const agentLvl = (this.data.player.staff && this.data.player.staff.agent) || 0;
        if (stars >= 3 || rank <= 128 || agentLvl >= 2) return 3;
        return 2;
    }

    getSponsorLoyaltyLevel(sponsorId) {
        const map = (this.data.sponsors && this.data.sponsors.loyalty) || {};
        return Math.min(3, Math.max(1, (map[sponsorId] || 0) + 1));
    }

    getSponsorIncomeMultiplier() {
        const archPerk = this.getArchetype().perk || {};
        const agentLvl = (this.data.player.staff && this.data.player.staff.agent) || 0;
        const agentMult = [1.0, 1.12, 1.22, 1.35][agentLvl] || 1.0;
        return (archPerk.sponsorBonusMult || 1.0) * agentMult;
    }

    getSponsorTermsPreview(sponsorId, termId = this.selectedSponsorTerm) {
        const sp = CAREER_SPONSORS.find(s => s.id === sponsorId);
        if (!sp) return null;
        const terms = typeof CAREER_SPONSOR_NEGOTIATIONS !== 'undefined' ? CAREER_SPONSOR_NEGOTIATIONS : [];
        const formula = terms.find(t => t.id === termId) || terms[1] || {
            id: 'standard', weeklyMult: 1.0, signingMult: 1.0, matchMult: 1.0, bonusMult: 1.0, targetMult: 1.0
        };
        const loyaltyLevel = this.getSponsorLoyaltyLevel(sponsorId);
        const loyaltyMult = loyaltyLevel === 3 ? 1.30 : loyaltyLevel === 2 ? 1.15 : 1.0;
        const incomeMult = this.getSponsorIncomeMultiplier();

        return {
            termId: formula.id,
            loyaltyLevel,
            loyaltyMult,
            signingBonus: Math.round((sp.signingBonus || 0) * (formula.signingMult || 1.0) * loyaltyMult * incomeMult),
            weeklyRetainer: Math.round((sp.weeklyRetainer || 0) * (formula.weeklyMult || 1.0) * loyaltyMult * incomeMult),
            matchPay: Math.round((sp.matchPay || 0) * (formula.matchMult || 1.0) * loyaltyMult * incomeMult),
            completionBonus: Math.round((sp.completionBonus || 0) * (formula.bonusMult || 1.0) * loyaltyMult * incomeMult),
            goalTarget: Math.max(1, Math.round((sp.goalTarget || 1) * (formula.targetMult || 1.0))),
            durationWeeks: sp.durationWeeks || 8
        };
    }

    getActiveSponsorPerks() {
        const perks = { stability: 0, mental: 0, clutch: 0, fansMult: 1.0, xpMult: 1.0, cashMult: 1.0, energyWeekly: 0 };
        const active = (this.data.sponsors && Array.isArray(this.data.sponsors.active)) ? this.data.sponsors.active : [];
        active.forEach(c => {
            const sp = CAREER_SPONSORS.find(x => x.id === c.id);
            if (!sp || !sp.perk) return;
            perks.stability += sp.perk.stability || 0;
            perks.mental += sp.perk.mental || 0;
            perks.clutch += sp.perk.clutch || 0;
            perks.energyWeekly += sp.perk.energyWeekly || 0;
            if (sp.perk.fansMult) perks.fansMult *= sp.perk.fansMult;
            if (sp.perk.xpMult) perks.xpMult *= sp.perk.xpMult;
            if (sp.perk.cashMult) perks.cashMult *= sp.perk.cashMult;
        });
        return perks;
    }

    signSponsor(sponsorId, termId = this.selectedSponsorTerm) {
        if (!this.data.sponsors) this.data.sponsors = { active: [], completedTotal: 0, loyalty: {}, promoUsedWeek: 0, totalEarned: 0 };
        if (this.data.sponsors.active.length >= this.getMaxSponsorSlots()) return false;
        if (this.data.sponsors.active.some(s => s.id === sponsorId)) return false;

        const sp = CAREER_SPONSORS.find(s => s.id === sponsorId);
        if (!sp) return false;

        const rank = this.getRankInfo().rank;
        if (this.data.player.fans < sp.minFans) return false;
        if (sp.minRank && rank > sp.minRank) return false;

        const preview = this.getSponsorTermsPreview(sponsorId, termId);
        if (!preview) return false;

        this.data.sponsors.active.push({
            id: sp.id,
            termId: preview.termId,
            progress: 0,
            target: preview.goalTarget,
            matchPay: preview.matchPay,
            weeklyRetainer: preview.weeklyRetainer,
            completionBonus: preview.completionBonus,
            weeksLeft: preview.durationWeeks,
            durationWeeks: preview.durationWeeks,
            trust: 70
        });

        if (preview.signingBonus > 0) {
            this.data.player.cash += preview.signingBonus;
            this.data.player.records.careerEarnings += preview.signingBonus;
            this.data.season.seasonEarnings += preview.signingBonus;
            this.data.sponsors.totalEarned = (this.data.sponsors.totalEarned || 0) + preview.signingBonus;
        }

        this.addNews(
            sp.icon,
            `Nouveau Sponsor : ${sp.name}`,
            `+${preview.signingBonus}€ à la signature • ${preview.weeklyRetainer}€/sem • ${preview.matchPay}€/match (${preview.durationWeeks} sem.)`,
            true
        );
        this.save();

        if (typeof sfx !== 'undefined') sfx.playCashRegister();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') {
            showCareerToast(`💼 Contrat signé avec ${sp.name} (+${preview.signingBonus} €)`, 'success');
        }
        return true;
    }

    cancelSponsor(sponsorId) {
        this.data.sponsors.active = this.data.sponsors.active.filter(s => s.id !== sponsorId);
        this.save();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof showCareerToast === 'function') showCareerToast('Contrat résilié', 'warn');
    }

    doSponsorPromoAction() {
        if (!this.data.hasCareer || !this.data.sponsors) return false;
        const active = Array.isArray(this.data.sponsors.active) ? this.data.sponsors.active : [];
        if (active.length === 0) return false;
        if (this.data.sponsors.promoUsedWeek === this.data.season.week) return false;
        if (this.data.player.energy < 6) return false;

        const agentLvl = (this.data.player.staff && this.data.player.staff.agent) || 0;
        const incomeMult = this.getSponsorIncomeMultiplier();
        const baseCash = active.reduce((sum, c) => sum + Math.max(40, Math.round((c.weeklyRetainer || 40) * 1.15)), 0);
        const cashGain = Math.round(baseCash * (1 + agentLvl * 0.1));
        const fansGain = Math.round((55 + active.length * 40) * incomeMult);

        this.data.player.energy = Math.max(0, this.data.player.energy - 6);
        this.data.player.morale = Math.min(100, this.data.player.morale + 4);
        this.data.player.cash += cashGain;
        this.data.player.fans += fansGain;
        this.data.player.records.careerEarnings += cashGain;
        this.data.season.seasonEarnings += cashGain;
        this.data.sponsors.totalEarned = (this.data.sponsors.totalEarned || 0) + cashGain;
        this.data.sponsors.promoUsedWeek = this.data.season.week;

        active.forEach(c => {
            c.trust = Math.min(100, (c.trust ?? 70) + 12);
        });

        this.addNews('📸', 'Opération Promo Sponsors réussie !', `+${cashGain}€, +${fansGain} Fans & +12% confiance auprès de vos partenaires.`, false);
        this.save();
        if (typeof sfx !== 'undefined') sfx.playCashRegister();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') {
            showCareerToast(`📸 Opération Com' : +${cashGain}€ • +${fansGain} Fans • +12% Confiance`, 'success');
        }
        return true;
    }

    processWeeklySponsors() {
        if (!this.data.sponsors || !Array.isArray(this.data.sponsors.active)) return { retainerPaid: 0 };
        let retainerPaid = 0;
        const spPerks = this.getActiveSponsorPerks();
        const kept = [];

        this.data.sponsors.active.forEach(c => {
            const sp = CAREER_SPONSORS.find(x => x.id === c.id);
            if (!sp) return;
            const pay = Math.max(0, c.weeklyRetainer ?? sp.weeklyRetainer ?? 0);
            retainerPaid += pay;
            if (typeof c.weeksLeft !== 'number') c.weeksLeft = sp.durationWeeks || 8;
            c.weeksLeft--;
            if (c.weeksLeft <= 0) {
                this.addNews(sp.icon, `Contrat arrivé à terme : ${sp.name}`, 'Vous pouvez signer un nouveau partenariat dès maintenant.', false);
            } else {
                kept.push(c);
            }
        });

        this.data.sponsors.active = kept;
        if (retainerPaid > 0) {
            this.data.player.cash += retainerPaid;
            this.data.player.records.careerEarnings += retainerPaid;
            this.data.season.seasonEarnings += retainerPaid;
            this.data.sponsors.totalEarned = (this.data.sponsors.totalEarned || 0) + retainerPaid;
        }
        if (spPerks.energyWeekly > 0) {
            this.data.player.energy = Math.min(100, this.data.player.energy + spPerks.energyWeekly);
        }
        return { retainerPaid };
    }

    processSponsorsMatch(playerWon, matchStats, wonTitle, isMajorOrWorlds, isForfeit = false) {
        let cashGained = 0;
        let bonusCash = 0;
        const completedNames = [];
        if (!this.data.sponsors) this.data.sponsors = { active: [], completedTotal: 0, loyalty: {}, promoUsedWeek: 0, totalEarned: 0 };
        if (!this.data.sponsors.loyalty) this.data.sponsors.loyalty = {};

        const remaining = [];
        this.data.sponsors.active.forEach(contract => {
            const sp = CAREER_SPONSORS.find(s => s.id === contract.id);
            if (!sp) return;

            if (isForfeit) {
                contract.trust = Math.max(10, (contract.trust ?? 70) - 20);
                remaining.push(contract);
                return;
            }

            const matchPay = typeof contract.matchPay === 'number' ? contract.matchPay : sp.matchPay;
            cashGained += matchPay;

            let inc = 0;
            if (sp.goalType === 'wins' && playerWon) inc = 1;
            else if (sp.goalType === 'tons') inc = matchStats.tons || 0;
            else if (sp.goalType === 'ton40s') inc = matchStats.ton40s || 0;
            else if (sp.goalType === 'titles' && wonTitle) inc = 1;
            else if (sp.goalType === 'major_wins' && playerWon && isMajorOrWorlds) inc = 1;
            else if (sp.goalType === 'high_checkouts' && playerWon && (matchStats.highestCheckout || 0) >= 60) inc = 1;

            contract.progress += inc;
            contract.trust = Math.max(20, Math.min(100, (contract.trust ?? 70) + (playerWon ? 6 : -4)));

            const target = typeof contract.target === 'number' ? contract.target : sp.goalTarget;
            if (contract.progress >= target) {
                const baseBonus = typeof contract.completionBonus === 'number' ? contract.completionBonus : sp.completionBonus;
                const trustMult = (contract.trust >= 85) ? 1.15 : 1.0;
                const bonus = Math.round(baseBonus * trustMult);
                bonusCash += bonus;
                cashGained += bonus;
                completedNames.push(`${sp.name} (+${bonus}€)`);
                this.data.sponsors.completedTotal++;
                this.data.sponsors.loyalty[sp.id] = Math.min(2, (this.data.sponsors.loyalty[sp.id] || 0) + 1);
                this.addNews(
                    sp.icon,
                    `Contrat Sponsor honoré : ${sp.name} !`,
                    `Objectif "${sp.goalLabel}" atteint • Bonus de ${bonus} € encaissé${trustMult > 1 ? ' (Prime Confiance +15%)' : ''}.`,
                    true
                );
            } else {
                remaining.push(contract);
            }
        });

        this.data.sponsors.active = remaining;
        if (cashGained > 0) {
            this.data.sponsors.totalEarned = (this.data.sponsors.totalEarned || 0) + cashGained;
        }
        return { cashGained, bonusCash, completedNames };
    }

    upgradeStaff(staffKey) {
        const meta = CAREER_STAFF[staffKey];
        if (!meta) return false;
        const currentLvl = this.data.player.staff[staffKey] || 0;
        if (currentLvl >= 3) return false;

        const cost = meta.costs[currentLvl];
        if (this.data.player.cash < cost) return false;

        this.data.player.cash -= cost;
        this.data.player.staff[staffKey] = currentLvl + 1;
        this.addNews(meta.icon, `Staff amélioré : ${meta.name} Niv.${currentLvl + 1}`, meta.levelEffects[currentLvl], false);
        this.save();

        if (typeof sfx !== 'undefined') sfx.playCashRegister();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') {
            showCareerToast(`${meta.icon} ${meta.name} Niv.${currentLvl + 1} recruté !`, 'success');
        }
        return true;
    }

    queueRandomEvent(triggerType, opponent = null) {
        let pool = CAREER_EVENTS.filter(ev => ev.trigger === triggerType);
        if (pool.length === 0 && triggerType === 'flash_offer') {
            pool = CAREER_EVENTS.filter(ev => ev.trigger === 'weekly');
        }
        if (pool.length === 0) return;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        this.data.pendingEvent = {
            ...chosen,
            opponentId: opponent ? opponent.id : null,
            opponentName: opponent ? opponent.name : null
        };
        this.data.lastEventOutcome = null;
    }

    resolveEventChoice(choiceIdx) {
        const ev = this.data.pendingEvent;
        if (!ev || !ev.choices || !ev.choices[choiceIdx]) return false;

        const choice = ev.choices[choiceIdx];
        let eff = choice.effects || {};
        let outcomeText = choice.outcomeText || '';
        let riskStatus = null;

        if (choice.risk) {
            const success = Math.random() < (choice.risk.chance || 0.5);
            eff = success ? (choice.risk.successEffects || {}) : (choice.risk.failEffects || {});
            outcomeText = success ? (choice.risk.successText || outcomeText) : (choice.risk.failText || outcomeText);
            riskStatus = success ? 'success' : 'fail';
        }

        const archPerk = this.getArchetype().perk || {};
        const originPerk = this.getOrigin().perk || {};
        const agentPerk = this.getAgent().perk || {};
        const starTier = this.data.player.starTier || 1;
        const isFlash = ev.category === 'flash_offer' || ev.trigger === 'flash_offer';

        let cashDelta = eff.cash || 0;
        if (isFlash && cashDelta > 0) {
            const flashMult = (1 + (starTier - 1) * 0.45) * (originPerk.offerCashMult || 1.0) * (agentPerk.offerCashMult || 1.0);
            cashDelta = Math.round((cashDelta * flashMult) / 10) * 10;
        }

        const fansGain = eff.fans ? Math.round(eff.fans * (eff.fans > 0 ? (archPerk.fansMult || 1.0) * (originPerk.fansMult || 1.0) : 1.0)) : 0;
        const hypeDelta = eff.hype ? this.adjustHype(eff.hype) : 0;
        const healthDelta = eff.health || 0;

        this.data.player.cash = Math.max(0, this.data.player.cash + cashDelta);
        this.data.player.fans = Math.max(0, this.data.player.fans + fansGain);
        this.data.player.energy = Math.max(0, Math.min(100, this.data.player.energy + (eff.energy || 0)));
        this.data.player.morale = Math.max(10, Math.min(100, this.data.player.morale + (eff.morale || 0)));
        this.data.player.health = Math.max(15, Math.min(100, (this.data.player.health ?? 100) + healthDelta));
        if (typeof eff.injuryWeeks === 'number') {
            this.data.player.injuryWeeks = Math.max(0, eff.injuryWeeks);
        }
        this.data.player.xp += eff.xp || 0;

        if (eff.statBoost && eff.statBoost.key && typeof this.data.player.attributes[eff.statBoost.key] === 'number') {
            this.data.player.attributes[eff.statBoost.key] = Math.min(99, this.data.player.attributes[eff.statBoost.key] + (eff.statBoost.amount || 1));
            this.recalculateRankings(false);
        }

        if (eff.nextMatchBonus) {
            this.data.player.equipped.nextMatchBonus = { ...eff.nextMatchBonus };
        }
        if (eff.makeRival && ev.opponentId && !this.data.player.rivals.includes(ev.opponentId)) {
            this.data.player.rivals.push(ev.opponentId);
        }

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        this.checkStarPromotion(false);

        if (eff.newsText) {
            this.addNews(ev.icon, `${this.getShortDisplayName()} ${eff.newsText}`, outcomeText, false);
            this.addSocialPost(
                isFlash ? '@DartsInsider' : '@CircuitBuzz',
                ev.speaker || 'Circuit',
                `${this.getShortDisplayName()} ${eff.newsText}`,
                choice.tag || ''
            );
        }

        this.data.lastEventOutcome = {
            title: ev.title,
            choiceLabel: choice.label,
            outcomeText,
            riskStatus,
            deltas: {
                cash: cashDelta,
                fans: fansGain,
                energy: eff.energy || 0,
                morale: eff.morale || 0,
                health: healthDelta,
                hype: hypeDelta,
                xp: eff.xp || 0,
                levelsGained
            }
        };
        this.data.pendingEvent = null;
        this.save();

        if (typeof sfx !== 'undefined') {
            if (levelsGained > 0) sfx.playLevelUp();
            else if (cashDelta > 0) sfx.playCashRegister();
            else sfx.playThud(2, false, false);
        }
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        return true;
    }

    dismissEventOutcome() {
        this.data.lastEventOutcome = null;
        this.save();
        if (typeof renderCareerHub === 'function') renderCareerHub();
    }

    allocatePoint(attrKey, count = 1) {
        if (!this.data.hasCareer) return false;
        if (this.data.player.skillPoints <= 0) return false;
        if (typeof this.data.player.attributes[attrKey] !== 'number') return false;
        const current = this.data.player.attributes[attrKey];
        const steps = Math.min(Math.max(1, count), this.data.player.skillPoints, 99 - current);
        if (steps <= 0) return false;

        this.data.player.attributes[attrKey] = current + steps;
        this.data.player.skillPoints -= steps;
        this.recalculateRankings(false);
        this.checkStarPromotion(false);
        this.save();

        if (typeof sfx !== 'undefined') {
            sfx.init();
            sfx.playThud(3, false, true);
        }
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') {
            const meta = (typeof CAREER_ATTRIBUTES_META !== 'undefined') ? CAREER_ATTRIBUTES_META[attrKey] : null;
            showCareerToast(`⭐ +${steps} ${meta ? meta.name : attrKey} (${this.data.player.attributes[attrKey]}/99)`, 'success');
        }
        return true;
    }

    updateIdentity(nickname, avatar, accentColor) {
        const cleanNick = (nickname || '').trim().slice(0, 20);
        if (cleanNick) this.data.player.nickname = cleanNick;
        if (avatar) this.data.player.avatar = avatar;
        if (accentColor) this.data.player.accentColor = accentColor;
        this.recalculateRankings(false);
        this.syncPlayerNameWithState();
        this.save();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
    }

    buyOrEquipItem(itemId) {
        const item = this.findShopItem(itemId);
        if (!item) return false;

        if (item.category === 'accessory') {
            if (this.data.player.cash < item.price) return false;
            this.data.player.cash -= item.price;

            if (item.consumableType === 'chalk') {
                this.data.player.equipped.chalkMatchesLeft += (item.consumableAmount || 3);
            } else if (item.consumableType === 'energy') {
                this.data.player.energy = Math.min(100, this.data.player.energy + (item.consumableAmount || 35));
            } else if (item.consumableType === 'cryo') {
                this.data.player.energy = Math.min(100, this.data.player.energy + (item.consumableAmount || 55));
                this.data.player.morale = Math.min(100, this.data.player.morale + 18);
                this.data.player.health = Math.min(100, (this.data.player.health ?? 100) + 25);
                this.data.player.injuryWeeks = 0;
            }

            this.save();
            if (typeof sfx !== 'undefined') sfx.playCashRegister();
            if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
            if (typeof renderCareerHub === 'function') renderCareerHub();
            if (typeof updateUI === 'function') updateUI();
            if (typeof showCareerToast === 'function') showCareerToast(`✓ ${item.name} utilisé !`, 'success');
            return true;
        }

        const isOwned = this.data.player.ownedItems.includes(item.id);
        if (isOwned) {
            this.data.player.equipped[item.category] = item.id;
            this.recalculateRankings(false);
            this.save();
            if (typeof sfx !== 'undefined') {
                sfx.init();
                sfx.playThud(2, false, false);
            }
            if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
            if (typeof renderCareerHub === 'function') renderCareerHub();
            if (typeof updateUI === 'function') updateUI();
            if (typeof showCareerToast === 'function') showCareerToast(`✓ ${item.name} équipé !`, 'info');
            return true;
        }

        if (this.data.player.cash < item.price) return false;
        this.data.player.cash -= item.price;
        this.data.player.ownedItems.push(item.id);
        this.data.player.equipped[item.category] = item.id;
        this.recalculateRankings(false);
        this.save();

        if (typeof sfx !== 'undefined') sfx.playCashRegister();
        if (typeof updateFocusGaugeVisuals === 'function') updateFocusGaugeVisuals();
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        if (typeof showCareerToast === 'function') showCareerToast(`✓ ${item.name} acheté & équipé !`, 'success');
        return true;
    }

    addNews(icon, headline, sub = '', highlight = false) {
        this.data.newsFeed.unshift({
            id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            week: this.data.season.week,
            year: this.data.season.year,
            icon,
            headline,
            sub,
            highlight
        });
        if (this.data.newsFeed.length > 18) {
            this.data.newsFeed.length = 18;
        }
    }

    recordRecentMatch(entry) {
        if (!Array.isArray(this.data.recentMatches)) {
            this.data.recentMatches = [];
        }
        this.data.recentMatches.unshift({
            week: this.data.season.week,
            year: this.data.season.year,
            ...entry
        });
        if (this.data.recentMatches.length > 5) {
            this.data.recentMatches.length = 5;
        }
    }

    /* ======================================================================
       INVITATIONS SHOWMATCH & GALAS VIP (ZÉRO RISQUE ELO)
       ====================================================================== */
    generateWeeklyInvitation() {
        const starTier = this.data.player.starTier || 1;
        const playerRank = this.getRankInfo().rank;
        const pool = (this.data.rankings || []).filter((r, idx) => !r.isPlayer && Math.abs((idx + 1) - playerRank) <= 35);
        const fallbackPool = (this.data.rankings || []).filter(r => !r.isPlayer);
        const candidates = pool.length > 0 ? pool : fallbackPool;
        if (candidates.length === 0) return null;

        const opp = candidates[Math.floor(Math.random() * candidates.length)];
        const oppName = opp.name || (opp.nickname ? `${opp.firstName} "${opp.nickname}" ${opp.lastName}` : `${opp.firstName || ''} ${opp.lastName || ''}`.trim()) || 'Pro Invité';
        const formats = [
            { title: 'Showmatch 301 Turbo TV', badge: '⚡', startingScore: 301, doubleOut: false, legsToWin: 2 },
            { title: 'Gala VIP Double Out', badge: '🥂', startingScore: 301, doubleOut: true, legsToWin: 2 },
            { title: 'Défi Exhibition 501', badge: '🎯', startingScore: 501, doubleOut: true, legsToWin: 2 }
        ];
        const fmt = formats[Math.floor(Math.random() * formats.length)];
        const agentLvl = this.data.player.staff.agent || 0;
        const agentBonus = [1.0, 1.15, 1.30, 1.50][agentLvl] || 1.0;

        const baseCash = (120 + starTier * 130) * agentBonus;
        const cashWin = Math.round(baseCash / 10) * 10;
        const cashLoss = Math.round((cashWin * 0.35) / 5) * 5;
        const fansWin = Math.round((25 + starTier * 22) * agentBonus);

        this.data.pendingInvitation = {
            id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            week: this.data.season.week,
            title: fmt.title,
            badge: fmt.badge,
            startingScore: fmt.startingScore,
            doubleOut: fmt.doubleOut,
            legsToWin: fmt.legsToWin,
            energyCost: 12,
            cashWin,
            cashLoss,
            fansWin,
            xpWin: 95 + starTier * 45,
            opponent: {
                id: opp.id,
                name: oppName,
                countryCode: opp.countryCode,
                ovr: opp.ovr || 58,
                style: opp.style || 'balanced'
            }
        };
        return this.data.pendingInvitation;
    }

    acceptInvitation() {
        const inv = this.data.pendingInvitation;
        if (!inv) return false;
        const cost = inv.energyCost || 12;
        if ((this.data.player.energy || 0) < cost) {
            if (typeof showCareerToast === 'function') {
                showCareerToast('⚡ Énergie insuffisante pour ce showmatch !', 'error');
            }
            return false;
        }
        if (typeof resetGame !== 'function') return false;

        this.data.player.energy = Math.max(0, (this.data.player.energy || 0) - cost);
        const opp = inv.opponent;
        const oppRank = this.getPlayerRankById(opp.id);
        const oppCountry = this.getCountry(opp.countryCode);

        state.careerMatch = {
            isShowmatch: true,
            isWeeklyInvitation: true,
            exhibitionData: inv,
            invitationId: inv.id,
            tournamentId: null,
            tournamentName: inv.title,
            badge: inv.badge,
            tier: 'showmatch',
            roundName: 'Exhibition VIP',
            opponent: opp,
            opponentRank: oppRank,
            isRival: (this.data.player.rivals || []).includes(opp.id),
            tactic: this.selectedMatchTactic || 'balanced',
            stakes: { label: 'Zéro risque ELO', isShowmatch: true },
            isWorldCup: false,
            boardSkin: 'pro',
            legsToWin: inv.legsToWin,
            startingScore: inv.startingScore,
            doubleOut: inv.doubleOut
        };
        state.matchChallenge = null;
        state.trainingDrill = null;
        state.activeTournamentId = null;
        state.startingScore = inv.startingScore;
        state.doubleOut = inv.doubleOut;
        state.legsToWin = inv.legsToWin;
        state.mode = 'ai-career';

        if (typeof selectBoardSkin === 'function') selectBoardSkin('pro');

        state.players[0].name = this.getShortDisplayName();
        state.players[0].isAI = false;
        state.players[1].name = `${oppCountry.flag} ${opp.name}`;
        state.players[1].isAI = true;
        state.players[1].aiOvr = opp.ovr;
        state.players[1].aiStyle = opp.style || 'balanced';
        state.players[1].aiLevel = opp.ovr >= 84 ? 3 : opp.ovr >= 66 ? 2 : 1;

        this.save();
        if (typeof closeCareerHub === 'function') closeCareerHub();
        resetGame(true);

        if (typeof triggerTvBanner === 'function') {
            const playerRank = this.getRankInfo().rank;
            triggerTvBanner(
                `${inv.badge} ${inv.title.toUpperCase()} — GALA VIP`,
                `${this.getCountry().flag} ${this.getShortDisplayName()} (#${playerRank}) VS ${oppCountry.flag} ${opp.name} (#${oppRank})`
            );
        }
        return true;
    }

    declineInvitation() {
        if (!this.data.pendingInvitation) return;
        this.data.pendingInvitation = null;
        this.save();
        if (typeof renderCareerHub === 'function') renderCareerHub();
    }

    challengePlayerExhibition(playerId, startingScore = 301) {
        if (!this.data.hasCareer) return false;
        if (this.data.activeTournament) {
            if (typeof showCareerToast === 'function') {
                showCareerToast('Terminez d’abord votre tournoi en cours.', 'warn');
            }
            return false;
        }
        if ((this.data.player.energy || 0) < 10) {
            if (typeof showCareerToast === 'function') {
                showCareerToast('⚡ Énergie insuffisante (10% requis).', 'error');
            }
            return false;
        }
        const opp = (this.data.rankings || []).find(r => r.id === playerId && !r.isPlayer);
        if (!opp || typeof resetGame !== 'function') return false;

        const oppName = opp.name || (opp.nickname ? `${opp.firstName} "${opp.nickname}" ${opp.lastName}` : `${opp.firstName || ''} ${opp.lastName || ''}`.trim()) || 'Pro Invité';
        const oppRank = this.getPlayerRankById(opp.id);
        const oppCountry = this.getCountry(opp.countryCode);
        const starTier = this.data.player.starTier || 1;
        const ovrDelta = (opp.ovr || 58) - this.getOVR();

        const cashWin = Math.round((90 + starTier * 70 + Math.max(0, ovrDelta * 8)) / 10) * 10;
        const cashLoss = Math.round((cashWin * 0.30) / 5) * 5;
        const fansWin = 20 + starTier * 15 + Math.max(0, ovrDelta * 3);
        const xpWin = 85 + starTier * 30 + Math.max(0, ovrDelta * 4);

        const exhibitionData = {
            id: `exh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: `Défi Exhibition ${startingScore}`,
            badge: startingScore === 301 ? '⚡' : '🎯',
            startingScore,
            doubleOut: true,
            legsToWin: 2,
            energyCost: 10,
            cashWin,
            cashLoss,
            fansWin,
            xpWin,
            opponent: {
                id: opp.id,
                name: oppName,
                countryCode: opp.countryCode,
                ovr: opp.ovr || 58,
                style: opp.style || 'balanced'
            }
        };

        this.data.player.energy = Math.max(0, (this.data.player.energy || 0) - 10);

        state.careerMatch = {
            isShowmatch: true,
            isWeeklyInvitation: false,
            exhibitionData,
            invitationId: exhibitionData.id,
            tournamentId: null,
            tournamentName: exhibitionData.title,
            badge: exhibitionData.badge,
            tier: 'showmatch',
            roundName: 'Exhibition Libre',
            opponent: exhibitionData.opponent,
            opponentRank: oppRank,
            isRival: (this.data.player.rivals || []).includes(opp.id),
            tactic: this.selectedMatchTactic || 'balanced',
            stakes: { label: 'Zéro risque ELO', isShowmatch: true },
            isWorldCup: false,
            boardSkin: 'pro',
            legsToWin: 2,
            startingScore,
            doubleOut: true
        };
        state.matchChallenge = null;
        state.trainingDrill = null;
        state.activeTournamentId = null;
        state.startingScore = startingScore;
        state.doubleOut = true;
        state.legsToWin = 2;
        state.mode = 'ai-career';

        if (typeof selectBoardSkin === 'function') selectBoardSkin('pro');

        state.players[0].name = this.getShortDisplayName();
        state.players[0].isAI = false;
        state.players[1].name = `${oppCountry.flag} ${oppName}`;
        state.players[1].isAI = true;
        state.players[1].aiOvr = opp.ovr || 58;
        state.players[1].aiStyle = opp.style || 'balanced';
        state.players[1].aiLevel = (opp.ovr || 58) >= 84 ? 3 : (opp.ovr || 58) >= 66 ? 2 : 1;

        this.save();
        if (typeof closeCareerHub === 'function') closeCareerHub();
        resetGame(true);

        if (typeof triggerTvBanner === 'function') {
            const playerRank = this.getRankInfo().rank;
            triggerTvBanner(
                `${exhibitionData.badge} ${exhibitionData.title.toUpperCase()} — DÉFI PRO`,
                `${this.getCountry().flag} ${this.getShortDisplayName()} (#${playerRank}) VS ${oppCountry.flag} ${oppName} (#${oppRank})`
            );
        }
        return true;
    }

    quitShowmatch() {
        const wasWeekly = !!(typeof state !== 'undefined' && state.careerMatch && state.careerMatch.isWeeklyInvitation);
        if (typeof state !== 'undefined' && state.careerMatch && state.careerMatch.isShowmatch) {
            state.careerMatch = null;
            state.activeTournamentId = null;
        }
        if (wasWeekly) {
            this.data.pendingInvitation = null;
        }
        this.save();
        if (typeof changeGameMode === 'function') {
            changeGameMode('ai-2');
        } else if (typeof resetGame === 'function') {
            resetGame(false);
        }
        if (typeof openCareerHub === 'function') openCareerHub('dashboard');
    }

    resolveShowmatch(didPlayerWin, pLegs, oppLegs, matchStats = {}) {
        const wasWeekly = !!(typeof state !== 'undefined' && state.careerMatch && state.careerMatch.isWeeklyInvitation);
        const inv = (typeof state !== 'undefined' && state.careerMatch && state.careerMatch.exhibitionData) || this.data.pendingInvitation;
        const oppName = (state.careerMatch && state.careerMatch.opponent && state.careerMatch.opponent.name) || (inv && inv.opponent && inv.opponent.name) || 'Adversaire';
        const title = (inv && inv.title) || 'Showmatch VIP';
        const badge = (inv && inv.badge) || '🥂';

        const perks = this.getActiveSponsorPerks();
        const agentBonus = [1.0, 1.10, 1.22, 1.38][this.data.player.staff.agent || 0] || 1.0;

        const baseCash = inv ? (didPlayerWin ? inv.cashWin : inv.cashLoss) : (didPlayerWin ? 150 : 50);
        const cashGained = Math.round(baseCash * perks.cashMult);
        const fansGained = Math.round((inv ? (didPlayerWin ? inv.fansWin : Math.round(inv.fansWin * 0.35)) : (didPlayerWin ? 35 : 10)) * perks.fansMult * agentBonus);
        const xpGained = Math.round(((inv ? (didPlayerWin ? inv.xpWin : Math.round(inv.xpWin * 0.45)) : 80) + (matchStats.avg3 || 40) * 0.4) * perks.xpMult);

        const sponsorResult = this.processSponsorsMatch(didPlayerWin, matchStats, false, false, false);
        const sponsorCash = sponsorResult.cashGained || 0;
        const totalCash = cashGained + sponsorCash;

        this.data.player.cash += totalCash;
        this.data.player.records.careerEarnings += totalCash;
        this.data.season.seasonEarnings += totalCash;
        this.data.player.fans = Math.max(0, (this.data.player.fans || 0) + fansGained);
        this.data.player.xp += xpGained;
        this.data.player.morale = Math.min(100, Math.max(0, (this.data.player.morale || 65) + (didPlayerWin ? 6 : -1)));

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const pRec = this.data.player.records;
        pRec.matchesPlayed++;
        if (didPlayerWin) pRec.matchesWon++;
        const roundedAvg = Number((matchStats.avg3 || 0).toFixed(1));
        if (roundedAvg > (pRec.bestAvg || 0)) pRec.bestAvg = roundedAvg;
        if ((matchStats.highestCheckout || 0) > (pRec.highestCheckout || 0)) pRec.highestCheckout = matchStats.highestCheckout;
        pRec.total180s += (matchStats.max180s || 0);
        pRec.totalTons += (matchStats.tons || 0);
        pRec.totalT20s += (matchStats.triple20s || 0);

        this.recordRecentMatch({
            tournamentName: title,
            badge,
            roundName: 'Showmatch VIP',
            opponentName: oppName,
            won: didPlayerWin,
            score: `${pLegs}-${oppLegs}`,
            avg3: Number((matchStats.avg3 || 0).toFixed(1)),
            isShowmatch: true,
            startingScore: (inv && inv.startingScore) || 301
        });

        this.addNews(
            badge,
            `${didPlayerWin ? 'Show assuré' : 'Beau duel'} en ${title} (${pLegs}-${oppLegs})`,
            `${this.getShortDisplayName()} vs ${oppName} • +${totalCash} € • +${fansGained} fans (Classement inchangé)`,
            didPlayerWin
        );

        if (wasWeekly) {
            this.data.pendingInvitation = null;
        }
        const promotedStarTier = this.checkStarPromotion(false);
        this.save();

        if (typeof sfx !== 'undefined') {
            if (totalCash > 0) setTimeout(() => sfx.playCashRegister(), 350);
            if (levelsGained > 0) setTimeout(() => sfx.playLevelUp(), 850);
        }

        this.lastMatchRewards = {
            isCareerMatch: true,
            isShowmatch: true,
            tournamentName: title,
            roundName: 'Gala VIP',
            scoreText: `${pLegs}-${oppLegs}`,
            didPlayerWin,
            cashGained: totalCash,
            sponsorCash,
            sponsorCompletedNames: sponsorResult.completedNames || [],
            xpGained,
            meritGained: 0,
            fansGained,
            levelsGained,
            newLevel: this.data.player.level,
            skillPointsAvailable: this.data.player.skillPoints,
            promotedStarTier
        };
        if (typeof renderCareerHub === 'function') renderCareerHub();
        if (typeof updateUI === 'function') updateUI();
        return this.lastMatchRewards;
    }

    /* ======================================================================
       FIN DE MATCH EN ARÈNE (CARRIÈRE OFFICIELLE VS PARTIE LIBRE)
       ====================================================================== */
    processMatchEnd(winner) {
        const p1 = state.players[0];
        const p2 = state.players[1];
        const didPlayerWin = !winner.isAI && winner === p1;
        const avg3 = parseFloat(calc3DartAvg(p1)) || 0;
        const stats = {
            ...(p1.matchStats || {}),
            avg3,
            bestTurn: p1.bestTurn || 0
        };

        if (state.careerMatch && state.careerMatch.isShowmatch && this.data.hasCareer) {
            const rewards = this.resolveShowmatch(didPlayerWin, p1.legsWon || 0, p2.legsWon || 0, stats);
            state.careerMatch = null;
            state.activeTournamentId = null;
            return rewards;
        }

        if (state.careerMatch && this.data.hasCareer && this.data.activeTournament) {
            const rewards = this.resolvePlayerTournamentMatch(didPlayerWin, p1.legsWon || 0, p2.legsWon || 0, stats);
            state.careerMatch = null;
            state.activeTournamentId = null;
            return rewards;
        }

        if (!this.data.hasCareer) {
            return null;
        }

        const cashGained = didPlayerWin ? 35 : 10;
        const xpGained = didPlayerWin ? Math.round(80 + avg3 * 0.6) : Math.round(35 + avg3 * 0.3);

        this.data.player.cash += cashGained;
        this.data.player.xp += xpGained;

        let levelsGained = 0;
        while (this.data.player.level < 50 && this.data.player.xp >= this.getXpThreshold(this.data.player.level)) {
            this.data.player.xp -= this.getXpThreshold(this.data.player.level);
            this.data.player.level++;
            this.data.player.skillPoints += 2;
            levelsGained++;
        }

        const promotedStarTier = this.checkStarPromotion(false);

        this.save();

        if (typeof sfx !== 'undefined') {
            if (cashGained > 0) setTimeout(() => sfx.playCashRegister(), 350);
            if (levelsGained > 0) setTimeout(() => sfx.playLevelUp(), 850);
        }

        this.lastMatchRewards = {
            isCareerMatch: false,
            didPlayerWin,
            cashGained,
            xpGained,
            levelsGained,
            newLevel: this.data.player.level,
            skillPointsAvailable: this.data.player.skillPoints
        };
        return this.lastMatchRewards;
    }
}

const career = new CareerSystem();
