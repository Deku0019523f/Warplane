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

## Commandes
| Action | Clavier (AZERTY / QWERTY) | Tactile |
|---|---|---|
| Tangage | Z/S · W/S ou ↑/↓ | joystick |
| Roulis | Q/D · A/D ou ←/→ | joystick |
| Lacet | A/E · Q/E | flèches ◀ ▶ |
| Gaz | Maj / Ctrl | curseur à droite |
| Canon | Espace | bouton canon |
| Missile (verrouillage auto) | F ou Entrée | bouton missile |
| Bombe / Leurres | B / X | boutons |
| Caméra (poursuite → cockpit → éloignée) | C | bouton caméra |
| Pause / Son | P / M | bouton pause |

## Tests
```bash
npm test      # simulation : conventions de commandes, IA, missions, niveaux
```

## Licences des modèles
- **FSW-1 Corvid** (@GodTrigger0) : utilisable dans un jeu, mais il est **interdit de redistribuer** ses fichiers (bruts ou modifiés).
  Tout le dossier `assets/` est exclu de ce dépôt (`.gitignore`) : ne publie pas le Corvid dans un dépôt public.
- MiG-23, canon HPJ, bombe GBU-12 : vérifie leur licence avant de publier les fichiers convertis.

Voir `plan.md` (structure) et `RAPPORT.md` (état du projet).
