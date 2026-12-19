# NEON RUSH

Jeu de plateforme rythmique 2D cyberpunk, jouable au clavier, à la souris ou au doigt.
Tout tient dans des fichiers statiques : HTML, CSS et JavaScript sans build, sans dépendance, sans backend.
Les graphismes sont dessinés en Canvas 2D, la musique et les effets sonores sont générés en Web Audio, la progression est stockée en LocalStorage.

## Jouer

- En ligne : https://frannnnnnch.github.io/GD/ (une fois le dépôt publié, voir plus bas)
- En local : n'importe quel serveur de fichiers statiques à la racine du projet, par exemple
  `python3 -m http.server 3000` puis http://localhost:3000/
  (les modules ES ne se chargent pas depuis `file://`).

## Contrôles

| Action | Clavier | Souris / tactile |
| --- | --- | --- |
| Sauter / maintenir | Espace, ↑ ou W | Maintenir appuyé sur la zone de jeu |
| Pause / reprendre | Échap ou P | Bouton ⏸ du HUD |
| Recommencer la tentative | R | Bouton du menu pause |
| Poser un checkpoint (entraînement) | C | Bouton « + Checkpoint » du HUD |

## Contenu

- **50 niveaux** répartis en **5 mondes de 10** :
  NEON CITY, DIGITAL CHAOS, GRAVITY WORLD, CYBER DIMENSION, THE FINAL CORE.
  Chaque monde a sa palette, son décor procédural et son style musical.
- **8 formes** : cube, vaisseau, balle, OVNI, vague, robot, araignée, pendule.
  Chaque forme a sa physique propre (gravité, saut, vol, adhérence aux murs).
- **Portails** : changement de forme, inversion de gravité, vitesse, taille (mini), miroir, téléportation.
- **Obstacles et mécaniques** : pics, scies, blocs cassables, plateformes mobiles, portes à minuterie, lasers, blocs fantômes, zones anti-gravité, tremplins, pads jaune / rose / bleu, orbes jaune / bleu / dash.
- **3 pièces secrètes** par niveau, placées sur des trajectoires précises.
- **Difficultés** : Easy (8 niveaux), Normal (9), Hard (8), Harder (8), Insane (8), Extreme Demon (9).
  Le score est calculé depuis le contenu réel du niveau (motifs, vitesse, densité d'appuis, formes).
- **Modes** : carrière (récompenses, pièces, étoiles, records) et entraînement (checkpoints automatiques et manuels, aucune récompense enregistrée).
- **Boutique / garage** : 7 catégories (Forme, Motif, Couleur, Traînée, Mort, Lueur, Animation), 44 objets à débloquer avec les crédits gagnés.
- **Écrans** : menu, sélection des niveaux (5 onglets de monde), garage avec aperçu animé, réglages (volumes musique et effets, qualité, effets réduits, plein écran, réinitialisation de la sauvegarde), statistiques, aide.
- **Sauvegarde** : LocalStorage, clé `neonrush_save_v1`. Les données absentes ou corrompues sont remplacées par des valeurs par défaut sans erreur.

## Structure

```
index.html      page unique (tous les écrans)
style.css       interface néon, mise en page bureau et mobile
ui.js           point d'entrée : écrans, HUD, garage, réglages, statistiques, aide
game.js         boucle de jeu, entrées clavier / pointeur / tactile, pause, checkpoints, victoire
physics.js      moteur déterministe (pas fixe 1/120 s) : 8 formes, portails, obstacles, pièces
patterns.js     65 motifs de niveau validés (sources des niveaux)
levels.js       construction des 50 niveaux, difficulté, palettes
audio.js        musique procédurale (5 styles) et effets sonores en Web Audio
progression.js  sauvegarde, boutique, déblocage, récompenses
render.js       rendu Canvas : décors, formes, traînées, particules, aperçu garage
assets/         logo, favicon et icône (SVG écrits à la main)
tools/          scripts de validation (Node)
```

## Tests

Prérequis : Node.js 18 ou plus. Aucune dépendance à installer.

| Commande | Rôle | Résultat obtenu |
| --- | --- | --- |
| `node tools/validate-patterns.mjs` | Chaque motif est jouable et mène à sa sortie | `Motifs validés : 65/65` |
| `node tools/validate-levels.mjs` | Le solveur importe le vrai moteur `physics.js` et joue les 50 niveaux ; vérifie la fin, les 3 pièces, les portails, la durée et la difficulté | `NIVEAUX VALIDÉS : 50/50` (M1 10/10, M2 10/10, M3 10/10, M4 10/10, M5 10/10), code de sortie 0 |
| `node tools/smoke-test.mjs` | Sauvegarde, normalisation, déblocage, récompenses, boutique, contenu, couverture des mécaniques, pistes audio | `Tests de logique réussis : 13` |

`node tools/validate-levels.mjs --verbose` affiche le détail par niveau (score, longueur, objets, appuis, durée).
Répartition des difficultés vérifiée : easy=8, normal=9, hard=8, harder=8, insane=8, demon=9. Durées : 14,4 à 52,4 s.

### Vérifications dans le navigateur (Chromium headless, servi en HTTPS)

- Chargement : zéro erreur console, tous les modules et assets répondent 200.
- Navigation : menu, 5 onglets de monde, 10 cartes, verrou avec message, garage, réglages, statistiques, aide.
- Achat dans le garage (magenta, −100 crédits), équipement, sauvegarde relue après rechargement de la page.
- Clavier : Espace (saut), Échap (pause / reprise), R, C.
- Pointeur / tactile : `pointerdown` met l'entrée à appuyer, `pointerup` la relâche ; `touchstart` et `touchmove` sont annulés pendant le jeu (pas de défilement).
- Audio : contexte Web Audio `running` après la première entrée. Note : dans un navigateur, les sons ne démarrent qu'après une première action du joueur.
- Partie réelle : niveau 1 gagné au clavier et en autoplay, overlay de victoire, +95 crédits, 3/3 pièces, record enregistré (`completed: true`).
- Entraînement : mort puis « Checkpoint restauré », respawn au checkpoint ; victoire en entraînement sans étoile ni crédit (`practice: true`, `completed: false`).
- Les 50 niveaux ont été joués dans la boucle réelle du navigateur avec la solution officielle : 50/50 gagnés, 3/3 pièces à chaque fois (rendu actif sur les niveaux 1 à 6, 11, 21, 33 et début du 41 avec contrôle visuel par capture ; rendu désactivé pour les autres niveaux afin de tenir dans le temps imparti de l'outil de test).
- HUD : nom du niveau, difficulté, pourcentage, tentative, pièces et checkpoints mis à jour dès le départ du niveau et à chaque frame.

### Non vérifié

- Aucun test sur un vrai téléphone ou une vraie tablette : le tactile est simulé par événements.
- Le plein écran et le verrouillage d'orientation sur iOS ne sont pas testés (iOS Safari les gère partiellement).
- Le son n'a pas été écouté : seul l'état du contexte audio et la construction des pistes ont été contrôlés.

## Publier sur GitHub Pages

1. Envoyer le contenu du projet sur la branche `main` du dépôt public `frannnnnnch/GD` (les fichiers doivent être à la racine).
2. Dans le dépôt : Settings → Pages → Build and deployment → Source : « Deploy from a branch », Branch : `main`, dossier `/ (root)`, puis Save.
3. Le jeu est en ligne à l'adresse https://frannnnnnch.github.io/GD/ au bout d'une minute environ.

Seuls des chemins relatifs sont utilisés : le jeu fonctionne aussi dans un sous-dossier de projet.
