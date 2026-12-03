// Modèles procéduraux low-poly : avions ennemis, navires, plateformes, bâtiments, missiles.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export class MeshBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }

  _push(positions, normals, color) {
    const c = new THREE.Color(color);
    for (let i = 0; i < positions.length; i += 3) {
      this.pos.push(positions[i], positions[i + 1], positions[i + 2]);
      this.nor.push(normals[i], normals[i + 1], normals[i + 2]);
      this.col.push(c.r, c.g, c.b);
    }
  }

  geo(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    let gg = g.index ? g.toNonIndexed() : g.clone();
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s); gg.applyMatrix4(_m);
    this._push(gg.attributes.position.array, gg.attributes.normal.array, color);
    gg.dispose();
    return this;
  }

  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }

  // Cylindre/cône orienté selon un axe : 'x' | 'y' | 'z'
  cyl(rTop, rBot, len, color, x, y, z, axis = 'y', seg = 10) {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
    const rx = axis === 'z' ? Math.PI / 2 : 0, rz = axis === 'x' ? Math.PI / 2 : 0;
    return this.geo(g, color, x, y, z, rx, 0, rz);
  }

  sphere(r, color, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) {
    return this.geo(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), color, x, y, z, 0, 0, 0, sx, sy, sz);
  }

  // Prisme extrudé : polygone convexe `pts` [[a,b]...]. axis 'y' : (a,b)=(x,z), extrusion en y ; axis 'x' : (a,b)=(z,y), extrusion en x.
  prism(pts, a0, a1, color, axis = 'y', mirror = false) {
    const V = (p, t) => (axis === 'y' ? [p[0], t, p[1]] : [t, p[1], p[0]]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const mid = (a0 + a1) / 2;
    const C = V([cx, cz], mid);
    const pos = [], nor = [];
    const tri = (A, B, Cc, n) => {
      // normal orientée vers l'extérieur
      let nn = n;
      pos.push(...A, ...B, ...Cc); nor.push(...nn, ...nn, ...nn);
    };
    const faceN = (A, B, Cc) => {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = Cc[0] - A[0], vy = Cc[1] - A[1], vz = Cc[2] - A[2];
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
      const m = [(A[0] + B[0] + Cc[0]) / 3 - C[0], (A[1] + B[1] + Cc[1]) / 3 - C[1], (A[2] + B[2] + Cc[2]) / 3 - C[2]];
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((q) => -q);
      return n;
    };
    const add = (A, B, Cc) => tri(A, B, Cc, faceN(A, B, Cc));
    for (let i = 1; i < pts.length - 1; i++) {
      add(V(pts[0], a1), V(pts[i], a1), V(pts[i + 1], a1));
      add(V(pts[0], a0), V(pts[i], a0), V(pts[i + 1], a0));
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      add(V(p, a0), V(q, a0), V(q, a1)); add(V(p, a0), V(q, a1), V(p, a1));
    }
    this._push(pos, nor, color);
    if (mirror) {
      // symétrie en X
      const mp = pos.slice(), mn = nor.slice();
      for (let i = 0; i < mp.length; i += 3) { mp[i] = -mp[i]; mn[i] = -mn[i]; }
      // inverser l'ordre des sommets pour garder la face visible (matériau double face de toute façon)
      this._push(mp, mn, color);
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export const vcMat = (opts = {}) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, opts));

let flameTex = null;
export function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,160,60,0.55)') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ----------------------------------------------------------------- avions ennemis
const VARIANTS = [
  { body: 0x7c8590, accent: 0x3b4450, canopy: 0x2a4a66, sweep: 1.0 },
  { body: 0x5b6b4d, accent: 0x2f3a2a, canopy: 0x233a55, sweep: 0.8 },
  { body: 0x8c6f4e, accent: 0x4a3a2a, canopy: 0x2b4560, sweep: 1.2 },
];

export function buildEnemyJet(variant = 0) {
  const v = VARIANTS[variant % VARIANTS.length];
  const b = new MeshBuilder();
  b.prism([[-0.8, -8], [0.8, -8], [1.15, -2], [0.95, 4], [0.3, 8.5], [-0.3, 8.5], [-0.95, 4], [-1.15, -2]], -0.7, 0.85, v.body);
  b.cyl(0.02, 0.55, 3.6, v.accent, 0, 0.1, 10.0, 'z', 8);
  b.sphere(0.75, v.canopy, 0, 0.9, 3.4, 0.85, 0.75, 2.2);
  const s = v.sweep;
  b.prism([[0.9, -1.5], [0.9, 3.2], [8.2, -4.4 * s], [8.2, -6.2 * s]], -0.12, 0.12, v.body, 'y', true);
  b.prism([[0.8, -7], [0.8, -4.5], [3.6, -7.8], [3.6, -8.6]], -0.1, 0.1, v.accent, 'y', true);
  for (const sx of [-1, 1]) {
    b.prism([[-6.8, 0.8], [-4.2, 0.8], [-6.4, 3.4], [-7.2, 3.4]], sx * 0.9 - 0.06, sx * 0.9 + 0.06, v.accent, 'x');
    b.box(0.6, 0.9, 3.4, v.accent, sx * 1.15, -0.1, 2.4);
    b.cyl(0.55, 0.62, 2.2, 0x2a2a2a, sx * 0.55, 0, -8.6, 'z', 10);
  }
  const g = b.build();
  const mesh = new THREE.Mesh(g, vcMat());
  const grp = new THREE.Group(); grp.add(mesh);
  // Postcombustion
  if (!flameTex) flameTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,150,40,0.7)');
  const flames = [];
  for (const sx of [-0.55, 0.55]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    sp.position.set(sx, 0, -9.6); sp.scale.set(3.2, 3.2, 1); grp.add(sp); flames.push(sp);
  }
  grp.userData.flames = flames;
  return grp;
}

// ----------------------------------------------------------------- missiles
export function buildMissile(kind = 'aam') {
  const b = new MeshBuilder();
  const col = kind === 'sam' ? 0xcfcfc8 : 0xe8e8e8;
  b.cyl(0.14, 0.14, 2.8, col, 0, 0, 0, 'z', 8);
  b.cyl(0.01, 0.14, 0.9, kind === 'sam' ? 0x884433 : 0x555a60, 0, 0, 1.8, 'z', 8);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.box(0.03, 0.5, 0.55, 0x666b70, Math.sin(a) * 0.3, Math.cos(a) * 0.3, -1.1, 0, 0, a);
  }
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(b.build(), vcMat()));
  if (!flameTex) flameTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,150,40,0.7)');
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  fl.position.set(0, 0, -1.9); fl.scale.set(2.2, 2.2, 1); grp.add(fl);
  return grp;
}

// ----------------------------------------------------------------- navires
function wakeMesh(len, wid) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(24, 0); g.lineTo(40, 0); g.lineTo(64, 256); g.lineTo(0, 256); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: true }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; m.position.set(0, 0.6, -len * 0.5 - 20);
  return m;
}

export function buildFrigate() {
  const hull = 0x8b929a, dark = 0x4a5058, red = 0x6e2f2a, deck = 0x6c7077;
  const b = new MeshBuilder();
  b.prism([[-8, -65], [8, -65], [9.5, 15], [0, 66], [-9.5, 15]], -3, 0, red);
  b.prism([[-8.4, -65], [8.4, -65], [10, 15], [0, 66], [-10, 15]], 0, 8, hull);
  b.prism([[-7.5, -62], [7.5, -62], [9, 14], [0, 62], [-9, 14]], 8, 8.5, deck);
  b.box(13, 9, 28, hull, 0, 13, -12); b.box(10, 6, 14, dark, 0, 20, -10);
  b.box(8, 4, 8, hull, 0, 24, -10); b.cyl(0.4, 0.5, 18, dark, 0, 31, -10, 'y', 6);
  b.cyl(2.6, 3.2, 9, dark, 0, 21, -26, 'y', 8);
  b.box(10, 0.4, 14, 0x555a60, 0, 8.6, -50);
  b.cyl(1.3, 1.6, 3, dark, 0, 10, 40, 'y', 8); b.cyl(0.3, 0.3, 8, dark, 0, 11.5, 45, 'z', 6);
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.build(), vcMat()));
  g.add(wakeMesh(160, 30));
  return g;
}

export function buildBattleship() {
  const hull = 0x6f767d, dark = 0x3f454b, red = 0x5a2a26, deck = 0x8a8f94;
  const b = new MeshBuilder();
  b.prism([[-16, -125], [16, -125], [20, 40], [0, 128], [-20, 40]], -4, 0, red);
  b.prism([[-16.6, -125], [16.6, -125], [20.6, 40], [0, 128], [-20.6, 40]], 0, 14, hull);
  b.prism([[-15, -120], [15, -120], [19, 38], [0, 122], [-19, 38]], 14, 14.6, deck);
  // Tour centrale
  b.box(16, 14, 30, hull, 0, 22, -8); b.box(12, 12, 18, dark, 0, 35, -8); b.box(8, 8, 10, hull, 0, 45, -8);
  b.cyl(0.6, 0.8, 26, dark, 0, 62, -8, 'y', 6);
  b.cyl(4, 5, 16, dark, 0, 29, -38, 'y', 10); b.cyl(4, 5, 14, dark, 0, 28, 14, 'y', 10);
  // Tourelles principales + canons
  for (const z of [88, 60, -78, -102]) {
    b.cyl(7, 8, 6, dark, 0, 17, z, 'y', 12);
    const dir = z > 0 ? 1 : 1;
    for (const sx of [-2.2, 0, 2.2]) b.cyl(0.8, 0.8, 22, dark, sx, 19.5, z + dir * 14, 'z', 6);
  }
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.build(), vcMat()));
  g.add(wakeMesh(260, 48));
  return g;
}

let deckTex = null;
function carrierDeckTexture() {
  if (deckTex) return deckTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4f55'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40},${40 + Math.random() * 40},${45 + Math.random() * 40},0.25)`; g.fillRect(Math.random() * 256, Math.random() * 1024, 2 + Math.random() * 4, 2 + Math.random() * 6); }
  g.strokeStyle = '#e8e4d0'; g.lineWidth = 5; g.setLineDash([60, 40]); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 1024); g.stroke();
  g.setLineDash([]); g.lineWidth = 6; g.strokeRect(14, 6, 228, 1012);
  g.strokeStyle = '#f2c230'; g.lineWidth = 5; g.beginPath(); g.moveTo(50, 1024); g.lineTo(60, 80); g.stroke();
  g.fillStyle = '#e8e4d0'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.fillText('63', 128, 330); g.fillText('63', 128, 760);
  g.fillStyle = '#d6d2c0'; g.fillRect(100, 920, 56, 8); g.fillRect(100, 950, 56, 8);
  deckTex = new THREE.CanvasTexture(c); deckTex.colorSpace = THREE.SRGBColorSpace; deckTex.anisotropy = 4;
  return deckTex;
}

export function buildCarrier() {
  const hull = 0x70767c, dark = 0x3b4046, red = 0x5a2a26;
  const b = new MeshBuilder();
  b.prism([[-18, -165], [18, -165], [22, 90], [0, 168], [-22, 90]], -6, 0, red);
  b.prism([[-18.6, -165], [18.6, -165], [22.6, 90], [0, 168], [-22.6, 90]], 0, 20, hull);
  // sponsons
  b.prism([[-30, -120], [-18, -140], [-18, 60], [-34, 40]], 14, 20.4, hull);
  b.prism([[30, -120], [18, -140], [18, 60], [34, 40]], 14, 20.4, hull);
  // îlot
  b.box(10, 16, 36, hull, 24, 30, 0); b.box(8, 8, 18, dark, 24, 42, 0); b.box(5, 6, 9, hull, 24, 49, 0);
  b.cyl(0.5, 0.6, 22, dark, 24, 62, 0, 'y', 6); b.sphere(2.2, 0x9aa0a6, 24, 56, -6, 1, 0.5, 1);
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.build(), vcMat()));
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(60, 300), new THREE.MeshLambertMaterial({ map: carrierDeckTexture() }));
  deck.rotation.x = -Math.PI / 2; deck.rotation.z = 0; deck.position.set(-4, 20.5, -6);
  g.add(deck);
  // pont d'angle
  const ang = new THREE.Mesh(new THREE.PlaneGeometry(26, 200), new THREE.MeshLambertMaterial({ map: carrierDeckTexture() }));
  ang.rotation.x = -Math.PI / 2; ang.rotation.z = 0.14; ang.position.set(-14, 20.45, -30);
  g.add(ang);
  g.add(wakeMesh(300, 58));
  return g;
}

export function buildPlatform() {
  const b = new MeshBuilder();
  const steel = 0x8a6a4a, dark = 0x3a3a3a, white = 0xd8d8d0;
  for (const sx of [-22, 22]) for (const sz of [-22, 22]) b.cyl(3, 3.4, 50, steel, sx, 10, sz, 'y', 8);
  b.box(60, 5, 60, dark, 0, 36, 0); b.box(52, 12, 52, white, 0, 44.5, 0);
  b.box(18, 16, 18, steel, -12, 58, -10); b.cyl(0.5, 3, 60, steel, 14, 80, 12, 'y', 6);
  b.cyl(0.6, 0.6, 28, dark, -26, 62, 22, 'y', 6);
  b.box(20, 1, 20, 0x3c8a4c, 20, 51, -20); // héliport
  return new THREE.Mesh(b.build(), vcMat());
}

export function buildHangar() {
  const b = new MeshBuilder();
  b.box(40, 9, 22, 0x9a9a8c, 0, 4.5, 0);
  b.prism([[-11, 9], [11, 9], [0, 14]], -20, 20, 0x6f7566, 'x');
  b.box(16, 8, 1, 0x3d4247, 0, 4, 11.2);
  b.cyl(5, 5, 12, 0xb0b0a8, 30, 6, 6, 'y', 10); b.cyl(4, 4, 9, 0xb0b0a8, 30, 4.5, -8, 'y', 10);
  return new THREE.Mesh(b.build(), vcMat());
}

export function buildSam() {
  const b = new MeshBuilder();
  b.box(8, 1.5, 14, 0x4a5240, 0, 1, 0);
  for (const sx of [-1.4, 1.4]) for (const sy of [0, 1.5]) b.cyl(0.5, 0.5, 8, 0xc2c2b8, sx, 4 + sy, 0, 'z', 8).geo(new THREE.CylinderGeometry(0.01, 0.5, 1.4, 8), 0x8a3a2a, sx, 4 + sy, 4.6, Math.PI / 2, 0, 0);
  b.box(3, 3, 3, 0x4a5240, 4.6, 3, -4); b.cyl(2.2, 0.2, 0.4, 0xaaaaaa, 4.6, 5.2, -4, 'y', 12);
  return new THREE.Mesh(b.build(), vcMat());
}

export function buildFlareMesh() {
  if (!flameTex) flameTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,150,40,0.7)');
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xffe0a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  sp.scale.set(14, 14, 1);
  return sp;
}

// ----------------------------------------------------------------- campagne
export function buildBase() {
  const b = new MeshBuilder();
  b.box(130, 1, 90, 0x55595c, 0, 0.5, 0);          // dalle
  for (const x of [-30, 0, 30]) { b.box(24, 9, 40, 0x9a9a8c, x, 5.5, -8); b.prism([[-6, 9], [6, 9], [0, 13]], x - 12, x + 12, 0x6f7566, 'x'); }
  b.box(8, 34, 8, 0xb8bcc0, 0, 17, 28); b.box(14, 5, 14, 0x3a6a8a, 0, 36, 28); b.cyl(0.4, 0.4, 14, 0x333333, 0, 46, 28, 'y', 6);
  b.box(8, 0.4, 70, 0x3a3a3a, 50, 1, 0);           // piste
  return new THREE.Mesh(b.build(), vcMat());
}

export function buildCity() {
  const b = new MeshBuilder();
  b.box(260, 1, 220, 0x4d5156, 0, 0.5, 0);
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 38; i++) {
    const w = 14 + r() * 22, d = 14 + r() * 22, h = 20 + r() * 90, x = (r() - 0.5) * 230, z = (r() - 0.5) * 190;
    const col = [0x7d8791, 0x9aa4ac, 0x6b7680, 0xa9a39a][i % 4];
    b.box(w, h, d, col, x, h / 2 + 1, z); b.box(w * 0.8, 3, d * 0.8, 0x2b3037, x, h + 2.5, z);
  }
  return new THREE.Mesh(b.build(), vcMat());
}

export function buildCache() {
  const g = new THREE.Group();
  const b = new MeshBuilder();
  b.geo(new THREE.OctahedronGeometry(14, 0), 0x6ef2ff, 0, 0, 0, 0, 0, 0, 0.7, 1.15, 0.7);
  g.add(new THREE.Mesh(b.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  const tex = glowTexture('rgba(210,255,255,1)', 'rgba(60,200,255,0.55)');
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  sp.scale.set(120, 120, 1); g.add(sp);
  return g;
}

// Replis procéduraux quand les GLB spatiaux sont absents.
export function buildAlienShip(length = 400, tint = 0x5a4a7a) {
  const b = new MeshBuilder();
  const L = length / 2;
  b.prism([[-0.16 * L, -L], [0.16 * L, -L], [0.34 * L, -0.2 * L], [0.2 * L, 0.7 * L], [0, L], [-0.2 * L, 0.7 * L], [-0.34 * L, -0.2 * L]], -0.07 * L, 0.07 * L, tint);
  b.box(0.5 * L, 0.05 * L, 0.5 * L, 0x2a2438, 0, 0.09 * L, -0.1 * L);
  b.sphere(0.05 * L, 0x66e0ff, 0, 0.05 * L, 0.5 * L, 1, 1, 2);
  return new THREE.Mesh(b.build(), vcMat());
}
