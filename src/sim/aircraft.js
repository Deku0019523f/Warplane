// Modèle de vol arcade (indépendant du rendu).
// Convention : tangage > 0 = cabrer, roulis > 0 = rouler à droite, lacet > 0 = vers la droite.
import { vec, quat, qmul, qaxis, qnorm, qrot, clamp, lerp } from '../utils/math.js';

export const JETS = {
  mig23: {
    id: 'mig23', name: 'MiG-23', desc: 'Chasseur à géométrie variable, robuste et rapide.',
    idleSpeed: 110, maxSpeed: 400, accel: 60, decel: 50, cornerSpeed: 210, stallSpeed: 72,
    pitchRate: 1.15, rollRate: 2.5, yawRate: 0.4, climbDrag: 110, hp: 100, length: 16.8, eye: [0, 1.05, 2.4],
    missiles: 14, bombs: 6, flares: 8,
  },
  corvid: {
    id: 'corvid', name: 'FSW-1 Corvid', desc: 'Aile en flèche inversée : très agile, plus fragile.',
    idleSpeed: 100, maxSpeed: 430, accel: 75, decel: 55, cornerSpeed: 190, stallSpeed: 62,
    pitchRate: 1.4, rollRate: 3.2, yawRate: 0.5, climbDrag: 95, hp: 85, length: 22.7, eye: [0, 1.15, 5.2],
    missiles: 12, bombs: 4, flares: 10,
  },
};

export const ENEMY_JET = {
  idleSpeed: 130, maxSpeed: 330, accel: 55, decel: 45, cornerSpeed: 200, stallSpeed: 70,
  pitchRate: 0.95, rollRate: 2.0, yawRate: 0.3, climbDrag: 100, hp: 100,
};

// Chasseurs aliens : plus rapides et plus agiles que les avions humains, mais moins blindés.
export const ALIEN_JET = {
  idleSpeed: 150, maxSpeed: 370, accel: 75, decel: 55, cornerSpeed: 210, stallSpeed: 60,
  pitchRate: 1.15, rollRate: 2.5, yawRate: 0.4, climbDrag: 80, hp: 70,
};

export class Aircraft {
  constructor(params) {
    this.params = params;
    this.pos = vec();
    this.quat = quat();
    this.speed = params.idleSpeed * 1.8;
    this.throttle = 0.6;
    this.in = { pitch: 0, roll: 0, yaw: 0 };
    this.rates = { pitch: 0, roll: 0, yaw: 0 };
    this.vel = vec();
    this.stalled = false;
    this.afterburner = false;
  }

  get forward() { return qrot(this.quat, vec(0, 0, 1)); }
  get up() { return qrot(this.quat, vec(0, 1, 0)); }
  get left() { return qrot(this.quat, vec(1, 0, 0)); }

  step(dt) {
    const p = this.params;
    const f0 = qrot(this.quat, vec(0, 0, 1));
    const target = lerp(p.idleSpeed, p.maxSpeed, this.throttle) - f0.y * p.climbDrag;
    this.speed += clamp(target - this.speed, -p.decel * dt, p.accel * dt);
    if (this.speed < 0) this.speed = 0;

    const auth = clamp(this.speed / p.cornerSpeed, 0.3, 1.0);
    const k = 1 - Math.exp(-dt * 5);
    const stallF = clamp((p.stallSpeed - this.speed) / 30, 0, 1);
    this.stalled = stallF > 0.05;
    const wantPitch = this.in.pitch * p.pitchRate * auth - stallF * 1.5;
    this.rates.pitch += (wantPitch - this.rates.pitch) * k;
    this.rates.roll += (this.in.roll * p.rollRate * auth - this.rates.roll) * k;
    this.rates.yaw += (this.in.yaw * p.yawRate * auth - this.rates.yaw) * k;

    const dq = qmul(qmul(qaxis(1, 0, 0, -this.rates.pitch * dt), qaxis(0, 0, 1, this.rates.roll * dt)), qaxis(0, 1, 0, -this.rates.yaw * dt));
    this.quat = qnorm(qmul(this.quat, dq));

    const f = qrot(this.quat, vec(0, 0, 1));
    this.vel = vec(f.x * this.speed, f.y * this.speed - stallF * 55, f.z * this.speed);
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;
    this.afterburner = this.throttle > 0.9;
  }
}
