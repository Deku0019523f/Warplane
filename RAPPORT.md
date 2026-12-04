# RAPPORT.md — Warplane (jeu de chasse 3D, mémoire du projet)

## Objectif du projet
Jeu de combat aérien 3D jouable dans le navigateur (mobile + PC), inspiré de Fighter Jet Air Strike : détruire toutes les
cibles (navires, avions, bases) avant la fin du chrono (30:00), avec canon, missiles guidés, bombes et leurres.
Dépôt : https://github.com/Deku0019523f/Warplane

## Stack et technologies
- JavaScript ES Modules, **sans bundler** ; Three.js r160 chargé par CDN (importmap dans `index.html`).
- Simulation pure (aucune dépendance) → testable sous Node.
- WebAudio (sons procéduraux), HUD en DOM + canvas radar, commandes clavier / tactile / manette.
- Outils Python (Pillow) pour convertir les modèles fournis (FBX / GLB) en formats web légers.

## Architecture et structure des fichiers
Voir `plan.md`. Principe : `src/sim/` (logique) ne connaît pas `src/render/` (Three.js) ; `view.js` synchronise les deux.

## Fonctionnalités développées
- Vol arcade (tangage/roulis/lacet, décrochage, poussée, aide auto-niveau), 2 avions : **MiG-23** et **FSW-1 Corvid**.
- Caméras : poursuite, cockpit (cadre SVG), éloignée.
- Armes : canon, missiles (verrouillage 0,8 s, guidage), bombes GBU-12, leurres.
- Ennemis : frégates, cuirassés, plateformes, hangars, sites SAM, canons AA (modèle HPJ), avions IA (patrouille/attaque/esquive/missiles).
- Missions : 30:00, points, niveaux infinis (jour, crépuscule, orage, désert), bonus de temps, game over, meilleur score.
- Rendu : ciel, océan à normal map, îles procédurales, nuages, explosions, fumée, traçantes, sillages.
- HUD fidèle aux captures : radar, OBJECTIFS/TEMPS/POINTS, munitions, DMG, vitesse/altitude, cadre de verrouillage, alertes.
- Tests de simulation (`npm test`) : conventions de commandes, IA, missions, niveaux.

## Campagne PROJECT CORVID (Phase 1, chapitres 1 à 8) — ajoutée le 2026-12-03
- Histoire : `HISTOIRE_PROJECT.md`. Données : `src/story/campaign.js` (briefing, objectif, dialogues radio, débriefing, déblocages, progression).
- Simulation : `src/sim/campaign_sim.js` (mise en place du chapitre, vagues, objectifs `recon` / `intercept` / `defend` / `salvage` / `capture` / `launch`, radio) ; `World({chapter})`, `failMission()`, `completeChapter()`.
- Ennemis aliens : chasseurs (`kind:'jet'`, `faction:'alien'`, `ALIEN_JET`, IA `raid` qui attaque la base puis le joueur), tourelles (`cannon` avec `turret:true`), vaisseaux-mères et épave (`mothership`, `derelict`), noyaux Aether (`cache`), base / ville à défendre.
- Rendu : modèles GLB `assets/models/space/*` via `assets.spaceModel(nom, longueur)` (repli procédural si absents). `SPACE_FLIP` dans `assets.js` inverse l'orientation d'un modèle qui volerait à reculons.
- UI : briefing / débriefing / dialogues radio en vol / liste des chapitres (menu « Missions ») / progression en localStorage (`warplane.progress`). Le FSW-1 Corvid est débloqué par le chapitre 4 (en campagne). « Mode survie » = anciens niveaux infinis.
- Tests : `npm test` couvre les 15 chapitres (démarrage, achèvement, échec de la défense) et le mode espace.
- **Non vérifié visuellement** : échelle/orientation des vaisseaux aliens, lisibilité des caches, équilibrage de la difficulté.

## Phase 2 — guerre spatiale (chapitres 9 à 15) — ajoutée le 2026-12-04
- Données : `campaign.js` (chapitres `space:true`, saison 3 ; `UPCOMING` vide). Nouveaux champs `spawn` : `stations`, `fleet`, `cachePts` (coordonnées [x,y,z] relatives à `SPACE_Y` = 4000 m) ; nouvel objectif `destroy` ; `recon` fonctionne sur toute entité scannable (vaisseau-mère ou `station`).
- Sim : `world.space` supprime le sol, le plafond 7000 m et l'alerte relief ; l'altitude du joueur est bornée à 600–12000 m (plancher doux). Entités `station` (alliée, gardée par des tourelles `aa`) et `warship` (cible, hp variable, tourelles). Vagues spatiales autour du joueur. Tests : 15 chapitres + scénarios espace.
- Rendu : `scene.js` — thèmes `orbit`, `hostile`, `nebula`, `homeworld` (étoiles, nébuleuse et planète dessinées dans le shader du ciel, ni océan ni nuages), thème `night`. Skyboxes équirectangulaires (`assets/textures/sky/`) pour day / sunset / desert / night (`texMix`, soleil visible aligné sur la skybox, lumière indépendante via `lightEl/lightAz`). Eau : `psx_water.jpg` en `map` de l'océan (teinté par le thème) + normal map procédurale.
- Stations : seuls les modèles mono-pièce (`station01`, `station05`) et les « bases » des stations multi-pièces sont affichés ; les anneaux (`*_ring`, `*_dock`) ne sont pas utilisés (leurs pivots sont perdus par le recentrage dans `loadSpace`).
- Non vérifié visuellement : orientation / échelle des vaisseaux, rendu du shader de ciel (raccord skybox/dégradé), lisibilité de la planète, équilibrage.

## Commandes tactiles (refonte 2026-12-03)
- Joystick **flottant** : il apparaît sous le pouce dans la moitié gauche de l'écran (`#stickzone`) et pilote tangage + roulis + virage coordonné (yaw = 0,6 × x). Zone morte 7 %, courbe progressive. Les boutons de lacet ◀ ▶ ont été supprimés.
- Grappe de tir au pouce droit (tir, missile, bombe, leurres) avec compteurs de munitions sur les boutons ; le bouton missile clignote en rouge quand la cible est verrouillée ; vibration au toucher. Pause + caméra en haut au centre ; gaz sur le bord droit sous le panneau d'état.
- Tailles en `vh` (variable `--bs`) : aucun chevauchement vérifié à 844×390, 667×375 et 1280×720.

## Fonctionnalités restantes
- Anneaux des stations (rotation), shader d'eau Godot complet (vagues Gerstner), musique, tests visuels de la Phase 2.
- Page de crédits CC-BY détaillée (Viktor Hahn) : mention ajoutée dans « Crédits & histoire ».
- Décollage / appontage sur le porte-avions (le porte-avions est pour l'instant un obstacle/décor).
- Hangar avec plus d'avions et d'armes, achats/progression.
- Pluie, foudre visuelle, réflexions de l'océan plus poussées, LOD pour mobiles bas de gamme.
- Mode multijoueur, musique.
- **Le rendu 3D n'a pas pu être vérifié visuellement** dans l'environnement de développement (pas d'accès réseau pour Three.js) :
  à tester dans un navigateur et à ajuster (échelles, couleurs, textures du MiG, positions des flammes).

## Modifications importantes effectuées
- Archive `module.zip.001/.002` → `mig23mld.7z` → FBX : extracteur 7z maison (`tools/un7z.py`), parseur FBX (`tools/fbx.py`).
- MiG-23 : pièces parasites retirées, recentré, mis à 16,8 m, fusionné par matériau, textures PNG 25 Mo → JPG 1024 (1,6 Mo).
- Corvid : GLB 17 Mo → 5,8 Mo (textures 4096 → 2048/1024 JPEG). Train rentré via l'animation `GearRetract`.
- Canon HPJ : 3 pièces (base / tourelle / canon) avec pivots pour viser le joueur.
- `tools/build_assets.py` reconstruit tout `assets/` depuis les archives d'origine (résultat vérifié identique).

## Problèmes rencontrés et solutions
- Pas d'outil 7z ni de réseau → extracteur LZMA écrit en Python.
- Three.js non téléchargeable pour tester → simulation séparée du rendu + test de fumée avec un faux `three`.
- Textures MiG : V inversé à la conversion → `texture.flipY = false` au chargement.
- Convention d'axes : avant = +Z, haut = +Y, gauche pilote = +X ; tangage + = cabrer, roulis + = droite, lacet + = droite (testé).

## Dépendances installées
Aucune pour le jeu (Three.js via CDN). Outils : Python 3 + Pillow ; Node ≥ 18 pour `npm test`.

## Commandes importantes
- `python3 tools/build_assets.py <dossier_archives>` : génère `assets/` (nécessite les archives d'origine).
- `python3 tools/convert_space.py <dossier_extrait> assets/models/space` : OBJ + PNG → GLB légers (vaisseaux, stations).
- `npm start` (ou `python3 -m http.server 8080`) puis ouvrir http://localhost:8080
- `npm test` : tests de simulation.

## Variables d'environnement nécessaires
Aucune.

## Licences / assets (important)
- **FSW-1 Corvid** (@GodTrigger0) : usage en jeu autorisé, mais **redistribution interdite** (fichiers bruts ou modifiés, même gratuite).
  Le dossier `assets/` est donc dans `.gitignore` (il se régénère avec `tools/build_assets.py`) ; ne pas publier le Corvid sur un dépôt public.
- MiG-23, canon HPJ, bombe GBU-12 : licence non vérifiée — à contrôler avant toute publication des modèles.
- **Assets spatiaux** : vaisseaux et stations de Viktor Hahn, **CC-BY 4.0** (attribution obligatoire). Skyboxes PSX (sampler) : usage en jeu OK, redistribution comme assets interdite. Ciels AllSkyFree (Infinite Ocean) et texture d'eau PSX Ocean : licence non précisée.
- ⚠ Le dépôt est **public** et `assets/` y a été déposé via l'interface web (contourne `.gitignore`), `corvid.glb` compris : à retirer ou héberger ailleurs (décision en attente d'Alec). Alec a indiqué qu'il passera le dépôt en **privé** (2026-12-04) : à faire avant tout partage.

## État actuel
Code complet (sim + rendu + HUD + audio + commandes) : campagne de 15 chapitres (Phase 1 aérienne + Phase 2 spatiale) ; tests de sim OK ;
rendu réel non testé visuellement. Tout est poussé sur GitHub (main).

## Prochaines étapes
1. Tester la campagne (1-15) dans un navigateur (PC + mobile) : échelle/orientation des vaisseaux et stations (`SPACE_FLIP`), raccord skybox/dégradé, équilibrage, lisibilité HUD.
2. Ajouter le décollage/appontage, plus d'avions, pluie, anneaux de stations.
3. Déployer (VPS / Render / GitHub Pages) avec les assets locaux ; passer le dépôt en privé.
