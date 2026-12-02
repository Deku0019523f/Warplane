// Test de simulation sans navigateur : node test/sim.test.mjs
import { World, steerAircraft } from '../src/sim/world.js';
import { vsub, vlen, vnorm, vdot } from '../src/utils/math.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('ECHEC:', msg); } else console.log('ok  :', msg); };

// 1) Intégrité numérique + vol libre 20 s
{
  const w = new World({ seed: 1, jet: 'mig23' });
  const inp = { pitch: 0, roll: 0, yaw: 0, throttle: 0.7 };
  for (let i = 0; i < 20 * 60; i++) w.step(1 / 60, inp);
  const p = w.player.pos;
  ok(Number.isFinite(p.x + p.y + p.z), 'position finie après 20 s');
  ok(w.player.alive, 'joueur vivant en vol droit (' + p.y.toFixed(0) + ' m)');
  const n = w.entities.length;
  console.log('entités:', n, 'cibles:', w.targetsLeft, 'îles:', w.islands.length);
  ok(w.targetsLeft >= 6, 'niveau 1 contient des cibles');
}

// 2) Convention des commandes
{
  const w = new World({ seed: 2, settings: { assist: false } });
  const ac = w.player.ac; const y0 = ac.pos.y;
  for (let i = 0; i < 60; i++) w.step(1 / 60, { pitch: 1, roll: 0, yaw: 0, throttle: 0.7 });
  ok(ac.pos.y > y0 + 10, 'tangage + = cabrer (y ' + y0 + ' -> ' + ac.pos.y.toFixed(0) + ')');
  const w2 = new World({ seed: 2, settings: { assist: false } });
  for (let i = 0; i < 40; i++) w2.step(1 / 60, { pitch: 0, roll: 1, yaw: 0, throttle: 0.7 });
  ok(w2.player.ac.left.y > 0.3, 'roulis + = roulis à droite (aile gauche monte)');
  const w3 = new World({ seed: 2, settings: { assist: false } });
  for (let i = 0; i < 60; i++) w3.step(1 / 60, { pitch: 0, roll: 0, yaw: 1, throttle: 0.7 });
  ok(w3.player.ac.forward.x < -0.02, 'lacet + = vers la droite (x négatif quand on regarde +Z)');
}

// 3) Pilote automatique qui chasse et tire : vérifie armes, IA, missions
function autopilot(w, inp) {
  const pl = w.player; if (!pl.alive) return;
  let best = null, bd = 1e9;
  for (const e of w.entities) {
    if (!e.alive || e.ally || !e.isTarget) continue;
    const d = vlen(vsub(e.pos, pl.pos));
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return;
  let aim = best.pos;
  const isJet = best.kind === 'jet';
  if (!isJet) aim = { x: best.pos.x, y: best.pos.y + 700 - Math.min(600, bd * 0.15), z: best.pos.z };
  if (pl.pos.y < 250) aim = { x: pl.pos.x, y: 900, z: pl.pos.z };
  steerAircraft(pl.ac, aim);
  inp.pitch = pl.ac.in.pitch; inp.roll = pl.ac.in.roll; inp.yaw = pl.ac.in.yaw; inp.throttle = 0.8;
  const dir = vnorm(vsub(best.pos, pl.pos));
  const cos = vdot(dir, pl.ac.forward);
  inp.gun = isJet && bd < 1200 && cos > 0.99;
  if (pl.lock.locked && pl.missiles > 0) inp.missile = true;
  if (!isJet && bd < 900 && pl.bombs > 0 && cos > 0.2 && pl.pos.y < 700) inp.bomb = true;
}
{
  let totalKills = 0, survived = 0, runs = 6, evSeen = new Set();
  for (let s = 1; s <= runs; s++) {
    const w = new World({ seed: 100 + s, jet: s % 2 ? 'mig23' : 'corvid' });
    const inp = { pitch: 0, roll: 0, yaw: 0, throttle: 0.8 };
    let kills = 0, nan = false;
    for (let i = 0; i < 300 * 60; i++) {
      autopilot(w, inp);
      w.step(1 / 60, inp);
      for (const ev of w.events) { evSeen.add(ev.t); if (ev.t === 'kill') kills++; }
      w.events = [];
      const p = w.player.pos; if (!Number.isFinite(p.x + p.y + p.z)) { nan = true; break; }
      if (!w.player.alive && i > 60) break;
    }
    totalKills += kills; if (w.player.alive) survived++;
    console.log(`run ${s}: kills=${kills} score=${w.score} lvl=${w.level} alive=${w.player.alive} hp=${w.player.hp.toFixed(0)} t=${w.t.toFixed(0)}s raison=${w.deathReason}`);
    ok(!nan, 'run ' + s + ' sans NaN');
  }
  ok(totalKills > 0, 'des cibles sont détruites (total ' + totalKills + ')');
  console.log('événements vus:', [...evSeen].join(','));
  ok(evSeen.has('boom') && evSeen.has('launch') && evSeen.has('gun'), 'événements boom/launch/gun');
}

// 4) Passage de niveau
{
  const w = new World({ seed: 7 });
  for (const e of w.entities) if (e.isTarget) w.damage(e, 99999, true);
  w.step(1 / 60, { throttle: 0.7 });
  ok(w.state === 'clear', 'état clear quand plus de cibles');
  for (let i = 0; i < 7 * 60; i++) w.step(1 / 60, { throttle: 0.7 });
  ok(w.level === 2 && w.state === 'play', 'niveau 2 démarré');
}
// 5) Mode vol libre : pas d'avions ennemis, pas de limite de temps, cibles inoffensives
{
  const w = new World({ seed: 11, mode: 'free' });
  ok(w.entities.every((e) => e.kind !== 'jet' && e.kind !== 'sam'), 'vol libre : aucun avion ennemi ni SAM');
  ok(w.targetsLeft > 0, 'vol libre : des cibles à détruire');
  const inp = { pitch: 0, roll: 0, yaw: 0, throttle: 0.7 };
  for (let i = 0; i < 60 * 60; i++) w.step(1 / 60, inp);
  ok(w.timeLeft === 1800, 'vol libre : le chronomètre ne tourne pas');
  ok(w.player.alive && w.player.hp === w.player.maxHp, 'vol libre : aucun dégât subi');
}

console.log(fails ? `\n${fails} ECHEC(S)` : '\nTOUT EST OK');
process.exit(fails ? 1 : 0);
