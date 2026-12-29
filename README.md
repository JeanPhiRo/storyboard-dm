# StoryBoard DM

Assistant du maître du jeu pour mener une aventure de jeu de rôle sur un PC portable, hors ligne,
avec un second écran tourné vers les joueurs (illustrations, carte de la région, carte qui se dévoile, pions de combat).

**Ce dépôt ne contient aucun contenu d'aventure.** Les aventures s'installent dans l'application
sous forme de *packs* (.zip : `aventure.json` + dossier `images/`) que chaque MJ prépare pour son usage privé.
Le champ `version` du pack est affiché à l'accueil : l'augmenter à chaque nouvelle livraison.
Un petit pack inventé sert d'exemple et de jeu de test : `exemples/pack-demo/`.

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # règles métier
npm run build    # version installable (PWA) dans dist/
npm run build:essai  # version de test dans dist/test/, avec ses propres données (après npm run build)
npm run test:seance  # une séance complète dans un navigateur, sur dist/ (une fois : npx playwright install chromium)
```

Chrome ou Edge. Le bouton « Ouvrir l’écran joueurs » ouvre une seconde fenêtre à glisser sur l'autre écran
(double-clic pour le plein écran). Les deux fenêtres se parlent par `BroadcastChannel`, sans serveur.

## Mise en ligne

Chaque envoi sur `main` publie l'application. La branche `chapitre-2` est publiée à côté, dans `test/`,
avec des données séparées : on y essaie une nouveauté sans toucher aux vraies parties.

## Organisation

- `src/ecrans/mj/` : écrans du MJ (storyboard, PNJ, quêtes, bestiaire, combat, journal, joueurs)
- `src/ecrans/joueurs-affichage/` : la fenêtre du second écran
- `src/services/` : règles métier (partie, combat, diffusion, import-export)
- `src/depots/` : stockage IndexedDB
- `src/modele/` : format du pack et de la partie
- `tests/unitaires/` : tests des règles métier
- `tests/seance/` : une séance complète, du pack à la restauration
