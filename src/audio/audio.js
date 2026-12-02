// Sons procéduraux (WebAudio) : aucun fichier audio nécessaire.
export class Sound {
  constructor() { this.ctx = null; this.enabled = true; this.engine = null; this.alarmT = 0; this.lockT = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.8 : 0; this.master.connect(this.ctx.destination);
    // bruit blanc
    const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // moteur : bruit filtré + oscillateur grave
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = this.ctx.createGain(); g.gain.value = 0.0;
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
    const osc = this.ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 60;
    const og = this.ctx.createGain(); og.gain.value = 0.0; const olp = this.ctx.createBiquadFilter(); olp.type = 'lowpass'; olp.frequency.value = 220;
    osc.connect(olp); olp.connect(og); og.connect(this.master); osc.start();
    this.engine = { lp, g, osc, og };
  }

  setEnabled(v) { this.enabled = v; if (this.master) this.master.gain.value = v ? 0.8 : 0; }

  setEngine(throttle, speed, alive) {
    if (!this.engine) return;
    const t = this.ctx.currentTime, e = this.engine;
    const on = alive ? 1 : 0;
    e.lp.frequency.setTargetAtTime(350 + throttle * 1700 + speed * 1.5, t, 0.1);
    e.g.gain.setTargetAtTime((0.1 + throttle * 0.25) * on, t, 0.1);
    e.osc.frequency.setTargetAtTime(48 + throttle * 55, t, 0.15);
    e.og.gain.setTargetAtTime((0.05 + throttle * 0.07) * on, t, 0.1);
  }

  burst(dur, freq, q, gain, type = 'bandpass', slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loopStart = Math.random(); s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.05);
  }

  tone(freq, dur, gain = 0.15, type = 'square') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  vol(dist) { return Math.max(0.04, 1 - dist / 5000); }

  play(name, a = {}) {
    if (!this.ctx || !this.enabled) return;
    const v = a.dist != null ? this.vol(a.dist) : 1;
    switch (name) {
      case 'gun': this.burst(0.07, 1800, 0.8, 0.22 * v, 'bandpass', 700); break;
      case 'enemygun': this.burst(0.06, 1400, 0.8, 0.1 * v, 'bandpass', 600); break;
      case 'missile': this.burst(0.9, 900, 0.7, 0.3 * v, 'bandpass', 3200); break;
      case 'bomb': this.burst(0.5, 600, 0.6, 0.2, 'bandpass', 200); break;
      case 'flare': this.burst(0.5, 2500, 0.9, 0.15, 'highpass'); break;
      case 'boom': this.burst(1.2 + Math.min(1.5, (a.size || 20) / 50), 500, 0.5, 0.7 * v, 'lowpass', 70); this.burst(0.5, 2200, 0.6, 0.25 * v, 'bandpass', 300); break;
      case 'hit': this.burst(0.08, 3000, 1, 0.12 * v, 'bandpass'); break;
      case 'hurt': this.burst(0.25, 400, 0.6, 0.35, 'lowpass', 120); break;
      case 'kill': this.tone(880, 0.12, 0.12, 'triangle'); setTimeout(() => this.tone(1320, 0.18, 0.12, 'triangle'), 110); break;
      case 'clear': [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 0.14, 'triangle'), i * 140)); break;
      default: break;
    }
  }

  // Alarmes continues (appelées à chaque image)
  alarms(dt, w, lock) {
    if (!this.ctx || !this.enabled) return;
    this.alarmT -= dt; this.lockT -= dt;
    if (this.alarmT <= 0 && (w.missile || w.terrain || w.stall || w.oob)) {
      this.alarmT = w.missile ? 0.22 : 0.45;
      this.tone(w.missile ? 1500 : 800, 0.14, 0.13, 'square');
    }
    if (this.lockT <= 0 && lock && lock.target) {
      this.lockT = lock.locked ? 0.12 : 0.4;
      this.tone(lock.locked ? 2200 : 1200, 0.07, 0.08, 'sine');
    }
  }
}
