// HUD DOM + radar canvas, d'après les captures (radar, temps/points, munitions, DMG, vitesse/altitude, verrouillage).
import { MISSION_TIME, THEMES } from '../sim/world.js';
import { THEME_DEFS } from '../render/scene.js';

const $ = (id) => document.getElementById(id);
const pad = (n, l) => String(Math.max(0, Math.floor(n))).padStart(l, '0');

export class HUD {
  constructor(view) {
    this.view = view;
    this.el = {
      hud: $('hud'), targets: $('targets'), time: $('time'), points: $('points'), level: $('levelinfo'),
      missiles: $('n-missiles'), gun: $('n-gun'), bombs: $('n-bombs'), flares: $('n-flares'),
      dmgVal: $('dmg-val'), dmgBar: $('dmg-bar'), jet: $('jeticon'), speed: $('speed'), alt: $('alt'),
      lock: $('lockbox'), lockLabel: $('lock-label'), msg: $('msg'), warn: $('warn'), floaters: $('floaters'),
      vignette: $('vignette'), bMissile: $('b-missile'), cMissile: $('c-missile'), cBomb: $('c-bomb'), cFlare: $('c-flare'), obj: $('objline'), radio: $('radio'), radioWho: $('radio-who'), radioTxt: $('radio-text'), cockpit: $('cockpit'), thrFill: $('thr-fill'), thrVal: $('thr-val'),
    };
    this.radar = $('radar'); this.rctx = this.radar.getContext('2d');
    this.msgT = 0; this.vigT = 0; this.sweep = 0;
  }

  show(v) { this.el.hud.classList.toggle('hidden', !v); }

  message(text, ms = 2600) {
    const m = this.el.msg; m.textContent = text; m.classList.add('show');
    clearTimeout(this.msgT); this.msgT = setTimeout(() => m.classList.remove('show'), ms);
  }

  radio(who, text) {
    const r = this.el.radio; this.el.radioWho.textContent = who; this.el.radioTxt.textContent = text;
    r.classList.add('show'); clearTimeout(this.radioT); this.radioT = setTimeout(() => r.classList.remove('show'), 6500);
  }

  floater(text) {
    const f = document.createElement('div'); f.className = 'floater'; f.textContent = text;
    f.style.marginLeft = `${(Math.random() - 0.5) * 120}px`;
    this.el.floaters.appendChild(f); setTimeout(() => f.remove(), 1700);
  }

  event(ev) {
    switch (ev.t) {
      case 'level':
        if (ev.chapter) { this.message(`CHAPITRE ${ev.chapter.id}\n${ev.chapter.title.toUpperCase()}`, 3800); this.el.msg.style.whiteSpace = 'pre'; }
        else this.message(`NIVEAU ${ev.level} — ${(THEME_DEFS[ev.theme] || {}).label || ''}`, 3200);
        this.el.radio.classList.remove('show');
        break;
      case 'radio': this.radio(ev.who, ev.text); break;
      case 'pickup': this.message(`NOYAU AETHER ${ev.n} / ${ev.of}`, 1800); break;
      case 'scan': this.message('SCAN TERMINÉ', 1800); break;
      case 'wave': if (ev.index > 1) this.message('NOUVELLE VAGUE ENNEMIE', 2200); break;
      case 'kill': this.floater(`+${ev.points}`); break;
      case 'clear': if (ev.chapter) { this.message('MISSION ACCOMPLIE', 4000); break; } this.message(ev.bonus ? `CIBLES DÉTRUITES\nBONUS TEMPS +${ev.bonus}` : 'CIBLES DÉTRUITES', 5000); this.el.msg.style.whiteSpace = 'pre'; break;
      case 'hurt': this.vigT = Math.min(1, 0.35 + ev.amount / 40); this.el.vignette.style.opacity = this.vigT; setTimeout(() => { this.el.vignette.style.opacity = 0; }, 220); break;
      default: break;
    }
  }

  update(world, input, dt) {
    const pl = world.player, ac = pl.ac, e = this.el;
    const left = world.targetsLeft;
    e.targets.textContent = left;
    const t = world.timeLeft;
    e.time.textContent = world.mode === 'free' ? 'LIBRE' : `${pad(t / 60, 2)}:${pad(t % 60, 2)}:${pad((t % 1) * 100, 2)}`;
    e.points.textContent = pad(world.score, 6);
    e.level.textContent = world.chapter ? `CH.${world.chapter.id} — ${world.chapter.title.toUpperCase()}` : world.mode === 'free' ? `VOL LIBRE — NIVEAU ${world.level}` : `NIVEAU ${world.level}`;
    e.obj.textContent = world.obj ? `${world.obj.label}${world.obj.extra ? ' : ' + world.obj.extra : ''}` : '';
    e.missiles.textContent = pl.missiles; e.gun.textContent = pl.gunAmmo; e.bombs.textContent = pl.bombs; e.flares.textContent = pl.flares;
    for (const [el, n] of [[e.cMissile, pl.missiles], [e.cBomb, pl.bombs], [e.cFlare, pl.flares]]) {
      if (el.textContent !== String(n)) { el.textContent = n; el.classList.toggle('empty', n === 0); }
    }
    e.bMissile.classList.toggle('lockd', pl.lock.locked && pl.alive);
    const dmg = Math.round(100 - (pl.hp / pl.maxHp) * 100);
    e.dmgVal.textContent = `${dmg}%`; e.dmgBar.style.width = `${dmg}%`;
    const col = dmg > 75 ? '#ff5a4a' : dmg > 45 ? '#ffc24a' : '#8dff9a';
    e.dmgBar.style.background = col; e.jet.style.fill = col;
    e.speed.textContent = Math.round(ac.speed * 3.6); e.alt.textContent = Math.round(pl.pos.y);
    e.thrFill.style.height = `${Math.round(ac.throttle * 100)}%`; e.thrVal.textContent = `${Math.round(ac.throttle * 100)}%`;
    e.cockpit.classList.toggle('hidden', this.view.camMode !== 1);

    // Verrouillage
    const lk = pl.lock;
    if (lk.target && pl.alive) {
      const p = this.view.project(lk.target.pos.x, lk.target.pos.y, lk.target.pos.z);
      if (p) {
        e.lock.classList.remove('hidden'); e.lock.style.left = `${p.x}px`; e.lock.style.top = `${p.y}px`;
        const d = Math.hypot(lk.target.pos.x - pl.pos.x, lk.target.pos.y - pl.pos.y, lk.target.pos.z - pl.pos.z);
        e.lockLabel.textContent = `${lk.locked ? 'VERROUILLÉ' : 'ACQUISITION'}  ${(d / 1000).toFixed(1)} km`;
        e.lock.classList.toggle('locked', lk.locked);
      } else e.lock.classList.add('hidden');
    } else e.lock.classList.add('hidden');

    // Alertes
    const w = world.warn; let txt = '';
    if (w.missile) txt = `MISSILE ! LEURRES (X)`;
    else if (w.terrain) txt = 'ALTITUDE ! REDRESSEZ';
    else if (w.oob) txt = `QUITTEZ LA ZONE — ${Math.max(0, 12 - world.oob).toFixed(0)}s`;
    else if (w.stall) txt = 'DÉCROCHAGE';
    else if (world.state === 'play' && world.timeLeft < 60) txt = 'TEMPS CRITIQUE';
    e.warn.textContent = pl.alive ? txt : '';

    this.drawRadar(world, dt);
  }

  drawRadar(world, dt) {
    const c = this.rctx, W = 260, R = 8000, S = 120 / R;
    const pl = world.player, f = pl.ac.forward;
    const hl = Math.hypot(f.x, f.z) || 1, fx = f.x / hl, fz = f.z / hl, rx = -fz, rz = fx;
    c.clearRect(0, 0, W, W);
    c.save(); c.translate(130, 130);
    c.strokeStyle = 'rgba(120,255,140,.55)'; c.lineWidth = 2;
    for (const r of [40, 80, 120]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(-120, 0); c.lineTo(120, 0); c.moveTo(0, -120); c.lineTo(0, 120); c.stroke();
    this.sweep = (this.sweep + dt * 2.2) % 6.283;
    const g = c.createConicGradient ? c.createConicGradient(this.sweep, 0, 0) : null;
    if (g) { g.addColorStop(0, 'rgba(120,255,140,.0)'); g.addColorStop(0.93, 'rgba(120,255,140,.0)'); g.addColorStop(1, 'rgba(120,255,140,.35)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 120, 0, 7); c.fill(); }
    const pt = (x, z) => { const dx = x - pl.pos.x, dz = z - pl.pos.z; return [(dx * rx + dz * rz) * S, -(dx * fx + dz * fz) * S]; };
    const inR = (p) => Math.hypot(p[0], p[1]) < 118;
    for (const e of world.entities) {
      if (!e.alive || (e.kind === 'cannon' && !e.isTarget)) continue;
      const p = pt(e.pos.x, e.pos.z); if (!inR(p)) continue;
      const isLock = pl.lock.target === e;
      c.fillStyle = e.kind === 'cache' ? '#6ef2ff' : e.kind === 'mothership' || e.kind === 'derelict' ? '#b79cff' : e.ally ? '#ffffff' : e.kind === 'jet' ? (e.faction === 'alien' ? '#d77bff' : '#ff5a4a') : e.kind === 'sam' ? '#ffc24a' : '#ffa040';
      if (e.kind === 'cache') { c.beginPath(); c.moveTo(p[0], p[1] - 6); c.lineTo(p[0] + 5, p[1]); c.lineTo(p[0], p[1] + 6); c.lineTo(p[0] - 5, p[1]); c.fill(); continue; }
      if (e.kind === 'mothership' || e.kind === 'derelict') { c.strokeStyle = c.fillStyle; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.stroke(); continue; }
      if (e.kind === 'jet') { c.beginPath(); c.moveTo(p[0], p[1] - 7); c.lineTo(p[0] + 6, p[1] + 6); c.lineTo(p[0] - 6, p[1] + 6); c.fill(); }
      else if (e.kind === 'sam') { c.beginPath(); c.moveTo(p[0], p[1] - 6); c.lineTo(p[0] + 6, p[1]); c.lineTo(p[0], p[1] + 6); c.lineTo(p[0] - 6, p[1]); c.fill(); }
      else c.fillRect(p[0] - 5, p[1] - 5, 10, 10);
      if (isLock) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 11, 0, 7); c.stroke(); }
    }
    c.fillStyle = '#ff2a2a';
    for (const m of world.missiles) if (m.owner !== 'player') { const p = pt(m.pos.x, m.pos.z); if (inR(p)) c.fillRect(p[0] - 3, p[1] - 3, 6, 6); }
    // Joueur
    c.fillStyle = '#8dff9a'; c.beginPath(); c.moveTo(0, -9); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill();
    c.restore();
  }
}
