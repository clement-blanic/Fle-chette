# Carrière — contrat technique du jalon 1 (« De la ligue à la carte »)

Complète `ARCHITECTURE.md` (toujours valable) et s'appuie sur le design `docs/CARRIERE.md`
(sections 3 à 13). En cas de conflit, **ce fichier gagne** pour le jalon 1.

## Choix du producteur (questions client non tranchées → valeurs par défaut)
- **Rythme** : saison pro courte de **16 semaines** ; « Temps forts » proposé par défaut
  (Jouer pour les finales, rival, matchs qui donnent une carte ; Simuler pour un adversaire
  beaucoup plus faible).
- **Narration** : légère mais présente dès le jalon 1 : mentor (« Le Prof »), un rival issu du bar
  (Karim), interviews à 3 tons après les gros matchs, fil d'actu.
- **Réalisme** : on peut rater l'École et perdre sa carte, mais il y a toujours une 2e chance
  (saison Challenge, puis École l'année suivante).

## Périmètre du jalon 1
1. Création du joueur en 3 étapes : identité (prénom, nom, surnom, pays), style (4), origine (3).
2. **Prologue** — Ligue du jeudi : 2 matchs de bar (501, premier à 2).
3. **Acte 1 — La Route** : 8 semaines, opens régionaux (32 joueurs) + soirées de ligue,
   objectif : réunir les 450 € de l'École (la patronne du bar peut avancer les frais une fois).
4. **Acte 2 — L'École** : 4 journées KO (64 joueurs). Une carte au vainqueur de chaque journée,
   et aux 8 premiers du classement à points de l'École.
5. **Saison pro** (16 semaines) : Série Atlas (64 joueurs), 2 Atlas Europa (48), Mondial en
   legs (semaine 16), semaines libres (s'entraîner / se reposer). Sans carte → **saison
   Challenge** (12 semaines, top 2 = carte), puis nouvelle École. Les saisons s'enchaînent
   (même gabarit) ; carte valable 2 saisons, top 64 de l'OoM requis pour la garder.
6. Classement **OoM** = prize money sur 2 saisons glissantes (le monde est amorcé avec des gains
   fictifs pour les 2 saisons précédentes).
7. Chaque match du joueur : **Jouer / Temps forts / Simuler**. Les autres matchs du tableau
   sont simulés avec `DP.AI.simulateMatch`.
8. 5 compétences (Scoring, Doubles, Rythme, Sang-froid, Endurance), XP gagnée en match,
   écran d'après-match à barres. Jauges Forme et Confiance (0..100).
9. Hub 1 écran + Calendrier + Classement + Fiche joueur. 1 emplacement de sauvegarde
   (`localStorage['dp2.career.slot1']`), bouton « Nouvelle carrière ».
Hors jalon 1 : spécialités/badges, sets, double-in, exercices jouables, sponsors, matériel,
walk-on, coach, vieillissement.

## Fichiers et propriétaires
| Équipe | Fichiers | Objet global |
|---|---|---|
| Moteur carrière | `js/career/career-data.js`, `js/career/career-engine.js` | `DP.CareerData`, `DP.Career` |
| Pont match & temps forts | `js/career/career-match.js` | `DP.CareerMatch` |
| Contenu & narration | `js/career/career-content.js`, `js/career/career-story.js` | `DP.CareerContent`, `DP.CareerStory` |
| UI carrière | `js/ui/career-screens.js`, `css/career.css` + petites modifs de `index.html`, `js/ui/menus.js`, `js/ui/hud.js`, `css/app.css` | `DP.CareerUI` |
| Équilibrage lancer | `js/core/aim.js` (+ `js/core/match.js` si nécessaire) | — |

Ordre de chargement (index.html, après `js/ui/menus.js`, avant `js/main.js`) :
```
js/career/career-data.js
js/career/career-content.js
js/career/career-engine.js
js/career/career-story.js
js/career/career-match.js
js/ui/career-screens.js
```
et `<link rel="stylesheet" href="css/career.css">` après `app.css`.
`main.js` (producteur) appelle `DP.CareerUI.init()` s'il existe.

Toutes les règles de `ARCHITECTURE.md` s'appliquent (IIFE sur `window.DP`, aucun réseau,
français, code défensif si un module manque, pas de console.log, tests Node dans le scratchpad).

## Données de contenu — `DP.CareerContent` (Contenu & narration)
```js
DP.CareerContent = {
  countries: [{ code:'FR', name:'France', color:'#2b59c3' }],         // pastilles CSS, pas d'emoji
  styles:  [{ id:'scorer'|'finisher'|'metronome'|'iceman', label, desc,
              skills:{ scoring, doubles, rhythm, nerve, stamina } }],   // compétences de départ (35..50)
  origins: [{ id, label, desc, skillBonus:{...}, money, fame }],        // 3 origines
  pros: [ProSeed],          // ~70 joueurs FICTIFS : ~40 pros, ~15 Challenge, ~15 amateurs/bar
  namePools: { FR:{ first:[...], last:[...] }, ... },                   // pour générer les tableaux
  cast: { mentor:{ name:'Le Prof', ... }, rival:{ proId:'karim', ... }, barOwner:{ name } }
};
ProSeed = { id, firstName, lastName, nickname, country, age,
            style: 'scoreur'|'finisseur'|'régulier'|'irrégulier'|'nerveux'|'showman',   // styles DP.AI
            avg, checkoutPct, clutch, tier:'pro'|'challenge'|'amateur',
            personality:'cold'|'showman'|'gentleman'|'brash', color, bio }
```
Niveaux visés (doc §15) : bar 35-55, régional 50-65, École 60-80, Challenge 65-82, Série 78-98,
top 16 95-105. Le rival Karim commence au bar (~52) et progresse en même temps que le joueur
(le moteur fait monter son `avg` chaque saison).

## Narration — `DP.CareerStory` (Contenu & narration)
Fonctions pures ou presque : elles reçoivent la sauvegarde et la modifient / renvoient des choses.
Le moteur les appelle si `DP.CareerStory` existe.
- `onCareerCreated(save)` — messages d'accueil (patronne, mentor).
- `onWeekStart(save)` → ajoute 0-1 message dans `save.story.inbox` et 0-2 lignes dans `save.story.feed`
  (mentor qui commente tes stats réelles, rival qui provoque, actu du circuit).
- `onMatchResolved(save, record, ctx)` → met à jour la rivalité (`save.story.rival`), mémorise les
  faits marquants (match darts ratés, gros finish, défaite en finale…), renvoie
  `{ interview: Interview|null, headline: string|null }`.
- `getRivalQuote(save)` → réplique du rival qui cite un vrai souvenir (`save.story.rival.memories`).
- `applyInterviewChoice(save, interviewId, choiceId)` → applique les effets, renvoie un texte de retombée.
```js
Interview = { id, context, question, choices:[{ id:'humble'|'neutral'|'showman', text,
              effects:{ confidence, fame, image, rivalIntensity } }] }
Message   = { id, from:'mentor'|'rival'|'bar'|'press'|'circuit', title, body, week, season, read:false }
```

## Moteur — `DP.CareerData` + `DP.Career` (Moteur carrière)
`DP.CareerData` : gabarits d'événements, calendriers (prologue, acte 1, École, saison pro,
saison Challenge), formats, prize money, frais, règles d'XP et d'équilibrage chiffrées.

`DP.Career` — seule source de vérité de la sauvegarde ; émet `career:changed` sur le bus à chaque
modification.
- `exists()`, `load()`, `save()`, `reset()`, `create(form)` ;
  `form = { firstName, lastName, nickname, country, style, origin }`.
- `get()` → la sauvegarde (lecture seule par convention). Forme proche de `CARRIERE.md` §11,
  champs minimum : `version, seed, clock{season,week,act,phase}, player{…, skills, skillXp, form,
  confidence, fame, image, money, status{tier, card}, provenStats}, world{pros}, ledger,
  calendar, activeEvent, story{rival, flags, inbox, feed}, history{matches, titles, seasons, records}`.
- **Hub** : `getHub()` →
  ```
  { header:{ name, nickname, country, rankLabel, rank, rankDelta, money, form, confidence, tierLabel },
    chapter: { act, title } | null,            // écran de chapitre à montrer une fois (puis ackChapter())
    next: { kind:'event'|'free'|'school'|'season-end', title, subtitle, stake, costs:[label],
            actions:[{ id:'go'|'train'|'rest'|'continue', label, primary, disabled, reason }] },
    objective: { label, progress:0..1, detail },
    message: Message|null, unread:number,
    upcoming: [{ week, title, note }] }
  ```
- Actions de semaine : `doAction(id, arg)` — `'go'` (entrer dans l'événement de la semaine),
  `'train'` (arg = compétence → XP fixe, Forme −), `'rest'` (Forme +), `'continue'` (passer).
  `ackChapter()`, `markMessageRead(id)`.
- **Événement en cours** : `getEventView()` →
  ```
  { event:{ id, name, tier, city, field, tv }, roundIndex, rounds:[name],
    path:[{ round, oppId, oppName, result:'W'|'L'|null, legs:[a,b], mode }],
    next: MatchSetup|null, done:boolean, eliminated:boolean, prizeSecured, nextPrize }
  MatchSetup = { matchId, round, legsToWin, startScore:501, doubleOut:true,
                 opponent:{ id, name, nickname, country, rank, avg, checkoutPct, isRival, quote },
                 h2h:{ w, l }, stake, suggestedMode:'play'|'highlights'|'sim',
                 aiProfile }   // objet prêt pour players[1].profile (via DP.AI.resolveProfile)
  ```
- `resolvePlayerMatch(record)` → applique le résultat (XP, Forme, Confiance, argent, rivalité via
  CareerStory, simulation des autres matchs du tour), renvoie le **PostMatch** :
  ```
  { won, legs:[a,b], opponentName, avg, doubles:{hit,thrown}, highestCheckout, s180,
    bars:[{ skill, label, from, to, xpFrom, xpTo, xpMax, reason }],      // 2-3 barres
    money, rankBefore, rankAfter, confidenceDelta, formDelta,
    interview: Interview|null, headline, eventDone, eliminated, title:boolean }
  ```
- `simulatePlayerMatch()` → construit un `MatchRecord` avec le **niveau prouvé** (§6.3) puis
  appelle `resolvePlayerMatch`.
- `leaveEvent()` (fin de l'événement → retour hub, semaine suivante).
- `getCalendar()`, `getRankings({ list:'oom'|'school'|'challenge', around:'player'|number })`,
  `getPlayerSheet()` (compétences, XP, note, moyenne réelle, % doubles, records, palmarès).
- `buildAimProfile(view)` → `{ stability, focus, clutch }` selon `CARRIERE.md` §12.2 (sans badges).
- XP : règles §7.1, converties depuis le `MatchRecord` (le moteur ne lit pas le bus).

## Pont match — `DP.CareerMatch` (Pont match & temps forts)
- `start(setup, mode)` avec `mode ∈ 'play'|'highlights'` :
  - `'play'` : `DP.Match.start({ mode:'x01', startScore, doubleOut, legsToWin, players:[
      { name: joueur, isAI:false }, { name, isAI:true, profile: setup.aiProfile } ] })`.
  - `'highlights'` : simule avec `DP.AI.simulateMatch(joueurProfil, setup.aiProfile, { legsToWin, log:true })`
    où `joueurProfil = DP.AI.resolveProfile({ avg: niveauProuvé, checkoutPct, style })`, choisit 2 à 4
    moments (§6.2 : checkout décisif, match dart, sauver sa peau, belle), et pour chacun lance
    `DP.Match.start({..., legsToWin: 1?, initial:{ scores, legs, currentPlayer, startingPlayer } })`.
    Le résultat réel remplace le leg simulé ; les legs suivants sont resimulés.
    Entre deux moments, émet `career:highlight { index, total, title, text, scoreLine }` et attend
    `DP.CareerMatch.next()` (l'UI affiche une carte de transition et appelle `next()`).
  - Sur chaque `turn:start` humain : `DP.Aim.setProfile(DP.Career.buildAimProfile(view))`.
    À la fin, remet le profil par défaut (`{70,70,70}`).
  - Collecte sur le bus pendant le match : volées, 180, tons, 140+, doubles tentés/réussis (et sous
    pression), match darts convertis, belles gagnées, breaks, qualités de lâcher (`aim:release`),
    legs joués, meilleur finish.
  - Émet `career:match-start { setup, mode }` puis, à la fin, `career:match-end { record }` et
    appelle `DP.Career.resolvePlayerMatch(record)` → émet `career:postmatch { post }`.
- `abandon()`.
- `MatchRecord` : forme de `CARRIERE.md` §11 + `stats:{ visits, s180, tons, ton40s, highestCheckout,
  dbl:{hit,thrown,pressureHit}, matchDarts:{hit,thrown}, decidersWon, breaks, releases:{perfect,good,ok,bad},
  legsPlayed, avg, first9avg }`.
- Pendant un match carrière, le HUD affiche le contexte via `DP.HUD.setContext({ eventName, round,
  stake })` (appelé par le pont si la fonction existe) et `DP.HUD.setContext(null)` à la fin.
- Hors match carrière, le pont n'écoute rien (désabonnement propre).

## UI — `DP.CareerUI` (UI carrière)
- `init()`, `open()` (depuis le bouton Carrière du menu, plus « Bientôt »).
- Écrans : création (3 étapes + aperçu), **hub** (§10.2), chapitre d'acte (plein écran, passable),
  calendrier, classement, fiche joueur, événement (« ton chemin », §10.4), avant-match (§10.3,
  choix Jouer / Temps forts / Simuler), transition de temps fort (`career:highlight`), après-match
  à barres (§10.5), interview (3 choix), lecture d'un message, fin de saison.
- Pendant un match carrière : l'écran match normal (HUD) ; les résultats standard sont remplacés
  par l'après-match carrière (écouter `career:postmatch`). Pause → « Abandonner le match » =
  défaite.
- Lisibilité d'abord : **un écran = une question**, 4 valeurs permanentes max dans l'en-tête,
  profondeur 2 clics max (doc §10.1).

## Équilibrage du lancer (équipe Équilibrage)
Aujourd'hui `DP.Aim` donne ~82 de moyenne avec un profil à 30 et ~123 à 95 (timing parfait) : la
carrière serait trop facile au bar. Cibles **pour un humain au timing correct mais imparfait** :
compétences 40 → moyenne ~50-55 ; 60 → ~70 ; 75 → ~85 ; 90 → ~100. **Le profil par défaut
(70/70/70) de la partie rapide doit garder une sensation proche d'aujourd'hui** (ne pas rendre la
partie rapide plus dure).

## Événements de bus ajoutés
`career:changed`, `career:match-start`, `career:highlight`, `career:match-end`, `career:postmatch`.

## Tester
Serveur local : `http://localhost:8765/v2/index.html` (déjà lancé par le producteur — ne lance
jamais de serveur). Ton propre onglet (`tabs_create`). Tests Node dans
`/private/tmp/claude-501/s/371567188781/scratchpad/career/<ton-équipe>/`, rien de jetable dans `v2/`.
Pour tester seul, utilise des replis (si `DP.Career` n'existe pas encore, simule ses retours).
