// Effets visuels : explosions, fumée, éclaboussures, traçantes.
import * as THREE from 'three';

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

class Pool {
  constructor(parent, n, tex, additive) {
    this.items = []; this.ptr = 0;
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive });
      const s = new THREE.Sprite(m); s.visible = false; parent.add(s);
      this.items.push({ s, alive: false, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, o: 1, drag: 0 });
    }
  }

  spawn(x, y, z, vx, vy, vz, life, s0, s1, color, opacity = 1, drag = 0) {
    const p = this.items[this.ptr]; this.ptr = (this.ptr + 1) % this.items.length;
    p.alive = true; p.life = p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.s0 = s0; p.s1 = s1; p.o = opacity; p.drag = drag;
    p.s.position.set(x, y, z); p.s.scale.set(s0, s0, 1); p.s.material.color.set(color); p.s.material.opacity = opacity; p.s.visible = true;
    p.s.material.rotation = Math.random() * 6.28;
  }

  update(dt) {
    for (const p of this.items) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.s.visible = false; continue; }
      const t = 1 - p.life / p.max;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const sc = p.s0 + (p.s1 - p.s0) * t;
      p.s.scale.set(sc, sc, 1);
      p.s.material.opacity = p.o * (1 - t) * (1 - t * 0.3);
    }
  }
}

export class Effects {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const fireTex = radialTexture([[0, 'rgba(255,255,230,1)'], [0.25, 'rgba(255,190,70,0.9)'], [0.6, 'rgba(255,90,20,0.45)'], [1, 'rgba(120,20,0,0)']]);
    const smokeTex = radialTexture([[0, 'rgba(255,255,255,0.85)'], [0.5, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    this.fire = new Pool(this.group, 220, fireTex, true);
    this.smoke = new Pool(this.group, 520, smokeTex, false);
    this.shake = 0;

    // Traçantes (deux couleurs)
    const geo = new THREE.BoxGeometry(0.35, 0.35, 16);
    this.tracerP = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff08a, fog: false }), 600);
    this.tracerE = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5a3a, fog: false }), 600);
    for (const t of [this.tracerP, this.tracerE]) { t.frustumCulled = false; t.count = 0; this.group.add(t); }
    this._d = new THREE.Object3D(); this._z = new THREE.Vector3(0, 0, 1); this._v = new THREE.Vector3();
  }

  rnd(a, b) { return a + Math.random() * (b - a); }

  boom(x, y, z, size, water = false) {
    if (water) {
      const n = Math.min(26, 8 + size * 0.3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, sp = this.rnd(4, 26) * (size / 30 + 0.5);
        this.smoke.spawn(x, 1, z, Math.cos(a) * sp, this.rnd(20, 70) * (size / 30 + 0.4), Math.sin(a) * sp, this.rnd(1.2, 2.4), size * 0.4, size * this.rnd(1.2, 2.2), 0xeaf6ff, 0.8, 0.8);
      }
      return;
    }
    const nf = Math.min(26, 6 + size * 0.4), ns = Math.min(30, 5 + size * 0.35);
    this.fire.spawn(x, y, z, 0, 0, 0, 0.18, size * 3.2, size * 4.2, 0xffffff, 0.9);
    for (let i = 0; i < nf; i++) {
      const v = size * this.rnd(0.4, 1.6);
      this.fire.spawn(x + this.rnd(-1, 1) * size * 0.3, y + this.rnd(-0.3, 1) * size * 0.3, z + this.rnd(-1, 1) * size * 0.3,
        this.rnd(-1, 1) * v, this.rnd(-0.3, 1) * v, this.rnd(-1, 1) * v, this.rnd(0.5, 1.3), size * this.rnd(0.9, 1.7), size * this.rnd(1.8, 3), 0xffffff, 1, 1.2);
    }
    for (let i = 0; i < ns; i++) {
      this.smoke.spawn(x + this.rnd(-1, 1) * size * 0.4, y + this.rnd(0, 1) * size * 0.4, z + this.rnd(-1, 1) * size * 0.4,
        this.rnd(-1, 1) * size * 0.25, this.rnd(0.2, 1) * size * 0.35 + 6, this.rnd(-1, 1) * size * 0.25, this.rnd(2.5, 5.5), size * 0.8, size * this.rnd(2.2, 4), 0x3a3a3a, 0.75, 0.5);
    }
  }

  impact(x, y, z, water) {
    if (water) this.smoke.spawn(x, 1, z, 0, this.rnd(8, 20), 0, 0.9, 3, 12, 0xeaf6ff, 0.7);
    else this.fire.spawn(x, y + 1, z, 0, 3, 0, 0.25, 4, 9, 0xffd890, 0.9), this.smoke.spawn(x, y + 2, z, 0, 5, 0, 1.4, 4, 14, 0x6a5a48, 0.6);
  }

  hit(x, y, z) { this.fire.spawn(x, y, z, this.rnd(-8, 8), this.rnd(-8, 8), this.rnd(-8, 8), 0.2, 3, 7, 0xffd070, 1); }

  trail(x, y, z, size = 3, life = 1.6, dark = false) {
    this.smoke.spawn(x + this.rnd(-0.5, 0.5), y + this.rnd(-0.5, 0.5), z + this.rnd(-0.5, 0.5), 0, 0.5, 0, life, size, size * 3.2, dark ? 0x30302f : 0xe8e8e8, dark ? 0.6 : 0.55);
  }

  burn(x, y, z, size) {
    this.fire.spawn(x + this.rnd(-1, 1) * size * 0.4, y + this.rnd(0, 1) * size * 0.3, z + this.rnd(-1, 1) * size * 0.4, 0, this.rnd(4, 14), 0, this.rnd(0.5, 1.0), size * 0.5, size * 0.15, 0xffffff, 0.9);
    this.smoke.spawn(x + this.rnd(-1, 1) * size * 0.4, y + size * 0.3, z + this.rnd(-1, 1) * size * 0.4, this.rnd(-2, 2), this.rnd(6, 16), this.rnd(-2, 2), this.rnd(3, 6), size * 0.7, size * 2.6, 0x262626, 0.7, 0.2);
  }

  updateTracers(bullets, camPos) {
    let np = 0, ne = 0; const d = this._d, v = this._v;
    for (const b of bullets) {
      const m = b.owner === 'player' ? this.tracerP : this.tracerE;
      const i = b.owner === 'player' ? np++ : ne++;
      if (i >= 600) continue;
      v.set(b.vx, b.vy, b.vz).normalize();
      d.position.set(b.x, b.y, b.z);
      d.quaternion.setFromUnitVectors(this._z, v);
      const dist = Math.hypot(b.x - camPos.x, b.y - camPos.y, b.z - camPos.z);
      const w = 1 + dist / 350;
      d.scale.set(w, w, 1 + dist / 900);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    }
    this.tracerP.count = Math.min(np, 600); this.tracerE.count = Math.min(ne, 600);
    this.tracerP.instanceMatrix.needsUpdate = true; this.tracerE.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    this.fire.update(dt); this.smoke.update(dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
  }
}
