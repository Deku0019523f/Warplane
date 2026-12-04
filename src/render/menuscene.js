// Décor 3D du menu principal : le MiG-23 sur le tarmac, de nuit, devant un hangar, avec un vaisseau
// extraterrestre dans le ciel (d'après la maquette). Scène indépendante de la simulation.
import * as THREE from 'three';
import * as P from './proc.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0.25 }, o));
const basic = (color, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color }, o));

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; }
  return t;
}

function sprite(tex, color, size, x, y, z, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
  s.scale.set(size, size, 1); s.position.set(x, y, z); return s;
}

function buildMothership() {
  const g = new THREE.Group();
  const b = new P.MeshBuilder();
  const hull = 0x59677a, dk = 0x37424f, lt = 0x7587a0;
  b.box(150, 9, 30, hull, 0, 0, 0);
  b.box(120, 6, 22, dk, -10, 7, 0); b.box(70, 5, 14, lt, -22, 12, 0); b.box(36, 5, 9, hull, -30, 17, 0);
  b.box(110, 4, 40, dk, -5, -6, 0);
  b.prism([[75, -15], [75, 15], [128, 0]], -4.5, 4.5, hull, 'y');
  b.prism([[-75, -15], [-75, 15], [-98, 9], [-98, -9]], -4.5, 4.5, dk, 'y');
  for (const x of [-60, -35, -10, 15, 40]) { b.box(3, 12, 3, lt, x, 20, 8); b.box(3, 9, 3, lt, x + 6, 17, -8); }
  for (const z of [-19, 19]) b.cyl(4, 5, 90, dk, -10, -1, z, 'x', 10);
  g.add(new THREE.Mesh(b.build(), P.vcMat({ emissive: new THREE.Color(0x2a3f5c) })));
  // hublots et feux
  const n = 260, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = -90 + Math.random() * 190, side = Math.random() < 0.5 ? -1 : 1;
    const tall = Math.random();
    pos.set([x, -3 + tall * 12 + (Math.random() < 0.3 ? 8 : 0), side * (15.2 + Math.random() * 0.4)], i * 3);
    const c = new THREE.Color(Math.random() < 0.7 ? 0xffc27a : 0x7fe0ff); col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: 2.2, vertexColors: true, fog: false })));
  return g;
}

function person(x, z, ry, kneel = false) {
  const g = new THREE.Group();
  const cloth = std(0x3a4033, { roughness: 0.9, metalness: 0 }), skin = std(0xa87c5c, { roughness: 0.8, metalness: 0 }), helm = std(0x2a2f2c, { roughness: 0.6 });
  const h = kneel ? 0.55 : 0.9;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, h, 0.22), cloth); legs.position.y = h / 2; g.add(legs);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.6, 0.27), cloth); torso.position.y = h + 0.3; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), skin); head.position.y = h + 0.74; g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), helm); cap.position.y = h + 0.77; g.add(cap);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), cloth); arm.position.set(0.3, h + 0.35, 0.12); arm.rotation.x = -0.8; g.add(arm);
  const arm2 = arm.clone(); arm2.position.x = -0.3; g.add(arm2);
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

export class MenuScene {
  constructor(renderer, assets) {
    this.renderer = renderer; this.assets = assets;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 4000);
    this.t = 0; this.jetId = null; this.jetGroup = new THREE.Group(); this.model = null;
    this.flick = []; this.build();
  }

  build() {
    const sc = this.scene;
    sc.fog = new THREE.Fog(0x18273f, 160, 1500);
    const glow = P.glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)');
    this.glow = glow;

    // Ciel nocturne
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x0a1830) }, mid: { value: new THREE.Color(0x1a3358) }, hor: { value: new THREE.Color(0x35527e) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, h)); c = mix(c, top, smoothstep(0.15, 0.85, h)); gl_FragColor = vec4(c, 1.0); }',
    }));
    sc.add(sky);
    // Ciel photographique (texture PSX nocturne) : remplace le dégradé dès qu'elle est chargée
    new THREE.TextureLoader().load('assets/textures/sky/10_psx_night.jpg', (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      sky.material = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, fog: false, color: 0xb4c2e4 });
    });
    const puff = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0x23344f, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
      const a = -1.2 + Math.random() * 2.4, r = 700;
      s.position.set(Math.sin(a) * r, 60 + Math.random() * 260, -Math.cos(a) * r * 0.9); s.scale.set(380 + Math.random() * 260, 90 + Math.random() * 70, 1);
      sc.add(s);
    }

    // Lumières
    sc.add(new THREE.HemisphereLight(0x6f8fc0, 0x1c2430, 1.5));
    const moon = new THREE.DirectionalLight(0x9dbcf0, 2.3); moon.position.set(-30, 55, 40); sc.add(moon);
    const key = new THREE.SpotLight(0xffe0b0, 3400, 120, 0.55, 0.7, 1.6); key.position.set(-22, 15, 12); key.target.position.set(0, 1.5, 0); sc.add(key, key.target);
    this.key = key;
    const rim = new THREE.PointLight(0x4aa8ff, 400, 40, 2); rim.position.set(8, 5, -9); sc.add(rim);
    this.lamp = new THREE.PointLight(0xffffff, 520, 24, 2); this.lamp.position.set(-8.5, 0.9, 9.5); sc.add(this.lamp);

    // Sol : bitume mouillé + marquage jaune
    const asphalt = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#3a434f'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 30 + Math.random() * 40; c.fillStyle = `rgba(${v},${v + 4},${v + 10},${Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    }, 90);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), std(0xffffff, { map: asphalt, roughness: 0.55, metalness: 0.1 }));
    ground.rotation.x = -Math.PI / 2; sc.add(ground);
    for (const [x, z, w, ry] of [[0, 7, 200, 0.38], [-4, 15, 200, 0.38]]) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, 0.5), std(0xe0b020, { emissive: 0x5a4208, roughness: 0.6 }));
      ln.position.set(x, 0.015, z); ln.rotation.y = ry; sc.add(ln);
    }

    // Hangar (à gauche, ouvert vers la piste)
    const hg = new THREE.Group(); hg.position.set(-125, 0, -140); hg.rotation.y = 0.25; hg.scale.setScalar(0.85);
    const hb = new P.MeshBuilder(); const wall = 0x252d37, steel = 0x333c48;
    hb.box(120, 30, 2, wall, 0, 15, -36); hb.box(2, 30, 72, wall, -60, 15, 0); hb.box(2, 30, 72, wall, 60, 15, 0);
    hb.box(128, 2.5, 84, steel, 0, 31, 4); hb.box(124, 4, 3, steel, 0, 27, 38);
    for (const x of [-60, -30, 0, 30, 60]) hb.box(3, 28, 3, steel, x, 14, 37);
    hb.box(120, 0.3, 72, 0x3a3320, 0, 0.1, 0);
    hg.add(new THREE.Mesh(hb.build(), P.vcMat({ emissive: new THREE.Color(0x1d2733) })));
    const inner = new THREE.PointLight(0xffb56a, 9000, 140, 1.6); inner.position.set(0, 14, 5); hg.add(inner);
    for (let i = -4; i <= 4; i++) { hg.add(sprite(glow, 0xffc47a, 9, i * 12, 24, 10, 0.9)); hg.add(sprite(glow, 0xffc47a, 7, i * 12, 24, -14, 0.7)); }
    hg.add(sprite(glow, 0xffe9c0, 20, 58, 29, 40, 0.9));
    sc.add(hg);

    // Tour de contrôle
    const tw = new THREE.Group(); tw.position.set(105, 0, -170);
    const tb = new P.MeshBuilder(); tb.box(12, 34, 12, 0x2a313b, 0, 17, 0); tb.box(22, 7, 22, 0x2f3844, 0, 38, 0); tb.box(24, 1.5, 24, 0x242b34, 0, 42, 0); tb.cyl(0.4, 0.5, 22, 0x20262e, 6, 53, 4, 'y', 6);
    tw.add(new THREE.Mesh(tb.build(), P.vcMat()));
    const tl = new THREE.Mesh(new THREE.BoxGeometry(22.5, 4, 22.5), basic(0xffd9a0)); tl.position.set(0, 38, 0); tw.add(tl);
    tw.add(sprite(glow, 0xffd9a0, 40, 0, 38, 14, 0.8)); tw.add(sprite(glow, 0xff4a3a, 6, 6, 64, 4, 1));
    sc.add(tw);
    for (const [x, z] of [[-70, -120], [-15, -140], [100, -125], [135, -95]]) {
      const lp = new THREE.Group(); lp.position.set(x, 0, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 16, 6), std(0x20262e)); pole.position.y = 8; lp.add(pole);
      lp.add(sprite(glow, 0xfff0d0, 12, 0, 16.5, 0, 0.95)); sc.add(lp);
    }

    // Vaisseaux extraterrestres
    const m1 = buildMothership(); m1.scale.setScalar(0.55); m1.position.set(70, 50, -300); m1.rotation.set(0.04, -0.28, -0.07); sc.add(m1);
    const m2 = buildMothership(); m2.scale.setScalar(0.25); m2.position.set(190, 40, -420); m2.rotation.set(0, -0.55, 0.04); sc.add(m2);
    this.ship = m1;
    // Traînées de missiles
    const streak = canvasTex(256, 16, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.85)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    for (const [x, y, z, len, rz] of [[-60, 150, -400, 420, -0.4], [-10, 130, -400, 380, -0.36], [40, 150, -420, 300, -0.42]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.4), new THREE.MeshBasicMaterial({ map: streak, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
      m.position.set(x, y, z); m.rotation.z = rz; sc.add(m);
      sc.add(sprite(glow, 0xff7a3a, 9, x + Math.cos(rz) * len / 2, y + Math.sin(rz) * len / 2, z, 0.9));
    }

    // Épave extraterrestre à droite
    const wk = new THREE.Group(); wk.position.set(64, 0, -42);
    const wb = new P.MeshBuilder();
    for (let i = 0; i < 16; i++) {
      const s = 2 + Math.random() * 7;
      wb.box(s * 1.6, s * 0.5, s, i % 3 ? 0x2c3239 : 0x3b434d, (Math.random() - 0.5) * 26, 1 + Math.random() * 6, (Math.random() - 0.5) * 16, Math.random() * 3, Math.random() * 0.5, Math.random() * 0.6);
    }
    wb.prism([[-14, -6], [-2, -9], [12, -2], [9, 8], [-6, 9]], 0, 7, 0x242a31, 'y');
    wk.add(new THREE.Mesh(wb.build(), P.vcMat()));
    for (let i = 0; i < 6; i++) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 3 + Math.random() * 4), basic(0x45d2ff)); sh.position.set((Math.random() - 0.5) * 18, 1 + Math.random() * 5, (Math.random() - 0.5) * 10); wk.add(sh); }
    wk.add(sprite(glow, 0x3ab8ff, 14, 0, 4, 2, 0.5));
    sc.add(wk);

    // Équipe au sol
    for (const [x, z, ry, k] of [[-9.2, 5.6, 2.2, true], [-3.4, 5.2, 3.0, false], [4.6, 2.9, 3.6, false], [7.6, -0.2, 3.9, false], [-10, -1, 1.2, false], [-13, -5, 0.4, false], [13, -8, 3, false]]) sc.add(person(x, z, ry, k));
    const tr = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 7), std(0x2a3028, { roughness: 0.9 })); tr.position.set(-16, 1.1, -10); tr.rotation.y = 0.4; sc.add(tr);

    // Avion
    sc.add(this.jetGroup);
    this.jetGroup.rotation.y = -0.66;

    // Braises
    const n = 90, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([-22 + Math.random() * 48, Math.random() * 12, -14 + Math.random() * 44], i * 3);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xff8a3a, size: 0.35, map: glow, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    sc.add(this.embers);
  }

  setJet(id) {
    if (id === this.jetId) return;
    this.jetId = id;
    if (this.model) this.jetGroup.remove(this.model);
    this.jetGroup.clear();
    const r = this.assets.playerJet(id);
    const obj = r.obj; this.model = obj;
    obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.quaternion.identity(); obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    obj.position.y = -box.min.y;
    this.jetGroup.add(obj);
    // Noyaux d'Aether branchés sur l'appareil : lueur bleue
    const tex = this.glow;
    const L = box.max.z - box.min.z, H = box.max.y - box.min.y;
    this.blue = [];
    for (const [x, y, z] of [[1.15, 0.62, 0.05], [-1.15, 0.62, 0.05], [2.5, 0.5, -0.22], [-2.5, 0.5, -0.22], [0.9, 0.5, -0.38], [-0.9, 0.5, -0.38]]) {
      const s = sprite(tex, 0x3aa6ff, L * 0.085, x * L / 16.8, -box.min.y + y * H / 4.4, z * L, 0.95);
      this.jetGroup.add(s); this.blue.push(s);
    }
    for (const [sx, i] of [[1, 120], [-1, 80]]) {
      const pl = new THREE.PointLight(0x3aa6ff, i, 15, 2); pl.position.set(sx * 1.6 * L / 16.8, 2.2, 0.5); this.jetGroup.add(pl);
    }
  }

  update(dt, W, H) {
    this.t += dt;
    const t = this.t, cam = this.camera;
    cam.aspect = W / H;
    cam.position.set(-1.5 + Math.sin(t * 0.13) * 0.9, 2.5 + Math.sin(t * 0.17) * 0.12, 18.5 + Math.sin(t * 0.1) * 0.8);
    cam.lookAt(0.2, 1.7, 0);
    cam.setViewOffset(W, H, -W * 0.125, 0, W, H);
    cam.updateProjectionMatrix();
    // braises
    const p = this.embers.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * (0.35 + (i % 5) * 0.12), x = p.getX(i) + Math.sin(t + i) * dt * 0.25;
      if (y > 12) y = 0;
      p.setXYZ(i, x, y, p.getZ(i));
    }
    p.needsUpdate = true;
    this.key.intensity = 3400 * (0.97 + Math.sin(t * 9.1) * 0.015 + Math.sin(t * 23) * 0.01);
    if (this.blue) for (let i = 0; i < this.blue.length; i++) this.blue[i].material.opacity = 0.8 + Math.sin(t * 2.2 + i * 1.3) * 0.15;
    this.ship.position.x = 70 + Math.sin(t * 0.03) * 12;
    this.renderer.toneMappingExposure = 1.4;
    this.renderer.render(this.scene, cam);
  }
}
