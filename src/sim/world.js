// Simulation du monde : entités, armes, IA, missions. Aucun accès au rendu (testable sous Node).
import {
  vec, vadd, vsub, vmul, vdot, vlen, vdist, vnorm, qrot, qconj, qlook, clamp, lerp,
  mulberry32, segPointDist, quat,
} from '../utils/math.js';
import { Aircraft, JETS, ENEMY_JET, ALIEN_JET } from './aircraft.js';
import { setupChapter, stepChapter } from './campaign_sim.js';
import { applyUpgrades } from '../story/upgrades.js';
import { makeIslands, groundHeight } from './terrain.js';

let NEXT_ID = 1;
export const THEMES = ['day', 'sunset', 'storm', 'desert'];
export const MISSION_TIME = 1800; // 30:00 comme sur les captures

const ring = (n, step, r) => Array.from({ length: n }, (_, i) => [0, 8, (i - (n - 1) / 2) * step, r]);
const DEFS = {
  frigate: { hp: 180, points: 150, target: true, speed: 7, spheres: ring(5, 26, 16), aa: [[0, 13, 48], [0, 15, -44]] },
  battleship: { hp: 420, points: 400, target: true, speed: 5, spheres: ring(7, 33, 24), aa: [[0, 24, 78], [0, 24, -70], [12, 30, 8], [-12, 30, 8]] },
  carrier: { hp: 99999, ally: true, speed: 5, spheres: ring(7, 50, 32) },
  platform: { hp: 150, points: 100, target: true, speed: 0, spheres: [[0, 22, 0, 30], [0, 46, 0, 22]], aa: [[20, 52, 20]] },
  hangar: { hp: 120, points: 120, target: true, speed: 0, spheres: [[-18, 7, 0, 18], [0, 7, 0, 18], [18, 7, 0, 18]] },
  sam: { hp: 80, points: 180, target: true, speed: 0, spheres: [[0, 5, 0, 10]] },
  cannon: { hp: 60, points: 40, target: false, speed: 0, spheres: [[0, 2, 0, 6]] },
  jet: { hp: 100, points: 250, target: true, speed: 0, spheres: [] },
  // Campagne
  base: { hp: 900, ally: true, speed: 0, spheres: [[-30, 8, 0, 26], [0, 8, 0, 26], [30, 8, 0, 26], [0, 30, 20, 14]] },
  city: { hp: 1200, ally: true, speed: 0, spheres: [[-60, 30, -40, 40], [0, 40, 0, 45], [60, 30, 40, 40], [0, 25, 70, 35]] },
  mothership: { hp: 99999, ally: true, speed: 0, spheres: [[0, 0, -200, 120], [0, 0, 0, 150], [0, 0, 200, 120]] },
  derelict: { hp: 99999, ally: true, speed: 0, spheres: [[0, 0, -150, 70], [0, 0, 0, 90], [0, 0, 150, 70]] },
  cache: { hp: 1, ally: true, speed: 0, spheres: [] },
  // Phase 2 (espace) : les sphères de collision sont recalculées d'après la longueur (extra.len)
  station: { hp: 99999, ally: true, speed: 0, spheres: [[0, 0, 0, 120]] },
  warship: { hp: 260, points: 400, target: true, speed: 0, spheres: [[0, 0, 0, 40]] },
};

export class World {
  constructor(opts = {}) {
    this.seed = opts.seed ?? ((Math.random() * 1e9) | 0);
    this.jetId = opts.jet || 'mig23';
    this.upgrades = opts.upgrades || null; this.landCd = 0;
    this.chapter = opts.chapter || null; this.cs = null; this.obj = null; this.baseEnt = null; this.derelict = null;
    this.mode = this.chapter ? 'campaign' : (opts.mode || 'mission'); // 'mission' (chronométrée) ou 'free' (vol libre : cibles inoffensives, sans limite de temps)
    this.settings = Object.assign({ assist: true }, opts.settings || {});
    this.score = 0;
    this.level = 1;
    this.events = [];
    this.player = null;
    this.startLevel(opts.level || 1);
  }

  // ---------------------------------------------------------------- niveau
  startLevel(L) {
    this.level = L;
    this.rng = mulberry32(this.seed + L * 977);
    this.diff = 1 + (L - 1) * 0.18;
    this.theme = THEMES[(L - 1) % THEMES.length];
    this.space = false;
    this.islands = makeIslands(L, this.rng);
    this.entities = []; this.bullets = []; this.missiles = []; this.bombs = []; this.flares = [];
    this.timeLeft = MISSION_TIME; this.t = 0; this.state = 'play'; this.clearT = 0; this.oob = 0;
    this.deathReason = ''; this.warn = { terrain: false, missile: false, oob: false, stall: false };

    const params = applyUpgrades(JETS[this.jetId], this.upgrades);
    this.params = params;
    const prev = this.player;
    const ac = new Aircraft(params);
    ac.pos = vec(-350, 330, -1650); ac.speed = 230; ac.throttle = 0.65;
    this.player = {
      ac, get pos() { return ac.pos; }, alive: true,
      hp: prev ? Math.min(params.hp, prev.hp + 40) : params.hp, maxHp: params.hp,
      gunAmmo: 999, missiles: params.missiles, bombs: params.bombs, flares: params.flares,
      gunCd: 0, missCd: 0, bombCd: 0, flareCd: 0, flaring: 0, hitT: 0,
      lock: { target: null, t: 0, locked: false },
    };
    this.carrier = this.makeStatic('carrier', 150, 300, 0);
    if (this.chapter) { this.carrier.remove = true; setupChapter(this, this.chapter); }
    else this.spawnLevel(L);
    this.events.push({ t: 'level', level: L, theme: this.theme, chapter: this.chapter ? { id: this.chapter.id, title: this.chapter.title } : null });
  }

  makeStatic(kind, x, z, yaw, extra = {}) {
    const d = DEFS[kind];
    const e = {
      id: NEXT_ID++, kind, pos: vec(x, extra.y || 0, z), yaw, speed: d.speed || 0, hp: extra.hp || d.hp, maxHp: extra.hp || d.hp,
      points: d.points || 0, ally: !!d.ally, isTarget: !!d.target, alive: true, dying: 0, remove: false,
      spheres: d.spheres, ws: [], parent: null, off: null, aimYaw: yaw, aimPitch: 0, fireCd: 2 + this.rng() * 3, burst: 0, burstT: 0, ...extra,
    };
    this.entities.push(e);
    const aaList = extra.aa || d.aa;
    if (aaList) {
      for (const o of aaList) {
        const c = this.makeStatic('cannon', x, z, yaw, { parent: e, off: o, y: 0 });
        c.pos.y = e.pos.y + o[1];
      }
    }
    return e;
  }

  makeJet(x, y, z, yaw, opts = {}) {
    const alien = opts.faction === 'alien';
    const ac = new Aircraft(alien ? ALIEN_JET : ENEMY_JET);
    ac.pos = vec(x, y, z); ac.quat = qlook(vec(Math.sin(yaw), 0, Math.cos(yaw)));
    ac.speed = 200; ac.throttle = 0.6;
    const e = {
      id: NEXT_ID++, kind: 'jet', faction: alien ? 'alien' : 'human', ac, pos: ac.pos, quat: ac.quat, yaw, hp: (alien ? 70 : 100) * (0.85 + this.diff * 0.15), maxHp: (alien ? 70 : 100) * (0.85 + this.diff * 0.15),
      points: 250, ally: false, isTarget: true, alive: true, dying: 0, remove: false, ws: [], spheres: [],
      ai: { state: 'patrol', t: this.rng() * 50, phase: this.rng() * 6.28, home: vec(x, 0, z), gunCd: 0, burstT: 0, missCd: 6 + this.rng() * 8, evade: 0, evadeTarget: null, alert: 0.8 + this.rng() * 0.5 },
    };
    this.entities.push(e);
    return e;
  }

  spawnLevel(L) {
    const rng = this.rng; const placed = [vec(-350, 0, -1650)];
    const place = (minD, maxD, sea = true) => {
      for (let i = 0; i < 80; i++) {
        const a = rng() * Math.PI * 2, d = minD + rng() * (maxD - minD);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (sea && groundHeight(this.islands, x, z) > 0) continue;
        if (sea && this.islands.some((il) => Math.hypot(il.x - x, il.z - z) < il.r + 250)) continue;
        if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 700)) continue;
        placed.push(vec(x, 0, z)); return [x, z];
      }
      return [Math.cos(rng() * 6) * maxD, Math.sin(rng() * 6) * maxD];
    };
    const nFrig = Math.min(7, 2 + L), nBat = (L >= 2 ? 1 : 0) + (L >= 5 ? 1 : 0), nJet = this.mode === 'free' ? 0 : Math.min(6, 1 + Math.ceil(L * 0.8));
    for (let i = 0; i < nFrig; i++) { const [x, z] = place(2600, 9500); this.makeStatic('frigate', x, z, rng() * 6.28); }
    for (let i = 0; i < nBat; i++) { const [x, z] = place(3500, 10000); this.makeStatic('battleship', x, z, rng() * 6.28); }
    for (let i = 0; i < 2; i++) { const [x, z] = place(2500, 8500); this.makeStatic('platform', x, z, 0); }
    for (let i = 0; i < nJet; i++) {
      const a = rng() * 6.28, d = 3500 + rng() * 3500;
      this.makeJet(Math.cos(a) * d, 600 + rng() * 800, Math.sin(a) * d, rng() * 6.28);
    }
    // Bases sur les îles
    let samLeft = this.mode === 'free' ? 0 : Math.min(L - 1, 3);
    for (const il of this.islands) {
      if (!il.base) continue;
      const nh = 2 + Math.floor(L / 3);
      for (let i = 0; i < nh; i++) {
        const a = rng() * 6.28, d = il.r * (0.12 + rng() * 0.3);
        const x = il.x + Math.cos(a) * d, z = il.z + Math.sin(a) * d;
        const gh = groundHeight(this.islands, x, z);
        this.makeStatic('hangar', x, z, rng() * 6.28, { y: gh });
      }
      for (let i = 0; i < 2; i++) {
        const a = rng() * 6.28, d = il.r * (0.1 + rng() * 0.35);
        const x = il.x + Math.cos(a) * d, z = il.z + Math.sin(a) * d;
        const c = this.makeStatic('cannon', x, z, 0, { y: groundHeight(this.islands, x, z) + 2 });
        c.pos.y = groundHeight(this.islands, x, z) + 2;
      }
      if (samLeft > 0) {
        const a = rng() * 6.28, d = il.r * (0.2 + rng() * 0.3);
        const x = il.x + Math.cos(a) * d, z = il.z + Math.sin(a) * d;
        this.makeStatic('sam', x, z, rng() * 6.28, { y: groundHeight(this.islands, x, z), launchCd: 5 + rng() * 5 });
        samLeft--;
      }
    }
  }

  get targetsLeft() {
    if (this.obj) return this.obj.type === 'defend' ? (this.obj.done ? 0 : 1) : Math.max(0, Math.ceil(this.obj.total - this.obj.progress - 1e-6));
    let n = 0; for (const e of this.entities) if (e.isTarget && e.alive) n++; return n; }

  // ---------------------------------------------------------------- utilitaires
  updateSpheres(e) {
    if (e.kind === 'jet') {
      const f = qrot(e.quat, vec(0, 0, 1)), p = e.pos;
      e.ws = [
        { x: p.x + f.x * 5, y: p.y + f.y * 5, z: p.z + f.z * 5, r: 5 },
        { x: p.x, y: p.y, z: p.z, r: 6 },
        { x: p.x - f.x * 6, y: p.y - f.y * 6, z: p.z - f.z * 6, r: 5 },
      ];
      return;
    }
    const c = Math.cos(e.yaw), s = Math.sin(e.yaw);
    e.ws = e.spheres.map(([lx, ly, lz, r]) => ({ x: e.pos.x + lx * c + lz * s, y: e.pos.y + ly, z: e.pos.z - lx * s + lz * c, r }));
  }

  damage(e, dmg, byPlayer) {
    if (!e.alive) return;
    e.hp -= dmg;
    if (e.hp <= 0) this.kill(e, byPlayer);
  }

  kill(e, byPlayer, silent = false) {
    if (!e.alive) return;
    e.alive = false; e.dying = 0.001;
    const big = e.kind === 'warship' ? Math.min(400, (e.len || 200) * 0.35) : e.kind === 'battleship' ? 90 : e.kind === 'frigate' ? 60 : e.kind === 'jet' ? 22 : e.kind === 'cannon' ? 9 : 35;
    if (!silent || e.kind === 'cannon') this.events.push({ t: 'boom', x: e.pos.x, y: e.pos.y + 6, z: e.pos.z, size: big, water: false, kind: e.kind });
    if (byPlayer && e.points) {
      this.score += e.points;
      this.events.push({ t: 'kill', kind: e.kind, points: e.points, x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
    if (e.kind === 'jet') { e.ai.state = 'dying'; if (byPlayer && this.cs) this.cs.kills++; }
    if (e.kind === 'warship' && this.cs) this.cs.shipKills++;
  }

  hurtPlayer(d) {
    const p = this.player;
    if (!p.alive || (this.chapter && this.state !== 'play')) return;
    p.hp -= d; p.hitT = 0.4;
    this.events.push({ t: 'hurt', amount: d });
    if (p.hp <= 0) this.die('Appareil détruit');
  }

  die(reason) {
    const p = this.player;
    if (!p.alive || (this.chapter && this.state !== 'play')) return;
    p.alive = false; p.hp = 0; this.state = 'dead'; this.deathReason = reason;
    this.events.push({ t: 'boom', x: p.pos.x, y: p.pos.y, z: p.pos.z, size: 40, water: p.pos.y < 6, kind: 'player' });
    this.events.push({ t: 'dead', reason });
  }

  // Échec d'une mission de campagne qui n'est pas la mort du pilote (base détruite…).
  failMission(reason) {
    if (this.state !== 'play') return;
    this.state = 'dead'; this.deathReason = reason;
    this.events.push({ t: 'dead', reason, chapter: this.chapter ? this.chapter.id : null });
  }

  completeChapter() {
    if (this.state !== 'play' || !this.chapter) return;
    this.state = 'clear'; this.clearT = 0;
    const bonus = Math.floor(this.timeLeft) * 2;
    this.score += bonus;
    this.obj.done = true;
    for (const e of this.entities) if (e.kind === 'jet' && e.faction === 'alien' && e.alive) this.kill(e, false, true);
    this.events.push({ t: 'clear', bonus, level: this.level, chapter: this.chapter.id, score: this.score, hp: Math.round((this.player.hp / this.player.maxHp) * 100), time: Math.round(this.chapter.time - this.timeLeft) });
  }

  explode(x, y, z, R, dmg, owner, size, water = false) {
    this.events.push({ t: 'boom', x, y, z, size, water, kind: 'blast' });
    const c = { x, y, z };
    if (owner === 'player') {
      for (const e of this.entities) {
        if (!e.alive || e.ally) continue;
        let dm = 1e9;
        for (const s of e.ws) dm = Math.min(dm, vdist(c, s) - s.r);
        if (dm < R) this.damage(e, dmg * (1 - 0.7 * clamp(dm / R, 0, 1)), true);
      }
    } else if (this.player.alive) {
      const d = vdist(c, this.player.pos) - 6;
      if (d < R) this.hurtPlayer(dmg * (1 - 0.7 * clamp(d / R, 0, 1)));
    }
  }

  spawnBullet(pos, dir, speed, baseVel, owner, dmg, life = 1.6) {
    this.bullets.push({
      x: pos.x, y: pos.y, z: pos.z,
      vx: dir.x * speed + baseVel.x, vy: dir.y * speed + baseVel.y, vz: dir.z * speed + baseVel.z,
      life, owner, dmg,
    });
  }

  launchMissile(pos, dir, speed, owner, target, opts = {}) {
    const m = {
      id: NEXT_ID++, owner, pos: vec(pos.x, pos.y, pos.z), dir: vnorm(dir), speed, maxSpeed: opts.maxSpeed || 650,
      accel: opts.accel || 380, turn: opts.turn || 2.6, life: opts.life || 9, dmg: opts.dmg || 90, target, alive: true, age: 0,
      kind: opts.kind || 'aam',
    };
    this.missiles.push(m);
    this.events.push({ t: 'launch', owner, x: pos.x, y: pos.y, z: pos.z });
    return m;
  }

  // ---------------------------------------------------------------- pas de simulation
  step(dt, input) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const pl = this.player;
    for (const e of this.entities) this.updateSpheres(e);

    if (pl.alive) this.stepPlayer(dt, input);
    for (const e of this.entities) {
      if (e.kind === 'jet') this.stepJet(e, dt);
      else if (e.kind === 'cannon') this.stepCannon(e, dt);
      else this.stepStatic(e, dt);
    }
    this.stepProjectiles(dt);
    if (pl.alive) this.checkPlayerCollisions();
    if (this.chapter && pl.alive) stepChapter(this, dt);
    this.entities = this.entities.filter((e) => !e.remove);
    this.stepMission(dt);
  }

  stepPlayer(dt, input) {
    const pl = this.player, ac = pl.ac, p = ac.params;
    // Commandes
    let pitch = clamp(input.pitch || 0, -1, 1), roll = clamp(input.roll || 0, -1, 1), yaw = clamp(input.yaw || 0, -1, 1);
    if (input.bank != null) {
      // Pilotage tactile simplifié : le joystick vise un angle d'inclinaison ; l'avion s'y met seul et tire pour virer.
      const left = ac.left, bank = Math.asin(clamp(left.y, -1, 1)), want = input.bank * 1.05;
      roll = clamp((want - bank) * 2.4, -1, 1);
      if (Math.abs(input.bank) > 0.1) pitch = clamp(pitch + Math.min(Math.abs(Math.sin(bank)) * 0.7, 0.5) * (1 - Math.max(0, ac.forward.y) * 2), -1, 1);
      yaw = clamp(yaw + input.bank * 0.9, -1, 1);
    } else if (this.settings.assist && Math.abs(roll) < 0.05) {
      const left = ac.left, up = ac.up;
      if (up.y > 0.15) roll = clamp(-left.y * 2.2, -0.8, 0.8);
    }
    ac.in.pitch = pitch; ac.in.roll = roll; ac.in.yaw = yaw;
    if (input.throttle != null) ac.throttle = clamp(input.throttle, 0, 1);
    if (input.throttleDelta) ac.throttle = clamp(ac.throttle + input.throttleDelta * dt, 0, 1);
    ac.step(dt);
    if (this.space) ac.pos.y = clamp(ac.pos.y, 600, 12000); else if (ac.pos.y > 7000) ac.pos.y = 7000;

    // Armes
    pl.gunCd -= dt; pl.missCd -= dt; pl.bombCd -= dt; pl.flareCd -= dt; pl.flaring -= dt; pl.hitT -= dt;
    const fwd = ac.forward;
    if (input.gun && pl.gunCd <= 0 && pl.gunAmmo > 0) {
      pl.gunCd = 0.05;
      for (const sx of [-1.4, 1.4]) {
        const m = qrot(ac.quat, vec(sx, -0.3, 6));
        const spread = 0.004;
        const d = vnorm(vec(fwd.x + (this.rng() - 0.5) * spread, fwd.y + (this.rng() - 0.5) * spread, fwd.z + (this.rng() - 0.5) * spread));
        this.spawnBullet(vadd(ac.pos, m), d, 950, ac.vel, 'player', 7, 1.7);
      }
      pl.gunAmmo -= 2;
      this.events.push({ t: 'gun', owner: 'player' });
    }
    if (input.missile) {
      input.missile = false;
      if (pl.missiles > 0 && pl.missCd <= 0) {
        pl.missCd = 0.7; pl.missiles--;
        const tgt = pl.lock.locked ? pl.lock.target : null;
        const side = (pl.missiles % 2 ? 1 : -1) * 2.2;
        this.launchMissile(vadd(ac.pos, qrot(ac.quat, vec(side, -0.9, 2))), fwd, ac.speed + 60, 'player', tgt, { dmg: 95, turn: 2.8 });
      }
    }
    if (input.bomb) {
      input.bomb = false;
      if (pl.bombs > 0 && pl.bombCd <= 0) {
        pl.bombCd = 0.6; pl.bombs--;
        const o = qrot(ac.quat, vec(0, -1.6, 0));
        this.bombs.push({ id: NEXT_ID++, pos: vadd(ac.pos, o), vel: vec(ac.vel.x, ac.vel.y - 4, ac.vel.z), alive: true, age: 0 });
        this.events.push({ t: 'bombdrop' });
      }
    }
    if (input.flare) {
      input.flare = false;
      if (pl.flares > 0 && pl.flareCd <= 0) {
        pl.flareCd = 0.5; pl.flares--; pl.flaring = 3;
        for (let i = 0; i < 3; i++) {
          const o = qrot(ac.quat, vec((i - 1) * 2, -1.2, -5));
          const f = { id: NEXT_ID++, pos: vadd(ac.pos, o), vel: vec(ac.vel.x * 0.55 + (this.rng() - 0.5) * 40, ac.vel.y * 0.4 - 25 - this.rng() * 10, ac.vel.z * 0.55 + (this.rng() - 0.5) * 40), life: 5, alive: true };
          this.flares.push(f);
        }
        for (const m of this.missiles) {
          if (m.owner === 'player' || !m.alive || m.target !== pl) continue;
          if (vdist(m.pos, ac.pos) < 4000 && this.rng() < 0.85) m.target = this.flares[this.flares.length - 1];
        }
        this.events.push({ t: 'flare' });
      }
    }
    this.updateLock(dt);

    // Alertes
    const ahead = vadd(ac.pos, vmul(fwd, ac.speed * 2.6));
    this.warn.terrain = !this.space && groundHeight(this.islands, ahead.x, ahead.z) > ahead.y - 40 || (ac.pos.y < 90 && fwd.y < 0.02 && ac.speed > 90 && groundHeight(this.islands, ac.pos.x, ac.pos.z) > 0) || (ac.pos.y < 60 && fwd.y < -0.05);
    this.warn.stall = ac.stalled;
    this.warn.missile = this.missiles.some((m) => m.alive && m.owner !== 'player' && m.target === pl && vdist(m.pos, ac.pos) < 4500);
    const rr = Math.hypot(ac.pos.x, ac.pos.z);
    if (rr > 16000) { this.oob += dt; this.warn.oob = true; if (this.oob > 12) this.die('Zone de combat quittée'); }
    else { this.oob = Math.max(0, this.oob - dt); this.warn.oob = false; }
  }

  updateLock(dt) {
    const pl = this.player, lock = pl.lock, fwd = pl.ac.forward;
    let best = null, bestScore = 1e9;
    for (const e of this.entities) {
      if (!e.alive || e.ally || !e.isTarget) continue;
      const rel = vsub(e.pos, pl.pos), d = vlen(rel);
      if (d > 5500 || d < 120) continue;
      const ang = Math.acos(clamp(vdot(vmul(rel, 1 / d), fwd), -1, 1));
      if (ang > 0.33) continue;
      const score = ang * 3000 + d * 0.15 - (e.kind === 'jet' ? 600 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best && best === lock.target) lock.t += dt;
    else { lock.target = best; lock.t = 0; }
    lock.locked = !!best && lock.t >= 0.8;
  }

  stepStatic(e, dt) {
    if (!e.alive) {
      e.dying += dt;
      if (e.kind === 'frigate' || e.kind === 'battleship' || e.kind === 'carrier') {
        e.pos.y = -Math.min(e.dying * 2.4, 40);
        if (e.dying > 28) e.remove = true;
      } else if (e.kind === 'warship') { if (e.dying > 5) e.remove = true; }
      else if (e.kind === 'cannon' && e.parent) { /* suit son parent */ }
      return;
    }
    if (e.speed > 0) {
      e.pos.x += Math.sin(e.yaw) * e.speed * dt; e.pos.z += Math.cos(e.yaw) * e.speed * dt;
      if (Math.hypot(e.pos.x, e.pos.z) > 13000 && e.kind !== 'carrier') e.yaw += dt * 0.5;
      if (e.kind === 'carrier' && Math.hypot(e.pos.x, e.pos.z) > 3500) e.yaw += dt * 0.15;
    }
    if (e.kind === 'sam') this.stepSam(e, dt);
  }

  stepSam(e, dt) {
    const pl = this.player;
    e.launchCd -= dt;
    if (!pl.alive || e.launchCd > 0) return;
    const d = vdist(e.pos, pl.pos);
    if (d < 6500 && pl.pos.y > 40) {
      e.launchCd = Math.max(5, 11 - this.level * 0.5) + this.rng() * 4;
      this.launchMissile(vadd(e.pos, vec(0, 8, 0)), vec(0, 1, 0), 120, 'enemy', pl, { maxSpeed: 360, accel: 160, turn: 1.15, life: 12, dmg: 38 * Math.min(1.5, this.diff), kind: 'sam' });
    }
  }

  stepCannon(e, dt) {
    const par = e.parent;
    if (par) {
      if (!par.alive) { if (e.alive) this.kill(e, false, true); e.pos.y = par.pos.y + e.off[1]; e.dying += dt; if (!par.remove && e.dying > 30) e.remove = true; if (par.remove) e.remove = true; return; }
      const c = Math.cos(par.yaw), s = Math.sin(par.yaw), o = e.off;
      e.pos.x = par.pos.x + o[0] * c + o[2] * s; e.pos.z = par.pos.z - o[0] * s + o[2] * c; e.pos.y = par.pos.y + o[1];
      e.yaw = par.yaw;
    }
    if (!e.alive) { e.dying += dt; return; }
    const pl = this.player; if (!pl.alive) return;
    const range = par && par.kind === 'battleship' ? 4000 : 3300;
    const to = vsub(pl.pos, e.pos), dh = Math.hypot(to.x, to.z), d = vlen(to);
    // Orientation
    const wantYaw = Math.atan2(to.x, to.z), wantPit = Math.atan2(to.y, dh);
    let dy = wantYaw - e.aimYaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283;
    e.aimYaw += clamp(dy, -3 * dt, 3 * dt);
    e.aimPitch += clamp(wantPit - e.aimPitch, -2 * dt, 2 * dt);
    if (d > range || pl.pos.y > 4200 || this.mode === 'free') return;
    e.fireCd -= dt;
    if (e.burst > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) {
        e.burstT = 0.1; e.burst--;
        const spd = 640, t = d / spd;
        const aim = vadd(pl.pos, vmul(pl.ac.vel, t));
        const err = d * 0.028 * clamp(1.5 - this.diff * 0.12, 0.6, 1.5);
        aim.x += (this.rng() - 0.5) * err; aim.y += (this.rng() - 0.5) * err; aim.z += (this.rng() - 0.5) * err;
        const origin = vadd(e.pos, vec(0, 3, 0));
        this.spawnBullet(origin, vnorm(vsub(aim, origin)), spd, vec(), 'enemy', 2.2 * Math.min(1.8, this.diff), Math.min(t + 0.4, 6));
        this.events.push({ t: 'gun', owner: 'enemy', x: origin.x, y: origin.y, z: origin.z });
      }
    } else if (e.fireCd <= 0) {
      e.burst = 6; e.burstT = 0; e.fireCd = 2.4 + this.rng() * 1.6;
    }
  }

  stepJet(e, dt) {
    const ac = e.ac, ai = e.ai, pl = this.player;
    if (!e.alive) {
      e.dying += dt;
      ac.in.roll = 1; ac.in.pitch = -0.3; ac.in.yaw = 0; ac.throttle = 0.5;
      ac.step(dt); e.quat = ac.quat; e.pos = ac.pos;
      if (ac.pos.y <= groundHeight(this.islands, ac.pos.x, ac.pos.z) + 3 || e.dying > 7) {
        const water = groundHeight(this.islands, ac.pos.x, ac.pos.z) <= 0;
        this.events.push({ t: 'boom', x: ac.pos.x, y: Math.max(ac.pos.y, 1), z: ac.pos.z, size: 30, water, kind: 'wreck' });
        e.remove = true;
      }
      return;
    }
    ai.t += dt; ai.gunCd -= dt; ai.missCd -= dt;
    const fwd = ac.forward;
    const toP = vsub(pl.pos, ac.pos), dist = vlen(toP);
    const base = this.baseEnt;
    if (ai.state === 'raid') {
      if (!base || !base.alive) ai.state = 'attack';
      else if (pl.alive && dist < 1700) ai.state = 'attack';
    } else if (ai.state === 'attack' && e.faction === 'alien' && base && base.alive && dist > 3600) ai.state = 'raid';
    if (ai.state === 'patrol' && pl.alive && dist < 6500 * ai.alert) ai.state = 'attack';
    let tgt, lead = pl.pos, cosA = -1;
    const attacking = ai.state === 'attack' && pl.alive;
    if (attacking) {
      lead = vadd(pl.pos, vmul(pl.ac.vel, clamp(dist / 900, 0, 1.2)));
      cosA = vdot(vnorm(vsub(lead, ac.pos)), fwd);
    }
    if (ai.state === 'raid') {
      const bp = base.pos, db = vdist(bp, ac.pos);
      tgt = vec(bp.x, bp.y + 110, bp.z);
      if (db < 1100 && this.state === 'play') {
        base.hp -= 4 * dt * this.diff; 
        ai.rt = (ai.rt ?? 0) - dt;
        if (ai.rt <= 0) {
          ai.rt = 0.4;
          const dir = vnorm(vsub(vec(bp.x + (this.rng() - 0.5) * 50, bp.y + 10, bp.z + (this.rng() - 0.5) * 50), ac.pos));
          this.spawnBullet(vadd(ac.pos, vmul(fwd, 8)), dir, 800, vec(), 'enemy', 0, 2);
          this.events.push({ t: 'gun', owner: 'enemy', x: ac.pos.x, y: ac.pos.y, z: ac.pos.z });
          if (this.rng() < 0.25) this.events.push({ t: 'boom', x: bp.x + (this.rng() - 0.5) * 60, y: bp.y + 6, z: bp.z + (this.rng() - 0.5) * 60, size: 10, water: false, kind: 'blast' });
        }
      }
    } else if (ai.evade > 0) { ai.evade -= dt; tgt = ai.evadeTarget; }
    else if (attacking) {
      tgt = dist > 900 ? lead : vadd(pl.pos, vmul(pl.ac.vel, 0.4));
      if (dist < 170 && cosA > 0.3) {
        ai.evade = 2.6;
        ai.evadeTarget = vec(ac.pos.x + fwd.x * 700 + (this.rng() - 0.5) * 900, Math.max(250, ac.pos.y + (this.rng() - 0.3) * 500), ac.pos.z + fwd.z * 700 + (this.rng() - 0.5) * 900);
      }
    } else {
      const a = ai.t * 0.1 + ai.phase;
      tgt = vec(ai.home.x * 0.5 + Math.cos(a) * 2400, 700 + Math.sin(ai.t * 0.05) * 250, ai.home.z * 0.5 + Math.sin(a) * 2400);
    }
    if (Math.hypot(ac.pos.x, ac.pos.z) > 14500) tgt = vec(0, 700, 0);
    // Évitement du relief
    const ahead = vadd(ac.pos, vmul(fwd, ac.speed * 3.4));
    if (ac.pos.y < 150 || groundHeight(this.islands, ahead.x, ahead.z) > ahead.y - 70) tgt = vec(ac.pos.x + fwd.x * 300, ac.pos.y + 700, ac.pos.z + fwd.z * 300);

    steerAircraft(ac, tgt);
    ac.throttle = ai.state === 'raid' ? 0.8 : attacking && ai.evade <= 0 ? (dist > 1400 ? 1 : 0.62) : 0.62;
    ac.step(dt); e.quat = ac.quat; e.pos = ac.pos;
    if (attacking && ai.evade <= 0) {
      // Canon
      if (dist < 1050 && cosA > 0.996) {
        ai.burstT += dt;
        if (ai.gunCd <= 0) {
          ai.gunCd = 0.1;
          const nose = vadd(ac.pos, vmul(fwd, 8));
          const d = vnorm(vec(fwd.x + (this.rng() - 0.5) * 0.012, fwd.y + (this.rng() - 0.5) * 0.012, fwd.z + (this.rng() - 0.5) * 0.012));
          this.spawnBullet(nose, d, 850, ac.vel, 'enemy', 2.4 * Math.min(1.8, this.diff), 1.5);
          this.events.push({ t: 'gun', owner: 'enemy', x: nose.x, y: nose.y, z: nose.z });
        }
      }
      // Missile
      if (this.level >= 2 && ai.missCd <= 0 && dist > 1400 && dist < 4800 && cosA > 0.94 && pl.flaring <= 0) {
        ai.missCd = 13 + this.rng() * 8 - this.level;
        this.launchMissile(vadd(ac.pos, vec(0, -1.5, 0)), fwd, ac.speed + 40, 'enemy', pl, { maxSpeed: 560, accel: 300, turn: 1.9, life: 9, dmg: 38 * Math.min(1.5, this.diff) });
      }
    }
    // collision avec le joueur
    if (pl.alive && dist < 13) {
      this.hurtPlayer(100); this.kill(e, false);
    }
  }

  stepProjectiles(dt) {
    const pl = this.player;
    // Balles
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const p0 = { x: b.x, y: b.y, z: b.z };
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
      let dead = b.life <= 0;
      if (!dead) {
        const gh = groundHeight(this.islands, b.x, b.z);
        if (b.y <= gh) { dead = true; this.events.push({ t: 'impact', x: b.x, y: gh, z: b.z, water: gh <= 0.01, owner: b.owner }); }
      }
      if (!dead) {
        if (b.owner === 'player') {
          outer: for (const e of this.entities) {
            if (!e.alive || e.ally) continue;
            for (const s of e.ws) {
              if (segPointDist(p0, b, s) < s.r) { this.damage(e, b.dmg, true); this.events.push({ t: 'hit', x: b.x, y: b.y, z: b.z }); dead = true; break outer; }
            }
          }
        } else if (pl.alive && segPointDist(p0, b, pl.pos) < 7) {
          this.hurtPlayer(b.dmg); dead = true;
        }
      }
      if (dead) { this.bullets[i] = this.bullets[this.bullets.length - 1]; this.bullets.pop(); }
    }
    // Leurres
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.life -= dt; f.vel.y -= 14 * dt;
      f.pos.x += f.vel.x * dt; f.pos.y += f.vel.y * dt; f.pos.z += f.vel.z * dt;
      if (f.life <= 0 || f.pos.y < 0) { f.alive = false; this.flares.splice(i, 1); }
    }
    // Missiles
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt; m.life -= dt;
      const p0 = vec(m.pos.x, m.pos.y, m.pos.z);
      m.speed = Math.min(m.maxSpeed, m.speed + m.accel * dt);
      const tg = m.target;
      if (tg && tg.alive !== false && m.age > 0.35) {
        const tv = tg.ac ? tg.ac.vel : (tg.vel || vec());
        const tp = tg.pos;
        const dd = vdist(tp, m.pos);
        const aim = vadd(tp, vmul(tv, clamp(dd / m.speed, 0, 2) * 0.7));
        const desired = vnorm(vsub(aim, m.pos));
        const ang = Math.acos(clamp(vdot(m.dir, desired), -1, 1));
        const f = ang > 1e-4 ? Math.min(1, (m.turn * dt) / ang) : 1;
        m.dir = vnorm(vec(lerp(m.dir.x, desired.x, f), lerp(m.dir.y, desired.y, f), lerp(m.dir.z, desired.z, f)));
      }
      m.pos.x += m.dir.x * m.speed * dt; m.pos.y += m.dir.y * m.speed * dt; m.pos.z += m.dir.z * m.speed * dt;
      let boom = m.life <= 0, water = false;
      const gh = groundHeight(this.islands, m.pos.x, m.pos.z);
      if (m.pos.y <= gh) { boom = true; water = gh <= 0.01; }
      if (!boom) {
        if (m.owner === 'player') {
          outer: for (const e of this.entities) {
            if (!e.alive || e.ally) continue;
            for (const s of e.ws) if (segPointDist(p0, m.pos, s) < s.r + 4) { boom = true; break outer; }
          }
        } else if (pl.alive && segPointDist(p0, m.pos, pl.pos) < 14) boom = true;
      }
      if (boom) {
        this.explode(m.pos.x, Math.max(m.pos.y, 0), m.pos.z, m.owner === 'player' ? 48 : 30, m.dmg, m.owner, 22, water);
        this.missiles[i] = this.missiles[this.missiles.length - 1]; this.missiles.pop(); m.alive = false;
      }
    }
    // Bombes
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.age += dt; b.vel.y -= 24 * dt;
      const p0 = vec(b.pos.x, b.pos.y, b.pos.z);
      b.pos.x += b.vel.x * dt; b.pos.y += b.vel.y * dt; b.pos.z += b.vel.z * dt;
      const gh = groundHeight(this.islands, b.pos.x, b.pos.z);
      let boom = b.pos.y <= gh + 0.5;
      if (!boom) {
        outer: for (const e of this.entities) {
          if (!e.alive || e.ally) continue;
          for (const s of e.ws) if (segPointDist(p0, b.pos, s) < s.r) { boom = true; break outer; }
        }
      }
      if (boom) {
        this.explode(b.pos.x, Math.max(b.pos.y, gh), b.pos.z, 85, 170, 'player', 55, gh <= 0.01);
        this.bombs[i] = this.bombs[this.bombs.length - 1]; this.bombs.pop(); b.alive = false;
      }
    }
  }

  checkPlayerCollisions() {
    const pl = this.player, p = pl.pos;
    const gh = groundHeight(this.islands, p.x, p.z);
    if (!this.space && p.y < gh + 3) { this.die(gh > 0 ? 'Collision avec le relief' : 'Écrasé dans la mer'); return; }
    // Appontage : approche lente et alignée sur le pont du porte-avions -> ravitaillement + catapultage ; sinon collision.
    const car = this.carrier, ac = pl.ac;
    this.landCd = Math.max(0, this.landCd - 1 / 60);
    let onApproach = this.landCd > 18; // grâce après catapultage
    if (car && car.alive && !car.remove && !this.space) {
      const dx = p.x - car.pos.x, dz = p.z - car.pos.z, c = Math.cos(car.yaw), s = Math.sin(car.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c, deckY = car.pos.y + 20.5;
      const cf = vec(Math.sin(car.yaw), 0, Math.cos(car.yaw)), f = ac.forward;
      const aligned = vdot(vec(f.x, 0, f.z), cf) / (Math.hypot(f.x, f.z) || 1) > 0.8;
      if (lx > -40 && lx < 32 && lz > -165 && lz < 155 && p.y > deckY - 5 && p.y < deckY + 48 && ac.speed <= 195 && aligned && ac.up.y > 0.7) {
        onApproach = true;
        if (p.y < deckY + 7 && this.landCd <= 0 && ac.vel.y > -16) this.landOnCarrier(car, deckY);
      }
    }
    for (const e of this.entities) {
      if (!e.alive && e.kind !== 'carrier') continue;
      if (onApproach && e.kind === 'carrier') continue;
      for (const s of e.ws) {
        if (vdist(p, s) < s.r + 6) { this.die('Collision'); return; }
      }
    }
  }

  // Appontage réussi : munitions et blindage restaurés, puis catapultage dans l'axe du pont.
  landOnCarrier(car, deckY) {
    const pl = this.player, ac = pl.ac, par = this.params;
    pl.hp = pl.maxHp; pl.missiles = par.missiles; pl.bombs = par.bombs; pl.flares = par.flares; pl.gunAmmo = 999;
    const cf = vec(Math.sin(car.yaw), 0, Math.cos(car.yaw));
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw), lx = -4, lz = -60;
    ac.pos.x = car.pos.x + lx * c + lz * s; ac.pos.z = car.pos.z - lx * s + lz * c; ac.pos.y = deckY + 9;
    ac.quat = qlook(cf); ac.speed = 235; ac.throttle = 1; ac.rates.pitch = ac.rates.roll = ac.rates.yaw = 0;
    this.landCd = 25; this.score += 150;
    this.events.push({ t: 'land', bonus: 150 });
  }

  stepMission(dt) {
    if (this.chapter) {
      if (this.state === 'play') {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) { this.timeLeft = 0; this.die('Temps écoulé'); }
      } else if (this.state === 'clear') this.clearT += dt;
      return;
    }
    if (this.state === 'play') {
      if (this.mode !== 'free') this.timeLeft -= dt;
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.die('Temps écoulé'); }
      else if (this.targetsLeft === 0) {
        this.state = 'clear'; this.clearT = 0;
        const bonus = this.mode === 'free' ? 0 : Math.floor(this.timeLeft) * 2;
        this.score += bonus;
        this.events.push({ t: 'clear', bonus, level: this.level });
      }
    } else if (this.state === 'clear') {
      this.clearT += dt;
      if (this.clearT > 6) this.startLevel(this.level + 1);
    }
  }
}

// Pilote automatique : oriente l'avion vers un point.
export function steerAircraft(ac, target) {
  const d = qrot(qconj(ac.quat), vsub(target, ac.pos));
  const L = vlen(d) || 1;
  const lx = d.x / L, ly = d.y / L, lz = d.z / L;
  const lat = Math.hypot(lx, ly);
  let roll = 0, pitch, yaw = -clamp(lx * 2, -1, 1) * 0.5;
  let align = 1;
  if (lat > 0.05) {
    const err = Math.atan2(lx, ly);
    roll = -clamp(err * 1.6, -1, 1);
    align = Math.cos(Math.min(Math.abs(err), Math.PI / 2));
  }
  pitch = clamp(Math.acos(clamp(lz, -1, 1)) * 2.2, 0, 1) * (lat > 0.05 ? clamp(align * 1.3, 0, 1) : 1);
  ac.in.pitch = pitch; ac.in.roll = roll; ac.in.yaw = yaw;
}
