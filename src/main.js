// Point d'entrée : chargement, menu principal, boucle de jeu.
import { Assets } from './render/assets.js';
import { View } from './render/view.js';
import { World } from './sim/world.js';
import { JETS } from './sim/aircraft.js';
import { Input } from './controls/input.js';
import { HUD } from './ui/hud.js';
import { Sound } from './audio/audio.js';
import { CHAPTERS, UPCOMING, SEASONS, chapterById, newProgress, nextChapter, isUnlocked, complete } from './story/campaign.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('warplane.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('warplane.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};
const fmt = (n) => Number(n).toLocaleString('fr-FR');

const settings = Object.assign({ jet: 'mig23', assist: true, invert: false, sound: true, quality: matchMedia('(pointer: coarse)').matches ? 'mid' : 'high' }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
const JET_TITLES = { mig23: "MiG-23 'CORVID' MOD.I", corvid: 'FSW-1 CORVID' };

let view, hud, world, demo = null;
const input = new Input();
const sound = new Sound();
let running = false, paused = false, last = performance.now(), deadTimer = 0;
let mode = 'mission', ready = false, toastT = 0;
let progress = Object.assign(newProgress(), store.get('progress', {}));
let currentChapter = null, debriefT = 0, pendingClear = null;
const saveProgress = () => store.set('progress', progress);
const assets = new Assets();

// ---------------------------------------------------------------- menu
function jetCards() {
  const box = $('jets'); box.innerHTML = '';
  for (const j of Object.values(JETS)) {
    const loaded = j.id === 'mig23' ? assets.ok.mig !== false : assets.ok[j.id] !== false;
    const c = document.createElement('div');
    c.className = 'jet' + (settings.jet === j.id ? ' sel' : '') + (loaded ? '' : ' off');
    const st = (l, v) => `<div class="stat"><span>${l}</span><i><u style="width:${v}%"></u></i></div>`;
    const lockedC = !progress.jets.includes(j.id);
    c.innerHTML = `<b>${JET_TITLES[j.id] || j.name}</b><small>${loaded ? j.desc : j.desc + ' (modèle simplifié)'}${lockedC ? ' — campagne : débloqué au chapitre 4 (vol libre : disponible)' : ''}</small>` +
      st('Vitesse', Math.round((j.maxSpeed / 450) * 100)) + st('Agilité', Math.round((j.pitchRate / 1.5) * 100)) + st('Armure', j.hp) + st('Missiles', Math.round((j.missiles / 16) * 100));
    c.onclick = () => { settings.jet = j.id; saveSettings(); jetCards(); newDemo(); };
    box.appendChild(c);
  }
  renderJetCard();
}

// Fiche de l'appareil affichée à droite du menu principal (valeurs de présentation, comme sur la maquette).
const JET_CARD = {
  mig23: { vit: 720, bli: 550, aet: 250, arm: 680 },
  corvid: { vit: 1250, bli: 800, aet: 780, arm: 900 },
};
function renderJetCard() {
  const j = JETS[settings.jet] || JETS.mig23, c = JET_CARD[j.id] || JET_CARD.mig23;
  const row = (label, txt, v, cls) => `<div class="jc-row"><span>${label} :</span><i><u class="${cls}" style="width:${Math.max(4, Math.min(100, Math.round(v / 10)))}%"></u></i><em>${txt}</em></div>`;
  $('jc-title').textContent = JET_TITLES[j.id] || j.name;
  $('jc-stats').innerHTML =
    row('Vitesse', `${c.vit} km/h`, c.vit, 'c') +
    row('Blindage', c.bli, c.bli, 'c') +
    row('Énergie Aether', c.aet, c.aet, 'd') +
    row('Armement', c.arm, c.arm, 'g');
}

function refreshStats() {
  $('st-aether').textContent = fmt(store.get('aether', 1250));
  $('st-credits').textContent = fmt(store.get('credits', 24800));
}

function toast(text) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

function openSheet(id) {
  document.querySelectorAll('#sheet section').forEach((s) => s.classList.toggle('hidden', s.id !== 'sh-' + id));
  $('sheet').classList.remove('hidden');
}
function closeSheet() { $('sheet').classList.add('hidden'); }

function syncSound() {
  $('opt-sound').checked = settings.sound; $('btn-sound').classList.toggle('off', !settings.sound);
  sound.setEnabled(settings.sound);
}

function applyQuality() {
  const dpr = window.devicePixelRatio || 1;
  const pr = settings.quality === 'low' ? 0.75 : settings.quality === 'mid' ? Math.min(1, dpr) : Math.min(dpr, view.mobile ? 1.5 : 2);
  view.renderer.setPixelRatio(pr); view.resize();
}

function newDemo() { /* le menu utilise désormais un décor 3D dédié (menuscene.js) */ }

// Le jeu se joue en paysage : plein écran + verrouillage de l'orientation quand c'est possible (mobile).
async function lockLandscape() {
  try {
    if (!view || !view.mobile) return;
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
  } catch { /* non supporté : l'écran « tournez votre appareil » prend le relais */ }
}

function startGame(m, chapter = null) {
  if (!ready) { toast('Chargement en cours…'); return; }
  if (m) mode = m;
  currentChapter = m === 'campaign' ? chapter : null;
  debriefT = 0; pendingClear = null;
  $('briefing').classList.add('hidden'); $('debrief').classList.add('hidden');
  lockLandscape();
  sound.init(); sound.setEnabled(settings.sound);
  input.invert = settings.invert;
  const jet = currentChapter && !progress.jets.includes(settings.jet) ? 'mig23' : settings.jet;
  world = new World({ jet, settings: { assist: settings.assist }, mode, chapter: currentChapter });
  demo = null; running = true; paused = false; deadTimer = 0;
  closeSheet();
  $('menu').classList.add('hidden'); $('gameover').classList.add('hidden'); $('pause').classList.add('hidden');
  hud.show(true);
}

function toMenu() {
  $('briefing').classList.add('hidden'); $('debrief').classList.add('hidden'); debriefT = 0; pendingClear = null; updateCta();
  running = false; paused = false; world = null; hud.show(false);
  $('gameover').classList.add('hidden'); $('pause').classList.add('hidden'); $('menu').classList.remove('hidden');
  newDemo(); showBest(); refreshStats();
}

function best_check(score) { const best = store.get('best', 0); if (score > best) store.set('best', score); }

function showBest() { const b = store.get('best', 0); $('best').textContent = b ? `Meilleur score : ${b}` : ''; }

function setPaused(v) {
  if (!running || (world && (!world.player.alive || world.state !== 'play'))) return;
  paused = v; $('pause').classList.toggle('hidden', !v);
}

// ---------------------------------------------------------------- campagne
function updateCta() {
  const c = nextChapter(progress);
  $('play').querySelector('.cta-2').textContent = `CHAPITRE ${c.id} : ${c.title.toUpperCase()}`;
}

function openBriefing(ch) {
  if (!ready) { toast('Chargement en cours…'); return; }
  closeSheet();
  const se = SEASONS[ch.season];
  $('br-kicker').textContent = `SAISON ${se.id} : ${se.title} — ${ch.act.toUpperCase()}`;
  $('br-title').textContent = `Chapitre ${ch.id} : ${ch.title}`;
  $('br-mission').textContent = ch.mission;
  $('br-text').innerHTML = ch.briefing.map((t) => `<p>${t}</p>`).join('');
  $('br-obj').textContent = ch.objective.label;
  $('br-go').onclick = () => startGame('campaign', ch);
  $('briefing').classList.remove('hidden');
}

function renderChapters() {
  const box = $('chapters'); box.innerHTML = '';
  for (const ch of CHAPTERS) {
    const open = isUnlocked(progress, ch.id), done = progress.done.includes(ch.id);
    const b = document.createElement('button');
    b.className = 'chap' + (done ? ' done' : '') + (open ? '' : ' lock');
    b.innerHTML = `<b>${ch.id}. ${ch.title}<small>${ch.act} — ${ch.mission}</small></b><em>${done ? '✓ ' + fmt(progress.scores[ch.id] || 0) + ' pts' : open ? 'DISPONIBLE' : 'VERROUILLÉ'}</em>`;
    if (open) b.onclick = () => openBriefing(ch);
    box.appendChild(b);
  }
  for (const [n, t, m] of UPCOMING) {
    const b = document.createElement('div'); b.className = 'chap lock';
    b.innerHTML = `<b>${n}. ${t}<small>Phase 2 — ${m}</small></b><em>BIENTÔT</em>`; box.appendChild(b);
  }
}

function showDebrief(ev) {
  const ch = currentChapter; if (!ch) return;
  const next = CHAPTERS.find((c) => c.id === ch.id + 1);
  $('db-title').textContent = `Chapitre ${ch.id} : ${ch.title}`;
  $('db-text').innerHTML = `<p>${ch.debrief}</p>`;
  $('db-score').textContent = fmt(ev.score); $('db-time').textContent = ev.time; $('db-hp').textContent = ev.hp;
  const un = $('db-unlock');
  if (ev.unlocked) { un.textContent = `NOUVEL APPAREIL DÉBLOQUÉ : ${JET_TITLES[ev.unlocked] || ev.unlocked}`; un.classList.remove('hidden'); } else un.classList.add('hidden');
  $('db-next').classList.toggle('hidden', !next);
  $('db-next').onclick = () => { $('debrief').classList.add('hidden'); running = false; world = null; hud.show(false); openBriefing(next); };
  $('db-menu').onclick = toMenu;
  $('debrief').classList.remove('hidden');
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
    case 'clear':
      sound.play('clear');
      if (ev.chapter && currentChapter) {
        const had = progress.jets.length;
        progress = complete(progress, currentChapter, ev.score); saveProgress();
        pendingClear = Object.assign({}, ev, { unlocked: progress.jets.length > had ? currentChapter.unlock : null });
        debriefT = 4; best_check(ev.score);
      }
      break;
    case 'pickup': case 'scan': sound.play('kill'); break;
    case 'radio': sound.play('flare'); break;
    case 'dead': {
      const best = store.get('best', 0); if (w.score > best) store.set('best', w.score);
      deadTimer = 2.2; $('go-reason').textContent = ev.reason; $('go-score').textContent = w.score; $('go-level').textContent = w.chapter ? `CH.${w.chapter.id}` : w.level;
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
    if (debriefT > 0 && pendingClear) { debriefT -= dt; if (debriefT <= 0) { showDebrief(pendingClear); pendingClear = null; } }
    if (world.state === 'dead' && deadTimer > 0) { deadTimer -= dt; if (deadTimer <= 0) $('gameover').classList.remove('hidden'); }
  } else if (ready) {
    view.renderMenu(dt, settings.jet);
  }
}

async function boot() {
  $('opt-assist').checked = settings.assist; $('opt-invert').checked = settings.invert;
  $('opt-quality').value = settings.quality;
  $('opt-assist').onchange = (e) => { settings.assist = e.target.checked; saveSettings(); };
  $('opt-invert').onchange = (e) => { settings.invert = e.target.checked; saveSettings(); };
  $('opt-sound').onchange = (e) => { settings.sound = e.target.checked; saveSettings(); syncSound(); };
  $('opt-quality').onchange = (e) => { settings.quality = e.target.value; saveSettings(); if (view) applyQuality(); };
  syncSound(); showBest(); refreshStats(); renderJetCard();

  // Boutons du menu principal
  const acts = {
    campaign: () => openBriefing(nextChapter(progress)),
    free: () => startGame('free'),
    hangar: () => openSheet('hangar'),
    upgrade: () => openSheet('hangar'),
    missions: () => { renderChapters(); openSheet('missions'); },
    archives: () => openSheet('archives'),
    credits: () => openSheet('credits'),
    quit: () => openSheet('quit'),
  };
  document.querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = () => {
      if (b.classList.contains('off')) { toast('Mode multijoueur indisponible pour le moment'); return; }
      const f = acts[b.dataset.act]; if (f) f();
    };
  });
  $('btn-settings').onclick = () => openSheet('settings');
  $('btn-sound').onclick = () => { settings.sound = !settings.sound; saveSettings(); syncSound(); };
  $('btn-bell').onclick = () => { $('btn-bell').classList.add('read'); toast('ALERTE INTRA-ATMOSPHÉRIQUE : activité ennemie détectée'); };
  $('sheet-close').onclick = closeSheet;
  $('sheet').onclick = (e) => { if (e.target === $('sheet')) closeSheet(); };
  $('quit-no').onclick = closeSheet;
  $('quit-yes').onclick = () => {
    window.close();
    $('quit-msg').textContent = 'Ce navigateur ne permet pas de fermer la page : fermez simplement cet onglet.';
  };

  try {
    view = new View($('game'), assets);
  } catch (err) {
    $('loadtxt').textContent = 'WebGL indisponible sur cet appareil : ' + err.message; return;
  }
  hud = new HUD(view);
  view.onEvent = onEvent;
  input.handlers.camera = () => { if (running) view.cycleCamera(); };
  input.handlers.pause = () => { if (running) setPaused(!paused); };
  input.handlers.mute = () => { settings.sound = !settings.sound; saveSettings(); syncSound(); };
  $('play').onclick = () => openBriefing(nextChapter(progress));
  $('retry').onclick = () => startGame(mode, currentChapter); $('tomenu').onclick = toMenu;
  $('br-cancel').onclick = () => $('briefing').classList.add('hidden');
  $('survival').onclick = () => startGame('mission');
  $('reset-progress').onclick = () => { progress = newProgress(); saveProgress(); renderChapters(); updateCta(); jetCards(); toast('Progression réinitialisée'); };
  $('resume').onclick = () => setPaused(false); $('pause-menu').onclick = toMenu;

  // Jeu en paysage : on met en pause si l'appareil repasse en portrait.
  const portrait = matchMedia('(orientation: portrait)');
  const onOrient = () => { if (portrait.matches && running) setPaused(true); };
  if (portrait.addEventListener) portrait.addEventListener('change', onOrient); else if (portrait.addListener) portrait.addListener(onOrient);

  applyQuality();
  await assets.load((p, name) => {
    $('loadfill').style.width = `${Math.round(p * 100)}%`;
    $('loadtxt').textContent = `Chargement des modèles… (${name})`;
  });
  jetCards();
  if (assets.ok.mig === false && assets.ok.corvid === false) $('loadtxt').textContent = 'Modèles 3D introuvables : avions simplifiés utilisés.';
  else $('loadtxt').textContent = 'Prêt.';
  $('loadwrap').classList.add('ready');
  ready = true;
  $('play').disabled = false; $('play').querySelector('.cta-1').textContent = 'LANCER LA MISSION'; updateCta();
  newDemo();
  requestAnimationFrame(frame);
}

boot();
