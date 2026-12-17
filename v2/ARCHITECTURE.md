# DARTS PRO v2 — Architecture & contrat entre équipes

Ce document est **la loi** du projet. Chaque équipe (agent) ne modifie QUE ses fichiers.
Si le contrat doit changer, ne modifie pas le fichier d'une autre équipe : écris la demande
dans ton rapport final, le producteur tranchera.

## Vision (ordre de priorité du client)
1. **Un gameplay fun** : le lancer doit être satisfaisant, lisible, avec de la tension
   (checkout, match dart) et de la maîtrise (on progresse en jouant).
2. **Une interface lisible et attrayante** : pendant un match, l'écran = la cible + un
   tableau de score façon retransmission TV. Rien d'autre. Les options vont dans les menus.
3. **Un mode carrière réaliste** façon NBA 2K / UFC (phase 2, design d'abord).

La v1 (dossier parent `../js`, `../index.html`) reste intacte : c'est une référence.
Réutilise ce qui est bon (géométrie de la cible, table de checkout, sons), jette le reste.

## Contraintes techniques (non négociables)
- HTML + CSS + JavaScript vanilla, **scripts classiques** (pas d'ES modules, pas de build).
- **Le jeu doit marcher en ouvrant `v2/index.html` directement (file://)**.
- **Aucune ressource externe** : pas de CDN, pas de Google Fonts, pas de Font Awesome.
  Polices système, icônes en SVG inline ou caractères.
- Chaque fichier est une IIFE qui attache son API sur `window.DP` :
  ```js
  (function (DP) { 'use strict'; /* ... */ DP.Rules = { ... }; })(window.DP);
  ```
- Tout le texte visible est en **français**.
- Code défensif aux frontières : si un module d'une autre équipe n'existe pas encore,
  ton code ne doit pas planter (`if (DP.Audio) ...`).
- Pas de `console.log` laissés en production (console.warn pour les vraies erreurs).

## Ordre de chargement (index.html)
```
js/bus.js            (producteur)  DP, DP.bus, DP.Settings, DP.util
js/core/constants.js (gameplay)    géométrie cible, checkouts (globals v1 conservés)
js/core/rules.js     (gameplay)    DP.Rules
js/core/aim.js       (gameplay)    DP.Aim
js/core/ai.js        (IA)          DP.AI
js/core/match.js     (gameplay)    DP.Match
js/render/board.js   (visuel)      DP.Board
js/render/fx.js      (visuel)      DP.FX
js/render/renderer.js(visuel)      DP.Render
js/audio/voice-pack.js (son)       DP.VoicePack (voix d'arbitre enregistrée : catalogue, IndexedDB, effet)
js/audio/audio.js    (son)         DP.Audio
js/ui/hud.js         (UI)          DP.HUD
js/ui/voice-studio.js (son)        DP.VoiceStudio (fenêtre « Studio voix »)
js/ui/menus.js       (UI)          DP.UI
js/main.js           (producteur)  démarrage
```
Pas d'autre fichier JS sans accord du producteur (garde ton code dans tes fichiers).

## Propriété des fichiers
| Équipe | Fichiers |
|---|---|
| Producteur | `js/bus.js`, `js/main.js`, `ARCHITECTURE.md` |
| Gameplay | `js/core/constants.js`, `js/core/rules.js`, `js/core/aim.js`, `js/core/match.js` |
| IA adversaires | `js/core/ai.js` |
| Visuel | `js/render/board.js`, `js/render/fx.js`, `js/render/renderer.js` |
| Son | `js/audio/audio.js`, `js/audio/voice-pack.js`, `js/ui/voice-studio.js`, `css/voice-studio.css` |
| UI / UX | `index.html`, `css/app.css`, `js/ui/hud.js`, `js/ui/menus.js` |
| Carrière | `docs/CARRIERE.md` (design uniquement en phase 1) |

## Repère de la cible
Coordonnées **normalisées** : centre = (0,0), `1.0` = bord extérieur de l'anneau double,
x vers la droite, **y vers le bas**. Le 20 est en haut (y négatif).
Anneaux : voir `RINGS` dans `constants.js`.

## Bus d'événements (`js/bus.js`)
`DP.bus.on(evt, fn)` → renvoie une fonction de désabonnement. `DP.bus.emit(evt, payload)`.

Événements émis par **Match** (gameplay) — c'est la seule source de vérité du jeu :
| Événement | Payload |
|---|---|
| `match:start` | `{ view }` |
| `turn:start` | `{ playerIndex, isAI }` |
| `dart:thrown` | `{ playerIndex, dartIndex, target:{x,y}, durationMs }` — `target` = point d'impact final déjà calculé. Le rendu anime le vol pendant `durationMs`, puis Match émet `dart:landed`. |
| `dart:landed` | `{ playerIndex, dartIndex, x, y, hit, bust, checkout }` |
| `visit:end` | `{ playerIndex, darts:[hit], total, bust }` |
| `leg:won` | `{ playerIndex, legs:[a,b], checkout, darts }` |
| `match:won` | `{ winnerIndex, view }` |
| `moment` | `{ type, playerIndex, text, value }` — temps forts pour FX/son/commentaires |
| `state:changed` | `{ view }` — l'UI se redessine à partir de `view` |

Types de `moment` connus (on peut en ajouter, les récepteurs ignorent l'inconnu) :
`180`, `ton` (100+), `ton40` (140+), `bull`, `triple20`, `checkout`, `high-checkout` (100+),
`bust`, `match-dart` (le joueur peut gagner le match avec cette fléchette),
`leg-dart`, `miss-board`, `bounce-out`, `nine-darter-alive`, `streak`.

`hit` = `{ ring, number, multiplier, points, label, isDouble }` où
`ring ∈ 'miss' | 'bounce' | 'single' | 'double' | 'triple' | 'outer-bull' | 'bull'`,
`label` lisible : `"T20"`, `"D16"`, `"18"`, `"25"`, `"BULL"`, `"RATÉ"`, `"REBOND"`.

Événements émis par **Aim** (gameplay) : `aim:charge-start`, `aim:release { quality }`
(`quality ∈ 'perfect'|'good'|'ok'|'bad'`) — pour le son et les FX.

Événements émis par **UI** : `ui:screen { name }` (`'menu'|'setup'|'match'|'results'|'pause'`).

## API publiques

### DP.Rules (gameplay)
- `evaluateHit(x, y, opts?) → hit` (opts.bounceChance pour les rebonds sur le fil)
- `targetPoint(code) → {x,y}` — centre d'une zone : `'T20'`, `'D16'`, `'S5'`, `'BULL'`, `'25'`
- `scatter(target, spread) → {x,y}` — tirage aléatoire autour d'une cible (distribution gaussienne,
  `spread` = écart-type en unités normalisées). **Utilisé par le joueur ET l'IA** → même physique.
- `checkoutRoute(score, doubleOut) → string|null` (ex. `"T20 T20 D20"`)

### DP.Aim (gameplay) — le lancer du joueur humain
- `attach(canvas)` : branche la souris/le tactile (utilise `DP.Board.toNormalized`).
- `getState() → { enabled, x, y, spread, charging, charge, sweet:{from,to}, quality, pressure }`
  - `x,y` : position du réticule (avec le tremblement), `spread` : rayon (normalisé) du
    cercle où la fléchette va probablement tomber → le rendu le dessine. C'est la clé de la
    lisibilité : **le joueur voit sa zone de dispersion.**
  - `charge` 0..1 pendant la charge, `sweet` = fenêtre de timing idéale.
- `setEnabled(bool)`, `setProfile({ stability, focus, clutch })` (0..100, 70 par défaut — servira à la carrière).
- Quand le joueur lâche : Aim appelle `DP.Match.throwDart({x,y})` avec le point d'impact final.

### DP.AI (IA)
- `profiles` : liste `[{ id, name, nickname, level, avg, style, color }]` (adversaires fictifs, noms inventés)
- `planDart(context) → { aim:{x,y}, code, landing:{x,y}, thinkMs }`
  `context = { mode, score, dartsLeft, doubleOut, profile, visit, legDartsThrown, modeData }`.
  modeData X01 `{ opponentScore, legs, legsToWin, myIndex }`, cricket `{ marks, opponentMarks, points, opponentPoints }`,
  atc `{ target, ring?, multiplierAdvances? }`. Retour enrichi : `intent`, `checkoutAttempt`, `spread`, `pressure`.
  Profils : `{ id, name, nickname, country, countryCode, flag, level, avg, checkoutPct, style, color, bio, spread, doubleMul }`.
  Extras : `resolveProfile({avg, checkoutPct, style, clutch})` (profils générés pour la carrière), `describeForm(id)`, `bestTarget(...)`.
- `simulateMatch(a, b, { legsToWin, startScore, log })` → résultat ; avec `log:true`, ajoute
  `visits:[{ leg, player, scoreBefore, darts:[label], total, bust }]` (pour les Temps forts de la carrière).
  L'IA choisit sa cible comme un vrai joueur (T20, redirection T19, route de checkout,
  set-up), puis `landing = DP.Rules.scatter(...)` selon son niveau et la pression.

### DP.Match (gameplay)
- `start(config)` ; `config = { mode:'x01'|'cricket'|'atc'|'practice', startScore:501, doubleOut:true, legsToWin:3, players:[{ name, isAI, aiProfileId }] }`
  - (ajout carrière) `players[i].profile` : objet profil IA complet (prioritaire sur `aiProfileId`,
    peut contenir `clutch` 0..100 pour les rivaux) ; `config.initial` optionnel pour démarrer d'un
    état en cours (« Temps forts ») : `{ scores:[a,b], legs:[a,b], currentPlayer, startingPlayer }`.
- `throwDart({x,y})` : seul point d'entrée d'un lancer (humain via Aim, IA en interne).
- `getView()` → instantané en lecture seule pour l'UI :
  ```
  { mode, modeLabel, phase: 'aiming'|'flying'|'ai-turn'|'visit-end'|'leg-over'|'match-over',
    legsToWin, currentPlayer, winner,
    players:[{ name, isAI, color, score, legs, average, dartsThrown, lastVisit,
               checkout, isActive, stats:{ s180, tons, highestCheckout, doublesHit, doublesThrown, first9avg }, modeData }],
    visit:[ hit ], visitTotal, banner }
  ```
- `pause()`, `resume()`, `abandon()`, `rematch()`.

### DP.Board / DP.Render / DP.FX (visuel)
- `DP.Board.toNormalized(clientX, clientY) → {x,y}` et `toScreen(x,y) → {x,y}` (px CSS du canvas).
- `DP.Render.init(canvas)` : démarre sa boucle `requestAnimationFrame`, lit `DP.Aim.getState()`
  chaque frame, écoute le bus pour animer vols, impacts, temps forts.
- `DP.Render.themes` `[{id,label}]`, `DP.Render.setTheme(id)`.
- `DP.FX` : particules, secousse caméra, slow-motion, zoom sur match dart.
  Exposé aussi : `DP.FX.shake()`, `excite()`, `slowMotion()`, `confetti()` ;
  `DP.Board.zoneCenter()`, `segmentAt()`, `toCanvas()` (px internes du canvas, pour le dessin).
- Événement `ai:aim { playerIndex, aim, code }` (Match) : le rendu montre où vise l'IA.

### DP.Audio (son)
- `init()` (au premier geste utilisateur), `setEnabled(bool)`, `setCrowd(bool)`, `setCommentary(bool)`.
- Écoute le bus (`dart:landed`, `moment`, `aim:release`, `match:won`...) — aucun autre module ne
  l'appelle directement (hors studio voix et bouton « Tester » des options).
- Commentateur : joue la voix enregistrée par le joueur (`DP.VoicePack.plan`) si toute l'annonce est
  enregistrée (les noms de joueurs sont alors omis), sinon synthèse vocale du navigateur.
- Studio : `playVoice(clips, { raw })` → `{ duration, muted, stop }` (avec l'effet de salle, ou brut),
  `stopVoice()`, `announce(key, args)` (annonce de test), `getContext()`, `preview(name)`.

### DP.VoicePack (son) — voix d'arbitre enregistrée
- Catalogue : `groups` (`essentiel` 8, `nombres` 28, `finesse` 2 facultatifs, `entiers` 10 facultatifs),
  `items`, `item(id)`, `count(groupId?) → { recorded, total }`, `has(id)`, `isReady(id)` (effet calculé).
- Recomposition : `compose(key, args, has) → { steps:[{id, join}] | null, missing }` (pure),
  `plan(key, args) → [{ id, join, buffer }] | null`, `describe(key, args)`. Clés : `gameOn`, `score [n]`,
  `bust`, `require [name, n]`, `leg [name, checkout]`, `match [name]`, `nine`. Les nombres entiers
  enregistrés (`f26`, `f140`…) passent avant la recomposition (`n100` + `n30` + `n7` pour 137).
- Stockage : IndexedDB `dp2-voice` / `clips` (`{ id, sr, pcm:Int16Array, at }`, prise déjà débarrassée
  de ses silences). `load()`, `save(id, float32, sr) → { ok, reason, duration }`, `remove(id)`, `clear()`,
  `exportPack() → Blob` (JSON `darts-pro-voix`), `importPack(text) → nombre importé`.
- Effet : `getFx()/setFx({ grave, salle, micro })` (0..100, réglage `voiceFx` de DP.Settings).
  Traitement hors ligne (transposition plus grave sans changer le tempo, EQ, saturation, compression)
  puis réverbe de grande salle + écho de sono en direct dans DP.Audio (`liveParams()`).
- Événements émis : `voice:changed { id }`, `voice:processed`.

### DP.VoiceStudio (son)
`open()`, `close()`, `isOpen()` : fenêtre superposée (enregistrement micro via getUserMedia +
MediaRecorder, vumètre, curseurs d'effet, test d'annonce, export/import). Ouverte depuis Options et le
lien « Studio voix » du menu principal (data-action `voice-studio` dans menus.js).

### DP.HUD / DP.UI (UI)
- `DP.UI.init()` : construit les écrans (menu, configuration de partie, match, pause, résultats,
  options, aide). `DP.UI.show(name)`.
- `DP.HUD` : scoreboard TV pendant le match, à partir de `Match.getView()` sur `state:changed`.
- Options persistées via `DP.Settings`.

### DP.Settings (producteur, dans bus.js)
`DP.Settings.get(key)`, `DP.Settings.set(key, value)` → localStorage `dp2.settings`, émet
`settings:changed { key, value }`. Clés : `sound`, `crowd`, `commentary`, `theme`, `aimAssist`
(`'large'|'normal'|'pro'`), `playerName`, `voiceFx` (`{ grave, salle, micro }`, studio voix).

## Tester
- Toujours : `node --check <ton fichier>` pour la syntaxe. Pour la logique pure (règles, IA,
  match), écris des tests jetables avec Node dans le scratchpad (simule `window = globalThis`
  et charge les fichiers dans l'ordre avec `vm`/`eval`). Ne laisse aucun fichier de test dans `v2/`.
- Le navigateur intégré ne charge pas les scripts locaux en `file://`. Un serveur local sera
  peut-être disponible sur `http://localhost:8765/v2/index.html` (le producteur le démarre si
  le client l'autorise). S'il répond, teste là **dans ton propre onglet** (`tabs_create`),
  regarde la console et fais des captures. S'il ne répond pas, ne lance PAS de serveur
  toi-même : contente-toi des vérifications Node et signale-le dans ton rapport.
Les autres équipes travaillent en même temps : il est normal que leurs parties soient
absentes ou incomplètes pendant que tu travailles.
