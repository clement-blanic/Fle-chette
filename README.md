# Darts Pro — jeu de fléchettes dans le navigateur

Jeu de fléchettes 501 / 301 / Cricket / Tour de l'horloge, en HTML, CSS et JavaScript, sans
dépendance ni installation.

## Jouer

- **v2 (actuelle)** : ouvrir `v2/index.html` dans un navigateur.
- **v1 (première version, conservée comme référence)** : ouvrir `index.html` (nécessite internet
  pour Tailwind et les polices).

Si le navigateur bloque les scripts locaux, servir le dossier :

```bash
python3 -m http.server 8765
```

puis ouvrir http://localhost:8765/v2/index.html.

## Comment on lance

Viser à la souris (ou au doigt), **maintenir** pour se concentrer : le cercle de dispersion se
resserre. **Relâcher** quand il est le plus serré. Trop tard, le bras tremble. Clavier : Espace pour
lancer, flèches pour viser, Échap pour la pause.

## Contenu de la v2

- Mécanique de lancer « Souffle » avec pression sur les fléchettes de match.
- 12 adversaires IA fictifs (moyenne 35 à 102) qui jouent les vraies routes de finish.
- Rendu Canvas 2.5D (3 thèmes de cible), effets, son procédural et commentateur en français.
- Interface façon retransmission TV.
- Mode carrière façon MyCareer : du bar à la carte pro (École de qualification, circuit Challenge, saisons pro), Jouer / Temps forts / Simuler, mentor, rival et interviews (design : `v2/docs/CARRIERE.md`).

## Organisation du code (v2)

Voir [`v2/ARCHITECTURE.md`](v2/ARCHITECTURE.md) : modules en scripts classiques reliés par un bus
d'événements (`DP.bus`) — `core/` (règles, lancer, IA, match), `render/`, `audio/`, `ui/`, `career/`.
