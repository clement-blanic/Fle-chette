# DARTS PRO v2 — Mode Carrière « La Route » (document de design)

> Statut : **design phase 1**, aucune ligne de code. Implémentation en phase 2, après le gameplay et l'UI.
> Contrat technique de référence : `v2/ARCHITECTURE.md`. Tous les noms de circuits, tournois,
> salles, joueurs et marques ci-dessous sont **inventés**.

---

## La carrière en 10 points

1. **Tu incarnes un joueur, pas un tableur.** On part d'une ligue de bar un jeudi soir. On finit
   (peut-être) champion du monde. Toutes les étapes du vrai circuit sont là : opens régionaux,
   **École de qualification**, circuit Challenge, **carte pro de 2 ans**, Série Pro, tournois
   européens, majors télévisés, Mondial en sets.
2. **Classement réaliste : l'argent gagné sur 2 ans glissants.** Chaque semaine a donc un enjeu
   concret, du genre « tu défends 3 200 € gagnés ici il y a deux ans ». Hors du top 64 au bout des
   2 ans, tu perds ta carte et tu retournes à l'École.
3. **Trois façons de jouer chaque match : Jouer / Temps forts / Simuler.** « Temps forts » simule
   le match et te donne la main 2 à 4 fois, aux moments qui comptent : checkout décisif, match dart,
   break à sauver. Le jeu propose le bon choix par défaut, et les finales ou les matchs contre un
   rival se jouent en entier.
4. **On progresse en faisant les choses.** Tu rentres des doubles, ta compétence Doubles monte.
   Tu claques des 180, ton Scoring monte. L'écran d'après-match montre exactement pourquoi. La
   simulation utilise ta **moyenne réelle** : bien jouer rend aussi les matchs simulés meilleurs.
5. **Cinq compétences lisibles et des spécialités à débloquer** (façon badges 2K), par exemple
   « Double favori D16 » ou « Big Fish 170 ». On les débloque en match, on en équipe 3 à 5.
6. **Deux jauges au lieu de douze : Forme et Confiance.** Aucune micro-gestion. Le hub prévient
   quand il faut lever le pied.
7. **Des personnages qui se souviennent.** Un mentor, un ex-coéquipier du bar devenu rival, un
   prodige arrogant, une légende vieillissante. Les rivaux citent vos vrais matchs (« tu as raté
   3 match darts à Rotterdam »).
8. **Les interviews ont des conséquences réelles** : public hostile ou acquis, rival qui monte en
   pression, sponsors qui changent. Aucun choix n'est optimal partout.
9. **Une économie simple** : prize money, frais de voyage, 2 sponsors maximum, un éventuel boulot
   à mi-temps au début. Le matériel change les sensations, il n'achète pas la victoire.
10. **Un hub d'un seul écran** : « la prochaine chose à faire » en gros, 3 cartes, 4 boutons.
    Tout le reste est à un clic, jamais plus de deux.

---

## 1. Diagnostic de la carrière v1

### 1.1 Comment tourne réellement la boucle v1

Lu dans `js/career.js`, `js/career-data.js` et `js/career-ui.js` :

```
Semaine N (1..24) :  choisir 1 tournoi parmi 2-3  OU  entraînement (1 clic)  OU  repos
  └ tournoi = tableau de 4/8/16, joueur placé d'office
       └ chaque match : Jouer (501 complet) | Moment clé (aléatoire) | Simuler (logistique sur OVR)
  └ fin : +cash, +points, +XP, +fans → advanceWeek() → événement aléatoire (+fans/+xp/+cash)
Fin semaine 24 → bilan → points ×0.75 → saison suivante identique
```

### 1.2 Pourquoi ça devient redondant

| # | Problème | Constat dans le code | Effet ressenti |
|---|---|---|---|
| 1 | **Une seule boucle, 24 fois** | `CAREER_SEASON_CALENDAR` : chaque semaine propose « choisis un tournoi », tous des tableaux KO en 501 legs. Seuls le nom et le skin changent. | Semaine 5 = semaine 15 = saison 3. |
| 2 | **Simuler est le choix rationnel** | `simulateCurrentTournamentMatch()` : `winProb = logistique(OVR − OVR adv.)`. Ton vrai niveau de lanceur ne compte pas, la simulation ne coûte rien. | On clique « Simuler » en boucle, donc on ne joue plus aux fléchettes. |
| 3 | **Progression déconnectée du jeu** | +1 attribut par clic d'entraînement (`doTraining`), points de compétence via niveaux XP. Les stats de match (`records`) ne servent qu'à l'affichage. | Bien jouer ne fait pas progresser, cliquer oui. |
| 4 | **Trop de systèmes qui se recouvrent** | Niveau/XP, points de compétence, OVR, 5 attributs, étoiles (`CAREER_STAR_TIERS`), rangs de réputation, classement, fans, hype, énergie, moral, santé, blessure, cash : **~14 variables**. | On ne sait pas ce qui compte, donc rien ne compte. |
| 5 | **Choix sans conséquence** | `CAREER_EVENTS` : 27 événements à 3 choix qui donnent tous +fans/+XP/+cash, sans effet plus tard (sauf `makeRival`). Les tactiques d'avant-match valent ±3 à 5 points. | On répond au hasard ou toujours pareil. |
| 6 | **Rivaux génériques** | Rival = « affronté 2 fois ». La liste grossit sans fin, avec 6 répliques aléatoires (`CAREER_RIVAL_QUOTES`). | Aucune histoire. |
| 7 | **Enjeux plats** | `minRank` ouvre les tournois et les points baissent de 25 % par an. Il n'y a ni carte à perdre ni argent à défendre. | Pas de peur, pas de soulagement. |
| 8 | **Économie à options inutiles** | 10 sponsors × 3 négociations × fidélité × slots, 4 staffs × 3 niveaux, boutique avec bonus de stats. | Optimisation évidente (acheter le meilleur), pay-to-win. |
| 9 | **Interface surchargée** | `renderTabDashboardHTML` fait ~500 lignes et ~10 blocs (invitation, objectifs, blessure, résultat, tournois, statut, objectifs saison, réseaux...), avec 5 onglets plus des sous-onglets. | Le client : « beaucoup d'informations ». |
| 10 | **Noms réels** | « Ally Pally », « UK Open — Minehead », « World Matchplay », « Grand Slam of Darts », joueurs calqués sur de vrais pros (« The Nuke », « Cool Hand », « Mighty Mike »), surnoms réels (« Voltage », « The Cobra »). | Risque juridique, à remplacer intégralement. |

### 1.3 Ce qui mérite d'être gardé

| Élément v1 | Où | Pourquoi / comment le reprendre |
|---|---|---|
| **Moment clé** (match lancé à 1-1 sur un checkout) | `playKeyMomentMatch()` | Excellente idée, à généraliser : c'est la base du mode « Temps forts ». |
| **Ateliers jouables avec médailles** | `startPlayableTrainingDrill`, `finishTrainingDrill` | Le principe bronze/argent/or est bon. Il faut de vrais exercices (Bob's 27, 121, tour des doubles). |
| **Enjeux de match** (« Duel direct », « Défi géant », « Finale ») | `getMatchStakes()` | Bonne base pour la ligne « ENJEU » de l'écran d'avant-match. |
| **Tableaux avec têtes de série** | `enterTournament()` (seedPairs) | À reprendre et étendre à 32/64/128 joueurs. |
| **Face-à-face (h2h)** | `player.h2h` | Base de la mémoire des rivaux. |
| **Pays + ville natale** | `CAREER_COUNTRIES` | Bonus « public à domicile » et qualifications nationales. |
| **Archétypes et origines** | `CAREER_ARCHETYPES`, `CAREER_ORIGINS` | À recycler en « style de jeu » et « origine », avec des effets plus lisibles. |
| **Phases d'âge** | `getAgePhase()` | Bonne idée (prodige, apogée, vétéran), à rendre plus visible. |
| **Verdict de fin de carrière** | `computeDestinyVerdict()` | À reprendre pour l'écran « Héritage ». |
| **Structure des interviews** (titre, 3 choix, tag, texte de résultat) | `CAREER_EVENTS` | Le format est bon. Les effets sont à refaire. |
| **Défis de match** | `CAREER_MATCH_CHALLENGES` | À recycler en objectifs de sponsor et de mentor. |
| **Emplacements de sauvegarde** | `getSlotStorageKey`, `getAllSaveSlotsSummary` | Logique réutilisable telle quelle. |

**À jeter** : niveaux/XP/points de compétence, étoiles, rangs de réputation, hype, santé et
blessures chiffrées, tactiques d'avant-match, staff à 4×3 niveaux, négociation de sponsors,
boutique à bonus de stats, invitations « showmatch » aléatoires, tous les noms réels.

---

## 2. Piliers de design

1. **Les fléchettes d'abord.** Chaque système doit renvoyer vers la cible : mieux lancer fait
   progresser, et la progression se sent dans le lancer (via `DP.Aim.setProfile`).
2. **Une semaine = un enjeu différent.** Défendre de l'argent, se qualifier, un rival au tableau,
   une première télé, une carte en danger. Le hub dit lequel en une phrase.
3. **Peu de chiffres, beaucoup de sens.** Le hub affiche 4 valeurs au maximum. Chaque chiffre
   affiché doit pouvoir changer une décision.
4. **Des choix qui coûtent.** Chaque option a un prix : voyage contre repos, provoquer contre
   rester humble, garder son boulot contre tout miser sur les fléchettes.
5. **Le temps du joueur est précieux.** Les 2 à 4 moments décisifs d'un match se jouent, le reste
   se résume. On ne refait jamais 40 fois le même 501 contre un inconnu.

---

## 3. Le monde : circuit Atlas (fictif)

### 3.1 Les étages

| Étage | Nom | Accès | Format typique | Ambiance |
|---|---|---|---|---|
| 0 | **Ligue du jeudi** (bar) | Départ | Équipe de 4, 301/501 + Cricket, BO3 | Bar, pintes, potes |
| 1 | **Opens régionaux** | Libre | 64 amateurs, 501 BO5 → BO7 | Salle des fêtes |
| 2 | **École Atlas** (qualification) | Frais d'inscription | 4 journées, KO BO11, cartes en jeu | Hall de congrès, silence, tension |
| 2b | **Atlas Challenge** | Sans carte | 4 tournois par week-end, BO9 | Gymnase |
| 2c | **Atlas Next** (moins de 24 ans) | Âge ≤ 23 | BO9, finale télévisée | Jeunes loups |
| 3 | **Série Atlas** (Pro Tour) | Carte | 128 joueurs, BO11, finale BO15, sans télé | Salle d'expo, 30 cibles en parallèle |
| 4 | **Atlas Europa** | Carte + qualif ou top 16 | 48 joueurs (16 têtes de série au 2e tour), BO11 → BO15 | Salle européenne pleine, public chauvin |
| 5 | **Majors TV** | Classements, qualifs, invitations | Formats variés (voir 3.3) | Scène, walk-on, caméras |
| 6 | **Championnat du Monde Atlas** | Top 32 OoM + top 32 Série + qualifs nationales | 96 joueurs, **sets**, BO5 → BO13 sets | Arène Thamesbank (Londres), Noël |

### 3.2 Classement et carte

- **Ordre du Mérite (OoM)** = prize money cumulé sur **2 saisons glissantes**. Chaque tournoi
  « défend » l'argent gagné dans la même épreuve 2 ans plus tôt, qui sort du classement quand
  l'édition est rejouée. C'est réaliste, et ça crée un enjeu chaque semaine.
- **Classement Série** = argent gagné en Série Atlas sur 1 saison. Il qualifie pour la Finale de
  la Série et pour une partie du Mondial.
- **Carte Atlas** : valable 2 saisons. À la fin de la 2e saison, il faut être **top 64 de l'OoM**
  pour la garder. Sinon, retour à l'École, avec un « filet » : les ex-titulaires de carte entrent
  directement en phase finale.
- **Obtenir une carte** : gagner une journée de l'École (1 carte par journée), finir top 8 au
  classement de l'École, top 2 de l'OoM Challenge ou vainqueur de l'Atlas Next.

### 3.3 Les majors (noms fictifs, formats volontairement différents)

| Major | Période | Accès | Format distinctif |
|---|---|---|---|
| **Masters d'Hiver** (Glasgow) | S2 | Top 16 OoM (invitation) | BO11 legs, tableau de 16. Pas de 1er tour facile. |
| **Open Atlas** (Cardiff) | S5 | Toutes les cartes + 32 qualifiés de bar | **Tirage au sort à chaque tour** (pas de tête de série). Un amateur peut tomber sur le n°1. |
| **Ligue des Étoiles** | S3 → S12, 1 soir / 2 semaines | 8 invités (rang + notoriété) | Soirée à 8 : quarts BO11, demies, finale. Classement à points. Playoffs à 4. |
| **Matchplay de la Côte** (Brighton) | S9 | Top 32 OoM | Format long en legs (BO19 → BO35), **2 legs d'écart** au dernier leg. L'endurance compte. |
| **Grand Prix Double-Départ** (Dublin) | S11 | Top 32 OoM | **Double-in** (il faut commencer par un double), en sets. |
| **Coupe des Nations** (Francfort) | S13 | Top 2 de chaque pays | **Paires** avec un coéquipier IA compatriote, simples + double. |
| **Championnat d'Europe** (Dortmund) | S14 | Top 32 OoM Europa | BO11 → BO21, public allemand bruyant. |
| **Grand Chelem des Champions** (Birmingham) | S16 | Vainqueurs de titres + qualifs | **Phase de groupes** (4 joueurs) puis KO. |
| **Finale de la Série** (Bournemouth) | S18 | Top 64 classement Série | 64 joueurs, BO11 → BO21, marathon de 3 jours. |
| **Championnat du Monde** (Londres) | S20 | Voir 3.1 | **Sets** (3 legs par set), BO5 sets au 1er tour → BO13 en finale. |

### 3.4 Le monde vit

- **~160 pros nommés** (prénom, nom, surnom, pays, âge, style, moyenne, trajectoire), plus des
  joueurs générés pour remplir les tableaux de 128.
- Chaque intersaison, les jeunes progressent, les plus de 38 ans déclinent et certains prennent
  leur retraite (soirée d'adieu). L'École fait entrer ~16 nouveaux pros, parfois des joueurs
  croisés au bar ou à l'École.
- Les titres des IA sont réels (simulés) et apparaissent dans le fil d'actu : le n°1 peut tomber,
  un prodige peut tout rafler.

---

## 4. Le parcours : une carrière en actes

| Acte | Titre | Durée indicative | Objectif affiché | Ce qui le rend unique |
|---|---|---|---|---|
| **Prologue** | Jeudi soir | 15-20 min | « Gagne ta place dans l'équipe » | Tutoriel déguisé : 3 matchs de ligue (301, Cricket, 501), coéquipiers, patronne du bar. Le mentor est au comptoir. |
| **Acte 1** | La Route | ~1 h (saison 0, 10 semaines) | « Qualifie-toi pour l'École Atlas » | Opens régionaux, ligue de bar, choix boulot ou fléchettes, budget serré (l'École coûte 450 €). |
| **Acte 2** | L'École | 30-45 min | « Décroche ta carte » | 4 journées KO, chaque journée est une finale potentielle, classement de l'École en direct. L'échec est possible : bascule vers Challenge / Next, la porte reste ouverte. |
| **Acte 3** | La Carte | saisons 1-2 | « Garde ta carte : top 64 à la fin de l'an 2 » | Série Atlas, premières qualifs Europa, première télé, premier rival. |
| **Acte 4** | La Scène | saisons 3+ | Objectifs dynamiques (top 32, 1er major, Ligue des Étoiles, Mondial) | Walk-on, interviews TV, sponsors, rivalités au sommet. |
| **Épilogue** | L'Héritage | à partir de 36 ans | « Dernière danse » | Déclin doux, choix de la date de retraite, tournée d'adieu, Hall of Fame, verdict (repris de v1). |

Chaque acte s'ouvre et se clôt sur un court écran de narration (texte + illustration, ≤ 20 s,
passable), dans le style « chapitre » de 2K MyCareer.

---

## 5. Les boucles de jeu

### 5.1 En match (seconde par seconde)

Le match lui-même appartient au gameplay (`DP.Match`). La carrière ajoute **quatre couches** sans
toucher à l'écran de match :

| Instant | Ce que voit / ressent le joueur | Source |
|---|---|---|
| Entrée (TV seulement, ≤ 8 s, passable) | Walk-on : musique choisie, nom crié, réaction du public selon l'Image | Carrière + Audio |
| Avant chaque volée | Profil de visée recalculé : Scoring si score > 170, Doubles près du finish, malus de fatigue en fin de long match, bonus de spécialités | Carrière → `DP.Aim.setProfile` |
| Pendant | Public (domicile / neutre / hostile) qui module la pression ; bandeau « Match dart » | Carrière → profil `clutch` ; `moment` déjà émis par Match |
| Après chaque fléchette | Comptage invisible des actions qui donnent de l'XP (doubles tentés/réussis, tons, 180, checkouts sous pression) | Carrière écoute `dart:landed`, `visit:end`, `leg:won`, `moment` |

Un indicateur discret, en coin, apparaît **uniquement** quand une spécialité se déclenche (par ex.
« Double favori D16 » en petit, 1 s). Il n'y a rien d'autre à l'écran : la règle de l'UI v2
(« la cible + un scoreboard TV ») est respectée.

### 5.2 La semaine (2 à 15 minutes)

```
 LUNDI (hub)           MILIEU DE SEMAINE                  WEEK-END                     DIMANCHE SOIR
 ┌───────────────┐     ┌──────────────────────────┐     ┌─────────────────────────┐   ┌──────────────────┐
 │ « Cette       │ ──▶ │ 1 ACTION au choix :      │ ──▶ │ ÉVÉNEMENT (si inscrit)  │──▶│ RÉCAP (1 écran)  │
 │  semaine » +  │     │ • Entraînement jouable   │     │ chaque match :          │   │ € · OoM ▲▼ ·     │
 │  enjeu en     │     │ • Repos                  │     │ Jouer / Temps forts /   │   │ progrès ·        │
 │  1 phrase     │     │ • Obligation sponsor     │     │ Simuler                 │   │ 1 news / message │
 │ [S'inscrire]  │     │ • Exhibition (€, fatigue)│     │ + interview si notable  │   │ [Semaine suiv.]  │
 └───────────────┘     └──────────────────────────┘     └─────────────────────────┘   └──────────────────┘
```

- **Une seule action** en milieu de semaine, deux les semaines sans tournoi. Il n'y a rien à
  « optimiser » au clic près.
- **Semaines sans événement pour toi** (pas qualifié, ou choix de faire l'impasse) : résumé en
  1 écran (« Rourke remporte l'Europa de Vienne, tu perds 1 place ») et une action bonus.
- **Enjeu de la semaine**, généré par ordre de priorité, une seule ligne :
  1. carte en danger (« Il te faut 4 100 € d'ici S20 pour rester top 64 ») ;
  2. argent défendu (« Tu défends 3 200 € gagnés ici il y a 2 ans ») ;
  3. qualification (« Un quart de finale te qualifie pour le Matchplay ») ;
  4. rival au tableau (« Haddad est dans ta partie de tableau ») ;
  5. première fois (« Ta première soirée télévisée ») ;
  6. objectif mentor ou sponsor.

### 5.3 La saison (format standard : 20 semaines, ~2 h 30 à 3 h 30)

| Bloc | Semaines | Contenu type (joueur avec carte) |
|---|---|---|
| Hiver | S1-S4 | École (pour les autres), Masters d'Hiver, Série 1-4, début Ligue des Étoiles |
| Printemps | S5-S8 | Open Atlas, Série 5-10, Europa 1-2 |
| Été | S9-S13 | Matchplay, Grand Prix Double-Départ, Europa 3-4, Coupe des Nations |
| Automne | S14-S18 | Championnat d'Europe, Grand Chelem, Série 11-16, Finale de la Série |
| Mondial | S19-S20 | Qualifs nationales (S19), Championnat du Monde (S20) |
| Intersaison | 1 écran | Bilan, évolution du monde, renouvellement de carte, nouveaux sponsors, âge +1 |

Réglage **Durée de saison** (dans les options de carrière) : Courte (12 sem., ~1 h 30) /
Standard (20) / Complète (30, calendrier dense). Seuils et prize money sont mis à l'échelle.

**Budget de jeu cible par saison standard** : ~35-45 matchs « vécus » au total, dont 8-12 joués en
entier (finales, rivaux, TV), ~25 en Temps forts et le reste simulé. À cela s'ajoutent 6-10
entraînements jouables (2-4 min chacun) et 6-10 interviews ou événements.

### 5.4 La carrière (10 à 25 saisons)

```
18-23 ans  Prodige   : progression rapide (+30 % XP), récupération rapide, Atlas Next accessible
24-33 ans  Apogée    : progression normale, pic de forme
34-39 ans  Vétéran   : XP −15 %, Sang-froid +, récupération plus lente
40+ ans    Crépuscule: Rythme et Endurance déclinent lentement ; retraite au choix (forcée à 55 ans)
```

Âge de départ au choix : **18** (niveau bas, carrière longue), **24** ou **30** (meilleur départ,
moins d'années). Ce choix change vraiment la carrière.

---

## 6. Jouer / Temps forts / Simuler

C'est **la réponse principale à la redondance**.

### 6.1 Les trois modes

| Mode | Durée | Ce qui se passe | XP de compétence |
|---|---|---|---|
| **Jouer** | 6-15 min | Match complet via `DP.Match`. | 100 % |
| **Temps forts** | 1,5-4 min | Le match est simulé leg par leg. Le jeu te donne la main sur **2 à 4 situations clés**, dont le résultat remplace la simulation. | 100 % sur les fléchettes jouées |
| **Simuler** | instantané | Résultat calculé avec ton **niveau prouvé** (voir 6.3). | 0 (seulement Forme, Confiance, argent) |

**Suggestion par défaut** (pré-cochée, modifiable, mémorisable par type) :
Jouer pour les finales, les matchs contre un rival, le premier match télévisé de la saison et les
matchs qui donnent une carte ou une qualification. Temps forts pour tout le reste, sauf les 1ers
tours de Série contre un adversaire beaucoup plus faible, proposés en Simuler.

### 6.2 Les types de temps forts

| Type | Situation de départ | Ce que tu dois faire |
|---|---|---|
| **Checkout décisif** | Manche décisive, tu es sur un finish (40-170) | Finir en 3 fléchettes avant la réponse de l'IA |
| **Match dart** | Tu as les fléchettes pour le match | Finir (plusieurs volées possibles si l'IA rate) |
| **Sauver sa peau** | L'adversaire est sur un finish ≤ 60 | Marquer ou finir maintenant |
| **Break** | L'adversaire lance en premier dans le leg | Jouer le leg entier, à partir de 501 |
| **Belle** | Leg décisif complet | Jouer tout le leg |
| **Big Fish** | Tu es à 170 / 167 / 164 | Tenter le grand checkout (rare, spectaculaire) |
| **Neuf fléchettes en vue** | 6 fléchettes parfaites déjà lancées (très rare) | Finir 141 en 3 fléchettes, en slow-motion (FX) |
| **Set décisif** (Mondial) | Dernier set | Jouer le set |

**Algorithme** (côté carrière) :
1. Simuler le match leg par leg avec `DP.AI.simulateMatch(..., { detail: true })`, qui donne
   le journal des volées de chaque leg.
2. Noter chaque leg (importance = score serré, leg au « hill », break possible, décisif) et retenir
   les 2-4 meilleurs, dont toujours le dernier leg s'il est serré.
3. Pour chaque leg retenu, dans l'ordre : trouver le **point de bascule** (première volée où l'un
   des deux passe sous 170) et lancer `DP.Match.start` avec cet **état initial** (scores, legs,
   joueur au lancer). Le joueur joue jusqu'à la fin du leg.
4. Le résultat réel remplace le leg simulé. Les legs suivants sont **resimulés** à partir du
   nouveau score (un leg sauvé peut renverser tout le match).
5. Un écran de transition entre deux moments (« 4-3 Haddad... il mène, tu es à 81 ») donne le
   score, la stat clé et un commentaire, en ≤ 3 s, passable.

### 6.3 Le niveau prouvé (pourquoi on ne gagne pas plus en simulant)

```
moyenneSim  = 0.6 × moyenneRéelle(10 derniers matchs joués ou temps forts, pondérés)
            + 0.4 × moyenneThéorique(compétences)
checkoutSim = idem avec % de doubles réel vs théorique
modificateurs : Forme (±4 pts de moyenne), Confiance (±3 % checkout), public (±2 %)
```

Bien jouer améliore donc aussi tes résultats simulés. Simuler ne rapporte aucune XP de compétence :
la progression vient de ce qu'on fait sur la cible. En début de carrière, sans historique, on
utilise seulement la moyenne théorique.

---

## 7. Progression

### 7.1 Cinq compétences (0-99), toutes visibles

| Compétence | Ce qu'elle fait (traduit pour `DP.Aim`) | Comment elle monte en match | Exercice dédié |
|---|---|---|---|
| **Scoring** | `stability` quand score > 170 | +1 par volée ≥ 60, +3 par ton, +5 par 140+, +10 par 180 | Score 100 (9 fl.), Cricket des triples |
| **Doubles** | `stability` près du finish (≤ 100 ; mélange 50/50 entre 101 et 170) | +4 par double réussi, +1 par double tenté ; **×2 sous pression** | Tour des doubles, Bob's 27 |
| **Rythme** | `focus` (fenêtre de timing) | +1 par lâcher `perfect`, +0,5 par `good` (`aim:release`) | Chrono 301 |
| **Sang-froid** | `clutch` (pression en finish / match dart) | +10 par match dart converti, +6 par belle gagnée, +5 par break sur finish adverse ≤ 60 | 121 Checkout |
| **Endurance** | Limite la dérive de `stability` après le 6e leg ; récupération de Forme | +2 par leg joué au-delà du 6e ; +5 si la moyenne de 2e moitié ≥ la 1re | (aucun : vient des longs matchs) |

- **Coût** d'un point : `xpPour(v) = 20 + 2 × (v − 30)` (lisse et prévisible).
- **Note globale** (affichée en petit) = moyenne pondérée (Scoring 30 %, Doubles 30 %, Sang-froid
  15 %, Rythme 15 %, Endurance 10 %). Sur la fiche, on affiche **à côté** la vraie moyenne aux
  3 fléchettes et le vrai % de doubles. Le vrai chiffre compte plus que la note.
- **Départ type** : compétences entre 35 et 50 selon le style. Une moyenne réelle de ~40-55 est
  attendue au bar, 90+ pour un top 16 après plusieurs saisons.
- **L'entraînement** donne de l'XP dans la compétence visée (bronze 20 / argent 40 / or 70), une
  fois par semaine. Assez pour orienter son profil, pas assez pour remplacer les matchs.

**Écran d'après-match** : 2 à 3 barres qui se remplissent, avec la raison écrite :
« Doubles 52 → **53** · 7 doubles sur 19, dont 2 sous pression ».

### 7.2 Spécialités (badges)

Débloquées par des actions répétées en match, **3 emplacements** au départ (4 avec la carte,
5 au top 32). 3 paliers : Bronze, Argent, Or.

| Spécialité | Condition (Bronze / Argent / Or) | Effet (Bronze → Or) |
|---|---|---|
| **Double favori (Dxx)** | Le double le plus réussi : 25 / 75 / 200 réussites | Dispersion −4 / −7 / −10 % sur ce double |
| **Machine à 180** | 10 / 50 / 150 × 180 | Stabilité +2 / +3 / +5 sur T20 après un T20 dans la même volée |
| **Big Fish** | 1 / 3 / 10 checkouts ≥ 150 | Sang-froid +5 / +8 / +12 sur 150-170 |
| **Bull du titre** | 3 / 10 / 25 finishs au bull | Dispersion −5 / −8 / −12 % sur le bull en finish |
| **Démarreur** | 10 / 40 / 100 legs avec 9 premières fléchettes ≥ 100 de moyenne | Stabilité +3 / +4 / +6 sur les 3 premières volées d'un leg |
| **Brise-break** | 5 / 20 / 50 legs gagnés quand l'adversaire était sur un finish | Sang-froid +4 / +6 / +9 quand l'adversaire est sur un finish |
| **Marathonien** | 5 / 15 / 40 matchs de 15 legs ou plus | Dérive de fatigue −30 / −50 / −70 % |
| **Remontada** | 3 / 10 / 25 matchs gagnés après avoir été mené de 3 legs | Confiance ne baisse plus quand mené ; +3 / +5 / +7 Sang-froid si mené |
| **Glace** | 10 / 40 / 100 match darts convertis | Pas de pression supplémentaire sur un match dart |
| **Enfant du pays** | 5 / 15 / 30 victoires à domicile | Le public à domicile devient un bonus franc (+3 / +5 / +7) |
| **Showman** | 25 / 100 / 300 tons TV | Chaque 180 donne +Confiance |
| **Tueur de favoris** | 3 / 10 / 25 victoires contre mieux classé de 30+ places | +4 / +6 / +8 Sang-froid contre un mieux classé |

### 7.3 Forme et Confiance (les deux seules jauges)

| Jauge | Affichage | Baisse | Remonte | Effet en match |
|---|---|---|---|---|
| **Forme** (physique) | 5 points | Matchs (plus le format est long, plus ça coûte), voyages lointains, exhibitions | Repos, semaine sans tournoi, Endurance | ≥ 80 : +3 stabilité ; ≤ 40 : −5 stabilité et fatigue doublée |
| **Confiance** (mental) | 5 points | Défaites, surtout serrées ; interview ratée ; rival qui te bat | Victoires, beaux finishs, mentor, public | ±6 Sang-froid ; ±2 % checkout en simulation |

Pas de santé, pas d'énergie par action. Une **blessure** n'arrive que par un événement narratif
(poignet, dos) avec un choix explicite : forfait, ou jouer avec un malus.

---

## 8. Narration

### 8.1 Le casting (personnages fictifs)

| Personnage | Rôle | Arc |
|---|---|---|
| **Gérard « Le Prof » Lemoine**, 61 ans | Mentor, ancien demi-finaliste du Mondial | Te repère au bar, fixe des **défis mentor** basés sur tes vraies stats (« 28 % aux doubles. Je veux 33 % avant le Matchplay. »). Il prend du recul quand tu deviens star, et revient pour la « dernière danse ». |
| **Karim Haddad**, ton âge | Coéquipier du bar | Passe pro en même temps ou un an après. Ami, puis concurrent, puis rival ou allié selon tes choix et vos matchs. |
| **Nadia « La Patronne » Ferreira** | Patronne du bar | Ton premier soutien. Ton walk-on y est diffusé ; elle organise ta tournée d'adieu. |
| **Declan « L'Horloger » Rourke**, 34 ans | N°1 mondial | Le mur à franchir. Respectueux ou glacial selon ton Image. |
| **Finn « La Comète » Kowalczyk**, 17 ans | Prodige arrogant | Apparaît en saison 2-3, provoque dans la presse. Rival « génération ». |
| **Hendrik « Le Bulldozer » Vos**, 47 ans | Légende vieillissante | Te bat au début, perd contre toi plus tard. Son jubilé est un événement. |
| **Une journaliste** (Léa Morin, « Atlas TV ») | Fil rouge des interviews | Se souvient de ce que tu as dit (« L'an dernier, vous promettiez le top 16... »). |

### 8.2 Rivaux qui se souviennent

- **Au maximum 3 rivalités actives.** Une rivalité naît d'un fait : défaite serrée en match
  important, provocation en interview, finale perdue, même pays et même génération,
  ex-coéquipier.
- Chaque rival a une **intensité** (0-100) et une liste de **souvenirs** : des faits de match
  réels, stockés.
  - `{ type:'match-darts-missed', count:3, event:'Europa de Rotterdam', season:2 }`
  - `{ type:'interview', tone:'provocateur', quote:'Il ne gagnera rien cette année' }`
- Les répliques d'avant-match et les titres de presse sont **générés à partir de ces souvenirs**
  (gabarits) : « À Rotterdam, tu as raté 3 match darts. Ce soir, je ne t'en laisse pas autant. »
- Effets : le rival s'inscrit plus souvent aux mêmes tournois. En match, son `clutch` IA prend +5
  à +10 selon l'intensité. Présentation spéciale : face-à-face, stats comparées, commentaire.
- **Résolution** : après 3 victoires de suite contre lui ou une victoire en finale de major,
  l'arc se termine (« respect » ou « vengeance accomplie », trophée de rivalité dans le palmarès).

### 8.3 Interviews et réseaux

- Uniquement après un match **notable** (victoire contre mieux classé, finale, rival, première
  télé, élimination douloureuse), ~1 week-end sur 2. Il n'y en a jamais deux de suite.
- 3 tons : **Humble / Confiant / Provocateur**. L'effet est annoncé qualitativement, jamais en
  chiffres (« Le public s'en souviendra »).

| Ton | Effet immédiat | Effet différé |
|---|---|---|
| Humble | Confiance +, Image → Gentleman | Sponsors « respect » (matériel), public neutre ou bienveillant |
| Confiant | Confiance ++ | Attentes : la presse te rappellera ta promesse si tu échoues |
| Provocateur | Notoriété ++, Image → Showman | Rival +intensité, **public hostile** au prochain match contre lui, sponsors « spectacle » (paris, boissons énergisantes fictives) |

- **Image** : un seul axe, Gentleman ↔ Showman. Il oriente les sponsors, le walk-on, la réaction
  du public et certains événements. Aucun bout de l'axe n'est meilleur que l'autre.
- **Notoriété** (0-100) : monte avec la télé, les titres, les provocations et les 180. Elle ouvre
  les invitations (Ligue des Étoiles, Grand Chelem) et les sponsors.
- Le **fil d'actu** (3 dernières entrées sur le hub, le reste dans « Vie ») ne parle que de faits
  réels : tes matchs, ceux des rivaux, les titres IA.

### 8.4 Entrée sur scène

- Débloquée à la **première télé**. Choix : musique (5-6 thèmes générés par `DP.Audio`, aucune
  chanson réelle : Rock, Électro, Hymne, Disco, Orchestral, Fanfare), style (sobre, serre les
  mains, danse, poing levé), couleur du maillot.
- 4 à 8 secondes, passables. Le public réagit selon la Notoriété, l'Image et le pays : chant à
  domicile, sifflets si provocateur.

### 8.5 Événements imprévus (avec conséquences)

Un tirage pondéré par contexte, **au maximum 1 par semaine**, et uniquement si la semaine n'a pas
déjà eu une interview. Exemples :

| Événement | Choix | Conséquence |
|---|---|---|
| Douleur au poignet avant l'Europa | Forfait / Jouer quand même | Perte de l'argent à défendre / malus Stabilité −6 sur l'événement, risque d'aggravation |
| Vol annulé | Payer un taxi (−600 €) / Arriver fatigué | Argent / Forme −2 points |
| Karim te demande de t'entraîner avec lui | Accepter / Refuser | Exercice bonus + amitié / Karim devient rival |
| Offre d'un sponsor de paris (fictif) | Signer / Refuser | +€ et Image Showman / rien, mais la presse note ton refus |
| Le mentor est malade | Aller le voir (sauter un tournoi) / Rester sur le circuit | Confiance ++ et arc mentor / argent |
| Changement de matériel proposé | Changer / Garder | Nouveau poids : sensations différentes 2 semaines (adaptation) puis bonus de style |
| Invitation à une exhibition à domicile | Oui / Non | +€, Notoriété, Forme − |

---

## 9. Économie

| Poste | Valeurs indicatives (fictives) |
|---|---|
| Ligue de bar | 0-50 € par soirée |
| Open régional | Vainqueur 500 €, demi 150 € |
| École Atlas | Inscription **450 €** (tension du début), aucun gain hors carte |
| Atlas Challenge / Next | Vainqueur 2 500 €, 1er tour 100 € |
| Série Atlas | Vainqueur 15 000 €, 64es 300 € |
| Atlas Europa | Vainqueur 30 000 €, 32es 1 500 € |
| Majors | Vainqueur 100 000 à 250 000 € |
| Championnat du Monde | Vainqueur 500 000 €, 1er tour 7 500 € |
| **Frais de déplacement** | Région 50 €, pays 150-300 €, Europe 300-600 €, long-courrier 1 200 € (déduits à l'inscription, affichés avant) |
| Cotisation carte | 1 000 € par saison |
| **Boulot à mi-temps** (Acte 1, optionnel) | +250 €/semaine, mais **pas d'action** en milieu de semaine. On peut démissionner à tout moment, sans retour. |
| **Sponsors** | 2 emplacements : **Maillot** et **Matériel**. 1 offre retenue parmi 2-3. Fixe par semaine + 1 prime d'objectif (« 3 finishs sur D16 ce mois-ci »). Durée : 1 saison. Pas de négociation. |
| **Coach** (à partir de l'Acte 3) | 1 coach parmi 3 spécialités (Doubles, Scoring, Mental) : +50 % d'XP d'entraînement dans sa spécialité, salaire hebdomadaire. |

- **Matériel = sensations, pas puissance.** Poids 18/21/24/27 g (léger : Rythme +2 et Stabilité
  −2 ; lourd : l'inverse), forme et couleur des ailettes (cosmétique). Obtenu par le sponsor
  matériel ou à petit prix.
- **Ce que l'argent achète** : le droit de voyager (s'inscrire à tout), un coach, la tranquillité
  (quitter son boulot), des cosmétiques. **Rien qui fasse gagner directement.**
- **Écran Argent** : solde, dernières entrées et sorties, OoM (« gains classés », distinct du
  solde : dépenser ne fait pas reculer au classement).

---

## 10. Interface

### 10.1 Principes

- **Un écran = une question.** Le hub répond à « qu'est-ce que je fais maintenant ? ».
- **4 valeurs permanentes** maximum dans l'en-tête : rang OoM, argent, Forme, Confiance.
- **4 sections secondaires** : Joueur, Calendrier, Classement, Vie. Profondeur maximale : 2 clics.
- Notifications : **1 carte « Message »** avec un compteur. Pas de toasts empilés.
- Aucun émoji en UI (contrainte v2 : polices système, icônes SVG inline).
- Toute décision importante est affichée **avec son coût** (Forme, €) avant validation.

### 10.2 Hub (écran principal)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  ALEX « LE PHARE » MERCIER  [FR]        OoM #87 (+3)   12 450 €   Forme ●●●●○  Confiance ●●●○○ │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   SEMAINE 7 — SÉRIE ATLAS 9 & 10 · Leicester                                 │
│   ENJEU : tu défends 3 200 € gagnés ici il y a 2 ans.                        │
│   Voyage 220 € · 2 tournois · Forme −1                                       │
│                                                                              │
│          [ ▶  PARTIR AU TOURNOI ]        ou  S'entraîner · Se reposer        │
│                                                                              │
├────────────────────────┬────────────────────────┬────────────────────────────┤
│ OBJECTIF               │ MESSAGE (2)            │ À VENIR                    │
│ Garder ta carte        │ Le Prof :              │ S8  Qualif Europa Vienne   │
│ #87 → top 64           │ « 28 % aux doubles.    │ S9  Matchplay (non qualifié│
│ ███████░░░ −4 100 €    │  Bob's 27 cette        │     — top 32 requis)       │
│                        │  semaine. »  [Lire]    │ S10 Série 11 & 12          │
└────────────────────────┴────────────────────────┴────────────────────────────┘
   [ Joueur ]      [ Calendrier ]      [ Classement ]      [ Vie ]        [ ≡ ]
```

### 10.3 Avant-match

```
┌──────────────────────────────────────────────────────────────────────┐
│  ATLAS EUROPA — VIENNE · 2e TOUR · BO11 · public : hostile (léger)   │
│                                                                      │
│   MERCIER  #87              VS              HADDAD  #71   [RIVAL]    │
│   Moy. 84.2 · Doubles 34%                 Moy. 86.0 · Doubles 37%   │
│   Face-à-face : 2-3                                                  │
│                                                                      │
│   « À Rotterdam tu as raté 3 match darts. Pas ce soir. » — Haddad    │
│   ENJEU : un quart de finale te qualifie pour le Matchplay.          │
│                                                                      │
│   ( ) Jouer le match     (•) Temps forts     ( ) Simuler             │
│        ~10 min               ~3 min              instantané          │
│                                         [ ▶ COMMENCER ]              │
└──────────────────────────────────────────────────────────────────────┘
```

### 10.4 Tournoi (« ton chemin », pas le tableau entier)

```
  SÉRIE ATLAS 9 — 128 joueurs                    [Voir le tableau complet]
  64es   ✔ bat Okafor 6-2           (simulé)
  32es   ✔ bat Lindqvist 6-5        (temps forts : match dart à 40 réussi)
  16es   ▶ VS Rourke (#1)  — prochain match
  8es    ?  probable : Vos (#22)
  Gains assurés : 750 €  ·  prochain palier : 1 500 €
```

### 10.5 Après-match (≤ 1 écran, ≤ 10 s si on enchaîne)

```
  VICTOIRE 6-4  ·  Moyenne 86.4  ·  Doubles 6/17 (35%)  ·  Meilleur finish 104
  ─────────────────────────────────────────
  Doubles     52 ████████████▌ 53   (+6 réussis, 2 sous pression)
  Scoring     61 ███████████░░       (+4 tons, 1×180)
  Spécialité  « Double favori D16 » 18/25 vers Bronze
  ─────────────────────────────────────────
  +750 €  ·  OoM #87 → #84  ·  Confiance ▲
                                     [ Continuer ]
```

### 10.6 Fiche Joueur (2 onglets seulement)

```
  [ Compétences ]  [ Palmarès ]
  Scoring 61 · Doubles 53 · Rythme 58 · Sang-froid 49 · Endurance 44     Note 55
  Moyenne réelle 84.2 (10 derniers)  ·  % doubles 34  ·  Meilleur finish 141
  Spécialités équipées (3/4) : [Double favori D16 ●] [Démarreur ●] [Brise-break ○]  [Changer]
  Matériel : 22 g · Ailettes standard · [Changer]      Walk-on : Hymne · Gentleman ◄■──► Showman
```

### 10.7 Écrans de « Vie »

Une seule page en 3 blocs : **Argent** (solde, entrées et sorties), **Sponsors** (2 emplacements
+ offres), **Presse & réseaux** (fil complet, rivalités en cours avec leur intensité).

### 10.8 Création du joueur (4 étapes, aperçu en direct à droite)

1. **Identité** : prénom, nom, surnom (suggestions), pays (définit la ville natale et les qualifs
   nationales), main, âge de départ (18 / 24 / 30).
2. **Style** (repris des archétypes v1, clarifiés) : Marqueur (Scoring+), Finisseur (Doubles+),
   Métronome (Rythme+, Endurance+), Tête froide (Sang-froid+). Chacun donne une spécialité Bronze
   de départ.
3. **Origine** (repris de v1) : Enfant du bar (connaît tout le monde, +Notoriété locale),
   Club fédéral (+Rythme, meilleure base), Autodidacte (+Endurance, garde son boulot au départ),
   Joueur de cible électronique (+Scoring, −Doubles au départ, événement spécifique).
4. **Matériel & look** : poids, couleurs, ailettes.

---

## 11. Modèle de données

Sauvegarde : `localStorage['dp2.career.slot{N}']`, JSON, avec un champ `version` pour les
migrations. La logique d'emplacements de la v1 est réutilisable.

```js
/** Sauvegarde complète */
const CareerSave = {
  version: 1,
  seed: 829341,                 // RNG déterministe (rejouabilité, débogage)
  settings: { seasonLength: 'standard', realism: 'standard' },   // 'short'|'standard'|'full'
  clock: { season: 2, week: 7, act: 3 },                         // act : 0 prologue .. 5 épilogue

  player: {
    id: 'player',
    firstName: 'Alex', lastName: 'Mercier', nickname: 'Le Phare',
    country: 'FR', hand: 'right', age: 21, startAge: 18,
    style: 'finisher',          // 'scorer'|'finisher'|'metronome'|'iceman'
    origin: 'pub_kid',
    skills:   { scoring: 61, doubles: 53, rhythm: 58, nerve: 49, stamina: 44 },
    skillXp:  { scoring: 12, doubles: 30, rhythm: 4,  nerve: 18, stamina: 9 },
    badges:   { fav_double: { tier: 0, progress: 18, double: 'D16' }, starter: { tier: 1, progress: 12 } },
    equippedBadges: ['fav_double', 'starter', 'breaker'],
    form: 78,                   // 0..100, affiché en 5 points
    confidence: 55,             // 0..100
    image: -20,                 // -100 gentleman .. +100 showman
    fame: 34,                   // notoriété 0..100
    money: 12450,
    job: null,                  // { weeklyPay: 250 } ou null
    gear: { weight: 22, flight: 'standard', colors: ['#0b7', '#111'] },
    walkOn: { theme: 'anthem', style: 'handshakes' },
    coach: null,                // { spec: 'doubles', weeklyCost: 400 }
    sponsors: { shirt: null, gear: { id: 'sp_ferro', weekly: 300, goal: {...}, endsSeason: 2 } },
    status: { tier: 'pro', card: { since: 1, expires: 2 } },   // 'amateur'|'school'|'challenge'|'pro'
    provenStats: { lastMatches: [ { avg: 86.4, dblHit: 6, dblThrown: 17, played: true } ] },
    doublesTable: { D16: { hit: 41, thrown: 120 }, D20: { hit: 22, thrown: 80 } }
  },

  world: {
    pros: [ /* ProPlayer[] — ~160 nommés */ ],
    rookiesPool: [ /* futurs entrants de l'École */ ]
  },

  /** Classement : on stocke l'argent par édition d'événement, le reste est calculé. */
  ledger: [ { playerId: 'player', eventId: 'serie_09', season: 2, prize: 750, series: true } ],

  calendar: { season: 2, weeks: [ /* WeekPlan[] générés à partir des gabarits */ ] },
  activeEvent: null,            // EventRun en cours (tableau, tour courant, mode choisi)

  story: {
    mentor: { trust: 60, activeChallenge: { stat: 'dblPct', target: 33, deadlineWeek: 9 } },
    rivals: [ /* Rivalry[] (max 3 actives) */ ],
    flags: { metKarim: true, quitJob: true, firstTv: true },
    queue: [ /* NarrativeBeat[] à déclencher */ ],
    inbox: [ { id, from: 'mentor', title, body, read: false, week: 7 } ],
    feed:  [ { week: 7, text: 'Rourke remporte l\'Europa de Vienne', kind: 'world' } ]
  },

  history: {
    matches: [ /* 200 derniers MatchRecord */ ],
    titles:  [ { eventId, name, season, tier } ],
    seasons: [ { season, oomRank, money, titles, avg } ],
    records: { bestAvg: 98.2, highestCheckout: 141, s180: 37, nineDarters: 0 }
  }
};

/** Pro IA */
const ProPlayer = {
  id: 'pro_rourke', firstName: 'Declan', lastName: 'Rourke', nickname: "L'Horloger",
  country: 'IE', age: 34, style: 'scorer',           // influence le choix de cibles DP.AI
  avg: 101, checkoutPct: 42, nerve: 80,                // niveau → profil DP.AI
  trajectory: 'peak',                                  // 'rising'|'peak'|'declining'
  tier: 'pro', cardExpires: 3, color: '#c33',
  personality: 'cold'                                  // 'cold'|'showman'|'gentleman'|'brash'
};

/** Rivalité */
const Rivalry = {
  proId: 'pro_haddad', origin: 'ex-teammate', intensity: 64, status: 'active', // 'active'|'resolved'
  h2h: { w: 2, l: 3 },
  memories: [ { type: 'match-darts-missed', count: 3, event: 'Europa de Rotterdam', season: 2, week: 4 } ]
};

/** Modèle d'événement (données statiques) */
const EventTemplate = {
  id: 'europa_vienne', name: 'Atlas Europa de Vienne', tier: 'europa',
  city: 'Vienne', country: 'AT', tv: true, crowd: 'home:AT',
  entry: { type: 'qualifier', seedsTop: 16, field: 48 },
  format: { startScore: 501, doubleIn: false, rounds: [
    { name: '1er tour', legsToWin: 6 }, { name: '2e tour', legsToWin: 6 }, /* ... */
    { name: 'Finale', legsToWin: 8 } ] },
  prize: [1500, 3000, 5000, 8000, 12000, 30000],
  travel: 450
};

/** Résultat d'un match carrière (alimente progression, rivaux, presse) */
const MatchRecord = {
  season: 2, week: 7, eventId: 'serie_09', round: '32es', oppId: 'pro_lindqvist',
  mode: 'highlights',                    // 'play'|'highlights'|'sim'
  won: true, legs: [6, 5], avg: 84.1, dbl: { hit: 6, thrown: 17 },
  s180: 1, tons: 4, highestCheckout: 104,
  keyMoments: [ { type: 'match-dart', start: 40, success: true } ],
  xpGained: { doubles: 30, scoring: 12, nerve: 10 }
};
```

**Données statiques** (fichier séparé) : pays (repris de v1, sans les noms réels), styles,
origines, ~25 gabarits d'événements, calendriers par durée de saison, ~160 pros, spécialités,
~40 gabarits d'événements narratifs et d'interviews, gabarits de répliques de rival, sponsors
fictifs (~12), thèmes de walk-on.

---

## 12. Intégration avec la v2

### 12.1 Ce qui marche déjà avec le contrat actuel

| Besoin carrière | API v2 utilisée |
|---|---|
| Lancer un match | `DP.Match.start({ mode:'x01', startScore, doubleOut, legsToWin, players:[{name,isAI:false},{name,isAI:true,aiProfileId}] })` |
| Adversaires nommés | Ajouter le profil du pro dans `DP.AI.profiles` (id unique `career_<proId>`) avant le match, puis le retirer. Les champs `{id,name,nickname,level,avg,style,color}` sont calculés depuis `ProPlayer`. |
| Appliquer les compétences | Sur `turn:start` avec `isAI === false` : lire `DP.Match.getView()`, calculer le profil (12.2), appeler `DP.Aim.setProfile(...)`. |
| Compter l'XP et les spécialités | Écoute de `dart:landed` (hit, checkout, isDouble), `visit:end` (total), `leg:won`, `moment` (`match-dart`, `180`, `high-checkout`...), `aim:release` (quality). |
| Fin de match | `match:won` → `getView().players[i].stats` (moyenne, doubles, 180, meilleur finish) → `MatchRecord`. |
| Entraînements simples | `mode:'practice'` + écoute de `dart:landed` (la carrière tient le score de l'exercice). |
| Walk-on, public | `DP.Audio` écoute le bus ; la carrière émet `career:walkon { theme, crowd }` (événement ignoré si non géré). |

### 12.2 Calcul du profil de visée (avant chaque volée humaine)

```js
function buildAimProfile(save, view) {
  const p = save.player, s = p.skills, me = view.players[view.currentPlayer];
  const opp = view.players[1 - view.currentPlayer];
  const score = me.score;
  // 1. base de stabilité selon la phase du leg
  let stability = score > 170 ? s.scoring
                : score > 100 ? (s.scoring + s.doubles) / 2
                : s.doubles;
  // 2. forme et fatigue (Endurance) sur les longs matchs
  const legsPlayed = me.legs + opp.legs;
  stability += p.form >= 80 ? 3 : p.form <= 40 ? -5 : 0;
  stability -= Math.max(0, legsPlayed - 6) * (1 - s.stamina / 120) * 0.8;
  // 3. sang-froid : confiance, public, rival
  let clutch = s.nerve + (p.confidence - 50) * 0.12 + crowdMod(save) + rivalMod(save);
  // 4. spécialités dont la condition est vraie (score, adversaire sur un finish, etc.)
  ({ stability, clutch } = applyBadges(save, view, { stability, clutch }));
  return { stability: clamp(stability), focus: clamp(s.rhythm + gearRhythm(p)), clutch: clamp(clutch) };
}
```

### 12.3 Demandes de contrat (à arbitrer par le producteur)

Par ordre de priorité. Le MVP a besoin des 3 premières.

| # | Demande | Pourquoi | Repli si refusé |
|---|---|---|---|
| 1 | `DP.Match.start(config)` accepte `config.initial = { scores:[a,b], legs:[a,b], sets:[a,b], currentPlayer, dartsThrownBefore }` | Mode Temps forts (démarrer au point de bascule) | Temps forts limités à « jouer le leg décisif depuis 501 » |
| 2 | `DP.AI.simulateMatch(profA, profB, format, { detail }) → { winnerIndex, legs:[a,b], sets, stats:[{avg,dblHit,dblThrown,s180,highestCheckout}], log?:[ leg:[ {p, before, after} ] ] }` | Simulation crédible avec la même IA, et journal pour trouver les moments clés | La carrière embarque un mini-simulateur statistique (moins cohérent) |
| 3 | `players[i].aiProfile` (objet complet) accepté en plus de `aiProfileId`, avec un champ optionnel `clutch` (0-100) pour la pression des rivaux | Plus besoin de muter `DP.AI.profiles` ; rivaux plus durs dans le money time | Mutation temporaire de `DP.AI.profiles` |
| 4 | `config.setsToWin` + `config.legsPerSet` | Mondial, Grand Prix | Mondial en legs (perte de saveur) |
| 5 | `config.doubleIn` | Grand Prix Double-Départ | Format retiré |
| 6 | `config.winBy2` (dernier leg à 2 d'écart) | Matchplay | Format classique |
| 7 | `mode:'drill'` + `config.drill = { title, targetCode(state), onDart(hit,state) → {state, done, banner} }` | Exercices (Bob's 27, 121, tour des doubles) affichés proprement par le HUD | `mode:'practice'` + bandeau texte émis via `moment` |
| 8 | `DP.Aim.setProfile` accepte `ring: { double, triple, bull }` (multiplicateurs de dispersion) | Spécialités « Double favori », « Bull du titre » au niveau de la zone visée | Approximation par la phase de score (12.2) |
| 9 | Équipes : `players` à 4 avec `team` | Coupe des Nations en paires | Format en simples uniquement |
| 10 | `DP.HUD.setContext({ eventName, round, crowd, stake })` | Bandeau TV contextualisé (nom du tournoi, enjeu) | Nom du tournoi passé dans `players[i].name` |

### 12.4 Fichiers proposés pour la phase 2 (à valider par le producteur)

```
js/career/career-data.js    données statiques (monde, événements, spécialités, textes)
js/career/career-state.js   sauvegarde, migrations, RNG, ledger/OoM
js/career/career-sim.js     simulation de tableaux, temps forts, niveau prouvé
js/career/career-story.js   mentor, rivaux, interviews, événements, fil d'actu
js/career/career-match.js   pont DP.Match/DP.AI/DP.Aim, XP, spécialités
js/career/drills.js         exercices jouables
js/ui/career-screens.js     écrans (équipe UI) — hub, avant/après match, fiche, création
```

---

## 13. Plan d'implémentation

Chaque étape donne une version **jouable** et testable.

### Étape 1 — MVP « De la ligue à la carte » (priorité absolue)

- Création du joueur en 4 étapes (sans walk-on).
- Monde : ~60 pros + générés, ledger et OoM sur 2 ans.
- Prologue court (2 matchs de bar) puis Acte 1 (opens régionaux) puis Acte 2 (École, 4 journées)
  puis 1 saison de Série Atlas simplifiée (Série + 2 Europa + Mondial en legs).
- **Jouer / Temps forts / Simuler** (Temps forts : checkout décisif et match dart d'abord).
- 5 compétences, XP en match, écran d'après-match à barres, Forme et Confiance.
- Hub 1 écran + Calendrier + Classement + fiche Joueur (onglet Compétences).
- Sauvegarde dans un emplacement.
- **Fini quand** : on peut jouer 1 h d'affilée de la ligue de bar à la carte, sans menu inutile,
  et un testeur dit pourquoi il veut jouer la semaine suivante.
- Pré-requis contrat : demandes 1-3.

### Étape 2 — Le circuit complet

- Calendrier complet (3 durées), majors avec formats (sets, double-in, groupes, 2 legs d'écart,
  tirage ouvert), Ligue des Étoiles, Finale de la Série, perte et renouvellement de la carte,
  Atlas Challenge et Next pour les recalés, qualifs nationales du Mondial.
- Enjeu de la semaine (5.2) complet, avec « argent défendu ».
- Pré-requis contrat : demandes 4-6.

### Étape 3 — La narration

- Mentor et défis mentor basés sur les stats, Karim, Rourke, Kowalczyk, Vos.
- Rivaux à mémoire (souvenirs, répliques générées, présentation rival, résolution).
- Interviews à 3 tons + Image + Notoriété + public hostile.
- Inbox (carte Message) et fil d'actu factuel ; écrans de chapitre entre les actes.

### Étape 4 — Entraînement et spécialités

- Exercices jouables : Tour des doubles, Bob's 27, 121 Checkout, Score 100, Chrono 301.
- 12 spécialités, paliers, emplacements, indicateur en match.
- Coach (3 spécialités).
- Pré-requis contrat : demandes 7-8 (souhaitées).

### Étape 5 — Vie de joueur et économie

- Frais de déplacement, cotisation, boulot à mi-temps, sponsors (2 emplacements, objectifs),
  matériel (poids et sensations), événements imprévus (~40).

### Étape 6 — Spectacle

- Walk-on (thèmes audio, styles), présentation TV des majors, Coupe des Nations en paires
  (demande 9), bandeau TV contextuel (demande 10).

### Étape 7 — Long terme

- Vieillissement du joueur et du monde, retraites IA, nouvelles vagues de l'École, Épilogue,
  Hall of Fame et verdict d'héritage, plusieurs emplacements de sauvegarde, réglage Réalisme.

---

## 14. Réutilisation de la v1 (concrètement)

| v1 | Réutilisation en v2 |
|---|---|
| `CAREER_COUNTRIES` | Repris tel quel (supprimer les drapeaux emoji ; codes pays → pastilles CSS) |
| `CAREER_ARCHETYPES` / `CAREER_ORIGINS` | Textes et idées repris dans Style et Origine, effets réécrits |
| `enterTournament()` (seedPairs, roundNames) | Logique de tableau étendue à 32/64/128 + tirage ouvert |
| `playKeyMomentMatch()` | Base de l'algorithme Temps forts (6.2) |
| `getMatchStakes()` | Base du générateur d'enjeu |
| `CAREER_KEY_MOMENT_SCORES` | Réservoir de finishs pour les moments scriptés |
| `CAREER_TRAINING_PROGRAMS.playableDrill` + `finishTrainingDrill()` | Système de médailles des exercices |
| `CAREER_EVENTS` (structure) | Format des interviews et événements ; textes à réécrire avec effets différés |
| `CAREER_MATCH_CHALLENGES` | Objectifs de sponsor et défis du mentor |
| `getAgePhase()` | Phases d'âge (5.4) |
| `computeDestinyVerdict()` | Écran Héritage (renommé, sans référence réelle) |
| Gestion des emplacements de sauvegarde | Reprise quasi directe |
| Générateur procédural du roster (`CAREER_PRO_ROSTER_SEED`, partie générée) | Technique reprise. **Tous les noms du top (calqués sur de vrais joueurs) sont remplacés.** |
| Tous les noms d'événements | **Remplacés** (voir 3.3) |

---

## 15. Équilibrage : cibles de départ

| Cible | Valeur |
|---|---|
| Moyenne réelle d'un débutant (compétences ~40) | 40-55 |
| Niveau IA : ligue de bar / régional / École / Challenge / Série / top 16 | 35-55 / 50-65 / 60-80 / 65-82 / 78-98 / 95-105 |
| Saisons pour une carte (joueur moyen) | 0-1 (École réussie ~40 % au 1er essai) |
| Saisons pour atteindre le top 32 | 3-5 |
| Points de compétence par saison (joueur actif) | +12 à +20 au total, plus rapide avant 24 ans |
| Part de victoires attendue contre un adversaire de même niveau, en simulation | 50 % ± 3 (vérifier que Simuler ≠ avantage) |
| Taux de perte de carte (joueur qui joue « normalement ») | ~20 % en fin de première carte |

À valider par des simulations Node : 100 carrières IA-contre-IA pour vérifier les seuils de l'OoM
et la cohérence du prize money.

---

## 16. Questions à trancher par le client

1. **Rythme** : saison standard de 20 semaines (~3 h) ou plus courte ? Et faut-il proposer « Temps
   forts » par défaut (rapide), ou « Jouer » par défaut (immersif, plus long) ?
2. **Dose de narration et de « vie »** : personnages récurrents, chapitres, boulot à mi-temps,
   événements perso (style 2K), ou une carrière plus sobre, « sportive pure » ?
3. **Dureté du réalisme** : peut-on vraiment rater l'École et perdre sa carte (avec les filets
   décrits), ou préfère-t-on une progression garantie, moins frustrante ?
