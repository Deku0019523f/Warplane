// Commandes : clavier (positions physiques, compatible AZERTY/QWERTY), tactile et manette.
import { clamp } from '../utils/math.js';

export class Input {
  constructor() {
    this.state = { pitch: 0, roll: 0, yaw: 0, throttle: 0.65, gun: false, missile: false, bomb: false, flare: false };
    this.keys = new Set();
    this.invert = false;
    this.touch = { x: 0, y: 0, yawL: false, yawR: false, gun: false };
    this.handlers = { camera: () => {}, pause: () => {}, mute: () => {} };
    this.stickId = null; this.thrId = null;
    this.bindKeyboard(); this.bindTouch();
  }

  bindKeyboard() {
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      switch (e.code) {
        case 'KeyF': case 'Enter': this.state.missile = true; break;
        case 'KeyB': this.state.bomb = true; break;
        case 'KeyX': this.state.flare = true; break;
        case 'KeyC': this.handlers.camera(); break;
        case 'KeyP': case 'Escape': this.handlers.pause(); break;
        case 'KeyM': this.handlers.mute(); break;
        default: break;
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  bindTouch() {
    const $ = (id) => document.getElementById(id);
    const stick = $('stick'), knob = $('knob'), thr = $('throttle');
    const R = () => stick.clientWidth / 2;
    const moveStick = (e) => {
      const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const m = R() * 0.8, l = Math.hypot(dx, dy);
      if (l > m) { dx = (dx / l) * m; dy = (dy / l) * m; }
      this.touch.x = dx / m; this.touch.y = dy / m;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); this.stickId = e.pointerId; moveStick(e); document.body.classList.add('touch'); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) moveStick(e); });
    const endStick = (e) => { if (e.pointerId !== this.stickId) return; this.stickId = null; this.touch.x = this.touch.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);

    const setThr = (e) => {
      const r = thr.getBoundingClientRect();
      this.state.throttle = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
    };
    thr.addEventListener('pointerdown', (e) => { thr.setPointerCapture(e.pointerId); this.thrId = e.pointerId; setThr(e); });
    thr.addEventListener('pointermove', (e) => { if (e.pointerId === this.thrId) setThr(e); });
    const endThr = (e) => { if (e.pointerId === this.thrId) this.thrId = null; };
    thr.addEventListener('pointerup', endThr); thr.addEventListener('pointercancel', endThr);

    const hold = (id, on, off) => {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('down'); on(); });
      const up = () => { el.classList.remove('down'); off(); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    };
    const tap = (id, fn) => hold(id, fn, () => {});
    hold('yaw-l', () => { this.touch.yawL = true; }, () => { this.touch.yawL = false; });
    hold('yaw-r', () => { this.touch.yawR = true; }, () => { this.touch.yawR = false; });
    hold('b-gun', () => { this.touch.gun = true; }, () => { this.touch.gun = false; });
    tap('b-missile', () => { this.state.missile = true; });
    tap('b-bomb', () => { this.state.bomb = true; });
    tap('b-flare', () => { this.state.flare = true; });
    tap('b-cam', () => this.handlers.camera());
    tap('b-pause', () => this.handlers.pause());
    addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  }

  update(dt) {
    const k = this.keys, s = this.state, inv = this.invert ? -1 : 1;
    let pitch = 0, roll = 0, yaw = 0;
    if (k.has('KeyS') || k.has('ArrowDown')) pitch += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) pitch -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) roll += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) roll -= 1;
    if (k.has('KeyE')) yaw += 1;
    if (k.has('KeyQ')) yaw -= 1;
    pitch *= inv;
    // Tactile : joystick (haut = piquer par défaut)
    pitch += this.touch.y * inv; roll += this.touch.x;
    if (this.touch.yawR) yaw += 1; if (this.touch.yawL) yaw -= 1;
    // Manette
    const gp = (navigator.getGamepads && [...navigator.getGamepads()].find((g) => g)) || null;
    let gun = k.has('Space') || this.touch.gun;
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.12 ? 0 : v);
      roll += dz(gp.axes[0] || 0); pitch += dz(gp.axes[1] || 0) * inv; yaw += dz(gp.axes[2] || 0);
      if (gp.buttons[7] && gp.buttons[7].pressed) gun = true;
      if (gp.buttons[12] && gp.buttons[12].pressed) s.throttle = clamp(s.throttle + dt * 0.5, 0, 1);
      if (gp.buttons[13] && gp.buttons[13].pressed) s.throttle = clamp(s.throttle - dt * 0.5, 0, 1);
      this.padEdge(gp, 0, () => { s.missile = true; }); this.padEdge(gp, 1, () => { s.bomb = true; });
      this.padEdge(gp, 2, () => { s.flare = true; }); this.padEdge(gp, 3, () => this.handlers.camera());
    }
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('PageUp')) s.throttle = clamp(s.throttle + dt * 0.55, 0, 1);
    if (k.has('ControlLeft') || k.has('ControlRight') || k.has('PageDown')) s.throttle = clamp(s.throttle - dt * 0.55, 0, 1);
    s.pitch = clamp(pitch, -1, 1); s.roll = clamp(roll, -1, 1); s.yaw = clamp(yaw, -1, 1); s.gun = gun;
    return s;
  }

  padEdge(gp, i, fn) {
    this._pad = this._pad || {};
    const p = gp.buttons[i] && gp.buttons[i].pressed;
    if (p && !this._pad[i]) fn();
    this._pad[i] = p;
  }
}
