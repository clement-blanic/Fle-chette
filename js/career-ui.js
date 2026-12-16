/* ==========================================================================
   INTERFACE PLEIN ÉCRAN DU MODE CARRIÈRE PRO ("PRO DARTS TOUR")
   Typographie reposante (Plus Jakarta Sans + Barlow Condensed),
   Sidebar épurée, sous-onglets segmentés & échelle d'attributs /99
   ========================================================================== */

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const creatorFormState = {
    firstName: 'Alex',
    lastName: 'Mercier',
    nickname: 'The Sniper',
    countryCode: 'FR',
    age: 17,
    hand: 'Droite',
    archetypeId: 'surgeon',
    originId: 'pub_kid',
    agentId: 'childhood',
    avatar: 'fa-crosshairs',
    accentColor: 'amber'
};

let pendingConfirmAction = null;
let pendingConfirmSlotId = null;

function showCareerToast(message, type = 'success') {
    const container = document.getElementById('career-toast-container');
    if (!container) return;

    while (container.children.length >= 3) {
        container.removeChild(container.firstElementChild);
    }

    const styles = {
        success: 'bg-slate-900/95 border-emerald-500/60 text-emerald-200 shadow-lg shadow-emerald-950/50',
        info:    'bg-slate-900/95 border-cyan-500/60 text-cyan-200 shadow-lg shadow-cyan-950/50',
        warn:    'bg-slate-900/95 border-amber-500/60 text-amber-200 shadow-lg shadow-amber-950/50',
        error:   'bg-slate-900/95 border-red-500/60 text-red-200 shadow-lg shadow-red-950/50'
    };

    const toast = document.createElement('div');
    toast.className = `career-toast pointer-events-auto rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${styles[type] || styles.success}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
    }, 3200);
}

if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.key === 'Escape') {
            const confirmM = document.getElementById('career-confirm-modal');
            if (confirmM && !confirmM.classList.contains('hidden')) {
                closeCareerConfirmModal();
                return;
            }
            const eventM = document.getElementById('career-event-modal');
            if (eventM && !eventM.classList.contains('hidden')) {
                if (typeof career !== 'undefined' && career.data && career.data.lastEventOutcome) {
                    closeCareerEventModal(true);
                }
                return;
            }
            const skinsM = document.getElementById('skins-modal');
            if (skinsM && !skinsM.classList.contains('hidden')) {
                toggleSkinsModal();
                return;
            }
            const helpM = document.getElementById('help-modal');
            if (helpM && !helpM.classList.contains('hidden')) {
                toggleHelpModal();
                return;
            }
            const hub = document.getElementById('career-hub-overlay');
            if (hub && !hub.classList.contains('hidden')) {
                if (typeof career === 'undefined' || (!career.data.pendingSeasonSummary && !career.data.pendingEvent)) {
                    closeCareerHub();
                }
            }
            return;
        }

        const hub = document.getElementById('career-hub-overlay');
        if (hub && !hub.classList.contains('hidden') && typeof career !== 'undefined' && career.data && career.data.hasCareer && !career.showSaveManager) {
            const tabOrder = ['dashboard', 'calendar', 'rankings', 'profile', 'shop'];
            const idx = parseInt(e.key, 10) - 1;
            if (idx >= 0 && idx < tabOrder.length && !e.ctrlKey && !e.metaKey && !e.altKey) {
                switchCareerTab(tabOrder[idx]);
            }
        }
    });
}

function openSaveManager() {
    if (typeof career === 'undefined') return;
    career.showSaveManager = true;
    renderCareerHub();
}

function closeSaveManager() {
    if (typeof career === 'undefined') return;
    career.showSaveManager = false;
    renderCareerHub();
}

function selectSaveSlot(slotId) {
    if (typeof career === 'undefined') return;
    career.switchSaveSlot(slotId);
}

function createInSaveSlot(slotId) {
    if (typeof career === 'undefined') return;
    career.switchSaveSlot(slotId);
}

function requestDeleteSaveSlot(slotId) {
    openCareerConfirmModal('delete_slot', slotId);
}

function openCareerHub(forceTab = null) {
    const overlay = document.getElementById('career-hub-overlay');
    if (!overlay || typeof career === 'undefined') return;
    if (forceTab) {
        career.activeTab = forceTab;
    }
    if (career.data && career.data.hasCareer) {
        const week = (career.data.season && career.data.season.week) || 1;
        career.subTabs.calendarQuarter = Math.floor((week - 1) / 6);
    }
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    renderCareerHub();
}

function closeCareerHub() {
    const overlay = document.getElementById('career-hub-overlay');
    if (!overlay) return;
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
}

function toggleCareerModal(forceTab = null) {
    const overlay = document.getElementById('career-hub-overlay');
    if (!overlay) return;
    if (overlay.classList.contains('hidden')) {
        openCareerHub(forceTab);
    } else if (forceTab) {
        career.activeTab = forceTab;
        renderCareerHub();
    } else {
        closeCareerHub();
    }
}

function switchCareerTab(tabName) {
    if (typeof career === 'undefined') return;
    career.activeTab = tabName;
    if (tabName === 'calendar') {
        career.subTabs.calendarQuarter = Math.floor((career.data.season.week - 1) / 6);
    }
    renderCareerHub();
}

function setCareerSubTab(group, value) {
    if (typeof career === 'undefined') return;
    career.subTabs[group] = value;
    renderCareerHub();
}

function toggleTrainingPanel() {
    if (typeof career === 'undefined') return;
    career.showTrainingPanel = !career.showTrainingPanel;
    renderCareerHub();
}

function renderCareerHub() {
    const root = document.getElementById('career-hub-root');
    if (!root || typeof career === 'undefined') return;

    try {
        if (career.showSaveManager) {
            root.innerHTML = renderSaveManagerHTML();
            return;
        }

        if (!career.data || !career.data.hasCareer) {
            root.innerHTML = renderCareerCreatorHTML();
            updateCreatorPreview();
            return;
        }

        if (career.data.player && career.data.player.retired) {
            root.innerHTML = renderRetirementDestinyHTML();
            return;
        }

        root.innerHTML = renderCareerDashboardShellHTML();

        if (career.data.pendingSeasonSummary) {
            openSeasonSummaryModal();
        } else if (career.data.pendingEvent || career.data.lastEventOutcome) {
            openCareerEventModal();
        }
    } catch (err) {
        console.error('[CareerHub]', err);
        const errMsg = escapeHtml(err && err.message ? err.message : String(err));
        root.innerHTML = `
            <div class="max-w-xl mx-auto p-6 sm:p-10 mt-10">
                <div class="career-surface rounded-3xl p-6 sm:p-8 border border-red-500/40 space-y-4 text-center">
                    <div class="w-12 h-12 mx-auto rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 text-xl">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                    </div>
                    <h2 class="text-xl font-extrabold text-white">Erreur d'affichage du Mode Carrière</h2>
                    <p class="text-sm text-slate-300">Votre sauvegarde est intacte, mais un problème est survenu lors de l'ouverture du hub.</p>
                    <div class="text-xs font-mono text-red-300 bg-slate-950/80 border border-red-500/30 rounded-xl p-3 text-left break-all">${errMsg}</div>
                    <div class="flex flex-wrap justify-center gap-3 pt-2">
                        <button onclick="openSaveManager()" class="career-btn-primary px-4 py-2.5 rounded-xl font-bold text-sm">
                            Sauvegardes
                        </button>
                        <button onclick="closeCareerHub()" class="game-btn-secondary px-4 py-2.5 rounded-xl font-semibold text-sm">
                            ← Retour Partie Libre
                        </button>
                    </div>
                </div>
            </div>
        `;
    }
}

function renderSaveManagerHTML() {
    const slots = career.getAllSaveSlotsSummary();
    const occupiedCount = slots.filter(s => !s.isEmpty).length;

    const cardsHTML = slots.map(slot => {
        if (slot.isEmpty) {
            return `
                <div class="career-card career-card-hover rounded-3xl p-5 sm:p-6 border border-dashed ${slot.isActive ? 'border-amber-400/70 bg-amber-500/5' : 'border-slate-700/90'} flex flex-col justify-between gap-5">
                    <div class="space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">Emplacement #${slot.slotNumber}</span>
                            ${slot.isActive ? `<span class="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">Actif</span>` : ''}
                        </div>
                        <div class="flex items-center gap-3.5 pt-1">
                            <div class="w-12 h-12 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center text-amber-400 text-lg shrink-0">
                                <i class="fa-solid fa-plus"></i>
                            </div>
                            <div>
                                <div class="text-lg font-extrabold text-slate-100">Emplacement Disponible</div>
                                <p class="text-xs text-slate-400 mt-0.5 leading-relaxed">Départ 1★ Amateur de Pub • 80 € • #${CAREER_RANKING_SIZE} Mondial</p>
                            </div>
                        </div>
                    </div>
                    <button onclick="createInSaveSlot('${slot.slotId}')" class="career-btn-primary w-full py-3 rounded-xl font-extrabold text-sm">
                        + Nouvelle Carrière (Départ 1★)
                    </button>
                </div>
            `;
        }

        const cardSkin = getProCardClass(slot.ovr, false);
        return `
            <div class="career-card career-card-hover rounded-3xl p-5 sm:p-6 border ${slot.isActive ? 'border-amber-400/80 ring-1 ring-amber-400/25' : 'border-slate-800'} flex flex-col justify-between gap-4">
                <div class="space-y-3.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">Emplacement #${slot.slotNumber}</span>
                        ${slot.isActive ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-bold">● En cours</span>` : ''}
                    </div>
                    <div class="${cardSkin} rounded-2xl p-4 border border-white/10 flex items-center justify-between gap-3">
                        <div class="flex items-center gap-3 min-w-0">
                            <span class="text-3xl leading-none drop-shadow">${slot.countryFlag}</span>
                            <div class="min-w-0">
                                <div class="font-bold text-base sm:text-lg text-white truncate">${escapeHtml(slot.displayName)}</div>
                                <div class="text-xs text-amber-300 font-semibold">${slot.starsString} • ${escapeHtml(slot.starTitle)}</div>
                            </div>
                        </div>
                        <div class="text-right shrink-0 pl-2">
                            <div class="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">OVR</div>
                            <div class="font-display font-extrabold text-3xl text-white leading-none">${slot.ovr}</div>
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-2.5 bg-slate-950/75 rounded-2xl p-3 text-center text-xs border border-slate-800/80">
                        <div>
                            <div class="text-slate-400 text-[11px]">Classement</div>
                            <div class="font-bold text-amber-300 mt-0.5">#${slot.rank}</div>
                        </div>
                        <div>
                            <div class="text-slate-400 text-[11px]">Saison</div>
                            <div class="font-bold text-white mt-0.5">S${slot.seasonYear} • Sem.${slot.seasonWeek}</div>
                        </div>
                        <div>
                            <div class="text-slate-400 text-[11px]">Solde / Trophées</div>
                            <div class="font-bold text-emerald-300 mt-0.5">${slot.cash.toLocaleString('fr-FR')} € · ${slot.trophiesCount} titre(s)</div>
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2.5">
                    <button onclick="selectSaveSlot('${slot.slotId}')" class="flex-1 py-2.5 px-4 rounded-xl ${slot.isActive ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-slate-950 font-extrabold shadow-lg shadow-emerald-500/20' : 'career-btn-primary font-extrabold'} text-sm transition-all">
                        ${slot.isActive ? 'Continuer →' : 'Charger cette partie'}
                    </button>
                    <button onclick="requestDeleteSaveSlot('${slot.slotId}')" class="px-3.5 py-2.5 rounded-xl bg-red-950/50 hover:bg-red-900/70 border border-red-500/35 text-red-300 text-xs font-semibold transition-colors">
                        Supprimer
                    </button>
                </div>
            </div>
        `;
    }).join('');

    return `
        <div class="max-w-5xl mx-auto p-5 sm:p-8 career-fade-in space-y-6">
            <div class="career-surface rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5">
                    <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 text-xl shadow-lg shadow-amber-500/25 shrink-0">
                        <i class="fa-solid fa-folder-open"></i>
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs font-extrabold uppercase tracking-wider text-amber-400">PRO DARTS TOUR • MULTI-CARRIÈRES</span>
                            <span class="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">${occupiedCount}/${career.maxSaveSlots}</span>
                        </div>
                        <h2 class="text-2xl sm:text-3xl font-extrabold text-white mt-0.5">Gestionnaire de Sauvegardes</h2>
                        <p class="text-sm text-slate-400 mt-0.5">Créez jusqu'à 4 carrières distinctes (archétypes, nationalités ou défis différents).</p>
                    </div>
                </div>
                <button onclick="closeSaveManager()" class="px-4 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-white text-sm font-semibold border border-slate-700 transition-colors">
                    ← Retour
                </button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                ${cardsHTML}
            </div>
        </div>
    `;
}

/* ==========================================================================
   1. STUDIO DE CRÉATION DE JOUEUR (LISIBLE & AÉRÉ)
   ========================================================================== */
function setCreatorField(field, value) {
    creatorFormState[field] = value;
    if (['countryCode', 'archetypeId', 'originId', 'agentId', 'avatar', 'accentColor', 'hand'].includes(field)) {
        renderCareerHub();
    } else {
        updateCreatorPreview();
    }
}

function randomizeCreatorNickname() {
    const pick = CAREER_RANDOM_NICKNAMES[Math.floor(Math.random() * CAREER_RANDOM_NICKNAMES.length)];
    creatorFormState.nickname = pick;
    const input = document.getElementById('creator-nickname');
    if (input) input.value = pick;
    updateCreatorPreview();
}

function submitCareerCreation(importLegacy = false) {
    const fn = document.getElementById('creator-firstname');
    const ln = document.getElementById('creator-lastname');
    const nn = document.getElementById('creator-nickname');
    const age = document.getElementById('creator-age');

    if (fn) creatorFormState.firstName = fn.value;
    if (ln) creatorFormState.lastName = ln.value;
    if (nn) creatorFormState.nickname = nn.value;
    if (age) creatorFormState.age = parseInt(age.value, 10) || 17;

    career.createCareer(creatorFormState, importLegacy);
    renderCareerHub();
}

function updateCreatorPreview() {
    const country = CAREER_COUNTRIES.find(c => c.code === creatorFormState.countryCode) || CAREER_COUNTRIES[0];
    const arch = CAREER_ARCHETYPES.find(a => a.id === creatorFormState.archetypeId) || CAREER_ARCHETYPES[0];
    const origin = (typeof CAREER_ORIGINS !== 'undefined' && CAREER_ORIGINS.find(o => o.id === creatorFormState.originId)) || (typeof CAREER_ORIGINS !== 'undefined' ? CAREER_ORIGINS[0] : null);
    const agent = (typeof CAREER_AGENTS !== 'undefined' && CAREER_AGENTS.find(ag => ag.id === creatorFormState.agentId)) || (typeof CAREER_AGENTS !== 'undefined' ? CAREER_AGENTS[0] : null);
    const accent = CAREER_ACCENTS.find(a => a.id === creatorFormState.accentColor) || CAREER_ACCENTS[0];

    const b = { ...arch.baseAttributes };
    if (origin && origin.attrMods) {
        Object.keys(origin.attrMods).forEach(k => {
            if (typeof b[k] === 'number') b[k] += origin.attrMods[k];
        });
    }
    const ovr = Math.min(99, Math.max(30, Math.round(
        b.stability * 0.30 + b.clutch * 0.25 + b.mental * 0.20 + b.velocity * 0.15 + b.resistance * 0.10
    )));

    const elFlag = document.getElementById('creator-preview-flag');
    const elName = document.getElementById('creator-preview-name');
    const elNick = document.getElementById('creator-preview-nick');
    const elCountry = document.getElementById('creator-preview-country');
    const elOvr = document.getElementById('creator-preview-ovr');
    const elArch = document.getElementById('creator-preview-arch');
    const elTalent = document.getElementById('creator-preview-talent');
    const elAvatar = document.getElementById('creator-preview-avatar');
    const elAttrs = document.getElementById('creator-preview-attrs');

    if (elFlag) elFlag.textContent = country.flag;
    if (elName) elName.textContent = `${creatorFormState.firstName || 'Alex'} ${creatorFormState.lastName || 'Mercier'}`;
    if (elNick) elNick.textContent = `"${creatorFormState.nickname || 'The Sniper'}"`;
    if (elCountry) elCountry.textContent = `${country.name} · ${creatorFormState.age || 17} ans · Main ${creatorFormState.hand}`;
    if (elOvr) elOvr.textContent = ovr;
    if (elArch) elArch.textContent = `${arch.name}${origin ? ' · ' + origin.name : ''}`;
    if (elTalent) elTalent.textContent = `${arch.talentName} : ${arch.talentDesc}${agent ? ' · Agent : ' + agent.name : ''}`;
    if (elAvatar) {
        elAvatar.className = `w-16 h-16 rounded-2xl bg-gradient-to-br ${accent.gradient} flex items-center justify-center text-white text-2xl shadow-lg`;
        elAvatar.innerHTML = `<i class="fa-solid ${creatorFormState.avatar}"></i>`;
    }
    if (elAttrs) {
        elAttrs.innerHTML = Object.values(CAREER_ATTRIBUTES_META).map(m => {
            const val = b[m.key] || 50;
            return `
                <div>
                    <div class="flex justify-between text-xs mb-1">
                        <span class="text-slate-300 font-medium">${m.name}</span>
                        <span class="font-display font-bold text-sm text-white">${val}<span class="text-slate-400 text-xs">/99</span></span>
                    </div>
                    <div class="h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div class="h-full bg-gradient-to-r ${accent.gradient} rounded-full" style="width:${val}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function renderCareerCreatorHTML() {
    const legacy = career.getLegacyV1Profile();
    const occupiedCount = career.getAllSaveSlotsSummary().filter(s => !s.isEmpty).length;
    const slotNum = (career.activeSlotId || 'slot_1').replace('slot_', '');

    const countriesHTML = CAREER_COUNTRIES.map(c => {
        const selected = c.code === creatorFormState.countryCode;
        return `
            <button type="button" onclick="setCreatorField('countryCode', '${c.code}')"
                class="p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                    selected
                        ? 'border-amber-400 bg-amber-500/15 text-white shadow-md shadow-amber-500/10'
                        : 'border-slate-800 bg-slate-900/75 hover:border-slate-600 text-slate-300'
                }">
                <span class="text-xl leading-none">${c.flag}</span>
                <div class="min-w-0">
                    <div class="text-xs font-semibold truncate">${c.name}</div>
                    <div class="text-[11px] text-slate-400 truncate">${c.homeCity}</div>
                </div>
            </button>
        `;
    }).join('');

    const archetypesHTML = CAREER_ARCHETYPES.map(a => {
        const selected = a.id === creatorFormState.archetypeId;
        return `
            <button type="button" onclick="setCreatorField('archetypeId', '${a.id}')"
                class="p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 career-card-hover ${
                    selected
                        ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                }">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-lg font-bold text-white">${a.icon} ${a.name}</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-950/90 text-amber-300 border border-slate-700">${a.badge}</span>
                </div>
                <p class="text-xs text-slate-300 leading-relaxed">${a.tagline}</p>
                <div class="text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-xl px-3 py-1.5">
                    <strong>Talent :</strong> ${a.talentName}
                </div>
            </button>
        `;
    }).join('');

    const avatarsHTML = CAREER_AVATARS.map(av => {
        const selected = av.id === creatorFormState.avatar;
        return `
            <button type="button" onclick="setCreatorField('avatar', '${av.id}')"
                class="w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${
                    selected ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow' : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white hover:border-slate-600'
                }" title="${av.label}">
                <i class="fa-solid ${av.id}"></i>
            </button>
        `;
    }).join('');

    const accentsHTML = CAREER_ACCENTS.map(ac => {
        const selected = ac.id === creatorFormState.accentColor;
        return `
            <button type="button" onclick="setCreatorField('accentColor', '${ac.id}')"
                class="w-8 h-8 rounded-xl bg-gradient-to-br ${ac.gradient} border-2 transition-all ${
                    selected ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'
                }" title="${ac.name}"></button>
        `;
    }).join('');

    const originsHTML = (typeof CAREER_ORIGINS !== 'undefined' ? CAREER_ORIGINS : []).map(o => {
        const selected = o.id === creatorFormState.originId;
        return `
            <button type="button" onclick="setCreatorField('originId', '${o.id}')"
                class="p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 career-card-hover ${
                    selected ? 'border-amber-400 bg-amber-500/15' : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                }">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-sm text-white">${escapeHtml(o.name)}</span>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950/90 text-amber-300 border border-slate-700">${escapeHtml(o.badge)}</span>
                </div>
                <p class="text-xs text-slate-300 leading-snug">${escapeHtml(o.tagline)}</p>
                <div class="text-[11px] font-semibold text-emerald-300">${escapeHtml(o.bonusText)}</div>
            </button>
        `;
    }).join('');

    const agentsHTML = (typeof CAREER_AGENTS !== 'undefined' ? CAREER_AGENTS : []).map(ag => {
        const selected = ag.id === creatorFormState.agentId;
        return `
            <button type="button" onclick="setCreatorField('agentId', '${ag.id}')"
                class="p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 career-card-hover ${
                    selected ? 'border-amber-400 bg-amber-500/15' : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                }">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-sm text-white">${escapeHtml(ag.name)}</span>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950/90 text-sky-300 border border-slate-700">${escapeHtml(ag.badge)}</span>
                </div>
                <p class="text-xs text-slate-300 leading-snug">${escapeHtml(ag.tagline)}</p>
                <div class="text-[11px] font-semibold text-amber-300">${escapeHtml(ag.bonusText)}</div>
            </button>
        `;
    }).join('');

    return `
        <div class="max-w-6xl mx-auto p-5 sm:p-8 career-fade-in space-y-6">
            <div class="career-surface rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5">
                    <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 text-xl shadow-lg shadow-amber-500/25 shrink-0">
                        <i class="fa-solid fa-bullseye"></i>
                    </div>
                    <div>
                        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-400">PRO DARTS TOUR • STUDIO DE CRÉATION • EMPLACEMENT #${slotNum}</div>
                        <h2 class="text-2xl sm:text-3xl font-extrabold text-white mt-0.5">Créez votre Joueur Professionnel</h2>
                    </div>
                </div>
                <div class="flex items-center gap-2.5">
                    <button onclick="openSaveManager()" class="game-btn-secondary px-4 py-2 rounded-xl text-amber-300 text-sm font-semibold">
                        Sauvegardes (${occupiedCount}/4)
                    </button>
                    <button onclick="closeCareerHub()" class="game-btn-secondary px-4 py-2 rounded-xl text-sm font-semibold">
                        ← Retour
                    </button>
                </div>
            </div>

            ${legacy ? `
                <div class="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div class="text-sm text-amber-200">
                        <strong>Ancienne sauvegarde détectée</strong> (${escapeHtml(legacy.playerName || 'Joueur')} • Niv.${legacy.level || 1}). Vous pouvez démarrer avec un bonus d'import.
                    </div>
                    <button onclick="submitCareerCreation(true)" class="career-btn-primary px-4 py-2 rounded-xl font-bold text-sm">
                        Créer + Importer Bonus
                    </button>
                </div>
            ` : ''}

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div class="lg:col-span-8 space-y-6">
                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                        <div class="flex items-center gap-2.5">
                            <span class="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-extrabold">01</span>
                            <h3 class="font-bold text-base text-white">Identité & Style</h3>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label class="text-xs text-slate-400 font-semibold block mb-1.5">Prénom</label>
                                <input id="creator-firstname" type="text" maxlength="16" value="${escapeHtml(creatorFormState.firstName)}"
                                    oninput="setCreatorField('firstName', this.value)"
                                    class="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold focus:outline-none transition-all">
                            </div>
                            <div>
                                <label class="text-xs text-slate-400 font-semibold block mb-1.5">Nom</label>
                                <input id="creator-lastname" type="text" maxlength="16" value="${escapeHtml(creatorFormState.lastName)}"
                                    oninput="setCreatorField('lastName', this.value)"
                                    class="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold focus:outline-none transition-all">
                            </div>
                            <div>
                                <label class="text-xs text-slate-400 font-semibold block mb-1.5">Surnom de Scène</label>
                                <div class="flex gap-2">
                                    <input id="creator-nickname" type="text" maxlength="20" value="${escapeHtml(creatorFormState.nickname)}"
                                        oninput="setCreatorField('nickname', this.value)"
                                        class="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-3.5 py-2.5 text-sm text-amber-300 font-bold focus:outline-none transition-all">
                                    <button type="button" onclick="randomizeCreatorNickname()" class="px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs transition-colors" title="Surnom aléatoire">
                                        <i class="fa-solid fa-shuffle"></i>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-1">
                            <div>
                                <label class="text-xs text-slate-400 font-semibold block mb-1.5">Âge de départ</label>
                                <input id="creator-age" type="number" min="16" max="30" value="${creatorFormState.age}"
                                    oninput="setCreatorField('age', this.value)"
                                    class="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white font-bold focus:outline-none">
                            </div>
                            <div>
                                <label class="text-xs text-slate-400 font-semibold block mb-1.5">Main Lanceuse</label>
                                <div class="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                                    <button type="button" onclick="setCreatorField('hand', 'Droite')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${creatorFormState.hand === 'Droite' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}">Droite</button>
                                    <button type="button" onclick="setCreatorField('hand', 'Gauche')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${creatorFormState.hand === 'Gauche' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}">Gauche</button>
                                </div>
                            </div>
                            <div class="sm:col-span-2 flex flex-wrap items-center gap-4">
                                <div>
                                    <label class="text-xs text-slate-400 font-semibold block mb-1.5">Emblème</label>
                                    <div class="flex flex-wrap gap-1.5">${avatarsHTML}</div>
                                </div>
                                <div>
                                    <label class="text-xs text-slate-400 font-semibold block mb-1.5">Couleur</label>
                                    <div class="flex gap-2">${accentsHTML}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5">
                                <span class="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-extrabold">02</span>
                                <h3 class="font-bold text-base text-white">Nationalité</h3>
                            </div>
                            <span class="text-xs text-slate-400">Définit votre pays en World Cup et vos bonus à domicile</span>
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                            ${countriesHTML}
                        </div>
                    </div>

                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                        <div class="flex items-center gap-2.5">
                            <span class="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-extrabold">03</span>
                            <h3 class="font-bold text-base text-white">Archétype de Lanceur</h3>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            ${archetypesHTML}
                        </div>
                    </div>

                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                        <div class="flex items-center gap-2.5">
                            <span class="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-extrabold">04</span>
                            <h3 class="font-bold text-base text-white">Origines &amp; Vécu</h3>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            ${originsHTML}
                        </div>
                    </div>

                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                        <div class="flex items-center gap-2.5">
                            <span class="px-2.5 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-extrabold">05</span>
                            <h3 class="font-bold text-base text-white">Entourage / Agent</h3>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            ${agentsHTML}
                        </div>
                    </div>
                </div>

                <div class="lg:col-span-4 lg:sticky lg:top-6">
                    <div class="pro-card-bronze rounded-3xl p-6 border border-amber-400/40 shadow-2xl space-y-5">
                        <div class="flex items-start justify-between">
                            <div>
                                <div class="text-xs font-bold uppercase tracking-wider text-amber-300">★☆☆☆☆ DÉPART 1 ÉTOILE • #${CAREER_RANKING_SIZE} MONDIAL</div>
                                <div id="creator-preview-ovr" class="font-display font-extrabold text-6xl text-white leading-none mt-1.5">37</div>
                                <div class="text-xs text-slate-300 font-medium mt-1">Amateur de Pub • 80 € • 1 pt</div>
                            </div>
                            <div class="flex flex-col items-end gap-2">
                                <span id="creator-preview-flag" class="text-4xl leading-none drop-shadow">🇫🇷</span>
                                <div id="creator-preview-avatar" class="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white text-2xl shadow-lg">
                                    <i class="fa-solid fa-crosshairs"></i>
                                </div>
                            </div>
                        </div>

                        <div class="pt-1 border-t border-white/10">
                            <div id="creator-preview-name" class="font-bold text-xl text-white">Alex Mercier</div>
                            <div id="creator-preview-nick" class="text-sm font-bold text-amber-300">"The Sniper"</div>
                            <div id="creator-preview-country" class="text-xs text-slate-300 mt-1">France • Europe de l'Ouest • Main Droite</div>
                        </div>

                        <div id="creator-preview-arch" class="px-3.5 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-sm font-bold text-white"></div>
                        <div id="creator-preview-talent" class="text-xs text-emerald-300 bg-emerald-950/55 border border-emerald-500/30 rounded-xl p-3 leading-relaxed"></div>

                        <div id="creator-preview-attrs" class="space-y-2.5 pt-1"></div>

                        <button onclick="submitCareerCreation(false)"
                            class="career-btn-primary w-full py-3.5 rounded-2xl font-extrabold text-sm tracking-wide">
                            Lancer ma Carrière Pro →
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/* ==========================================================================
   2. HUB CARRIÈRE PRO — SIDEBAR ÉPURÉE + ZONE PRINCIPALE SPACIEUSE
   ========================================================================== */
function getProCardClass(ovr, hasLegend) {
    if (hasLegend || ovr >= 86) return 'pro-card-legend';
    if (ovr >= 75) return 'pro-card-gold';
    if (ovr >= 63) return 'pro-card-silver';
    return 'pro-card-bronze';
}

function getTournamentTierMeta(tier) {
    const map = {
        local:     { label: 'CIRCUIT PUB',      pillClass: 'bg-slate-800/90 text-slate-300 border-slate-700',        accentBorder: 'border-l-slate-500' },
        challenge: { label: 'CHALLENGE TOUR',   pillClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', accentBorder: 'border-l-emerald-400' },
        pro:       { label: 'PRO TOUR',         pillClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',          accentBorder: 'border-l-cyan-400' },
        major:     { label: 'TOURNOI MAJEUR',   pillClass: 'bg-amber-500/20 text-amber-300 border-amber-400/50',       accentBorder: 'border-l-amber-400' },
        worlds:    { label: 'MONDIAUX',         pillClass: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/60',    accentBorder: 'border-l-yellow-400' }
    };
    return map[tier] || map.local;
}

function renderCareerDashboardShellHTML() {
    const p = career.data.player;
    const s = career.data.season;
    const rankInfo = career.getRankInfo();
    const ovr = career.getOVR();
    const country = career.getCountry();
    const rep = career.getReputation();
    const starInfo = career.getStarRatingInfo();
    const accent = career.getAccent();
    const occupiedCount = career.getAllSaveSlotsSummary().filter(x => !x.isEmpty).length;
    const seasonPct = Math.min(100, Math.max(4, Math.round(((s.week || 1) / (s.maxWeeks || 24)) * 100)));
    const rankDiffBadge = rankInfo.diff > 0
        ? `<span class="text-emerald-300 font-bold ml-1">▲${rankInfo.diff}</span>`
        : rankInfo.diff < 0
            ? `<span class="text-red-300 font-bold ml-1">▼${Math.abs(rankInfo.diff)}</span>`
            : '';

    const unclaimedGoalsCount = (career.data.seasonGoals || []).filter(g => g.completed && !g.claimed).length;

    const dashBadge = career.data.pendingSeasonSummary
        ? 'Bilan'
        : career.data.pendingEvent
            ? ((career.data.pendingEvent.category === 'flash_offer' || career.data.pendingEvent.trigger === 'flash_offer') ? 'Offre' : 'Dilemme')
            : (career.data.pendingInvitation && !career.data.activeTournament)
                ? 'Showmatch'
                : unclaimedGoalsCount > 0
                    ? 'Objectif'
                    : '';

    const navItems = [
        { id: 'dashboard', label: 'Accueil',     icon: 'fa-house',        badge: dashBadge },
        { id: 'calendar',  label: 'Calendrier',  icon: 'fa-trophy',       badge: career.data.activeTournament ? 'En cours' : '' },
        { id: 'rankings',  label: 'Classement',  icon: 'fa-ranking-star', badge: `#${rankInfo.rank}` },
        { id: 'profile',   label: 'Mon Joueur',  icon: 'fa-user',         badge: p.skillPoints > 0 ? `+${p.skillPoints}` : '' },
        { id: 'shop',      label: 'Boutique',    icon: 'fa-bag-shopping', badge: '' }
    ];

    const navHTML = navItems.map(item => {
        const active = career.activeTab === item.id;
        return `
            <button onclick="switchCareerTab('${item.id}')"
                class="w-full px-3 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-between gap-2 ${
                    active
                        ? 'career-nav-active font-bold'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }">
                <span class="flex items-center gap-2.5 min-w-0">
                    <span class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-900/90 text-slate-400 border border-slate-800'}">
                        <i class="fa-solid ${item.icon} text-xs"></i>
                    </span>
                    <span class="truncate">${item.label}</span>
                </span>
                ${item.badge ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'}">${item.badge}</span>` : ''}
            </button>
        `;
    }).join('');

    let bodyHTML = '';
    if (career.activeTab === 'dashboard') bodyHTML = renderTabDashboardHTML();
    else if (career.activeTab === 'calendar') bodyHTML = renderTabCalendarHTML();
    else if (career.activeTab === 'rankings') bodyHTML = renderTabRankingsHTML();
    else if (career.activeTab === 'profile') bodyHTML = renderTabProfileHTML();
    else if (career.activeTab === 'shop') bodyHTML = renderTabShopHTML();
    else bodyHTML = renderTabDashboardHTML();

    return `
        <div class="min-h-screen flex flex-col lg:flex-row">
            <!-- SIDEBAR LATÉRALE -->
            <aside class="career-sidebar lg:w-68 xl:w-72 shrink-0 border-b lg:border-b-0 lg:border-r lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div class="space-y-4">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-8 h-8 rounded-lg bg-gradient-to-b from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 text-sm shadow-sm shrink-0">
                                <i class="fa-solid fa-bullseye"></i>
                            </div>
                            <div class="min-w-0 leading-tight">
                                <div class="font-display font-extrabold text-base tracking-wide text-white truncate">DARTS <span class="text-amber-400">TOUR</span></div>
                                <div class="text-[11px] text-slate-400">Saison ${s.year} · Sem. ${s.week}/${s.maxWeeks}</div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button onclick="openSaveManager()" class="game-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold" title="Sauvegardes">
                                <i class="fa-regular fa-floppy-disk text-amber-400"></i>
                                <span>${occupiedCount}/4</span>
                            </button>
                            <button onclick="closeCareerHub()" class="lg:hidden game-btn-secondary px-2.5 py-1 rounded-lg text-xs font-semibold">
                                ${state.careerMatch ? 'Match' : 'Quitter'}
                            </button>
                        </div>
                    </div>

                    <div class="h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/80" title="Saison : ${seasonPct}%">
                        <div class="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all" style="width:${seasonPct}%"></div>
                    </div>

                    <!-- Résumé Mobile -->
                    <div class="lg:hidden grid grid-cols-4 gap-1.5 text-center bg-slate-950/75 border border-slate-800 rounded-xl p-2 text-[11px]">
                        <div><div class="text-slate-500 text-[10px]">Rang</div><div class="font-bold text-amber-300">#${rankInfo.rank} · ${ovr}</div></div>
                        <div><div class="text-slate-500 text-[10px]">Solde</div><div class="font-bold text-emerald-300">${(p.cash || 0).toLocaleString('fr-FR')} €</div></div>
                        <div><div class="text-slate-500 text-[10px]">Énergie</div><div class="font-bold ${p.energy < 30 ? 'text-red-300' : 'text-amber-300'}">${p.energy}%</div></div>
                        <div><div class="text-slate-500 text-[10px]">Moral</div><div class="font-bold text-emerald-300">${p.morale}%</div></div>
                    </div>

                    <!-- Carte Joueur (Desktop) -->
                    <div class="hidden lg:block ${getProCardClass(ovr, p.hasLegendTrophy)} rounded-2xl p-3.5 border border-white/15 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5">
                                <div class="w-9 h-9 rounded-xl bg-gradient-to-br ${accent.gradient} flex items-center justify-center text-white text-sm shadow border border-white/20">
                                    <i class="fa-solid ${p.avatar || 'fa-crosshairs'}"></i>
                                </div>
                                <span class="text-2xl leading-none">${country.flag}</span>
                            </div>
                            <div class="text-right">
                                <div class="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Note</div>
                                <div class="font-display font-extrabold text-3xl text-white leading-none">${ovr}</div>
                            </div>
                        </div>
                        <div>
                            <div class="font-bold text-sm text-white truncate">${escapeHtml(career.getDisplayName())}</div>
                            <div class="text-xs font-bold text-amber-300 mt-0.5">${starInfo.starsString} · ${escapeHtml(starInfo.currentTier.title)}</div>
                            <div class="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-white/10 text-[11px] text-slate-300">
                                <span>#${rankInfo.rank} Mondial${rankDiffBadge}</span>
                                <span class="${career.getAgePhase().color} font-semibold">${p.age || 17} ans</span>
                            </div>
                        </div>
                    </div>

                    <!-- Navigation -->
                    <nav class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
                        ${navHTML}
                    </nav>
                </div>

                <!-- Ressources & 4 Jauges Humaines -->
                <div class="hidden lg:block space-y-3 pt-3.5 border-t border-slate-800/80">
                    <div class="grid grid-cols-2 gap-2 text-center">
                        <div class="career-card rounded-xl p-2">
                            <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Solde</div>
                            <div class="font-display font-bold text-lg text-emerald-300">${(p.cash || 0).toLocaleString('fr-FR')} €</div>
                        </div>
                        <div class="career-card rounded-xl p-2">
                            <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Fans</div>
                            <div class="font-display font-bold text-lg text-sky-300">${(p.fans || 0).toLocaleString('fr-FR')}</div>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2 text-[11px]">
                        <div class="career-card rounded-xl p-2 space-y-1">
                            <div class="flex justify-between text-slate-300"><span>Forme</span><strong class="${p.energy < 30 ? 'text-red-400' : 'text-amber-300'}">${p.energy}%</strong></div>
                            <div class="h-1 bg-slate-950 rounded-full overflow-hidden"><div class="h-full ${p.energy < 30 ? 'bg-red-500' : 'bg-amber-400'} rounded-full" style="width:${p.energy}%"></div></div>
                        </div>
                        <div class="career-card rounded-xl p-2 space-y-1">
                            <div class="flex justify-between text-slate-300"><span>Confiance</span><strong class="text-emerald-300">${p.morale}%</strong></div>
                            <div class="h-1 bg-slate-950 rounded-full overflow-hidden"><div class="h-full bg-emerald-400 rounded-full" style="width:${p.morale}%"></div></div>
                        </div>
                        <div class="career-card rounded-xl p-2 space-y-1">
                            <div class="flex justify-between text-slate-300"><span>Santé</span><strong class="${(p.injuryWeeks || 0) > 0 || (p.health ?? 100) < 50 ? 'text-red-400' : 'text-sky-300'}">${p.health ?? 100}%</strong></div>
                            <div class="h-1 bg-slate-950 rounded-full overflow-hidden"><div class="h-full ${(p.injuryWeeks || 0) > 0 || (p.health ?? 100) < 50 ? 'bg-red-500' : 'bg-sky-400'} rounded-full" style="width:${p.health ?? 100}%"></div></div>
                        </div>
                        <div class="career-card rounded-xl p-2 space-y-1">
                            <div class="flex justify-between text-slate-300"><span>Hype</span><strong class="text-amber-200">${p.hype ?? 15}</strong></div>
                            <div class="h-1 bg-slate-950 rounded-full overflow-hidden"><div class="h-full bg-amber-300 rounded-full" style="width:${p.hype ?? 15}%"></div></div>
                        </div>
                    </div>

                    <button onclick="closeCareerHub()" class="game-btn-secondary w-full py-2.5 rounded-xl text-xs font-bold">
                        ${state.careerMatch ? 'Reprendre le match' : '← Partie libre'}
                    </button>
                </div>
            </aside>

            <!-- CONTENU PRINCIPAL -->
            <main class="flex-1 p-4 sm:p-7 max-w-6xl w-full mx-auto">
                ${bodyHTML}
            </main>
        </div>
    `;
}

/* ==========================================================================
   ONGLET 1 : ACCUEIL (MISE EN PAGE 2 COLONNES CLAIRE & NATURELLE)
   ========================================================================== */
function renderTabDashboardHTML() {
    const p = career.data.player;
    const s = career.data.season;
    const ovr = career.getOVR();
    const rankInfo = career.getRankInfo();
    const country = career.getCountry();
    const form = career.getFormStatus();
    const starInfo = career.getStarRatingInfo();
    const weekInfo = career.getWeekSchedule(s.week);
    const at = career.data.activeTournament;
    const goals = career.data.seasonGoals || [];
    const unclaimedGoal = goals.find(g => g.completed && !g.claimed);
    const socialPosts = Array.isArray(career.data.socialFeed) ? career.data.socialFeed : [];
    const newsItems = Array.isArray(career.data.newsFeed) ? career.data.newsFeed : [];

    const recentForm = Array.isArray(career.data.recentMatches) ? career.data.recentMatches : [];
    const formBadgesHTML = recentForm.length > 0 ? `
        <div class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl career-card text-xs" title="5 derniers matchs">
            <span class="text-[11px] text-slate-400 font-medium mr-1">Série</span>
            ${recentForm.map(rm => `
                <span class="w-5 h-5 rounded flex items-center justify-center text-[10px] font-extrabold ${rm.won ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35' : 'bg-red-500/20 text-red-300 border border-red-500/35'}" title="${escapeHtml(rm.tournamentName || '')} vs ${escapeHtml(rm.opponentName || rm.oppName || '')} (${rm.score || rm.scoreText || ''})">${rm.won ? 'V' : 'D'}</span>
            `).join('')}
        </div>
    ` : '';

    const headerBanner = `
        <div class="flex flex-wrap items-end justify-between gap-3 pb-1">
            <div>
                <div class="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Saison ${s.year} · Semaine ${s.week}/${s.maxWeeks} · <span class="text-slate-400">${escapeHtml(weekInfo.phase)}</span>
                </div>
                <h1 class="text-2xl sm:text-3xl font-extrabold text-white mt-1">${escapeHtml(weekInfo.title)}</h1>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                ${formBadgesHTML}
                <span class="px-3 py-1.5 rounded-xl career-card text-xs font-semibold ${form.color}">
                    Forme : ${form.label}
                </span>
                ${p.skillPoints > 0 ? `
                    <button onclick="switchCareerTab('profile')" class="career-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-extrabold">
                        +${p.skillPoints} pt(s) d'attribut
                    </button>
                ` : ''}
            </div>
        </div>
    `;

    let priorityAlert = '';
    if (career.data.pendingSeasonSummary) {
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-amber-400 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="font-bold text-sm text-amber-300">Saison ${s.year} terminée</div>
                    <p class="text-xs text-slate-300 mt-0.5">Consultez votre classement final et encaissez votre prime annuelle.</p>
                </div>
                <button onclick="openSeasonSummaryModal()" class="career-btn-primary px-4 py-2 rounded-xl font-extrabold text-xs">Voir le bilan →</button>
            </div>
        `;
    } else if (career.data.pendingEvent) {
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-amber-400 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="text-[11px] font-bold uppercase tracking-wider text-amber-400">${escapeHtml(career.data.pendingEvent.speaker || 'Événement')}</div>
                    <div class="font-bold text-sm text-white mt-0.5">${escapeHtml(career.data.pendingEvent.title)}</div>
                </div>
                <button onclick="openCareerEventModal()" class="career-btn-primary px-4 py-2 rounded-xl font-extrabold text-xs">Répondre →</button>
            </div>
        `;
    } else if (career.data.pendingInvitation && !at) {
        const inv = career.data.pendingInvitation;
        const opp = inv.opponent || {};
        const oppC = career.getCountry(opp.countryCode);
        const oppRank = career.getPlayerRankById(opp.id);
        const canAcceptInv = p.energy >= (inv.energyCost || 12);
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-emerald-400 flex flex-wrap items-center justify-between gap-4">
                <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2 text-[11px]">
                        <span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold uppercase">Invitation Showmatch</span>
                        <span class="text-slate-400 font-medium">${inv.startingScore} ${inv.doubleOut ? 'Double Out' : 'Simple'} · Sans risque ELO</span>
                    </div>
                    <div class="font-bold text-sm sm:text-base text-white">${escapeHtml(inv.title)} contre ${oppC.flag} ${escapeHtml(opp.name || 'Adversaire')} <span class="text-xs text-slate-400 font-normal">(#${oppRank})</span></div>
                    <div class="text-xs text-slate-400">Prime : <strong class="text-emerald-300">+${inv.cashWin} €</strong> · <strong class="text-sky-300">+${inv.fansWin} fans</strong> · Coût : -${inv.energyCost}% énergie</div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button onclick="career.declineInvitation()" class="game-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold">Ignorer</button>
                    <button onclick="career.acceptInvitation()" ${canAcceptInv ? '' : 'disabled'} class="px-4 py-2 rounded-xl font-extrabold text-xs ${canAcceptInv ? 'game-btn-emerald' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">Accepter</button>
                </div>
            </div>
        `;
    } else if (unclaimedGoal) {
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-emerald-400 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Objectif atteint</div>
                    <div class="font-bold text-sm text-white mt-0.5">${escapeHtml(unclaimedGoal.label)}</div>
                </div>
                <button onclick="career.claimSeasonGoal('${unclaimedGoal.id}')" class="game-btn-emerald px-4 py-2 rounded-xl font-extrabold text-xs">
                    Encaisser +${unclaimedGoal.rewardCash} €
                </button>
            </div>
        `;
    } else if (!at && ((p.injuryWeeks || 0) > 0 || (p.health ?? 100) < 45)) {
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-red-400 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="font-bold text-sm text-red-300">${(p.injuryWeeks || 0) > 0 ? `Gêne physique (${p.injuryWeeks} sem. restante(s))` : `Santé basse (${p.health ?? 100}%)`}</div>
                    <p class="text-xs text-slate-400 mt-0.5">Votre bras tremble davantage en match. Un repos rapide vous remettra d'aplomb.</p>
                </div>
                <button onclick="career.doRestWeek()" class="game-btn-emerald px-4 py-2 rounded-xl text-xs font-extrabold">Repos &amp; Soins</button>
            </div>
        `;
    } else if (!at && p.energy < 25) {
        priorityAlert = `
            <div class="career-surface rounded-2xl p-4 border-l-4 border-l-amber-400 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="font-bold text-sm text-amber-300">Énergie basse (${p.energy}%)</div>
                    <p class="text-xs text-slate-400 mt-0.5">Un repos hebdomadaire restaurera votre précision.</p>
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="career.doRestWeek()" class="game-btn-emerald px-3.5 py-2 rounded-xl text-xs font-bold">Se reposer (+38%)</button>
                    <button onclick="switchCareerTab('shop'); setCareerSubTab('shop', 'recovery')" class="game-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold">Boutique</button>
                </div>
            </div>
        `;
    }

    let mainActionBlock = '';
    if (at) {
        const curMatch = career.getCurrentPlayerMatch();
        if (at.finished) {
            const sum = at.lastMatchSummary || {};
            const mVal = sum.meritGained || 0;
            const mText = `${mVal > 0 ? '+' : ''}${mVal} pts`;
            const mColor = mVal > 0 ? 'text-amber-300' : mVal < 0 ? 'text-red-400' : 'text-slate-400';
            const fVal = sum.fansGained || 0;
            const fText = `${fVal > 0 ? '+' : ''}${fVal}`;
            const fColor = fVal > 0 ? 'text-sky-300' : fVal < 0 ? 'text-red-400' : 'text-slate-400';

            mainActionBlock = `
                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Résultat du tournoi</div>
                            <h2 class="text-xl sm:text-2xl font-extrabold text-white mt-0.5">${escapeHtml(at.name)}</h2>
                        </div>
                        <span class="px-3.5 py-1 rounded-xl text-xs font-extrabold ${at.championId === 'player' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 border border-slate-700'}">
                            ${at.championId === 'player' ? 'Vainqueur' : 'Éliminé'}
                        </span>
                    </div>
                    <div class="grid grid-cols-3 gap-3 bg-slate-950/75 rounded-2xl p-4 text-center border border-slate-800/80">
                        <div><div class="text-xs text-slate-400">Gains</div><div class="font-display font-bold text-2xl text-emerald-300 mt-0.5">+${sum.prizeGained || 0} €</div></div>
                        <div><div class="text-xs text-slate-400">Points Merit</div><div class="font-display font-bold text-2xl ${mColor} mt-0.5">${mText}</div></div>
                        <div><div class="text-xs text-slate-400">Fans</div><div class="font-display font-bold text-2xl ${fColor} mt-0.5">${fText}</div></div>
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <button onclick="career.finishTournamentAndAdvanceWeek()" class="game-btn-emerald flex-1 py-3 px-5 rounded-xl font-extrabold text-sm">
                            Semaine suivante →
                        </button>
                        <button onclick="switchCareerTab('calendar')" class="game-btn-secondary px-5 py-3 rounded-xl font-semibold text-sm">
                            Tableau
                        </button>
                    </div>
                </div>
            `;
        } else if (curMatch && curMatch.p1 && curMatch.p2) {
            const opp = curMatch.p1.isPlayer ? curMatch.p2 : curMatch.p1;
            const playerPart = curMatch.p1.isPlayer ? curMatch.p1 : curMatch.p2;
            const oppCountry = career.getCountry(opp.countryCode);
            const tournament = career.getTournamentById(at.tournamentId) || { startingScore: 501, doubleOut: true, legsByRound: [1] };
            const legsNeeded = (tournament.legsByRound && tournament.legsByRound[at.currentRoundIndex]) || 1;
            const roundName = (at.roundNames && at.roundNames[at.currentRoundIndex]) || 'Match';
            const rivals = Array.isArray(p.rivals) ? p.rivals : [];
            const h2hMap = p.h2h || {};
            const isRival = rivals.includes(opp.id);
            const h2h = h2hMap[opp.id] || { wins: 0, losses: 0 };
            const oppRank = career.getPlayerRankById(opp.id);
            const challenge = career.getCurrentMatchChallenge();
            const rivalQuote = isRival ? career.getRivalQuote(opp.id) : '';
            const stakes = career.getMatchStakes(tournament, at.currentRoundIndex, roundName, opp);
            const tactics = typeof CAREER_MATCH_TACTICS !== 'undefined' ? CAREER_MATCH_TACTICS : [];
            const activeTactic = career.selectedMatchTactic || 'balanced';
            const tierMeta = getTournamentTierMeta(at.tier);
            const pSeedBadge = (playerPart && playerPart.seed && playerPart.seed <= 4) ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">TS${playerPart.seed}</span> ` : '';
            const oppSeedBadge = (opp && opp.seed && opp.seed <= 4) ? `<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">TS${opp.seed}</span> ` : '';

            mainActionBlock = `
                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="flex flex-wrap items-center gap-2">
                                <span class="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${tierMeta.pillClass}">${tierMeta.label}</span>
                                <span class="text-xs font-bold text-amber-400">${escapeHtml(at.name)} · ${roundName}</span>
                            </div>
                            <div class="text-xs text-slate-400 mt-1">${tournament.startingScore} ${tournament.doubleOut ? 'Double Out' : 'Simple'} · Premier à ${legsNeeded} manche(s)</div>
                        </div>
                        ${isRival ? `<span class="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/35 text-red-300 font-bold text-xs">Rival (+40% fans)</span>` : ''}
                    </div>

                    ${stakes ? `
                        <div class="rounded-xl px-3.5 py-2 border ${stakes.colorClass} flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span class="font-bold">${stakes.tag}</span>
                            <span class="opacity-90">${escapeHtml(stakes.desc)}</span>
                        </div>
                    ` : ''}

                    <div class="career-versus-stage rounded-2xl p-5 grid grid-cols-3 items-center gap-3 text-center">
                        <div class="space-y-1">
                            <div class="text-3xl leading-none">${country.flag}</div>
                            <div class="font-bold text-sm sm:text-base text-white truncate">${pSeedBadge}${escapeHtml(career.getShortDisplayName())}</div>
                            <div class="text-xs text-amber-300 font-semibold">#${rankInfo.rank} · OVR ${ovr}</div>
                        </div>
                        <div class="flex flex-col items-center justify-center gap-1.5">
                            <span class="font-display font-extrabold text-2xl text-slate-400">VS</span>
                            <span class="px-2 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-slate-400 font-semibold">
                                ${h2h.wins}V - ${h2h.losses}D
                            </span>
                        </div>
                        <div class="space-y-1">
                            <div class="text-3xl leading-none">${oppCountry.flag}</div>
                            <div class="font-bold text-sm sm:text-base text-white truncate">${oppSeedBadge}${escapeHtml(opp.name)}</div>
                            <div class="text-xs text-sky-300 font-semibold">#${oppRank} · OVR ${opp.ovr}</div>
                        </div>
                    </div>

                    ${tactics.length > 0 ? `
                        <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/65 border border-slate-800/90 px-3 py-2">
                            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Approche</span>
                            <div class="flex flex-wrap gap-1.5">
                                ${tactics.map(tac => {
                                    const selected = activeTactic === tac.id;
                                    return `
                                        <button type="button" onclick="career.setMatchTactic('${tac.id}')" title="${escapeHtml(tac.shortDesc)}"
                                            class="px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                                selected ? 'bg-amber-500 text-slate-950 shadow-sm' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                                            }">${escapeHtml(tac.label)}</button>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}

                    ${rivalQuote ? `
                        <div class="rounded-xl px-3.5 py-2.5 bg-slate-950/70 border-l-2 border-l-red-400 text-xs text-slate-300 italic">
                            « ${escapeHtml(rivalQuote)} » — <span class="not-italic font-semibold text-red-300">${escapeHtml(opp.name)}</span>
                        </div>
                    ` : ''}

                    ${challenge ? `
                        <div class="rounded-xl px-3.5 py-2 bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span class="text-slate-300">Défi : <strong class="text-white">${escapeHtml(challenge.label)}</strong></span>
                            <span class="text-emerald-300 font-bold">+${challenge.cash} € · +${challenge.xp} XP</span>
                        </div>
                    ` : ''}

                    <div class="flex flex-wrap gap-2.5 pt-1">
                        <button onclick="career.playCurrentTournamentMatch()" class="career-btn-primary flex-1 min-w-[140px] py-3 px-4 rounded-xl font-extrabold text-sm">
                            Jouer le match
                        </button>
                        <button onclick="career.playKeyMomentMatch()" class="game-btn-emerald px-4 py-3 rounded-xl font-extrabold text-sm" title="Simuler jusqu'à la manche décisive (Money-Time)">
                            Moment Clé
                        </button>
                        <button onclick="career.simulateCurrentTournamentMatch()" class="game-btn-secondary px-4 py-3 rounded-xl font-semibold text-sm">
                            Simuler
                        </button>
                        <button onclick="switchCareerTab('calendar')" class="game-btn-secondary px-3.5 py-3 rounded-xl font-semibold text-sm text-amber-300">
                            Tableau
                        </button>
                    </div>
                </div>
            `;
        }
    } else {
        const eventsHTML = weekInfo.events.map(tid => {
            const t = career.getTournamentById(tid);
            if (!t) return '';
            const elig = career.getTournamentEligibility(t);
            const loc = career.getTournamentLocationBonus(t);
            const eCost = career.getAdjustedTournamentEnergyCost(t);
            const tCountry = career.getCountry(t.countryCode);
            const tierMeta = getTournamentTierMeta(t.tier);
            const effFee = typeof career.getEffectiveTournamentEntryFee === 'function' ? career.getEffectiveTournamentEntryFee(t) : t.entryFee;
            const is301 = t.startingScore === 301;
            const maxPrize = t.prizeByRound[t.prizeByRound.length - 1];
            const maxMerit = t.meritByRound[t.meritByRound.length - 1];
            const feeLabel = effFee > 0
                ? (effFee < t.entryFee ? `<span class="line-through text-slate-500">${t.entryFee}€</span> <strong class="text-emerald-300">${effFee} €</strong>` : `${effFee} €`)
                : 'Gratuit';

            return `
                <div class="career-card rounded-2xl p-4 border-l-4 ${tierMeta.accentBorder} space-y-3 ${elig.canEnter ? 'career-card-hover' : 'opacity-65'}">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1">
                                <span class="px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${tierMeta.pillClass}">${tierMeta.label}</span>
                                ${is301 ? `<span class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[10px] font-extrabold text-sky-200">301</span>` : `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-400">501</span>`}
                                <span class="text-xs text-slate-400">${tCountry.flag} ${t.city}${loc.isHomeCountry ? ' · Domicile' : ''}</span>
                            </div>
                            <h3 class="font-bold text-base text-white leading-snug">${escapeHtml(t.name)}</h3>
                        </div>
                        <div class="text-right shrink-0">
                            <div class="font-display font-extrabold text-xl text-emerald-300 leading-none">${maxPrize.toLocaleString('fr-FR')} €</div>
                            <div class="text-[11px] font-semibold text-amber-300 mt-0.5">+${maxMerit.toLocaleString('fr-FR')} pts</div>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/75 text-xs">
                        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
                            <span>${t.drawSize} joueurs · ${t.doubleOut ? 'Double Out' : 'Simple'}</span>
                            <span>Entrée : <span class="text-slate-200 font-medium">${feeLabel}</span></span>
                            <span class="text-amber-300/90">-${eCost}% énergie</span>
                        </div>
                        ${elig.canEnter
                            ? `<button onclick="career.enterTournament('${t.id}')" class="career-btn-primary px-4 py-2 rounded-xl font-extrabold text-xs">Jouer</button>`
                            : `<span class="text-[11px] text-red-300/90 font-semibold bg-red-950/35 border border-red-500/25 px-2.5 py-1 rounded-lg">${escapeHtml(elig.lockReason)}</span>`
                        }
                    </div>
                </div>
            `;
        }).join('');

        const trainingsHTML = career.showTrainingPanel ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                ${CAREER_TRAINING_PROGRAMS.map(prog => {
                    const canDo = p.cash >= prog.cost && p.energy >= prog.energyCost;
                    const hasDrill = !!prog.playableDrill;
                    return `
                        <div class="career-card rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${canDo ? 'career-card-hover' : 'opacity-65'}">
                            <div>
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-bold text-sm text-white">${escapeHtml(prog.name)}</span>
                                    <span class="text-xs font-bold text-sky-300 shrink-0">+${prog.xpGain} XP</span>
                                </div>
                                <p class="text-xs text-slate-400 mt-1 leading-snug">${escapeHtml(prog.desc)}</p>
                            </div>
                            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70 text-xs">
                                <span class="text-slate-400">${prog.cost > 0 ? prog.cost + ' €' : 'Gratuit'} · -${prog.energyCost}% énergie</span>
                                <div class="flex items-center gap-1.5">
                                    ${hasDrill ? `
                                        <button onclick="career.startPlayableTrainingDrill('${prog.id}')" ${canDo ? '' : 'disabled'}
                                            class="px-3 py-1.5 rounded-lg text-xs font-bold ${canDo ? 'career-btn-primary' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                                            Jouer
                                        </button>
                                    ` : ''}
                                    <button onclick="career.doTraining('${prog.id}')" ${canDo ? '' : 'disabled'}
                                        class="px-2.5 py-1.5 rounded-lg text-xs font-semibold ${canDo ? 'game-btn-secondary' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                                        ${hasDrill ? 'Simuler' : 'Lancer'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        ` : '';

        mainActionBlock = `
            <div class="space-y-4">
                <div class="career-surface rounded-3xl p-5 space-y-3.5">
                    <div class="flex items-center justify-between">
                        <h2 class="text-base font-extrabold text-white">Tournois de la semaine</h2>
                        <button onclick="switchCareerTab('calendar')" class="text-xs text-amber-400 hover:text-amber-300 font-semibold">Calendrier →</button>
                    </div>
                    <div class="space-y-3">${eventsHTML}</div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button onclick="toggleTrainingPanel()" class="career-surface career-card-hover rounded-2xl p-4 text-left flex items-center justify-between gap-3">
                        <div>
                            <div class="font-bold text-sm text-white">Entraînement</div>
                            <div class="text-xs text-slate-400 mt-0.5">+1 attribut &amp; XP</div>
                        </div>
                        <span class="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-amber-300">${career.showTrainingPanel ? 'Fermer' : 'Choisir'}</span>
                    </button>
                    <button onclick="career.doRestWeek()" class="career-surface career-card-hover rounded-2xl p-4 text-left flex items-center justify-between gap-3">
                        <div>
                            <div class="font-bold text-sm text-white">Semaine de repos</div>
                            <div class="text-xs text-slate-400 mt-0.5">+38% énergie · +14% moral</div>
                        </div>
                        <span class="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300">Repos</span>
                    </button>
                </div>

                ${career.showTrainingPanel ? `<div class="career-surface rounded-3xl p-4 sm:p-5">${trainingsHTML}</div>` : ''}
            </div>
        `;
    }

    // Colonne droite : Progression Étoiles + Objectifs Saison + Sponsors & Fil d'infos
    const starStepperHTML = [1, 2, 3, 4, 5].map(stNum => {
        const done = stNum < starInfo.stars;
        const cur = stNum === starInfo.stars;
        return `
            <span class="flex-1 text-center py-1 rounded-lg text-xs font-extrabold border ${
                cur ? 'bg-amber-400 text-slate-950 border-amber-300' :
                done ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' :
                'bg-slate-950/70 text-slate-500 border-slate-800'
            }">${stNum}★</span>
        `;
    }).join('');

    const starRoadBox = `
        <div id="dashboard-star-road" class="career-surface rounded-3xl p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
                <h3 class="font-bold text-sm text-white">Statut Carrière</h3>
                <span class="text-xs font-bold text-amber-300">${escapeHtml(starInfo.currentTier.title)}</span>
            </div>
            <div class="flex gap-1.5">${starStepperHTML}</div>
            ${starInfo.nextTier ? `
                <div class="space-y-1.5 pt-1">
                    <div class="text-[11px] text-slate-400 font-semibold">Cap vers ${starInfo.nextTier.stars}★ ${escapeHtml(starInfo.nextTier.title)} :</div>
                    <div class="space-y-1">
                        ${starInfo.checks.map(ch => `
                            <div class="flex items-center gap-2 text-xs ${ch.ok ? 'text-emerald-300' : 'text-slate-400'}">
                                <span class="font-bold">${ch.ok ? '✓' : '·'}</span>
                                <span>${escapeHtml(ch.label)}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : `<div class="text-xs text-amber-300 font-semibold">Palier maximum 5★ Légende atteint.</div>`}
        </div>
    `;

    const feedRows = socialPosts.length > 0
        ? socialPosts.slice(0, 3).map(sp => `
            <div class="text-xs py-1.5 border-b border-slate-800/50 last:border-0 space-y-0.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-sky-300">${escapeHtml(sp.handle || '@DartsTV')}</span>
                    ${sp.tag ? `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold text-amber-300">${escapeHtml(sp.tag)}</span>` : ''}
                </div>
                <p class="text-slate-300 leading-snug">${escapeHtml(sp.text)}</p>
            </div>
        `).join('')
        : newsItems.slice(0, 2).map(n => `
            <div class="text-xs py-1 border-b border-slate-800/40 last:border-0">
                <div class="font-medium text-slate-200 leading-snug">${escapeHtml(n.headline)}</div>
                <div class="text-[11px] text-slate-500 mt-0.5">S${n.year} · Sem. ${n.week}</div>
            </div>
        `).join('');

    const goalsAndNewsBox = (goals.length > 0 || feedRows) ? `
        <div id="dashboard-goals" class="career-surface rounded-3xl p-4 sm:p-5 space-y-4">
            ${goals.length > 0 ? `
                <div class="space-y-2.5">
                    <div class="flex items-center justify-between">
                        <h3 class="font-bold text-sm text-white">Objectifs Saison ${s.year}</h3>
                        <span class="text-xs text-slate-400 font-semibold">${goals.filter(g => g.completed).length}/${goals.length}</span>
                    </div>
                    <div class="divide-y divide-slate-800/70">
                        ${goals.map(g => {
                            let displayProgress = `${Math.min(g.target, g.current)}/${g.target}`;
                            let pct = g.completed ? 100 : Math.min(98, Math.max(4, Math.round(((g.current || 0) / Math.max(1, g.target)) * 100)));
                            if (g.type === 'rank') {
                                displayProgress = `#${g.current} / Top ${g.target}`;
                                pct = g.completed ? 100 : Math.min(95, Math.max(8, Math.round((g.target / Math.max(1, g.current)) * 100)));
                            } else if (g.type === 'totalTons') {
                                displayProgress = `${Math.min(10, g.current)}/10`;
                                pct = g.completed ? 100 : Math.min(98, Math.round((Math.min(10, g.current) / 10) * 100));
                            }
                            return `
                                <div class="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                                    <div class="flex items-start justify-between gap-2 text-xs">
                                        <span class="font-medium text-slate-200 leading-snug">${escapeHtml(g.label)}</span>
                                        <span class="font-bold ${g.completed ? 'text-emerald-300' : 'text-amber-300'} shrink-0">${displayProgress}</span>
                                    </div>
                                    <div class="h-1 bg-slate-950 rounded-full overflow-hidden">
                                        <div class="h-full ${g.completed ? 'bg-emerald-400' : 'bg-amber-400'} rounded-full" style="width:${pct}%"></div>
                                    </div>
                                    <div class="flex items-center justify-between text-[11px]">
                                        <span class="text-slate-500">+${g.rewardCash} € · +${g.rewardXp} XP</span>
                                        ${g.claimed
                                            ? `<span class="font-bold text-emerald-400">Reçu</span>`
                                            : g.completed
                                                ? `<button onclick="career.claimSeasonGoal('${g.id}')" class="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold">Encaisser</button>`
                                                : ''
                                        }
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : ''}

            ${feedRows ? `
                <div class="${goals.length > 0 ? 'pt-3 border-t border-slate-800/80' : ''} space-y-1.5">
                    <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Réseaux &amp; Presse</div>
                    <div>${feedRows}</div>
                </div>
            ` : ''}
        </div>
    ` : '';

    return `
        <div class="space-y-5 career-fade-in">
            ${headerBanner}
            ${priorityAlert}
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div class="lg:col-span-8">
                    ${mainActionBlock}
                </div>
                <div class="lg:col-span-4 space-y-5">
                    ${starRoadBox}
                    ${goalsAndNewsBox}
                </div>
            </div>
        </div>
    `;
}

/* ==========================================================================
   ONGLET 2 : TOURNOIS & CALENDRIER (BRACKET + 4 TRIMESTRES AÉRÉS)
   ========================================================================== */
function setCalendarFilter(filter) {
    if (typeof career === 'undefined') return;
    career.calendarFilter = filter || 'all';
    renderCareerHub();
}

function jumpToCurrentWeekQuarter() {
    if (typeof career === 'undefined') return;
    const week = (career.data.season && career.data.season.week) || 1;
    career.subTabs.calendarQuarter = Math.floor((week - 1) / 6);
    renderCareerHub();
}

function renderTabCalendarHTML() {
    const at = career.data.activeTournament;
    const s = career.data.season;
    const rank = career.getRankInfo().rank;
    const calFilter = career.calendarFilter || 'all';
    const currentQuarter = Math.floor(((s.week || 1) - 1) / 6);

    let bracketHTML = '';
    if (at) {
        const curMatch = career.getCurrentPlayerMatch();
        const colsHTML = at.roundNames.map((rName, rIdx) => {
            const matches = at.rounds[rIdx] || [];
            const expectedCount = at.drawSize / Math.pow(2, rIdx + 1);
            let cards = '';
            for (let i = 0; i < expectedCount; i++) {
                const m = matches[i];
                if (!m || !m.p1 || !m.p2) {
                    cards += `<div class="rounded-xl border border-dashed border-slate-800 bg-slate-950/45 p-3 text-xs text-slate-500 text-center">À déterminer</div>`;
                } else {
                    const p1c = career.getCountry(m.p1.countryCode);
                    const p2c = career.getCountry(m.p2.countryCode);
                    const p1Rank = career.getPlayerRankById(m.p1.id);
                    const p2Rank = career.getPlayerRankById(m.p2.id);
                    const p1Seed = (m.p1.seed && m.p1.seed <= 4) ? `<span class="px-1 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">TS${m.p1.seed}</span> ` : '';
                    const p2Seed = (m.p2.seed && m.p2.seed <= 4) ? `<span class="px-1 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">TS${m.p2.seed}</span> ` : '';
                    const involvesPlayer = m.p1.isPlayer || m.p2.isPlayer;
                    const p1Won = m.winnerId === m.p1.id;
                    const p2Won = m.winnerId === m.p2.id;

                    cards += `
                        <div class="rounded-xl border ${involvesPlayer ? 'border-amber-400/70 bg-amber-500/10 shadow-md shadow-amber-500/10' : 'border-slate-800 bg-slate-900/90'} p-3 space-y-2 text-sm">
                            <div class="flex items-center justify-between gap-2 ${p1Won ? 'text-emerald-300 font-bold border-l-2 border-l-emerald-400 pl-2' : m.p1.isPlayer ? 'text-amber-300 font-bold' : 'text-slate-300'}">
                                <span class="truncate">${p1c.flag} ${p1Seed}<span class="text-xs text-slate-400">#${p1Rank}</span> ${escapeHtml(m.p1.name)} <span class="text-xs text-slate-400">(${m.p1.ovr})</span></span>
                                <span class="font-display font-bold text-base px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800 min-w-[28px] text-center">${m.winnerId ? m.p1Legs : '-'}</span>
                            </div>
                            <div class="flex items-center justify-between gap-2 ${p2Won ? 'text-emerald-300 font-bold border-l-2 border-l-emerald-400 pl-2' : m.p2.isPlayer ? 'text-amber-300 font-bold' : 'text-slate-300'}">
                                <span class="truncate">${p2c.flag} ${p2Seed}<span class="text-xs text-slate-400">#${p2Rank}</span> ${escapeHtml(m.p2.name)} <span class="text-xs text-slate-400">(${m.p2.ovr})</span></span>
                                <span class="font-display font-bold text-base px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800 min-w-[28px] text-center">${m.winnerId ? m.p2Legs : '-'}</span>
                            </div>
                        </div>
                    `;
                }
            }

            const isActiveRound = rIdx === at.currentRoundIndex && !at.finished;
            return `
                <div class="min-w-[245px] flex-1 space-y-3">
                    <div class="text-xs font-extrabold uppercase tracking-wider text-center py-2 rounded-xl border ${isActiveRound ? 'bg-amber-500/15 text-amber-300 border-amber-400/50 shadow-sm' : 'bg-slate-950/80 text-slate-400 border-slate-800'}">
                        ${rName}
                    </div>
                    <div class="space-y-3">${cards}</div>
                </div>
            `;
        }).join('');

        bracketHTML = `
            <div class="career-surface rounded-3xl p-5 sm:p-6 border border-amber-500/40 space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-400">Tableau · ${at.city} · ${at.drawSize} joueurs</div>
                        <h2 class="text-xl font-extrabold text-white mt-0.5">${escapeHtml(at.name)}</h2>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        ${curMatch ? `
                            <button onclick="career.playCurrentTournamentMatch()" class="career-btn-primary px-4 py-2 rounded-xl font-extrabold text-sm">Jouer le Match</button>
                            <button onclick="career.playKeyMomentMatch()" class="game-btn-emerald px-4 py-2 rounded-xl font-extrabold text-sm">Moment Clé</button>
                            <button onclick="career.simulateCurrentTournamentMatch()" class="game-btn-secondary px-4 py-2 rounded-xl font-semibold text-sm">Simuler</button>
                            <button onclick="openCareerConfirmModal('forfeit')" class="px-3.5 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/70 text-red-300 font-semibold text-xs border border-red-500/40">Abandonner</button>
                        ` : at.finished ? `
                            <button onclick="career.finishTournamentAndAdvanceWeek()" class="game-btn-emerald px-5 py-2.5 rounded-xl font-extrabold text-sm">Terminer &amp; Avancer →</button>
                        ` : ''}
                    </div>
                </div>
                <div class="flex gap-4 overflow-x-auto pb-2">${colsHTML}</div>
            </div>
        `;
    }

    const q = Math.max(0, Math.min(3, career.subTabs.calendarQuarter || 0));
    const quarters = [
        { idx: 0, label: 'Sem. 1–6' },
        { idx: 1, label: 'Sem. 7–12' },
        { idx: 2, label: 'Sem. 13–18' },
        { idx: 3, label: 'Sem. 19–24' }
    ];

    const quarterTabs = quarters.map(qt => `
        <button onclick="setCareerSubTab('calendarQuarter', ${qt.idx})"
            class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                q === qt.idx ? 'career-nav-active font-bold' : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }">${qt.label}</button>
    `).join('');

    const calFilterTabs = [
        { id: 'all',      label: 'Tous' },
        { id: '301',      label: '301' },
        { id: '501',      label: '501' },
        { id: 'eligible', label: 'Accessibles' }
    ].map(cf => `
        <button onclick="setCalendarFilter('${cf.id}')"
            class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                calFilter === cf.id ? 'bg-amber-500 text-slate-950 font-bold shadow' : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:text-white'
            }">${cf.label}</button>
    `).join('');

    const visibleWeeks = CAREER_SEASON_CALENDAR.slice(q * 6, q * 6 + 6);
    const calendarCards = visibleWeeks.map(w => {
        const isCurrent = w.week === s.week;
        const isPast = w.week < s.week;
        const matchingEvents = w.events.map(eid => career.getTournamentById(eid)).filter(t => {
            if (!t) return false;
            if (calFilter === '301') return t.startingScore === 301;
            if (calFilter === '501') return t.startingScore === 501;
            if (calFilter === 'eligible') return !t.minRank || rank <= t.minRank || (t.allowWildcard && career.data.player.allyPallyWildcard);
            return true;
        });

        const evList = matchingEvents.length > 0 ? matchingEvents.map(t => {
            const locked = t.minRank && rank > t.minRank && !(t.allowWildcard && career.data.player.allyPallyWildcard);
            return `
                <div class="flex items-center justify-between gap-2 text-xs py-1">
                    <span class="${locked ? 'text-slate-500' : 'text-slate-200'} font-medium truncate">${escapeHtml(t.name)} ${t.startingScore === 301 ? '<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-extrabold border border-sky-500/30">301</span> ' : ''}<span class="text-slate-500">(${t.drawSize}j)</span></span>
                    <span class="text-[11px] font-semibold ${locked ? 'text-red-400' : 'text-emerald-300'} shrink-0">${t.minRank ? `Top ${t.minRank}` : 'Ouvert'}</span>
                </div>
            `;
        }).join('') : `<div class="text-[11px] text-slate-500 italic py-1">Aucun tournoi sous ce filtre</div>`;

        return `
            <div class="rounded-2xl border p-4 space-y-2.5 transition-all ${
                isCurrent ? 'border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/30' :
                isPast ? 'border-slate-800/70 bg-slate-950/55 opacity-60' :
                w.isWorldsWeek ? 'border-yellow-400/50 bg-yellow-500/5 career-card' :
                w.isMajorWeek ? 'border-sky-500/40 career-card' : 'career-card'
            }">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold ${isCurrent ? 'text-amber-300' : 'text-slate-400'}">SEMAINE ${w.week}</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                        isCurrent ? 'bg-amber-500 text-slate-950' :
                        isPast ? 'bg-slate-800 text-slate-500' :
                        w.isWorldsWeek ? 'bg-yellow-400/20 text-yellow-200 border border-yellow-400/40' :
                        w.isMajorWeek ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-300'
                    }">${isCurrent ? 'En cours' : isPast ? 'Passée' : w.phase}</span>
                </div>
                <div class="font-bold text-sm text-white">${escapeHtml(w.title)}</div>
                <div class="pt-1.5 border-t border-slate-800/70">${evList}</div>
            </div>
        `;
    }).join('');

    return `
        <div class="space-y-6 career-fade-in">
            ${bracketHTML}
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 class="text-xl font-extrabold text-white">Calendrier Saison ${s.year}</h2>
                        <p class="text-sm text-slate-400 mt-0.5">Top 64 qualifié directement pour Ally Pally (ou Wildcard en Semaine 23).</p>
                    </div>
                    ${q !== currentQuarter ? `
                        <button onclick="jumpToCurrentWeekQuarter()" class="game-btn-secondary px-3.5 py-2 rounded-xl text-amber-300 text-xs font-bold">
                            Semaine ${s.week}
                        </button>
                    ` : ''}
                </div>
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="inline-flex flex-wrap gap-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">${quarterTabs}</div>
                    <div class="flex flex-wrap gap-1.5">${calFilterTabs}</div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    ${calendarCards}
                </div>
            </div>
        </div>
    `;
}

/* ==========================================================================
   ONGLET 3 : CLASSEMENT MONDIAL TOP 500 (PAGINÉ + RACE SAISON)
   ========================================================================== */
function setRankingFilter(filter) {
    career.rankingFilter = filter;
    career.rankingPage = 1;
    renderCareerHub();
}

function setRankingMode(mode) {
    career.rankingMode = mode === 'race' ? 'race' : 'merit';
    career.rankingPage = 1;
    renderCareerHub();
}

function setRankingPage(page) {
    career.rankingPage = Math.max(1, parseInt(page, 10) || 1);
    renderCareerHub();
}

function jumpToMyRank() {
    career.rankingFilter = 'around';
    career.rankingSearch = '';
    career.rankingPage = 1;
    renderCareerHub();
}

function setRankingSearch(val) {
    career.rankingSearch = (val || '').trim();
    career.rankingPage = 1;
    const tbody = document.getElementById('rankings-tbody');
    if (tbody) {
        tbody.innerHTML = buildRankingsRowsHTML();
    }
}

function selectRankingProfile(id) {
    career.selectedProfileId = id;
    renderCareerHub();
}

function getDivisionLabelByRank(rank) {
    if (rank <= 16) return 'Élite Top 16';
    if (rank <= 64) return 'Ally Pally Top 64';
    if (rank <= 128) return 'Tour Card Top 128';
    if (rank <= 250) return 'Challenge Tour';
    if (rank <= 350) return 'Circuit Régional';
    return 'Amateur / Pubs';
}

function getFilteredRankings() {
    const p = career.data.player;
    const rivals = Array.isArray(p.rivals) ? p.rivals : [];
    const rankings = Array.isArray(career.data.rankings) ? career.data.rankings : [];
    const mode = career.rankingMode || 'merit';
    const filter = career.rankingFilter || 'all';
    const search = (career.rankingSearch || '').toLowerCase();

    const baseList = rankings.map((r, idx) => ({
        ...r,
        meritRank: idx + 1,
        displayPoints: mode === 'race' ? (r.seasonPoints || 0) : (r.points || 0)
    }));

    if (mode === 'race') {
        baseList.sort((a, b) => {
            if (b.displayPoints !== a.displayPoints) return b.displayPoints - a.displayPoints;
            if (b.ovr !== a.ovr) return b.ovr - a.ovr;
            return a.isPlayer ? -1 : 1;
        });
    }

    const ranked = baseList.map((r, idx) => ({ ...r, rank: idx + 1 }));
    const playerEntry = ranked.find(r => r.isPlayer);
    const myRank = playerEntry ? playerEntry.rank : CAREER_RANKING_SIZE;

    let filtered = ranked;
    if (filter === 'top16') filtered = ranked.slice(0, 16);
    else if (filter === 'top64') filtered = ranked.slice(0, 64);
    else if (filter === 'top128') filtered = ranked.slice(0, 128);
    else if (filter === 'top250') filtered = ranked.slice(0, 250);
    else if (filter === 'region') filtered = ranked.filter(r => career.getCountry(r.countryCode).region === p.region);
    else if (filter === 'rivals') filtered = ranked.filter(r => r.isPlayer || rivals.includes(r.id));
    else if (filter === 'around') {
        const start = Math.max(0, myRank - 13);
        filtered = ranked.slice(start, start + 26);
    }

    if (search) {
        filtered = filtered.filter(r => {
            const c = career.getCountry(r.countryCode);
            const hay = `${r.firstName} ${r.lastName} ${r.nickname} ${c.name} ${c.code}`.toLowerCase();
            return hay.includes(search);
        });
    }

    const pageSize = 50;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(totalPages, Math.max(1, career.rankingPage || 1));
    const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

    return { ranked, filtered, paged, page, totalPages, myRank };
}

function buildRankingsRowsHTML() {
    const p = career.data.player;
    const mode = career.rankingMode || 'merit';
    const { paged } = getFilteredRankings();

    if (paged.length === 0) {
        return `<tr><td colspan="5" class="py-8 text-center text-sm text-slate-400">Aucun joueur ne correspond à cette recherche.</td></tr>`;
    }

    return paged.map(r => {
        const c = career.getCountry(r.countryCode);
        const isRival = !r.isPlayer && Array.isArray(p.rivals) && p.rivals.includes(r.id);
        const diff = mode === 'race' ? 0 : ((r.prevRank || r.rank) - r.rank);
        const diffStr = diff > 0 ? `<span class="text-emerald-400 font-semibold">▲${diff}</span>` : diff < 0 ? `<span class="text-red-400 font-semibold">▼${Math.abs(diff)}</span>` : '<span class="text-slate-600">-</span>';
        const rankColor = r.rank === 1 ? 'text-amber-300' : r.rank <= 16 ? 'text-amber-300' : r.rank <= 64 ? 'text-sky-300' : r.rank <= 128 ? 'text-emerald-300' : r.rank <= 250 ? 'text-slate-200' : 'text-slate-400';

        return `
            <tr onclick="selectRankingProfile('${r.id}')" class="cursor-pointer border-b border-slate-800/60 transition-colors ${
                r.isPlayer ? 'bg-amber-500/15 hover:bg-amber-500/20' : 'hover:bg-slate-900/90'
            }">
                <td class="py-3 px-4 font-display font-bold text-base ${rankColor}">#${r.rank}</td>
                <td class="py-3 px-2 text-xs">${diffStr}</td>
                <td class="py-3 px-3 text-sm">
                    <div class="flex items-center gap-2.5">
                        <span class="text-lg">${c.flag}</span>
                        <div>
                            <span class="font-semibold ${r.isPlayer ? 'text-amber-300' : 'text-white'}">${escapeHtml(r.firstName)} "${escapeHtml(r.nickname)}" ${escapeHtml(r.lastName)}</span>
                            ${r.isPlayer ? '<span class="ml-2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold">VOUS</span>' : ''}
                            ${isRival ? '<span class="ml-2 px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">RIVAL</span>' : ''}
                        </div>
                    </div>
                </td>
                <td class="py-3 px-3 font-display font-bold text-base text-sky-300">${r.ovr}</td>
                <td class="py-3 px-4 font-display font-bold text-base text-right text-amber-400">${r.displayPoints.toLocaleString('fr-FR')}</td>
            </tr>
        `;
    }).join('');
}

function renderTabRankingsHTML() {
    const p = career.data.player;
    const s = career.data.season;
    const mode = career.rankingMode || 'merit';
    const filter = career.rankingFilter || 'all';
    const { ranked, filtered, page, totalPages, myRank } = getFilteredRankings();
    const gapInfo = career.getRankingGapSummary();

    const filters = [
        { id: 'around', label: `Ma zone (#${myRank})` },
        { id: 'top16',  label: 'Top 16', dot: 'bg-amber-400' },
        { id: 'top64',  label: 'Top 64', dot: 'bg-sky-400' },
        { id: 'rivals', label: `Rivaux (${(p.rivals || []).length})` },
        { id: 'all',    label: `Tous (${ranked.length})` }
    ];

    const filterBtns = filters.map(f => `
        <button onclick="setRankingFilter('${f.id}')"
            class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                filter === f.id ? 'career-nav-active font-bold' : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:text-white'
            }">
            ${f.dot && filter !== f.id ? `<span class="w-1.5 h-1.5 rounded-full ${f.dot}"></span>` : ''}
            <span>${f.label}</span>
        </button>
    `).join('');

    const rowsHTML = buildRankingsRowsHTML();

    const inspected = ranked.find(r => r.id === career.selectedProfileId) || ranked.find(r => r.isPlayer);
    const insCountry = inspected ? career.getCountry(inspected.countryCode) : career.getCountry();
    const insH2h = inspected && !inspected.isPlayer ? ((p.h2h || {})[inspected.id] || { wins: 0, losses: 0 }) : null;
    const insDivision = inspected ? getDivisionLabelByRank(inspected.meritRank || inspected.rank) : '';
    const myOvr = career.getOVR();
    const myMeritPts = career.getRankInfo().points || 0;
    const canChallengeOpp = !career.data.activeTournament && p.energy >= 10;

    return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start career-fade-in">
            <div class="lg:col-span-8 career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 class="text-xl font-extrabold text-white">${mode === 'race' ? `Race Saison ${s.year}` : `Classement Mondial`} <span class="text-amber-300">(Top ${ranked.length})</span></h2>
                        <p class="text-xs text-slate-400 mt-1">
                            Top 16 Élite · Top 64 Ally Pally · Top 128 Tour Card · Top 250 Challenge
                        </p>
                    </div>
                    <div class="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                        <button onclick="setRankingMode('merit')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${mode === 'merit' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}">Général</button>
                        <button onclick="setRankingMode('race')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${mode === 'race' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}">Race S${s.year}</button>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs">
                    <span class="text-slate-300">
                        Prochain palier : <strong class="text-amber-300">${escapeHtml(gapInfo.label)}</strong>
                        ${gapInfo.gap > 0 ? ` — encore <strong class="text-emerald-300">${gapInfo.gap.toLocaleString('fr-FR')} pts</strong>` : ''}
                    </span>
                    <button onclick="jumpToMyRank()" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold border border-slate-700 transition-colors">Ma position</button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-1.5">${filterBtns}</div>
                    <input type="text" value="${escapeHtml(career.rankingSearch || '')}" oninput="setRankingSearch(this.value)"
                        placeholder="Rechercher joueur ou pays..."
                        class="bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none w-full sm:w-52">
                </div>

                <div class="overflow-x-auto max-h-[540px] overflow-y-auto rounded-2xl border border-slate-800/90 bg-slate-950/40">
                    <table class="w-full text-left border-collapse">
                        <thead class="sticky top-0 bg-slate-950 text-xs font-bold uppercase text-slate-400 border-b border-slate-800">
                            <tr>
                                <th class="py-3 px-4">Rang</th>
                                <th class="py-3 px-2">Év.</th>
                                <th class="py-3 px-3">Joueur</th>
                                <th class="py-3 px-3">OVR</th>
                                <th class="py-3 px-4 text-right">${mode === 'race' ? `Pts S${s.year}` : 'Points'}</th>
                            </tr>
                        </thead>
                        <tbody id="rankings-tbody">${rowsHTML}</tbody>
                    </table>
                </div>

                ${totalPages > 1 ? `
                    <div class="flex items-center justify-between gap-3 pt-1 text-xs">
                        <span class="text-slate-400">${filtered.length} joueurs • Page ${page}/${totalPages}</span>
                        <div class="flex items-center gap-2">
                            <button onclick="setRankingPage(${page - 1})" ${page <= 1 ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-semibold ${page <= 1 ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-800'}">← Précédent</button>
                            <button onclick="setRankingPage(${page + 1})" ${page >= totalPages ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-semibold ${page >= totalPages ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-800'}">Suivant →</button>
                        </div>
                    </div>
                ` : ''}
            </div>

            <div class="lg:col-span-4 lg:sticky lg:top-6 career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold uppercase tracking-wider text-sky-400">Profil joueur</span>
                    ${inspected ? `<span class="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] font-bold text-sky-300">${escapeHtml(insDivision)}</span>` : ''}
                </div>
                ${inspected ? `
                    <div class="${getProCardClass(inspected.ovr, inspected.isPlayer && p.hasLegendTrophy)} rounded-2xl p-4 border border-white/10 flex items-center justify-between">
                        <div>
                            <div class="font-display font-extrabold text-4xl text-white leading-none">#${inspected.rank}</div>
                            <div class="text-sm text-slate-200 mt-1.5">${insCountry.flag} ${insCountry.name}</div>
                        </div>
                        <div class="px-3.5 py-2 rounded-2xl bg-slate-950/75 border border-white/15 text-center">
                            <div class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">OVR</div>
                            <div class="font-display font-extrabold text-3xl text-amber-300 leading-none">${inspected.ovr}</div>
                        </div>
                    </div>
                    <div>
                        <div class="font-bold text-lg text-white">${escapeHtml(inspected.firstName)} ${escapeHtml(inspected.lastName)}</div>
                        <div class="text-sm text-amber-300 font-semibold">"${escapeHtml(inspected.nickname)}"</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5 text-xs">
                        <div class="career-card rounded-xl p-3">
                            <div class="text-slate-400">Order of Merit</div>
                            <div class="font-display font-bold text-lg text-amber-300 mt-0.5">${(inspected.points || 0).toLocaleString('fr-FR')} pts</div>
                        </div>
                        <div class="career-card rounded-xl p-3">
                            <div class="text-slate-400">Race S${s.year}</div>
                            <div class="font-display font-bold text-lg text-sky-300 mt-0.5">${(inspected.seasonPoints || 0).toLocaleString('fr-FR')} pts</div>
                        </div>
                        <div class="career-card rounded-xl p-3">
                            <div class="text-slate-400">Style</div>
                            <div class="font-bold text-sm text-white capitalize mt-0.5">${escapeHtml(inspected.style || 'balanced')}</div>
                        </div>
                        <div class="career-card rounded-xl p-3">
                            <div class="text-slate-400">${insH2h ? 'Face-à-face' : 'Statut'}</div>
                            <div class="font-bold text-sm ${insH2h ? 'text-emerald-300' : 'text-amber-300'} mt-0.5">${insH2h ? `${insH2h.wins}V - ${insH2h.losses}D` : 'Votre Profil'}</div>
                        </div>
                    </div>
                    ${!inspected.isPlayer ? (() => {
                        const ovrDiff = (inspected.ovr || 50) - myOvr;
                        const ptsDiff = (inspected.points || 0) - myMeritPts;
                        const ovrText = ovrDiff === 0 ? 'OVR identique' : (ovrDiff > 0 ? `+${ovrDiff} OVR sur vous` : `${ovrDiff} OVR vs vous`);
                        const ptsText = ptsDiff === 0 ? 'Égalité Merit' : (ptsDiff > 0 ? `${ptsDiff.toLocaleString('fr-FR')} pts devant` : `${Math.abs(ptsDiff).toLocaleString('fr-FR')} pts derrière`);
                        return `
                            <div class="space-y-3 pt-2 border-t border-slate-800/80">
                                <div class="rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 flex items-center justify-between text-[11px]">
                                    <span class="font-semibold ${ovrDiff > 0 ? 'text-red-300' : ovrDiff < 0 ? 'text-emerald-300' : 'text-slate-300'}">${ovrText}</span>
                                    <span class="text-slate-400">${ptsText}</span>
                                </div>
                                <div class="grid grid-cols-2 gap-2">
                                    <button onclick="career.challengePlayerExhibition('${inspected.id}', 301)" ${canChallengeOpp ? '' : 'disabled'}
                                        class="py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${canChallengeOpp ? 'game-btn-secondary text-sky-300' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                                        Défier en 301
                                    </button>
                                    <button onclick="career.challengePlayerExhibition('${inspected.id}', 501)" ${canChallengeOpp ? '' : 'disabled'}
                                        class="py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${canChallengeOpp ? 'career-btn-primary' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                                        Défier en 501
                                    </button>
                                </div>
                                <div class="text-[11px] text-center ${canChallengeOpp ? 'text-slate-400' : 'text-amber-300'}">
                                    ${career.data.activeTournament ? 'Terminez votre tournoi en cours pour défier.' : p.energy < 10 ? 'Énergie insuffisante (10% requis).' : 'Exhibition · -10% énergie · Sans risque ELO'}
                                </div>
                            </div>
                        `;
                    })() : ''}
                ` : ''}
            </div>
        </div>
    `;
}

/* ==========================================================================
   ONGLET 4 : MON JOUEUR (3 SOUS-ONGLETS : ATTRIBUTS /99, STAFF, PALMARÈS)
   ========================================================================== */
function saveIdentityFromProfile() {
    const nick = document.getElementById('profile-nick-input')?.value;
    career.updateIdentity(nick, null, null);
}

function renderTabProfileHTML() {
    const p = career.data.player;
    const sub = career.subTabs.profile || 'attributes';
    const eff = career.getEffectiveAttributes();
    const bon = career.getEquipmentBonuses();
    const mods = career.getPhysicsModifiers(501, true);
    const rec = p.records;
    const ovr = career.getOVR();
    const arch = career.getArchetype();
    const starInfo = career.getStarRatingInfo();

    const subTabsHTML = [
        { id: 'attributes', label: 'Attributs' },
        { id: 'staff',      label: 'Staff' },
        { id: 'records',    label: `Palmarès (${p.trophies.length})` }
    ].map(t => `
        <button onclick="setCareerSubTab('profile', '${t.id}')"
            class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                sub === t.id ? 'career-nav-active font-bold' : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }">${t.label}</button>
    `).join('');

    let contentHTML = '';

    if (sub === 'attributes') {
        const colorMap = {
            amber:   { bar: 'bg-gradient-to-r from-amber-500 to-yellow-400',   text: 'text-amber-300',   border: 'border-amber-500/30',   iconBg: 'bg-amber-500/15 border-amber-500/30' },
            emerald: { bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',  text: 'text-emerald-300', border: 'border-emerald-500/30', iconBg: 'bg-emerald-500/15 border-emerald-500/30' },
            cyan:    { bar: 'bg-gradient-to-r from-cyan-500 to-sky-400',      text: 'text-cyan-300',    border: 'border-cyan-500/30',    iconBg: 'bg-cyan-500/15 border-cyan-500/30' },
            rose:    { bar: 'bg-gradient-to-r from-rose-500 to-pink-400',     text: 'text-rose-300',    border: 'border-rose-500/30',    iconBg: 'bg-rose-500/15 border-rose-500/30' },
            fuchsia: { bar: 'bg-gradient-to-r from-fuchsia-500 to-purple-400',text: 'text-fuchsia-300', border: 'border-fuchsia-500/30', iconBg: 'bg-fuchsia-500/15 border-fuchsia-500/30' }
        };

        const impactTexts = {
            stability: `Dispersion de base : ±${(mods.baseSpread * 100).toFixed(1)}% · Tremblement : ${(mods.swayCharge * 100).toFixed(1)}%`,
            mental: `Fenêtre verte Focus : ±${mods.focusGreenHalfWindow.toFixed(1)}%`,
            velocity: `Vitesse jauge Focus : ${mods.focusChargeSpeed.toFixed(2)}%/frame`,
            clutch: `Efficacité Checkout (<=170) : ${eff.clutch}/99`,
            resistance: `Résistance fatigue & Mode Pub : ${eff.resistance}/99`
        };

        const attrsHTML = Object.values(CAREER_ATTRIBUTES_META).map(meta => {
            const k = meta.key;
            const baseVal = p.attributes[k] || 50;
            const bonusVal = bon[k] || 0;
            const totalVal = eff[k] || baseVal;
            const c = colorMap[meta.color] || colorMap.amber;
            const canUpgrade = p.skillPoints > 0 && baseVal < 99;

            return `
                <div class="career-card rounded-2xl p-4 sm:p-5 border ${c.border} space-y-3" title="${escapeHtml(impactTexts[k])}">
                    <div class="flex items-start justify-between gap-3">
                        <div class="flex items-start gap-3">
                            <div class="w-10 h-10 rounded-xl border ${c.iconBg} flex items-center justify-center shrink-0 mt-0.5">
                                <i class="fa-solid ${meta.icon} ${c.text} text-sm"></i>
                            </div>
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="font-bold text-base text-white">${meta.name}</span>
                                    <span class="text-xs text-slate-400">· ${meta.subtitle}</span>
                                </div>
                                <p class="text-xs text-slate-300 mt-1">${meta.desc}</p>
                            </div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <div class="text-right mr-1">
                                <div class="font-display font-extrabold text-3xl text-white leading-none">${totalVal}<span class="text-sm text-slate-400">/99</span></div>
                                <div class="text-xs text-slate-400 mt-0.5">Base ${baseVal}${bonusVal !== 0 ? ` (${bonusVal > 0 ? '+' + bonusVal : bonusVal})` : ''}</div>
                            </div>
                            <button onclick="career.allocatePoint('${k}', 1)" ${canUpgrade ? '' : 'disabled'}
                                class="w-10 h-10 rounded-xl font-bold text-lg flex items-center justify-center transition-all ${
                                    canUpgrade ? 'career-btn-primary cursor-pointer' : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                                }">+</button>
                            ${p.skillPoints >= 3 && baseVal <= 96 ? `
                                <button onclick="career.allocatePoint('${k}', 3)"
                                    class="px-2.5 h-10 rounded-xl font-bold text-xs bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 transition-all" title="Investir +3 points d'un coup">+3</button>
                            ` : ''}
                        </div>
                    </div>
                    <div class="h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/80">
                        <div class="h-full ${c.bar} rounded-full transition-all" style="width:${totalVal}%"></div>
                    </div>
                </div>
            `;
        }).join('');

        const originInfo = career.getOrigin();
        const agentInfo = career.getAgent();
        const agePhase = career.getAgePhase();

        contentHTML = `
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                    <div class="flex items-center gap-4">
                        <div class="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
                            <div class="text-[11px] text-slate-400 font-semibold uppercase">Note Globale</div>
                            <div class="font-display font-extrabold text-4xl text-white leading-none mt-0.5">${ovr} <span class="text-base text-amber-300">OVR</span></div>
                        </div>
                        <div>
                            <div class="text-sm font-bold text-white">${escapeHtml(arch.name)} · <span class="text-amber-300">${starInfo.starsString}</span></div>
                            <div class="text-xs text-slate-300 mt-0.5">${escapeHtml(originInfo.name)} · Agent : ${escapeHtml(agentInfo.name)} · <span class="${agePhase.color} font-semibold">${p.age || 17} ans (${agePhase.label})</span></div>
                            <div class="text-xs text-emerald-300 mt-0.5">${escapeHtml(arch.talentName)} : ${escapeHtml(arch.talentDesc)}</div>
                        </div>
                    </div>
                    <div class="px-4 py-2.5 rounded-2xl ${p.skillPoints > 0 ? 'bg-amber-500/20 border border-amber-400 text-amber-300 shadow' : 'bg-slate-900 border border-slate-800 text-slate-300'} text-sm font-bold">
                        ${p.skillPoints} Point(s) d'attribut disponible(s)
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${attrsHTML}</div>
            </div>
        `;
    } else if (sub === 'staff') {
        const staffHTML = Object.values(CAREER_STAFF).map(st => {
            const lvl = p.staff[st.key] || 0;
            const isMax = lvl >= 3;
            const nextCost = isMax ? 0 : st.costs[lvl];
            const canBuy = !isMax && p.cash >= nextCost;
            const lvlBars = [1, 2, 3].map(step =>
                `<span class="flex-1 h-1.5 rounded-full ${lvl >= step ? 'bg-amber-400' : 'bg-slate-800'}"></span>`
            ).join('');

            return `
                <div class="career-card career-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div class="space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-bold text-base text-white">${escapeHtml(st.name)}</span>
                            <span class="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-bold text-amber-300">Niv. ${lvl}/3</span>
                        </div>
                        <div class="flex gap-1.5">${lvlBars}</div>
                        <p class="text-xs text-slate-300 leading-relaxed">${st.desc}</p>
                        <div class="text-xs text-emerald-300 font-semibold bg-emerald-950/45 border border-emerald-500/25 rounded-xl p-2.5">
                            ${lvl > 0 ? `Bonus actif : ${st.levelEffects[lvl - 1]}` : 'Prochain niveau : ' + st.levelEffects[0]}
                        </div>
                    </div>
                    ${isMax
                        ? `<button disabled class="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-sm">Niveau Maximum</button>`
                        : `<button onclick="career.upgradeStaff('${st.key}')" ${canBuy ? '' : 'disabled'}
                            class="w-full py-2.5 rounded-xl font-bold text-sm ${canBuy ? 'career-btn-primary' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                            ${lvl === 0 ? 'Recruter' : 'Améliorer'} (${nextCost.toLocaleString('fr-FR')} €)
                           </button>`
                    }
                </div>
            `;
        }).join('');

        contentHTML = `
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 class="text-lg font-bold text-white">Staff &amp; Entourage</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${staffHTML}</div>
            </div>
        `;
    } else {
        const trophiesHTML = p.trophies.length > 0
            ? p.trophies.map(tr => `
                <div class="px-3.5 py-2.5 rounded-xl bg-gradient-to-br from-amber-500/15 to-slate-900/90 border border-amber-500/40 flex items-center gap-3 text-sm shadow">
                    <span class="text-2xl">${tr.badge}</span>
                    <div>
                        <div class="font-bold text-amber-200">${escapeHtml(tr.name)}</div>
                        <div class="text-xs text-slate-400">Saison ${tr.season} · Semaine ${tr.week}</div>
                    </div>
                </div>
            `).join('')
            : '<p class="text-sm text-slate-400">Aucun trophée remporté pour le moment.</p>';

        const ownedAch = new Set(p.achievements || []);
        const achievementsList = (typeof CAREER_ACHIEVEMENTS !== 'undefined') ? CAREER_ACHIEVEMENTS : [];
        const achPct = achievementsList.length > 0 ? Math.round((ownedAch.size / achievementsList.length) * 100) : 0;
        const achievementsHTML = achievementsList.map(ach => {
            const unlocked = ownedAch.has(ach.id);
            return `
                <div class="career-card rounded-2xl p-3.5 flex items-start gap-3 ${unlocked ? 'border-amber-400/50 bg-amber-500/5' : 'opacity-50'}">
                    <div class="min-w-0">
                        <div class="font-bold text-xs sm:text-sm ${unlocked ? 'text-amber-200' : 'text-slate-400'}">${escapeHtml(ach.title)}</div>
                        <p class="text-xs text-slate-400 mt-0.5 leading-snug">${escapeHtml(ach.desc)}</p>
                        <div class="text-[11px] mt-1 font-semibold ${unlocked ? 'text-emerald-300' : 'text-slate-500'}">
                            ${unlocked ? 'Débloqué' : `+${ach.cash}€ · +${ach.xp} XP`}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const recentList = Array.isArray(career.data.recentMatches) ? career.data.recentMatches.slice(0, 5) : [];
        const recentMatchesHTML = recentList.length > 0
            ? recentList.map(rm => `
                <div class="career-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold border shrink-0 ${rm.won ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-red-500/20 border-red-500/40 text-red-300'}">${rm.won ? 'V' : 'D'}</span>
                        <div class="min-w-0 truncate">
                            <span class="font-bold text-white">${escapeHtml(rm.tournamentName || 'Match')}</span>
                            <span class="text-slate-400"> · ${escapeHtml(rm.roundName || '')} vs ${escapeHtml(rm.opponentName || rm.oppName || '')}</span>
                        </div>
                    </div>
                    <div class="flex items-center gap-3 shrink-0 text-xs">
                        <span class="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-bold text-slate-200">${escapeHtml(rm.score || rm.scoreText || '-')}</span>
                        <span class="text-sky-300 font-semibold">Moy. ${rm.avg3 || '0.0'}</span>
                        <span class="text-slate-500">S${rm.year} Sem.${rm.week}</span>
                    </div>
                </div>
            `).join('')
            : '<p class="text-sm text-slate-400">Aucun match enregistré pour le moment.</p>';

        const historyList = career.data.seasonHistory || [];
        const seasonHistorySection = historyList.length > 0 ? `
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-3">
                <h3 class="text-lg font-bold text-white">Historique des Saisons (${historyList.length})</h3>
                <div class="space-y-2.5">
                    ${historyList.map(sh => `
                        <div class="career-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                            <div class="font-bold text-white">Saison ${sh.year} · <span class="text-amber-300">#${sh.finalRank} Mondial</span></div>
                            <div class="text-slate-300">${sh.titles} titre(s) · ${sh.wins}V - ${sh.losses}D · <span class="text-emerald-300 font-semibold">${(sh.earnings || 0).toLocaleString('fr-FR')} €</span></div>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : '';

        contentHTML = `
            <div class="space-y-5">
                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                    <h3 class="text-lg font-bold text-white">Records de Carrière</h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-center">
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Victoires / Matchs</div><div class="font-display font-bold text-2xl text-white mt-0.5">${rec.matchesWon} / ${rec.matchesPlayed}</div></div>
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Meilleur Rang</div><div class="font-display font-bold text-2xl text-amber-300 mt-0.5">#${rec.bestRank}</div></div>
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Meilleure Moyenne</div><div class="font-display font-bold text-2xl text-sky-300 mt-0.5">${rec.bestAvg || '0.0'}</div></div>
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Plus haut Checkout</div><div class="font-display font-bold text-2xl text-emerald-300 mt-0.5">${rec.highestCheckout || 0}</div></div>
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Total 180s</div><div class="font-display font-bold text-2xl text-amber-400 mt-0.5">${rec.total180s}</div></div>
                        <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Gains Totaux</div><div class="font-display font-bold text-2xl text-emerald-300 mt-0.5">${(rec.careerEarnings || 0).toLocaleString('fr-FR')} €</div></div>
                    </div>
                </div>

                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-3">
                    <h3 class="text-lg font-bold text-white">Trophées (${p.trophies.length})</h3>
                    <div class="flex flex-wrap gap-3">${trophiesHTML}</div>
                </div>

                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-lg font-bold text-white">Succès (${ownedAch.size}/${achievementsList.length})</h3>
                        <span class="text-xs font-bold text-amber-300">${achPct}% complété</span>
                    </div>
                    <div class="h-1.5 bg-slate-950 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full" style="width:${achPct}%"></div></div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">${achievementsHTML}</div>
                </div>

                <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-3">
                    <h3 class="text-lg font-bold text-white">Derniers Matchs</h3>
                    <div class="space-y-2.5">${recentMatchesHTML}</div>
                </div>

                ${Array.isArray(career.data.careerTimeline) && career.data.careerTimeline.length > 0 ? `
                    <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-3">
                        <h3 class="text-lg font-bold text-white">Chronologie de Carrière</h3>
                        <div class="space-y-2 border-l-2 border-amber-500/40 pl-4">
                            ${career.data.careerTimeline.slice().reverse().slice(0, 8).map(ms => `
                                <div class="text-xs sm:text-sm">
                                    <span class="font-bold text-amber-300">${ms.age} ans (S${ms.year})</span> · <strong class="text-white">${escapeHtml(ms.title)}</strong>
                                    ${ms.detail ? `<span class="text-slate-400"> — ${escapeHtml(ms.detail)}</span>` : ''}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                ${seasonHistorySection}

                <div class="career-surface rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-3">
                        <label class="text-xs text-slate-400 font-semibold">Surnom :</label>
                        <input id="profile-nick-input" type="text" maxlength="20" value="${escapeHtml(p.nickname)}"
                            class="bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-amber-300 font-bold focus:outline-none">
                        <button onclick="saveIdentityFromProfile()" class="game-btn-secondary px-4 py-2 rounded-xl text-sm font-semibold">Enregistrer</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2.5">
                        <button onclick="openSaveManager()" class="game-btn-secondary px-4 py-2 rounded-xl text-amber-300 text-sm font-semibold">
                            Gérer les sauvegardes
                        </button>
                        <button onclick="openCareerConfirmModal('retire')" class="game-btn-secondary px-4 py-2 rounded-xl text-sky-300 text-sm font-semibold">
                            Prendre sa retraite
                        </button>
                        <button onclick="openCareerConfirmModal('reset')" class="px-4 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-red-300 text-sm font-semibold">
                            Nouvelle carrière
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <div class="space-y-5 career-fade-in">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <h1 class="text-2xl font-extrabold text-white">Mon Joueur</h1>
                <div class="inline-flex flex-wrap gap-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">${subTabsHTML}</div>
            </div>
            ${contentHTML}
        </div>
    `;
}

/* ==========================================================================
   ONGLET 5 : BOUTIQUE ÉPURÉE (ÉQUIPEMENT & RÉCUPÉRATION)
   ========================================================================== */
function setSponsorFilter(filter) {
    if (typeof career === 'undefined') return;
    career.sponsorFilter = filter || 'all';
    renderCareerHub();
}

function renderTabShopHTML() {
    const p = career.data.player;
    const sub = career.subTabs.shop === 'recovery' ? 'recovery' : 'gear';

    const subTabsHTML = [
        { id: 'gear',     label: 'Équipement' },
        { id: 'recovery', label: 'Récupération' }
    ].map(t => `
        <button onclick="setCareerSubTab('shop', '${t.id}')"
            class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                sub === t.id ? 'career-nav-active font-bold' : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }">${t.label}</button>
    `).join('');

    const renderItemCard = (item) => {
        const isAcc = item.category === 'accessory';
        const isOwned = !isAcc && p.ownedItems.includes(item.id);
        const isEquipped = !isAcc && p.equipped[item.category] === item.id;
        const canAfford = p.cash >= item.price;

        let btn = '';
        if (isAcc) {
            btn = `<button onclick="career.buyOrEquipItem('${item.id}')" ${canAfford ? '' : 'disabled'}
                class="w-full py-2.5 rounded-xl font-bold text-sm ${canAfford ? 'game-btn-emerald font-extrabold' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                Acheter (${item.price} €)</button>`;
        } else if (isEquipped) {
            btn = `<button disabled class="w-full py-2.5 rounded-xl font-bold text-sm bg-amber-500/20 border border-amber-400/60 text-amber-300">Équipé</button>`;
        } else if (isOwned) {
            btn = `<button onclick="career.buyOrEquipItem('${item.id}')" class="game-btn-secondary w-full py-2.5 rounded-xl font-bold text-sm">Équiper</button>`;
        } else {
            btn = `<button onclick="career.buyOrEquipItem('${item.id}')" ${canAfford ? '' : 'disabled'}
                class="w-full py-2.5 rounded-xl font-bold text-sm ${canAfford ? 'career-btn-primary font-extrabold' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                Acheter (${item.price} €)</button>`;
        }

        return `
            <div class="career-card career-card-hover rounded-2xl p-4 ${isEquipped ? 'border-amber-400 ring-1 ring-amber-400/25' : ''} flex flex-col justify-between gap-3">
                <div>
                    <div class="flex items-center justify-between gap-2 mb-2.5">
                        <div class="w-11 h-11 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-center text-2xl">${item.icon}</div>
                        <span class="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${item.bonusLabel}</span>
                    </div>
                    <h4 class="font-bold text-sm text-white">${item.name}</h4>
                    <p class="text-xs text-slate-400 mt-1 leading-relaxed">${item.desc}</p>
                </div>
                ${btn}
            </div>
        `;
    };

    let contentHTML = '';
    if (sub === 'gear') {
        const eqBarrel = PRO_SHOP_CATALOG.barrels.find(b => b.id === p.equipped.barrel) || PRO_SHOP_CATALOG.barrels[0];
        const eqFlight = PRO_SHOP_CATALOG.flights.find(f => f.id === p.equipped.flight) || PRO_SHOP_CATALOG.flights[0];
        const eqShaft = PRO_SHOP_CATALOG.shafts.find(s => s.id === p.equipped.shaft) || PRO_SHOP_CATALOG.shafts[0];
        const eqBon = career.getEquipmentBonuses();
        const gearBadges = [
            eqBon.stability ? `${eqBon.stability > 0 ? '+' : ''}${eqBon.stability} Stabilité` : null,
            eqBon.mental ? `${eqBon.mental > 0 ? '+' : ''}${eqBon.mental} Mental` : null,
            eqBon.velocity ? `${eqBon.velocity > 0 ? '+' : ''}${eqBon.velocity} Cadence` : null,
            eqBon.clutch ? `${eqBon.clutch > 0 ? '+' : ''}${eqBon.clutch} Finition` : null,
            eqBon.bounceReduction ? `-${Math.round(eqBon.bounceReduction * 100)}% Rebonds` : null
        ].filter(Boolean);

        contentHTML = `
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-6">
                <div class="bg-slate-950/70 border border-amber-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div class="space-y-1">
                        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">Équipement actif</div>
                        <div class="text-xs text-slate-300">
                            <strong>${escapeHtml(eqBarrel.name)}</strong> · <strong>${escapeHtml(eqFlight.name)}</strong> · <strong>${escapeHtml(eqShaft.name)}</strong>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        ${gearBadges.length > 0 ? gearBadges.map(gb => `<span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">${gb}</span>`).join('') : '<span class="text-xs text-slate-400">Matériel standard</span>'}
                    </div>
                </div>
                <div>
                    <h3 class="font-bold text-base text-amber-300 mb-3">Canons (Barrels)</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${PRO_SHOP_CATALOG.barrels.map(renderItemCard).join('')}</div>
                </div>
                <div>
                    <h3 class="font-bold text-base text-sky-300 mb-3">Ailettes (Flights)</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${PRO_SHOP_CATALOG.flights.map(renderItemCard).join('')}</div>
                </div>
                <div>
                    <h3 class="font-bold text-base text-rose-300 mb-3">Pointes &amp; Tiges</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${PRO_SHOP_CATALOG.shafts.map(renderItemCard).join('')}</div>
                </div>
            </div>
        `;
    } else {
        contentHTML = `
            <div class="career-surface rounded-3xl p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-sm text-slate-300">Consommables immédiats pour récupérer énergie et mental.</p>
                    <span class="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-300">Magnésie en stock : ${p.equipped.chalkMatchesLeft} match(s)</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">${PRO_SHOP_CATALOG.accessories.map(renderItemCard).join('')}</div>
            </div>
        `;
    }

    return `
        <div class="space-y-5 career-fade-in">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <h1 class="text-2xl font-extrabold text-white">Boutique</h1>
                <div class="inline-flex flex-wrap gap-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">${subTabsHTML}</div>
            </div>
            ${contentHTML}
        </div>
    `;
}

/* ==========================================================================
   MODALES : ÉVÉNEMENT NARRATIF, FIN DE SAISON & CONFIRMATION
   ========================================================================== */
function openCareerEventModal() {
    const modal = document.getElementById('career-event-modal');
    const body = document.getElementById('career-event-body');
    if (!modal || !body || typeof career === 'undefined') return;

    const ev = career.data.pendingEvent;
    const out = career.data.lastEventOutcome;

    if (out) {
        const d = out.deltas || {};
        const chips = [
            d.cash ? `${d.cash > 0 ? '+' : ''}${d.cash} €` : null,
            d.fans ? `${d.fans > 0 ? '+' : ''}${d.fans} Fans` : null,
            d.energy ? `${d.energy > 0 ? '+' : ''}${d.energy}% Forme` : null,
            d.morale ? `${d.morale > 0 ? '+' : ''}${d.morale}% Confiance` : null,
            d.health ? `${d.health > 0 ? '+' : ''}${d.health}% Santé` : null,
            d.hype ? `${d.hype > 0 ? '+' : ''}${d.hype} Hype` : null,
            d.xp ? `+${d.xp} XP` : null
        ].filter(Boolean).map(t => `<span class="px-3 py-1 rounded-xl bg-slate-900 border border-slate-700 font-bold text-xs text-amber-300">${t}</span>`).join('');

        const statusLabel = out.riskStatus === 'fail'
            ? `<div class="text-xs font-extrabold uppercase tracking-wider text-red-400">Pari manqué</div>`
            : `<div class="text-xs font-extrabold uppercase tracking-wider text-emerald-400">✓ Décision enregistrée</div>`;

        body.innerHTML = `
            <div class="space-y-4">
                ${statusLabel}
                <h3 class="text-xl font-extrabold text-white">${escapeHtml(out.title)}</h3>
                <p class="text-sm text-slate-200 leading-relaxed">${escapeHtml(out.outcomeText)}</p>
                <div class="flex flex-wrap gap-2">${chips}</div>
                <button onclick="closeCareerEventModal(true)" class="career-btn-primary w-full py-3 rounded-xl font-extrabold text-sm">
                    Continuer →
                </button>
            </div>
        `;
    } else if (ev) {
        const choicesHTML = ev.choices.map((ch, idx) => `
            <button onclick="career.resolveEventChoice(${idx})"
                class="group w-full text-left p-4 rounded-2xl career-card career-card-hover transition-all space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-sm text-white group-hover:text-amber-300 transition-colors">${escapeHtml(ch.label)}</span>
                    <span class="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold shrink-0">${escapeHtml(ch.tag)} →</span>
                </div>
                <div class="text-xs text-cyan-300">${escapeHtml(ch.hint)}</div>
            </button>
        `).join('');

        body.innerHTML = `
            <div class="space-y-4">
                <div class="flex items-center gap-3.5">
                    <div class="w-12 h-12 rounded-2xl bg-slate-950 border border-amber-500/30 flex items-center justify-center text-2xl shrink-0">${ev.icon}</div>
                    <div>
                        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-400">${escapeHtml(ev.speaker)}</div>
                        <h3 class="text-lg font-extrabold text-white">${escapeHtml(ev.title)}</h3>
                    </div>
                </div>
                <p class="text-sm text-slate-200 leading-relaxed">${escapeHtml(ev.description)}</p>
                <div class="space-y-2.5">${choicesHTML}</div>
            </div>
        `;
    } else {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        return;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeCareerEventModal(dismissOutcome = false) {
    const modal = document.getElementById('career-event-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    if (dismissOutcome && typeof career !== 'undefined') {
        career.dismissEventOutcome();
    }
}

function openSeasonSummaryModal() {
    const modal = document.getElementById('career-season-modal');
    const body = document.getElementById('career-season-body');
    const sum = career.data.pendingSeasonSummary;
    if (!modal || !body || !sum) return;

    const p = career.data.player;
    const canRetirePrompt = (p.age >= 32 || sum.year >= 4);

    body.innerHTML = `
        <div class="text-center space-y-5">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/25"><i class="fa-solid fa-flag-checkered text-slate-950 text-2xl"></i></div>
            <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-amber-400">Clôture de Saison · ${p.age} → ${p.age + 1} ans</div>
                <h3 class="text-2xl font-extrabold text-white mt-0.5">Bilan de la Saison ${sum.year}</h3>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-center">
                <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Classement</div><div class="font-display font-extrabold text-3xl text-amber-300">#${sum.finalRank}</div></div>
                <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Titres</div><div class="font-display font-extrabold text-3xl text-white">${sum.titles}</div></div>
                <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Bilan V / D</div><div class="font-display font-extrabold text-3xl text-cyan-300">${sum.wins} / ${sum.losses}</div></div>
                <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Points Merit</div><div class="font-display font-bold text-2xl text-amber-300">${(sum.points || 0).toLocaleString('fr-FR')}</div></div>
                <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Gains Saison</div><div class="font-display font-bold text-2xl text-emerald-300">${(sum.earnings || 0).toLocaleString('fr-FR')} €</div></div>
                <div class="bg-emerald-950/60 border border-emerald-500/40 rounded-2xl p-3.5"><div class="text-xs text-emerald-300">Prime Rang</div><div class="font-display font-bold text-2xl text-emerald-300">+${(sum.endBonus || 0).toLocaleString('fr-FR')} €</div></div>
            </div>
            <p class="text-sm text-slate-300">75% de vos points Order of Merit sont conservés pour la Saison ${sum.year + 1}.</p>
            <div class="flex flex-wrap gap-2.5">
                ${canRetirePrompt ? `
                    <button onclick="document.getElementById('career-season-modal').classList.add('hidden'); openCareerConfirmModal('retire');" class="game-btn-secondary px-4 py-3.5 rounded-2xl font-bold text-xs text-sky-300">
                        Prendre ma retraite
                    </button>
                ` : ''}
                <button onclick="confirmStartNextSeason()" class="career-btn-primary flex-1 py-3.5 rounded-2xl font-extrabold text-sm">
                    Lancer la Saison ${sum.year + 1} →
                </button>
            </div>
        </div>
    `;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function confirmStartNextSeason() {
    const modal = document.getElementById('career-season-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    career.startNextSeason();
}

function openCareerConfirmModal(actionType, slotId = null) {
    pendingConfirmAction = actionType;
    pendingConfirmSlotId = slotId;
    const modal = document.getElementById('career-confirm-modal');
    const title = document.getElementById('career-confirm-title');
    const desc = document.getElementById('career-confirm-desc');
    if (!modal || !title || !desc) return;

    if (actionType === 'forfeit') {
        title.textContent = 'Abandonner le tournoi en cours ?';
        desc.textContent = 'Vous déclarerez forfait (0 €, 0 XP et malus Merit si éliminé au 1er tour) et avancerez à la semaine suivante.';
    } else if (actionType === 'delete_slot') {
        const slotNum = (slotId || 'slot_1').replace('slot_', '');
        title.textContent = `Supprimer la sauvegarde #${slotNum} ?`;
        desc.textContent = 'Cette carrière sera définitivement effacée de cet emplacement. Les autres emplacements restent intacts.';
    } else if (actionType === 'retire') {
        title.textContent = 'Annoncer votre retraite sportive ?';
        desc.textContent = 'Votre carrière sera clôturée et transformée en Carte Destin Hall of Fame avec tout votre palmarès.';
    } else if (actionType === 'reset') {
        title.textContent = 'Créer une nouvelle carrière ?';
        desc.textContent = 'La carrière de cet emplacement sera effacée pour repartir du studio de création (départ 1★).';
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeCareerConfirmModal() {
    pendingConfirmAction = null;
    pendingConfirmSlotId = null;
    const modal = document.getElementById('career-confirm-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

function executeCareerConfirmAction() {
    const action = pendingConfirmAction;
    const slotId = pendingConfirmSlotId;
    closeCareerConfirmModal();
    if (action === 'forfeit') {
        career.forfeitTournament();
    } else if (action === 'delete_slot' && slotId) {
        career.deleteSaveSlot(slotId, false);
    } else if (action === 'retire') {
        career.retireCareer();
    } else if (action === 'reset') {
        career.resetCareer();
        renderCareerHub();
    }
}

function renderRetirementDestinyHTML() {
    const p = career.data.player;
    const sum = p.retirementSummary || {
        verdict: career.computeDestinyVerdict(),
        startAge: p.startAge || 17,
        endAge: p.age || 18,
        seasonsPlayed: career.data.season.year || 1,
        bestRank: (p.records && p.records.bestRank) || CAREER_RANKING_SIZE,
        titles: (p.trophies || []).length,
        majors: 0,
        matchesWon: (p.records && p.records.matchesWon) || 0,
        matchesPlayed: (p.records && p.records.matchesPlayed) || 0,
        total180s: (p.records && p.records.total180s) || 0,
        highestCheckout: (p.records && p.records.highestCheckout) || 0,
        bestAvg: (p.records && p.records.bestAvg) || 0,
        careerEarnings: (p.records && p.records.careerEarnings) || 0,
        fans: p.fans || 0,
        timeline: career.data.careerTimeline || []
    };
    const v = sum.verdict || { grade: 'B', title: 'Joueur du Tour', badgeColor: 'bg-slate-800 text-white', quote: '' };
    const country = career.getCountry();
    const origin = career.getOrigin();

    return `
        <div class="max-w-3xl mx-auto p-5 sm:p-8 career-fade-in space-y-6">
            <div class="career-surface rounded-3xl p-6 sm:p-8 border border-amber-500/40 space-y-6 text-center">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Hall of Fame · Carte Destin
                </div>

                <div class="space-y-2">
                    <div class="text-3xl">${country.flag}</div>
                    <h1 class="text-2xl sm:text-3xl font-extrabold text-white">${escapeHtml(career.getDisplayName())}</h1>
                    <p class="text-xs sm:text-sm text-slate-400">${escapeHtml(origin.name)} · ${sum.startAge} → ${sum.endAge} ans (${sum.seasonsPlayed} saison${sum.seasonsPlayed > 1 ? 's' : ''})</p>
                </div>

                <div class="career-card rounded-2xl p-5 space-y-2 border border-white/10">
                    <div class="inline-flex items-center gap-2 px-3.5 py-1 rounded-xl font-display font-extrabold text-xl ${v.badgeColor}">
                        Rang ${escapeHtml(v.grade)} · ${escapeHtml(v.title)}
                    </div>
                    <p class="text-sm text-slate-200 italic pt-1">« ${escapeHtml(v.quote)} »</p>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Meilleur rang</div><div class="font-display font-extrabold text-3xl text-amber-300">#${sum.bestRank}</div></div>
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Titres (Majeurs)</div><div class="font-display font-extrabold text-3xl text-white">${sum.titles} <span class="text-base text-slate-400">(${sum.majors})</span></div></div>
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Victoires / Matchs</div><div class="font-display font-extrabold text-3xl text-sky-300">${sum.matchesWon}/${sum.matchesPlayed}</div></div>
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Total 180s</div><div class="font-display font-extrabold text-2xl text-amber-400">${sum.total180s}</div></div>
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Max Checkout</div><div class="font-display font-extrabold text-2xl text-emerald-300">${sum.highestCheckout}</div></div>
                    <div class="career-card rounded-2xl p-3.5"><div class="text-xs text-slate-400">Gains totaux</div><div class="font-display font-extrabold text-2xl text-emerald-300">${(sum.careerEarnings || 0).toLocaleString('fr-FR')} €</div></div>
                </div>

                ${sum.timeline && sum.timeline.length > 0 ? `
                    <div class="text-left space-y-2 pt-2">
                        <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Moments marquants</div>
                        <div class="space-y-1.5 border-l-2 border-amber-500/40 pl-3.5">
                            ${sum.timeline.slice(-8).map(ms => `
                                <div class="text-xs text-slate-300">
                                    <strong class="text-amber-300">${ms.age} ans</strong> · ${escapeHtml(ms.title)}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <div class="flex flex-wrap gap-2.5 pt-2">
                    <button onclick="openCareerConfirmModal('reset')" class="career-btn-primary flex-1 py-3 px-4 rounded-xl font-extrabold text-sm">
                        Nouveau Destin
                    </button>
                    <button onclick="openSaveManager()" class="game-btn-secondary px-4 py-3 rounded-xl font-semibold text-sm text-amber-300">
                        Sauvegardes
                    </button>
                    <button onclick="closeCareerHub()" class="game-btn-secondary px-4 py-3 rounded-xl font-semibold text-sm">
                        ← Partie libre
                    </button>
                </div>
            </div>
        </div>
    `;
}
