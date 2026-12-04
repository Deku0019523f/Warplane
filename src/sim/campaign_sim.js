// Logique de campagne côté simulation : mise en place d'un chapitre, vagues, objectifs, dialogues radio.
// Appelé par World (setupChapter à l'initialisation, stepChapter à chaque pas). Aucun accès au rendu.
import { vec, vdist, clamp, mulberry32 } from '../utils/math.js';
import { makeIslands, groundHeight } from './terrain.js';

const TAU = Math.PI * 2;
export const SPACE_Y = 4000; // altitude de base de la scène spatiale (loin du plancher de 600 m)

// Sphères de collision réparties le long de l'axe Z d'un vaisseau de longueur L.
function shipSpheres(L) {
  const r = Math.max(14, L * 0.09), n = Math.max(1, Math.round((L * 0.8) / (r * 1.5)));
  return Array.from({ length: n }, (_, i) => [0, 0, n === 1 ? 0 : (i / (n - 1) - 0.5) * L * 0.8, r]);
}

export function setupChapter(w, ch) {
  const rng = w.rng;
  const o = ch.objective, sp = ch.spawn || {};
  w.theme = ch.theme;
  w.space = !!ch.space;
  w.level = ch.id;
  w.diff = 0.9 + ch.id * 0.12;
  w.timeLeft = ch.time;
  w.islands = ch.space ? [] : makeIslands(ch.id, mulberry32(ch.id * 7919 + 13));
  // L'île principale (base / dépôt ennemi) est rapprochée du point de départ, les autres sont écartées.
  const main = ch.space ? { x: 0, z: 0, r: 0 } : w.islands[0];
  if (!ch.space) { main.x = 650; main.z = 4300; main.base = true; }
  for (const il of ch.space ? [] : w.islands.slice(1)) {
    const d = Math.hypot(il.x - main.x, il.z - main.z), need = il.r + main.r + 1500;
    if (d < need) { il.x = main.x + ((il.x - main.x) / (d || 1)) * need; il.z = main.z + ((il.z - main.z) / (d || 1)) * need; }
  }

  w.cs = { shipKills: 0, t: 0, kills: 0, wavesSpawned: 0, spawned: new Set(), fired: new Set(), hold: 0, picked: 0, turretsTotal: 0, scanFrac: 0, hurtMax: 0 };
  w.obj = { type: o.type, label: o.label, progress: 0, total: o.n || o.kills || o.duration || (o.turrets ? 1 : 1), done: false, extra: '' };
  w.baseEnt = null; w.derelict = null;

  const gh = (x, z) => groundHeight(w.islands, x, z);
  const SY = SPACE_Y;
  if (ch.space) { w.player.ac.pos.y = SY; w.player.ac.pos.x = 0; w.player.ac.pos.z = -1500; }
  // Phase 2 : stations (neutres ou hostiles) et flotte ennemie. Coordonnées [x, y, z] relatives à l'altitude de base SPACE_Y.
  for (const s of sp.stations || []) {
    const e = w.makeStatic('station', s.at[0], s.at[2], s.yaw || 0, { y: SY + s.at[1], model: s.model, len: s.len, aa: s.aa ? s.aa.map((o) => [o[0] * s.len, o[1] * s.len, o[2] * s.len]) : null, spheres: shipSpheres(s.len * 0.8) });
    e.scan = 0; e.scanned = false;
  }
  for (const f of sp.fleet || []) {
    const L = f.len, off = [[0, 0.05, 0.3], [0, 0.05, -0.3], [0.12, 0.04, 0], [-0.12, 0.04, 0], [0, 0.07, 0.15], [0, 0.07, -0.15], [0.1, 0.04, 0.4], [-0.1, 0.04, -0.4]];
    const aa = off.slice(0, f.turrets ?? 2).map((o) => [o[0] * L, o[1] * L, o[2] * L]);
    w.makeStatic('warship', f.at[0], f.at[2], f.yaw || 0, { y: SY + f.at[1], model: f.model, len: L, hp: f.hp || 260, points: f.points || 400, aa, spheres: shipSpheres(L) });
  }
  if (o.type === 'destroy') { w.obj.total = w.entities.filter((e) => e.kind === 'warship').length; w.cs.shipsTotal = w.obj.total; }

  if (sp.motherships) {
    for (let i = 0; i < sp.motherships; i++) {
      const a = 0.35 + i * 1.7, d = 3000 + i * 500;
      const e = w.makeStatic('mothership', Math.cos(a) * d + 400, Math.sin(a) * d + 800, rng() * TAU, { y: 850 + i * 150 });
      e.scan = 0; e.scanned = false;
    }
  }
  if (o.type === 'defend') {
    const hp = o.hp;
    const b = w.makeStatic(o.base, main.x, main.z, 0.3, { y: gh(main.x, main.z), hp, maxHp: hp });
    w.baseEnt = b; w.obj.total = o.duration;
  }
  if (sp.derelict) {
    const d = w.makeStatic('derelict', -300, 3200, 0.6, { y: 260 });
    w.derelict = d;
    const offs = [[0, 36, 190], [0, 36, -190], [70, 30, 60], [-70, 30, -60], [0, 40, 0], [90, 28, -150]];
    const n = sp.turrets || 0;
    for (let i = 0; i < n; i++) w.makeStatic('cannon', d.pos.x, d.pos.z, d.yaw, { parent: d, off: offs[i % offs.length], isTarget: true, points: 120, hp: 90, turret: true });
    w.cs.turretsTotal = n; w.obj.total = n + 1;
  } else if (sp.turrets) {
    for (let i = 0; i < sp.turrets; i++) {
      const a = (i / sp.turrets) * TAU + rng(), r = main.r * (0.15 + rng() * 0.4);
      const x = main.x + Math.cos(a) * r, z = main.z + Math.sin(a) * r, y = gh(x, z) + 2;
      const t = w.makeStatic('cannon', x, z, 0, { y, isTarget: true, points: 120, hp: 90, turret: true });
      t.pos.y = y;
    }
  }
  if (sp.cachePts) {
    for (const c of sp.cachePts) w.makeStatic('cache', c[0], c[2], 0, { y: SY + c[1] });
    w.obj.total = sp.cachePts.length;
  }
  if (sp.caches) {
    const near = o.type === 'salvage' && sp.island;
    for (let i = 0; i < sp.caches; i++) {
      const a = (i / sp.caches) * TAU + rng() * 0.6;
      let x, z, y;
      if (near) { const r = main.r * (0.3 + rng() * 0.6); x = main.x + Math.cos(a) * r; z = main.z + Math.sin(a) * r; y = gh(x, z) + 70 + rng() * 120; }
      else { const r = 2200 + rng() * 3500; x = Math.cos(a) * r + 300; z = Math.sin(a) * r * 0.9 + 1200; y = Math.max(gh(x, z) + 90, 200 + rng() * 350); }
      w.makeStatic('cache', x, z, 0, { y });
    }
    w.obj.total = sp.caches;
  }
  // Calendrier des vagues
  w.cs.waves = (sp.waves || []).map((v) => ({ ...v }));
  w.cs.totalFighters = w.cs.waves.reduce((s, v) => s + v.n, 0);
  if (o.type === 'intercept') w.obj.total = o.kills;
  w.events.push({ t: 'chapter', id: ch.id, title: ch.title, objective: o.label });
}

function spawnWave(w, n) {
  const rng = w.rng, pl = w.player, base = w.baseEnt;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    let x, y, z;
    if (base) { const d = 3800 + rng() * 1800; x = base.pos.x + Math.cos(a) * d; z = base.pos.z + Math.sin(a) * d; y = 500 + rng() * 600; }
    else if (w.space) { const d = 2400 + rng() * 1200; x = pl.pos.x + Math.cos(a) * d; z = pl.pos.z + Math.sin(a) * d; y = clamp(pl.pos.y + (rng() - 0.5) * 700, 1500, 9000); }
    else { const d = 2600 + rng() * 1400; x = pl.pos.x + Math.cos(a) * d; z = pl.pos.z + Math.sin(a) * d; y = clamp(pl.pos.y + (rng() - 0.4) * 500, 320, 6800); }
    const j = w.makeJet(x, y, z, a + Math.PI, { faction: 'alien' });
    j.ai.state = base ? 'raid' : 'attack';
  }
  w.cs.wavesSpawned++;
  w.events.push({ t: 'wave', n, index: w.cs.wavesSpawned });
}

function radio(w, r, key) {
  w.cs.fired.add(key);
  w.events.push({ t: 'radio', who: r.who, text: r.text });
}

export function stepChapter(w, dt) {
  const ch = w.chapter, cs = w.cs, o = ch.objective, ob = w.obj, pl = w.player;
  if (w.state !== 'play') return;
  cs.t += dt;
  for (let i = 0; i < cs.waves.length; i++) {
    const v = cs.waves[i];
    if (!v.done && cs.t >= v.at) { v.done = true; spawnWave(w, v.n); }
  }
  // Objectifs
  switch (o.type) {
    case 'recon': {
      let best = 0, n = 0;
      for (const e of w.entities) {
        if (e.scan === undefined) continue;
        if (e.scanned) { n++; continue; }
        const d = vdist(e.pos, pl.pos);
        if (d < o.r + 250) { e.scan += dt; best = Math.max(best, e.scan / o.scan); if (e.scan >= o.scan) { e.scanned = true; n++; w.events.push({ t: 'scan', x: e.pos.x, y: e.pos.y, z: e.pos.z }); } }
        else e.scan = Math.max(0, e.scan - dt * 0.5);
      }
      cs.scanFrac = best; ob.progress = n; ob.extra = best > 0 ? `SCAN ${Math.round(Math.min(1, best) * 100)} %` : '';
      if (n >= ob.total) ob.done = true;
      break;
    }
    case 'intercept':
      ob.progress = Math.min(ob.total, cs.kills);
      ob.extra = `${ob.progress} / ${ob.total}`;
      if (ob.progress >= ob.total) ob.done = true;
      break;
    case 'destroy':
      ob.progress = Math.min(ob.total, cs.shipKills);
      ob.extra = `NAVIRES ${ob.progress} / ${ob.total}`;
      if (ob.progress >= ob.total) ob.done = true;
      break;
    case 'defend': {
      const b = w.baseEnt;
      ob.progress = Math.min(ob.total, cs.t);
      const left = Math.max(0, o.duration - cs.t);
      ob.extra = `${o.base === 'city' ? 'VILLE' : 'BASE'} ${Math.max(0, Math.round((b.hp / b.maxHp) * 100))} % · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      if (b.hp <= 0) { b.alive = false; w.failMission(o.base === 'city' ? 'La ville est tombée' : 'La base a été détruite'); return; }
      if (cs.t >= o.duration) ob.done = true;
      break;
    }
    case 'salvage': {
      for (const e of w.entities) {
        if (e.kind !== 'cache' || !e.alive) continue;
        if (vdist(e.pos, pl.pos) < 120) {
          e.alive = false; e.remove = true; cs.picked++;
          w.score += 200; w.events.push({ t: 'pickup', x: e.pos.x, y: e.pos.y, z: e.pos.z, n: cs.picked, of: ob.total });
        }
      }
      ob.progress = cs.picked; ob.extra = `${cs.picked} / ${ob.total}`;
      if (cs.picked >= ob.total) ob.done = true;
      break;
    }
    case 'capture': {
      let dead = 0;
      for (const e of w.entities) if (e.turret && !e.alive) dead++;
      const d = w.derelict, all = dead >= cs.turretsTotal;
      if (all) {
        if (vdist(d.pos, pl.pos) < 800) cs.hold += dt; else cs.hold = Math.max(0, cs.hold - dt * 0.5);
        ob.extra = `MAINTENEZ LA ZONE ${Math.round(Math.min(1, cs.hold / o.hold) * 100)} %`;
      } else ob.extra = `TOURELLES ${dead} / ${cs.turretsTotal}`;
      ob.progress = dead + Math.min(1, cs.hold / o.hold);
      if (all && cs.hold >= o.hold) ob.done = true;
      break;
    }
    case 'launch': {
      if (pl.pos.y >= o.alt) cs.hold += dt; else cs.hold = Math.max(0, cs.hold - dt * 2);
      ob.progress = cs.hold > 0 ? 0.9 + 0.1 * Math.min(1, cs.hold / o.hold) : Math.min(0.9, 0.9 * pl.pos.y / o.alt);
      ob.extra = `ALT ${Math.round(pl.pos.y)} / ${o.alt} m`;
      if (cs.hold >= o.hold) ob.done = true;
      break;
    }
    default: break;
  }
  // Dialogues radio
  const frac = ob.total ? ob.progress / ob.total : 0;
  const hurt = 1 - pl.hp / pl.maxHp;
  ch.radio.forEach((r, i) => {
    if (cs.fired.has(i)) return;
    if (r.at != null) { if (cs.t >= r.at) radio(w, r, i); }
    else if (r.on === 'kill') { if (cs.kills >= r.n) radio(w, r, i); }
    else if (r.on === 'wave') { if (cs.wavesSpawned >= r.n) radio(w, r, i); }
    else if (r.on === 'progress') { if (frac >= r.f - 1e-6) radio(w, r, i); }
    else if (r.on === 'hurt') { if (hurt >= r.f) radio(w, r, i); }
  });
  if (ob.done) w.completeChapter();
}
