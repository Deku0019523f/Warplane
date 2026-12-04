# Warplane — jeu de chasse 3D

Jeu de guerre aérienne dans le navigateur (mobile + PC), en JavaScript pur + Three.js (CDN), sans compilation.

## Lancer le jeu
1. Générer les modèles (une seule fois) depuis tes archives d'origine :
   ```bash
   pip install pillow
   python3 tools/build_assets.py /chemin/vers/les/archives
   ```
   (`module.zip.001/.002` pour le MiG-23, `FSW1_Corvid.zip.001-.003`, `Aircraft_Bomb.zip`, `HPJ_Cannon.fbx` + `Tex_HPJ.png`.)
   Sans modèles, le jeu démarre avec des avions simplifiés.
2. Servir le dossier :
   ```bash
   npm start        # ou : python3 -m http.server 8080
   ```
3. Ouvrir http://localhost:8080 (connexion internet requise pour charger Three.js depuis le CDN).

## Campagne PROJECT CORVID
Le bouton principal lance la campagne (chapitres 1 à 8 sur Terre, 9 à 15 dans l'espace : briefing, objectifs, dialogues radio, débriefing).
La progression est sauvegardée dans le navigateur ; le FSW-1 Corvid se débloque au chapitre 4. « Mode survie » = niveaux infinis.
Phase 2 (chapitres 9 à 15, guerre spatiale) : jouable — mode espace sans sol, stations, flotte ennemie à détruire, noyaux et balises. Histoire complète : `HISTOIRE_PROJECT.md`.

## Commandes
| Action | Clavier (AZERTY / QWERTY) | Tactile |
|---|---|---|
| Tangage | Z/S · W/S ou ↑/↓ | joystick flottant (moitié gauche de l'écran) |
| Roulis | Q/D · A/D ou ←/→ | joystick |
| Lacet | A/E · Q/E | joystick (gauche/droite = roulis + virage) |
| Gaz | Maj / Ctrl | curseur à droite |
| Canon | Espace | bouton canon |
| Missile (verrouillage auto) | F ou Entrée | bouton missile |
| Bombe / Leurres | B / X | boutons |
| Caméra (poursuite → cockpit → éloignée) | C | bouton caméra |
| Pause / Son | P / M | bouton pause |

## Tests
```bash
npm test      # simulation : conventions de commandes, IA, missions, niveaux, 15 chapitres, mode espace
```

## Licences des modèles
- **FSW-1 Corvid** (@GodTrigger0) : utilisable dans un jeu, mais il est **interdit de redistribuer** ses fichiers (bruts ou modifiés).
  Tout le dossier `assets/` est exclu de ce dépôt (`.gitignore`) : ne publie pas le Corvid dans un dépôt public. ⚠ Si `assets/models/corvid.glb` est déjà présent dans un dépôt public, retire-le.
- MiG-23, canon HPJ, bombe GBU-12 : vérifie leur licence avant de publier les fichiers convertis.
- Vaisseaux et stations spatiales : Viktor Hahn, **CC-BY 4.0** (attribution dans les crédits du jeu). Skyboxes PSX : usage en jeu OK, redistribution comme assets interdite. Ciels AllSkyFree / eau PSX Ocean : licence non précisée.

Voir `plan.md` (structure) et `RAPPORT.md` (état du projet).
