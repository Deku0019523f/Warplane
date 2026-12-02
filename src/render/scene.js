// Environnement : ciel, océan, îles, nuages, éclairage, thèmes météo.
import * as THREE from 'three';
import { rawHeight } from '../sim/terrain.js';
import { mulberry32 } from '../utils/math.js';

export const THEME_DEFS = {
  day: {
    top: 0x2d7bd0, horizon: 0xbfe0f5, bottom: 0x8fc2e0, fog: 0xb6d8ee, fogNear: 3000, fogFar: 24000,
    sunEl: 52, sunAz: 215, sunColor: 0xfff1d8, sunInt: 2.8, hemiSky: 0xa8cdff, hemiGround: 0x3f6073, hemiInt: 1.0,
    ocean: 0x0d5577, cloud: 0xffffff, cloudN: 30, cloudY: [1700, 3400], exposure: 0.95,
    sand: 0xdcc994, grass: [0x4a8538, 0x6c9b46], rock: 0x7f796e, label: 'Jour',
  },
  sunset: {
    top: 0x2a3a7a, horizon: 0xff9650, bottom: 0xcf6c48, fog: 0xe39a6c, fogNear: 2500, fogFar: 22000,
    sunEl: 7, sunAz: 205, sunColor: 0xffa860, sunInt: 2.6, hemiSky: 0xffb48c, hemiGround: 0x3a3050, hemiInt: 0.75,
    ocean: 0x2a4a6a, cloud: 0xffc89c, cloudN: 34, cloudY: [1500, 3000], exposure: 0.95,
    sand: 0xd8b080, grass: [0x4a6a34, 0x6a7a3a], rock: 0x6e6258, label: 'Crépuscule',
  },
  storm: {
    top: 0x2f343b, horizon: 0x7e878e, bottom: 0x5d666c, fog: 0x6c757c, fogNear: 1200, fogFar: 13000,
    sunEl: 35, sunAz: 215, sunColor: 0xd8e0e8, sunInt: 0.9, hemiSky: 0x8a96a0, hemiGround: 0x2a3238, hemiInt: 0.9,
    ocean: 0x1a2c36, cloud: 0x6a7076, cloudN: 70, cloudY: [900, 2200], exposure: 0.9,
    sand: 0xa8a080, grass: [0x3a5a30, 0x4a6038], rock: 0x5e5f60, label: 'Orage',
  },
  desert: {
    top: 0x3a7cc4, horizon: 0xf2d9aa, bottom: 0xd9bd8a, fog: 0xe4c999, fogNear: 2500, fogFar: 22000,
    sunEl: 28, sunAz: 120, sunColor: 0xffe2b0, sunInt: 2.9, hemiSky: 0xffe0b0, hemiGround: 0x7a5a3a, hemiInt: 0.95,
    ocean: 0x0a6f7c, cloud: 0xfff0d8, cloudN: 14, cloudY: [1800, 3200], exposure: 0.95,
    sand: 0xeac27c, grass: [0xcaa45e, 0xb88f4c], rock: 0xa06c48, label: 'Désert',
  },
};

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 7; i++) {
    const x = 40 + Math.random() * 48, y = 40 + Math.random() * 48, r = 26 + Math.random() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function waterNormalTexture() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  const waves = [];
  const rnd = mulberry32(7);
  for (let i = 0; i < 14; i++) waves.push({ k: 1 + Math.floor(rnd() * 7) * (rnd() < 0.5 ? 1 : -1) || 1, l: 1 + Math.floor(rnd() * 7) * (rnd() < 0.5 ? 1 : -1) || 1, a: 0.5 + rnd(), ph: rnd() * 6.28 });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let dx = 0, dy = 0;
    for (const w of waves) {
      const ph = 6.2832 * (w.k * u + w.l * v) + w.ph, cs = Math.cos(ph) * w.a * 0.05;
      dx += cs * w.k; dy += cs * w.l;
    }
    const nx = -dx, ny = -dy, nz = 1, l = Math.hypot(nx, ny, nz);
    const i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(600, 600); t.anisotropy = 8;
  return t;
}

export class Environment {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene; this.theme = null; this.flash = 0; this.nextFlash = 6;
    this.pmrem = new THREE.PMREMGenerator(renderer);

    // Ciel
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.45)) : mix(horizon, bottom, pow(clamp(-h * 4.0, 0.0, 1.0), 0.6));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * (pow(s, 1200.0) * 7.0 + pow(s, 30.0) * 0.35 + pow(s, 4.0) * 0.14);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(45000, 24, 16), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.skyMat));

    // Lumières
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1);
    scene.add(this.sun, this.sun.target, this.hemi);

    // Océan
    this.waterNormal = waterNormalTexture();
    this.oceanMat = new THREE.MeshStandardMaterial({ color: 0x0d5577, roughness: 0.22, metalness: 0.1, normalMap: this.waterNormal, normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 1.1 });
    this.ocean = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), this.oceanMat);
    this.ocean.rotation.x = -Math.PI / 2; this.ocean.frustumCulled = false;
    scene.add(this.ocean);

    this.terrain = new THREE.Group(); scene.add(this.terrain);
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    this.puff = puffTexture();
  }

  setTheme(name) {
    const t = THEME_DEFS[name] || THEME_DEFS.day; this.theme = t; this.themeName = name;
    const u = this.skyMat.uniforms;
    u.top.value.set(t.top); u.horizon.value.set(t.horizon); u.bottom.value.set(t.bottom); u.sunColor.value.set(t.sunColor);
    const el = (t.sunEl * Math.PI) / 180, az = (t.sunAz * Math.PI) / 180;
    this.sunDir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
    u.sunDir.value.copy(this.sunDir);
    this.sun.color.set(t.sunColor); this.sun.intensity = t.sunInt;
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiInt;
    this.scene.fog = new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.oceanMat.color.set(t.ocean);
    this.renderer.toneMappingExposure = t.exposure;
    // Environnement PBR (reflets du ciel)
    if (this.envTex) this.envTex.dispose();
    this.envTex = this.pmrem.fromScene(this.envScene, 0.02).texture;
    this.scene.environment = this.envTex; this.scene.environmentIntensity = name === 'storm' ? 0.6 : 0.9;
    this.oceanMat.envMapIntensity = 1.0;
    this.buildClouds(t);
  }

  buildClouds(t) {
    for (const c of [...this.clouds.children]) { this.clouds.remove(c); c.material.dispose(); }
    const rnd = mulberry32(11);
    for (let i = 0; i < t.cloudN; i++) {
      const a = rnd() * 6.283, d = 1500 + rnd() * 20000, cy = t.cloudY[0] + rnd() * (t.cloudY[1] - t.cloudY[0]);
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, n = 5 + Math.floor(rnd() * 5);
      for (let j = 0; j < n; j++) {
        const m = new THREE.SpriteMaterial({ map: this.puff, color: t.cloud, transparent: true, opacity: t.cloud === 0x6a7076 ? 0.95 : 0.85, depthWrite: false, fog: true });
        const sp = new THREE.Sprite(m);
        const s = 700 + rnd() * 1300;
        sp.scale.set(s * 1.4, s * 0.8, 1);
        sp.position.set(cx + (rnd() - 0.5) * 1400, cy + (rnd() - 0.5) * 160, cz + (rnd() - 0.5) * 1400);
        this.clouds.add(sp);
      }
    }
  }

  buildTerrain(islands) {
    for (const c of [...this.terrain.children]) { this.terrain.remove(c); c.geometry.dispose(); if (c.material.dispose) c.material.dispose(); }
    const t = this.theme;
    const sand = new THREE.Color(t.sand), g1 = new THREE.Color(t.grass[0]), g2 = new THREE.Color(t.grass[1]), rock = new THREE.Color(t.rock), tmp = new THREE.Color();
    for (const il of islands) {
      const size = il.r * 2.7, seg = 150;
      const geo = new THREE.PlaneGeometry(size, size, seg, seg);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + il.x, z = pos.getZ(i) + il.z;
        const h = rawHeight(islands, x, z);
        pos.setXYZ(i, x, h, z);
        const n = 0.5 + 0.5 * Math.sin(x * 0.011 + z * 0.007) * Math.sin(z * 0.013 - x * 0.005);
        if (h < 1) tmp.copy(sand).multiplyScalar(0.7);
        else if (h < 10) tmp.copy(sand);
        else if (h < 90) tmp.copy(g1).lerp(g2, n);
        else if (h < 170) tmp.copy(g2).lerp(rock, (h - 90) / 80);
        else tmp.copy(rock);
        tmp.multiplyScalar(0.9 + 0.2 * n);
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      this.terrain.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })));
      // Végétation
      const rnd = mulberry32(Math.floor(il.seed * 1000));
      const trees = [];
      for (let i = 0; i < 700 && trees.length < 160; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * il.r * 1.1;
        const x = il.x + Math.cos(a) * d, z = il.z + Math.sin(a) * d, h = rawHeight(islands, x, z);
        if (h > 14 && h < 130) trees.push([x, h, z, 0.7 + rnd() * 1.1]);
      }
      if (trees.length) {
        const cone = new THREE.ConeGeometry(5, 16, 6); cone.translate(0, 8, 0);
        const im = new THREE.InstancedMesh(cone, new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length);
        const m4 = new THREE.Matrix4(), cc = new THREE.Color();
        trees.forEach((tr, i) => {
          m4.makeScale(tr[3], tr[3], tr[3]).setPosition(tr[0], tr[1] - 1, tr[2]); im.setMatrixAt(i, m4);
          cc.set(t.grass[0]).multiplyScalar(0.55 + (i % 5) * 0.06); im.setColorAt(i, cc);
        });
        im.frustumCulled = false; this.terrain.add(im);
      }
    }
  }

  update(cam, dt, time) {
    this.sky.position.copy(cam.position);
    this.ocean.position.set(Math.round(cam.position.x / 100) * 100, 0, Math.round(cam.position.z / 100) * 100);
    this.waterNormal.offset.x = (time * 0.0024) % 1; this.waterNormal.offset.y = (time * 0.0016) % 1;
    this.sun.position.copy(cam.position).addScaledVector(this.sunDir, 2000);
    this.sun.target.position.copy(cam.position);
    this.sun.target.updateMatrixWorld();
    if (this.themeName === 'storm') {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) { this.flash = 0.25; this.nextFlash = 4 + Math.random() * 9; }
      if (this.flash > 0) {
        this.flash -= dt;
        const k = Math.max(0, this.flash) / 0.25;
        this.hemi.intensity = this.theme.hemiInt + 2.4 * k * (Math.random() > 0.3 ? 1 : 0.3);
      } else this.hemi.intensity = this.theme.hemiInt;
    }
  }
}
