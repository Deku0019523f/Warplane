// Chargement des modèles fournis : MiG-23 (binaire converti), FSW-1 Corvid (GLB), bombe GBU-12 (glTF), canon HPJ (binaire converti).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildEnemyJet } from './proc.js';

const BASE = new URL('../../assets/', import.meta.url).href;
const texLoader = new THREE.TextureLoader();

function loadTex(url, srgb = true) {
  return new Promise((res) => {
    texLoader.load(url, (t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      res(t);
    }, undefined, () => res(null));
  });
}

// Lit un binaire "positions f32 | normales i8x4 | uv f32" en un tableau de géométries (une par tranche).
function geometriesFromBin(buf, total, parts) {
  const pos = new Float32Array(buf, 0, total * 3);
  const nb = new Int8Array(buf, total * 12, total * 4);
  const uv = new Float32Array(buf, total * 16, total * 2);
  const nor = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    const x = nb[i * 4] / 127, y = nb[i * 4 + 1] / 127, z = nb[i * 4 + 2] / 127;
    const l = Math.hypot(x, y, z) || 1;
    nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
  }
  return parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(p.start * 3, (p.start + p.count) * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(p.start * 3, (p.start + p.count) * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv.slice(p.start * 2, (p.start + p.count) * 2), 2));
    g.computeBoundingSphere();
    return g;
  });
}

// Modèles de vaisseaux convertis par tools/convert_space.py. Ajuster SPACE_FLIP si un vaisseau vole « à reculons ».
export const SPACE_MODELS = ['carrier01', 'carrier03', 'corvette01', 'corvette03', 'cruiser01', 'cruiser03', 'destroyer01', 'destroyer03', 'frigate01', 'frigate03', 'gunboat', 'station01', 'station02_base', 'station03_base', 'station05', 'station06_base'];
export const SPACE_FLIP = new Set();
// Éléments mobiles des stations (anneaux tournants, quai d'amarrage) : ils partagent l'origine de leur coque.
export const SPACE_PARTS = {
  station02_base: ['station02_ring'], station03_base: ['station03_ring', 'station03_dock'], station05: ['station05_ring'], station06_base: ['station06_ring'],
};
const PART_SPIN = { station02_ring: 0.05, station03_ring: 0.07, station03_dock: -0.03, station05_ring: 0.06, station06_ring: -0.05 };

export class Assets {
  constructor() {
    this.mig = null; this.corvid = null; this.bomb = null; this.cannon = null; this.space = {}; this.parts = {}; this.spinners = []; this.ok = {};
  }

  async load(progress = () => {}) {
    const steps = [
      ['mig', () => this.loadMig()],
      ['corvid', () => this.loadCorvid()],
      ['bomb', () => this.loadBomb()],
      ['cannon', () => this.loadCannon()],
      ['space', () => this.loadSpace()],
    ];
    let i = 0;
    for (const [name, fn] of steps) {
      try { await fn(); this.ok[name] = true; } catch (e) { console.warn('Chargement échoué :', name, e); this.ok[name] = false; }
      progress(++i / steps.length, name);
    }
  }

  // ---------------------------------------------------------------- MiG-23
  async loadMig() {
    const meta = await (await fetch(BASE + 'models/mig23.json')).json();
    const buf = await (await fetch(BASE + 'models/mig23.bin')).arrayBuffer();
    const geos = geometriesFromBin(buf, meta.total, meta.parts);
    const cache = new Map();
    const group = new THREE.Group();
    for (let i = 0; i < meta.parts.length; i++) {
      const p = meta.parts[i];
      let map = null;
      if (p.tex) {
        if (!cache.has(p.tex)) cache.set(p.tex, await loadTex(BASE + 'textures/' + p.tex));
        map = cache.get(p.tex);
      }
      const glass = p.opacity < 0.99;
      const mat = new THREE.MeshStandardMaterial({
        map, color: map ? 0xffffff : new THREE.Color(p.color[0], p.color[1], p.color[2]),
        roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide,
        transparent: glass, opacity: glass ? Math.max(0.25, p.opacity) : 1, depthWrite: !glass,
      });
      if (glass) mat.color.set(0x9ab8d0);
      group.add(new THREE.Mesh(geos[i], mat));
    }
    this.mig = group;
  }

  // ---------------------------------------------------------------- Corvid
  async loadCorvid() {
    const gltf = await new GLTFLoader().loadAsync(BASE + 'models/corvid.glb');
    const root = gltf.scene;
    // Pose "train rentré"
    const clip = gltf.animations.find((a) => a.name === 'GearRetract');
    if (clip) {
      const mixer = new THREE.AnimationMixer(root);
      const act = mixer.clipAction(clip);
      act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
      mixer.setTime(clip.duration);
    }
    root.updateMatrixWorld(true);
    const buckets = new Map(); const extra = new THREE.Group(); const plumes = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      let n = o.name; let a = o; while (a && !n) { a = a.parent; n = a && a.name; }
      if (/Muzzle|HUD|Jack|^Gear_(Nose|Main_[LR])/i.test(n || '')) return; // train, vérins, flash : cachés
      if (/Plume/i.test(n || '')) { plumes.push(o); return; }
      const old = Array.isArray(o.material) ? o.material[0] : o.material;
      const key = old.name || old.uuid;
      if (!buckets.has(key)) buckets.set(key, { old, geos: [] });
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.index) { const idx = []; for (let i = 0; i < g.attributes.position.count; i++) idx.push(i); g.setIndex(idx); }
      buckets.get(key).geos.push(g);
    });
    const out = new THREE.Group();
    for (const [key, b] of buckets) {
      const geo = mergeGeometries(b.geos, false);
      if (!geo) continue;
      const old = b.old; const glass = /Glass/i.test(key);
      const emissive = /Nav|MFD|Afterburner/i.test(key);
      const mat = glass
        ? new THREE.MeshStandardMaterial({ color: 0x8fb4d4, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({
          map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap,
          emissiveMap: emissive ? old.emissiveMap : null, emissive: emissive ? 0xffffff : 0x000000, emissiveIntensity: 0.8,
          roughness: 0.9, metalness: 0.75, side: THREE.DoubleSide,
        });
      out.add(new THREE.Mesh(geo, mat));
    }
    // Flammes de postcombustion
    const flames = [];
    for (const p of plumes) {
      const g = p.geometry.clone(); g.applyMatrix4(p.matrixWorld);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.name = 'flame'; out.add(m); flames.push(m);
    }
    this.corvid = out;
  }

  // ---------------------------------------------------------------- bombe
  async loadBomb() {
    const gltf = await new GLTFLoader().loadAsync(BASE + 'models/bomb.gltf');
    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m.side = THREE.DoubleSide;
        if (m.name === 'Yellow') m.color.set(0xd8b43a);
        if (m.name === 'Grey') m.color.set(0x5b6350);
      }
    });
    // Longueur ~4,5 m le long de +Y : on l'oriente le long de +Z, centrée.
    const box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3());
    root.position.sub(c);
    const holder = new THREE.Group(); holder.add(root);
    const wrap = new THREE.Group(); holder.rotation.x = Math.PI / 2; wrap.add(holder);
    this.bomb = wrap;
  }

  // ---------------------------------------------------------------- canon
  async loadCannon() {
    const meta = await (await fetch(BASE + 'models/cannon.json')).json();
    const buf = await (await fetch(BASE + 'models/cannon.bin')).arrayBuffer();
    const tex = await loadTex(BASE + 'textures/cannon_ao.jpg');
    const geos = geometriesFromBin(buf, meta.total, meta.parts);
    const mat = new THREE.MeshLambertMaterial({ map: tex, color: 0x8d9a78 });
    this.cannon = { geos, parts: meta.parts, mat };
  }

  // ---------------------------------------------------------------- vaisseaux aliens / stations (CC-BY 4.0, Viktor Hahn)
  async loadSpace() {
    const loader = new GLTFLoader();
    await Promise.all(SPACE_MODELS.map(async (name) => {
      try {
        const g = await loader.loadAsync(BASE + 'models/space/' + name + '.glb');
        const box = new THREE.Box3().setFromObject(g.scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        g.scene.position.sub(c);
        const wrap = new THREE.Group(); wrap.add(g.scene);
        wrap.userData.size = size;
        g.scene.traverse((o) => { if (o.isMesh && o.material) { o.material.side = THREE.DoubleSide; o.material.metalness = 0.35; o.material.roughness = 0.65; if (o.material.emissiveMap) o.material.emissiveIntensity = 1.6; } });
        wrap.userData.center = c;
        this.space[name] = wrap;
      } catch { /* modèle absent : repli procédural */ }
    }));
    // Anneaux et quais : chargés tels quels (sans recentrage), leur axe de rotation = leur dimension la plus fine
    await Promise.all(Object.values(SPACE_PARTS).flat().map(async (name) => {
      try {
        const g = await loader.loadAsync(BASE + 'models/space/' + name + '.glb');
        const size = new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3());
        const axis = size.x <= size.y && size.x <= size.z ? 'x' : size.y <= size.z ? 'y' : 'z';
        g.scene.traverse((o) => { if (o.isMesh && o.material) { o.material.side = THREE.DoubleSide; o.material.metalness = 0.35; o.material.roughness = 0.65; if (o.material.emissiveMap) o.material.emissiveIntensity = 1.6; } });
        this.parts[name] = { scene: g.scene, axis };
      } catch { /* pièce absente : la coque seule reste affichée */ }
    }));
    if (!Object.keys(this.space).length) throw new Error('aucun modèle spatial');
  }

  // Modèle spatial mis à l'échelle (longueur en mètres). null si absent. SPACE_FLIP : modèles dont le nez est en -Z.
  spaceModel(name, length) {
    const m = this.space[name]; if (!m) return null;
    const sz = m.userData.size, k = length / Math.max(sz.x, sz.z);
    const o = new THREE.Group(), c = m.clone(true);
    c.scale.setScalar(k); if (SPACE_FLIP.has(name)) c.rotation.y = Math.PI;
    // pièces mobiles de la station : placées dans le repère de la coque (même décalage de centrage), anneaux en rotation lente
    for (const pn of SPACE_PARTS[name] || []) {
      const part = this.parts[pn]; if (!part) continue;
      const holder = new THREE.Group(); holder.position.copy(m.userData.center).multiplyScalar(-1);
      const pivot = new THREE.Group(), obj = part.scene.clone(true);
      pivot.add(obj); holder.add(pivot); c.add(holder);
      if (PART_SPIN[pn]) { this.spinners.push({ pivot, axis: part.axis, speed: PART_SPIN[pn], t: Math.random() * 6 }); this.startSpin(); }
    }
    o.add(c); return o;
  }

  // Fait tourner les anneaux des stations (appelé à chaque image) ; oublie ceux qui ne sont plus dans la scène.
  startSpin() {
    if (this._spinOn || typeof requestAnimationFrame === 'undefined') return;
    this._spinOn = true; let last = performance.now();
    const loop = (now) => { this.tickSpin(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  tickSpin(dt) {
    this.spinners = this.spinners.filter((sp) => { let n = sp.pivot; while (n.parent) n = n.parent; return n.isScene; });
    for (const sp of this.spinners) { sp.t += dt; sp.pivot.rotation[sp.axis] = sp.t * sp.speed; }
  }

  // Instances -------------------------------------------------------------
  playerJet(id) {
    if (id === 'corvid' && this.corvid) return { obj: this.corvid.clone(true), corvid: true };
    if (this.mig) return { obj: this.mig.clone(true), mig: true };
    return { obj: buildEnemyJet(0), proc: true };
  }

  makeCannon() {
    if (!this.cannon) return null;
    const { geos, parts, mat } = this.cannon;
    const root = new THREE.Group();
    const base = new THREE.Mesh(geos[0], mat);
    const yaw = new THREE.Group(); yaw.position.set(...parts[1].pivot);
    const turret = new THREE.Mesh(geos[1], mat);
    const pitch = new THREE.Group(); pitch.position.set(...parts[2].pivot);
    const barrel = new THREE.Mesh(geos[2], mat);
    pitch.add(barrel); yaw.add(turret); yaw.add(pitch); root.add(base); root.add(yaw);
    root.scale.setScalar(1.8);
    root.userData = { yaw, pitch };
    return root;
  }

  makeBomb() { return this.bomb ? this.bomb.clone(true) : null; }
}
