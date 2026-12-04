// Orchestrateur de rendu : synchronise la simulation (World) avec la scène Three.js.
import * as THREE from 'three';
import { Environment } from './scene.js';
import { Effects } from './effects.js';
import * as P from './proc.js';
import { JETS } from '../sim/aircraft.js';
import { MenuScene } from './menuscene.js';

const Z = new THREE.Vector3(0, 0, 1);
const FLIP = new THREE.Quaternion(0, 1, 0, 0);
const tq = (q, out) => out.set(q.x, q.y, q.z, q.w);

export class View {
  constructor(canvas, assets) {
    this.canvas = canvas; this.assets = assets;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.mobile = mobile;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.6, 70000);
    this.env = new Environment(this.renderer, this.scene);
    this.env.setTheme('day');
    this.fx = new Effects(this.scene);
    this.views = new Map(); this.mviews = new Map(); this.bviews = new Map(); this.fviews = new Map();
    this.templates = {};
    this.camMode = 0; this.time = 0; this.menu = null;
    this.smQuat = new THREE.Quaternion(); this.pq = new THREE.Quaternion();
    this.playerObj = null; this.playerFlames = []; this.jetId = null;
    this.deathPos = null; this.deathT = 0;
    this.onEvent = null;
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // Décor 3D du menu principal (hors partie).
  renderMenu(dt, jetId) {
    if (!this.menu) this.menu = new MenuScene(this.renderer, this.assets);
    this.menu.setJet(jetId);
    this.menu.update(dt, window.innerWidth, window.innerHeight);
  }

  cycleCamera() { this.camMode = (this.camMode + 1) % 3; return this.camMode; }

  // ---------------------------------------------------------------- niveau / joueur
  setupLevel(world) {
    for (const v of this.views.values()) this.scene.remove(v.obj);
    this.views.clear();
    for (const m of [this.mviews, this.bviews, this.fviews]) { for (const v of m.values()) this.scene.remove(v); m.clear(); }
    this.env.setTheme(world.theme);
    this.env.buildTerrain(world.islands);
    this.ensurePlayerObj(world.jetId);
    this.deathPos = null; this.deathT = 0;
    const q = world.player.ac.quat; tq(q, this.smQuat);
  }

  ensurePlayerObj(jetId) {
    if (this.jetId === jetId && this.playerObj) return;
    if (this.playerObj) this.scene.remove(this.playerObj);
    const r = this.assets.playerJet(jetId);
    this.playerObj = r.obj; this.jetId = jetId; this.playerFlames = [];
    this.playerObj.rotation.order = 'XYZ';
    // Postcombustion : sprites aux tuyères
    const tex = P.glowTexture('rgba(255,255,255,1)', 'rgba(255,150,40,0.7)');
    const mk = (x, y, z, s) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      sp.position.set(x, y, z); sp.userData.base = s; this.playerObj.add(sp); this.playerFlames.push(sp);
    };
    if (r.mig) mk(0, 0.0, -9.2, 4.2);
    else if (r.corvid) {
      const spots = [];
      this.playerObj.traverse((o) => { if (o.name === 'flame') { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; spots.push([(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.min.z]); o.visible = false; } });
      if (spots.length) spots.forEach((p) => mk(p[0], p[1], p[2] - 0.5, 3.4)); else { mk(-1, 0, -10, 3.4); mk(1, 0, -10, 3.4); }
    } else mk(0, 0, -9.6, 3.4);
    this.scene.add(this.playerObj);
  }

  template(kind) {
    if (this.templates[kind]) return this.templates[kind];
    let o;
    switch (kind) {
      case 'frigate': o = P.buildFrigate(); break;
      case 'battleship': o = P.buildBattleship(); break;
      case 'carrier': o = P.buildCarrier(); break;
      case 'platform': o = P.buildPlatform(); break;
      case 'hangar': o = P.buildHangar(); break;
      case 'sam': o = P.buildSam(); break;
      case 'base': o = P.buildBase(); break;
      case 'city': o = P.buildCity(); break;
      case 'cache': o = P.buildCache(); break;
      case 'missile-aam': o = P.buildMissile('aam'); break;
      case 'missile-sam': o = P.buildMissile('sam'); break;
      default: o = null;
    }
    this.templates[kind] = o; return o;
  }

  makeEntityObj(e) {
    if (e.kind === 'jet' && e.faction === 'alien') {
      const names = ['corvette01', 'corvette03', 'gunboat'];
      const m = this.assets.spaceModel(names[e.id % 3], 16);
      const o = m || P.buildAlienShip(16, 0x6a4a8a); o.rotation.order = 'XYZ';
      const g = new THREE.Group(); g.add(o); g.rotation.order = 'XYZ'; return g;
    }
    if (e.kind === 'jet') { const o = P.buildEnemyJet(e.id % 3); o.rotation.order = 'XYZ'; return o; }
    if (e.kind === 'mothership') { const g = new THREE.Group(); g.add(this.assets.spaceModel('carrier01', 520) || P.buildAlienShip(520)); return g; }
    if (e.kind === 'station' || e.kind === 'warship') {
      const g = new THREE.Group(), len = e.len || 300;
      g.add(this.assets.spaceModel(e.model || 'cruiser01', len) || P.buildAlienShip(len, e.kind === 'station' ? 0x5a6a7a : 0x7a4a5a)); return g;
    }
    if (e.kind === 'derelict') {
      const g = new THREE.Group(); const m = this.assets.spaceModel('cruiser03', 420) || P.buildAlienShip(420, 0x4a4a52);
      m.rotation.z = 0.12; g.add(m); return g;
    }
    if (e.kind === 'cannon') {
      const c = this.assets.makeCannon();
      if (c) return c;
      const b = new P.MeshBuilder(); b.cyl(1.5, 2, 2, 0x555555, 0, 1, 0, 'y', 8).cyl(0.35, 0.35, 6, 0x333333, 0, 2.5, 3, 'z', 6);
      return new THREE.Mesh(b.build(), P.vcMat());
    }
    const t = this.template(e.kind);
    if (!t) return new THREE.Group();
    const o = t.clone(true);
    return o;
  }

  // ---------------------------------------------------------------- mise à jour
  update(world, dt) {
    this.time += dt;
    const pl = world.player;
    // Événements
    for (const ev of world.events) this.handleEvent(ev, world);
    world.events = [];

    // Joueur
    const alive = pl.alive;
    tq(pl.ac.quat, this.pq);
    if (this.playerObj) {
      this.playerObj.visible = alive && this.camMode !== 1;
      this.playerObj.position.set(pl.pos.x, pl.pos.y, pl.pos.z);
      this.playerObj.quaternion.copy(this.pq);
      const thr = pl.ac.throttle, ab = pl.ac.afterburner;
      for (const sp of this.playerFlames) {
        const s = sp.userData.base * (0.15 + thr * 1.1) * (ab ? 1.35 : 1);
        sp.scale.set(s, s, 1); sp.material.opacity = thr < 0.25 ? 0 : 0.45 + thr * 0.55;
      }
      if (alive) {
        const hpf = pl.hp / pl.maxHp;
        if (hpf < 0.55 && Math.random() < 0.7) { const b = this._v.set(0, 0, -6).applyQuaternion(this.pq); this.fx.trail(pl.pos.x + b.x, pl.pos.y + b.y, pl.pos.z + b.z, 3.5, 1.8, true); }
        if (hpf < 0.28) { const b = this._v.set(0, 0.3, -3).applyQuaternion(this.pq); this.fx.burn(pl.pos.x + b.x, pl.pos.y + b.y, pl.pos.z + b.z, 6); }
      }
    }

    // Entités
    const seen = new Set();
    for (const e of world.entities) {
      seen.add(e.id);
      let v = this.views.get(e.id);
      if (!v) { v = { obj: this.makeEntityObj(e) }; this.views.set(e.id, v); this.scene.add(v.obj); v.spin = []; if (e.kind === 'station') v.obj.traverse((n) => { if (n.userData && n.userData.spin) v.spin.push(n); }); }
      const o = v.obj;
      for (const n of v.spin || []) n.rotation[n.userData.spin.axis] += n.userData.spin.speed * dt;
      o.position.set(e.pos.x, e.pos.y, e.pos.z);
      if (e.kind === 'jet') {
        tq(e.quat, o.quaternion);
        const fl = o.userData.flames;
        if (fl) for (const f of fl) { const s = 3.2 * (0.2 + e.ac.throttle); f.scale.set(s, s, 1); f.visible = e.alive; }
        if (e.alive && e.hp < e.maxHp * 0.5 && Math.random() < 0.6) this.fx.trail(e.pos.x, e.pos.y, e.pos.z, 3, 1.6, true);
        if (!e.alive) { this.fx.burn(e.pos.x, e.pos.y, e.pos.z, 7); }
      } else if (e.kind === 'cache') {
        o.rotation.y += dt * 1.5; o.position.y += Math.sin(this.time * 2 + e.id) * 4;
      } else if (e.kind === 'cannon') {
        o.rotation.y = e.yaw;
        const ud = o.userData;
        if (ud && ud.yaw) { ud.yaw.rotation.y = e.aimYaw - e.yaw; ud.pitch.rotation.x = -e.aimPitch; }
        if (!e.alive && e.dying < 20 && Math.random() < dt * 4) this.fx.burn(e.pos.x, e.pos.y + 2, e.pos.z, 4);
      } else {
        o.rotation.y = e.yaw;
        if (!e.alive) {
          o.rotation.order = 'YXZ';
          if (e.kind === 'frigate' || e.kind === 'battleship') { o.rotation.z = Math.min(e.dying * 0.035, 0.45); o.rotation.x = Math.min(e.dying * 0.012, 0.2); }
          if (e.dying < 35 && Math.random() < dt * 14) this.fx.burn(e.pos.x + (Math.random() - 0.5) * 40, e.pos.y + (e.kind === 'frigate' || e.kind === 'battleship' ? 14 : 8), e.pos.z + (Math.random() - 0.5) * 40, e.kind === 'battleship' ? 20 : 12);
        }
      }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.scene.remove(v.obj); this.views.delete(id); }

    // Missiles
    const mseen = new Set();
    for (const m of world.missiles) {
      mseen.add(m.id);
      let o = this.mviews.get(m.id);
      if (!o) { o = this.template(m.kind === 'sam' ? 'missile-sam' : 'missile-aam').clone(true); this.mviews.set(m.id, o); this.scene.add(o); }
      o.position.set(m.pos.x, m.pos.y, m.pos.z);
      o.quaternion.setFromUnitVectors(Z, this._v.set(m.dir.x, m.dir.y, m.dir.z));
      if (m.age > 0.1) this.fx.trail(m.pos.x - m.dir.x * 2, m.pos.y - m.dir.y * 2, m.pos.z - m.dir.z * 2, 2.2, 1.8);
    }
    for (const [id, o] of this.mviews) if (!mseen.has(id)) { this.scene.remove(o); this.mviews.delete(id); }
    // Bombes
    const bseen = new Set();
    for (const b of world.bombs) {
      bseen.add(b.id);
      let o = this.bviews.get(b.id);
      if (!o) { o = this.assets.makeBomb() || this.template('missile-aam').clone(true); this.bviews.set(b.id, o); this.scene.add(o); }
      o.position.set(b.pos.x, b.pos.y, b.pos.z);
      o.quaternion.setFromUnitVectors(Z, this._v.set(b.vel.x, b.vel.y, b.vel.z).normalize());
    }
    for (const [id, o] of this.bviews) if (!bseen.has(id)) { this.scene.remove(o); this.bviews.delete(id); }
    // Leurres
    const fseen = new Set();
    for (const f of world.flares) {
      fseen.add(f.id);
      let o = this.fviews.get(f.id);
      if (!o) { o = P.buildFlareMesh(); this.fviews.set(f.id, o); this.scene.add(o); }
      o.position.set(f.pos.x, f.pos.y, f.pos.z);
      o.material.opacity = Math.min(1, f.life);
      this.fx.trail(f.pos.x, f.pos.y, f.pos.z, 3, 1.4);
    }
    for (const [id, o] of this.fviews) if (!fseen.has(id)) { this.scene.remove(o); this.fviews.delete(id); }

    this.renderer.toneMappingExposure = 1;
    this.updateCamera(world, dt);
    this.fx.updateTracers(world.bullets, this.camera.position);
    this.fx.update(dt);
    this.env.update(this.camera, dt, this.time);
    this.renderer.render(this.scene, this.camera);
  }

  handleEvent(ev, world) {
    const cp = this.camera.position;
    switch (ev.t) {
      case 'level': this.setupLevel(world); break;
      case 'boom': {
        this.fx.boom(ev.x, ev.y, ev.z, ev.size, ev.water);
        const d = Math.hypot(ev.x - cp.x, ev.y - cp.y, ev.z - cp.z);
        this.fx.shake = Math.max(this.fx.shake, Math.min(1, ev.size / (1 + d / 120) / 45));
        if (ev.kind === 'player') this.deathPos = { x: ev.x, y: ev.y, z: ev.z };
        break;
      }
      case 'impact': this.fx.impact(ev.x, ev.y, ev.z, ev.water); break;
      case 'hit': this.fx.hit(ev.x, ev.y, ev.z); break;
      case 'hurt': this.fx.shake = Math.max(this.fx.shake, Math.min(0.8, ev.amount / 30)); break;
      default: break;
    }
    if (this.onEvent) this.onEvent(ev, world);
  }

  updateCamera(world, dt) {
    const pl = world.player, cam = this.camera, P0 = pl.pos;
    const jet = JETS[world.jetId], L = jet.length;
    if (!pl.alive) {
      const c = this.deathPos || P0;
      this.deathT += dt;
      const a = this.deathT * 0.35;
      cam.position.set(c.x + Math.cos(a) * 140, c.y + 45, c.z + Math.sin(a) * 140);
      cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, c.z);
      cam.fov = 62; cam.updateProjectionMatrix();
      return;
    }
    this.smQuat.slerp(this.pq, 1 - Math.exp(-dt * (this.camMode === 1 ? 40 : 7)));
    const sq = this.smQuat;
    let fov = 60 + Math.min(14, Math.max(0, (pl.ac.speed - 160) * 0.045));
    if (this.camMode === 1) {
      const e = jet.eye;
      cam.position.copy(this._v.set(e[0], e[1], e[2]).applyQuaternion(this.pq).add(this._v2.set(P0.x, P0.y, P0.z)));
      cam.quaternion.copy(this.pq).multiply(FLIP);
      fov = 74;
    } else {
      const far = this.camMode === 2;
      const dist = L * (far ? 3.3 : 1.55), h = L * (far ? 0.85 : 0.3);
      this._v.set(0, h, -dist).applyQuaternion(sq).add(this._v2.set(P0.x, P0.y, P0.z));
      cam.position.copy(this._v);
      cam.up.set(0, 1, 0).applyQuaternion(sq);
      this._v2.set(0, h * 0.3, L * 1.6).applyQuaternion(sq).add(this._v.set(P0.x, P0.y, P0.z));
      cam.lookAt(this._v2);
    }
    const s = this.fx.shake;
    if (s > 0.01) cam.position.add(this._v.set((Math.random() - 0.5) * s * 3, (Math.random() - 0.5) * s * 3, (Math.random() - 0.5) * s * 3));
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }

  // Projection monde → écran (pixels CSS). Renvoie null si derrière la caméra.
  project(x, y, z) {
    const v = this._v.set(x, y, z);
    this.camera.updateMatrixWorld();
    const cs = this._v2.copy(v).applyMatrix4(this.camera.matrixWorldInverse);
    if (cs.z > -0.5) return null;
    v.project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }
}
