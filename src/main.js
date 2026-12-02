// Point d'entrée : chargement, menu, boucle de jeu.
import { Assets } from './render/assets.js';
import { View } from './render/view.js';
import { World } from './sim/world.js';
import { JETS } from './sim/aircraft.js';
import { Input } from './controls/input.js';
import { HUD } from './ui/hud.js';
import { Sound } from './audio/audio.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('warplane.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('warplane.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};

const settings = Object.assign({ jet: 'mig23', assist: true, invert: false, sound: true, quality: 'high' }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);

let view, hud, world, demo = null;
const input = new Input();
const sound = new Sound();
let running = false, paused = false, last = performance.now(), deadTimer = 0;
const assets = new Assets();

function jetCards() {
  const box = $('jets'); box.innerHTML = '';
  for (const j of Object.values(JETS)) {
    const ok = j.id === 'mig23' ? assets.ok.mig !== false : assets.ok[j.id] !== false;
    const c = document.createElement('div');
    c.className = 'jet' + (settings.jet === j.id ? ' sel' : '') + (ok ? '' : ' off');
    const st = (l, v) => `<div class="stat"><span>${l}</span><i><u style="width:${v}%"></u></i></div>`;
    c.innerHTML = `<b>${j.name}</b><small>${ok ? j.desc : 'Modèle non chargé'}</small>` +
      st('Vitesse', Math.round((j.maxSpeed / 450) * 100)) + st('Agilité', Math.round((j.pitchRate / 1.5) * 100)) + st('Armure', j.hp) + st('Missiles', Math.round((j.missiles / 16) * 100));
    c.style.opacity = ok ? 1 : 0.4;
    c.onclick = () => { if (!ok) return; settings.jet = j.id; saveSettings(); jetCards(); newDemo(); };
    box.appendChild(c);
  }
}

function applyQuality() {
  const dpr = window.devicePixelRatio || 1;
  const pr = settings.quality === 'low' ? 0.75 : settings.quality === 'mid' ? Math.min(1, dpr) : Math.min(dpr, view.mobile ? 1.5 : 2);
  view.renderer.setPixelRatio(pr); view.resize();
}

function newDemo() { demo = new World({ jet: settings.jet, seed: (Math.random() * 1e9) | 0, settings: { assist: true } }); }

function startGame() {
  sound.init(); sound.setEnabled(settings.sound);
  input.invert = settings.invert;
  world = new World({ jet: settings.jet, settings: { assist: settings.assist } });
  demo = null; running = true; paused = false; deadTimer = 0;
  $('menu').classList.add('hidden'); $('gameover').classList.add('hidden'); $('pause').classList.add('hidden');
  hud.show(true);
}

function toMenu() {
  running = false; paused = false; world = null; hud.show(false);
  $('gameover').classList.add('hidden'); $('pause').classList.add('hidden'); $('menu').classList.remove('hidden');
  newDemo(); showBest();
}

function showBest() { const b = store.get('best', 0); $('best').textContent = b ? `Meilleur score : ${b}` : ''; }

function setPaused(v) {
  if (!running || (world && !world.player.alive)) return;
  paused = v; $('pause').classList.toggle('hidden', !v);
}

function onEvent(ev, w) {
  hud.event(ev);
  const cp = view.camera.position;
  const dist = ev.x != null ? Math.hypot(ev.x - cp.x, ev.y - cp.y, ev.z - cp.z) : 0;
  if (!running) return;
  switch (ev.t) {
    case 'gun': sound.play(ev.owner === 'player' ? 'gun' : 'enemygun', { dist: ev.owner === 'player' ? 0 : dist }); break;
    case 'launch': sound.play('missile', { dist }); break;
    case 'bombdrop': sound.play('bomb'); break;
    case 'flare': sound.play('flare'); break;
    case 'boom': sound.play('boom', { dist, size: ev.size }); break;
    case 'hit': sound.play('hit', { dist }); break;
    case 'hurt': sound.play('hurt'); break;
    case 'kill': sound.play('kill'); break;
    case 'clear': sound.play('clear'); break;
    case 'dead': {
      const best = store.get('best', 0); if (w.score > best) store.set('best', w.score);
      deadTimer = 2.2; $('go-reason').textContent = ev.reason; $('go-score').textContent = w.score; $('go-level').textContent = w.level;
      break;
    }
    default: break;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (running && world) {
    if (!paused) { const s = input.update(dt); world.step(dt, s); }
    view.update(world, paused ? 0 : dt);
    hud.update(world, input, paused ? 0 : dt);
    const ac = world.player.ac;
    sound.setEngine(ac.throttle, ac.speed, world.player.alive);
    if (!paused) sound.alarms(dt, world.warn, world.player.lock);
    if (!world.player.alive && deadTimer > 0) { deadTimer -= dt; if (deadTimer <= 0) $('gameover').classList.remove('hidden'); }
  } else if (demo) {
    demo.step(dt, { pitch: 0, roll: 0, yaw: 0, throttle: 0.7 });
    if (!demo.player.alive) newDemo(); else view.update(demo, dt);
  }
}

async function boot() {
  $('opt-assist').checked = settings.assist; $('opt-invert').checked = settings.invert;
  $('opt-sound').checked = settings.sound; $('opt-quality').value = settings.quality;
  $('opt-assist').onchange = (e) => { settings.assist = e.target.checked; saveSettings(); };
  $('opt-invert').onchange = (e) => { settings.invert = e.target.checked; saveSettings(); };
  $('opt-sound').onchange = (e) => { settings.sound = e.target.checked; saveSettings(); sound.setEnabled(settings.sound); };
  $('opt-quality').onchange = (e) => { settings.quality = e.target.value; saveSettings(); if (view) applyQuality(); };
  showBest();
  try {
    view = new View($('game'), assets);
  } catch (err) {
    $('loadtxt').textContent = 'WebGL indisponible sur cet appareil : ' + err.message; return;
  }
  hud = new HUD(view);
  view.onEvent = onEvent;
  input.handlers.camera = () => { if (running) view.cycleCamera(); };
  input.handlers.pause = () => { if (running) setPaused(!paused); };
  input.handlers.mute = () => { settings.sound = !settings.sound; $('opt-sound').checked = settings.sound; sound.setEnabled(settings.sound); saveSettings(); };
  $('play').onclick = startGame; $('retry').onclick = startGame; $('tomenu').onclick = toMenu;
  $('resume').onclick = () => setPaused(false); $('pause-menu').onclick = toMenu;
  applyQuality();
  await assets.load((p, name) => {
    $('loadfill').style.width = `${Math.round(p * 100)}%`;
    $('loadtxt').textContent = `Chargement des modèles… (${name})`;
  });
  jetCards();
  if (assets.ok.mig === false && assets.ok.corvid === false) $('loadtxt').textContent = 'Modèles 3D introuvables : avions simplifiés utilisés.';
  else $('loadtxt').textContent = 'Prêt. Z/S tangage · Q/D roulis · Espace canon · F missile · B bombe · X leurres · C caméra';
  $('play').disabled = false; $('play').textContent = 'JOUER';
  newDemo();
  requestAnimationFrame(frame);
}

boot();
