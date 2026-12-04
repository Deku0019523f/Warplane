# plan.md — Warplane : structure détaillée du projet

## 1. Vision
Jeu de combat aérien 3D (navigateur, mobile + PC) : vue poursuite ou cockpit, missiles guidés, canon, bombes, leurres,
cibles navales/terrestres/aériennes, missions chronométrées de 30:00, niveaux infinis avec météo variable.

## 2. Arborescence
```
Warplane/
├── index.html              # page, importmap Three.js (CDN), HUD + menus (DOM)
├── css/style.css           # HUD vert, commandes tactiles, menus
├── package.json            # npm start / npm test
├── RAPPORT.md              # mémoire du projet (état, problèmes, étapes)
├── plan.md                 # ce fichier
├── README.md               # installation, commandes, licences
├── .gitignore              # exclut corvid.glb (licence)
├── assets/                 # généré par tools/build_assets.py (non versionné ici)
│   ├── models/             # mig23.bin/json, corvid.glb, bomb.gltf/bin, cannon.bin/json
│   │   └── space/          # vaisseaux + stations GLB (CC-BY)
│   └── textures/           # JPG 1024 (MiG, canon), sky/, water/
├── test/sim.test.mjs       # tests de simulation (Node)
├── tools/                  # conversion des modèles (Python)
│   ├── build_assets.py     # pipeline complet archives → assets/
│   ├── un7z.py             # extracteur 7z (LZMA/LZMA2)
│   ├── fbx.py              # parseur FBX binaire
│   ├── convert_mig.py      # FBX → binaire par matériau
│   └── convert_space.py    # OBJ → GLB (vaisseaux, stations spatiales)
└── src/
    ├── main.js             # démarrage, menu, boucle de jeu
    ├── story/campaign.js   # chapitres 1-15 : briefing, objectifs, radio, progression
    ├── utils/math.js       # vecteurs, quaternions, RNG
    ├── sim/                # LOGIQUE (sans rendu)
    │   ├── aircraft.js     # modèle de vol, définition des avions
    │   ├── terrain.js      # îles (fonction de hauteur partagée)
    │   ├── world.js        # entités, armes, IA, missions, niveaux, mode espace
    │   └── campaign_sim.js # mise en place des chapitres, vagues, objectifs, radio
    ├── render/             # THREE.JS
    │   ├── view.js         # synchro sim → scène, caméras, effets
    │   ├── scene.js        # ciel (skyboxes, étoiles, planète), océan, îles, nuages, thèmes
    │   ├── assets.js       # chargement MiG / Corvid / bombe / canon / vaisseaux et stations
    │   ├── proc.js         # modèles procéduraux (ennemis, navires, bâtiments)
    │   └── effects.js      # explosions, fumée, traçantes
    ├── controls/input.js   # clavier, tactile, manette
    ├── ui/hud.js           # HUD + radar
    └── audio/audio.js      # sons procéduraux (WebAudio)
```

## 3. Phases
| Phase | Contenu | État |
|---|---|---|
| 1 | Scène, vol, caméras, commandes | fait |
| 2 | Canon, missiles, bombes, leurres, IA, dégâts, radar | fait |
| 3 | Missions chronométrées, niveaux, météo, îles, bases | fait (sans appontage) |
| 4 | Menu, sons, sauvegarde locale | fait |
| 5 | Décollage/appontage, hangar étendu, pluie, LOD mobile | à faire |
| 6 | Tests visuels navigateur, équilibrage, déploiement | à faire |
| 7 | Campagne Phase 1 (chapitres 1-8, aliens, briefings, radio) | fait (non vérifié visuellement) |
| 8 | Phase 2 spatiale (chapitres 9-15, thèmes orbit/hostile/nebula/homeworld, skyboxes, eau texturée) | fait (non vérifié visuellement) |

## 4. Conventions techniques
- Repère : Y haut, avant = +Z, gauche du pilote = +X ; unités = mètres.
- Tangage + = cabrer, roulis + = droite, lacet + = droite.
- La simulation émet des événements (`boom`, `gun`, `launch`, `kill`…) consommés par le rendu, le HUD et l'audio.

## 5. Commandes
Z/S tangage · Q/D roulis · A/E lacet · Maj/Ctrl gaz · Espace canon · F missile · B bombe · X leurres · C caméra · P pause · M son.
Tactile : joystick flottant (tangage + roulis + virage, plus de flèches de lacet), curseur de gaz, boutons canon/missile/bombe/leurres (compteurs de munitions), pause/caméra.
