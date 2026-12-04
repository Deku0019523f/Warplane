// Environnement : ciel, océan, îles, nuages, éclairage, thèmes météo.
import * as THREE from 'three';
import { rawHeight } from '../sim/terrain.js';
import { mulberry32 } from '../utils/math.js';

export const THEME_DEFS = {
  day: {
    top: 0x3f7fc8, horizon: 0xe3d8c8, bottom: 0x9fb8c8, fog: 0xc9d6df, fogNear: 3000, fogFar: 24000,
    skyTex: '06_psx_morning_fog', sunEl: 4, sunAz: 0, lightEl: 52, lightAz: 215, sunColor: 0xfff1d8, sunInt: 2.8, hemiSky: 0xa8cdff, hemiGround: 0x3f6073, hemiInt: 1.0,
    ocean: 0x0d5577, cloud: 0xffffff, cloudN: 30, cloudY: [1700, 3400], exposure: 0.95,
    sand: 0xdcc994, grass: [0x4a8538, 0x6c9b46], rock: 0x7f796e, label: 'Jour',
  },
  sunset: {
    top: 0x2f56b0, horizon: 0xe8b070, bottom: 0xa8784c, fog: 0xe3a672, fogNear: 2500, fogFar: 22000,
    skyTex: '02_psx_golden_hour', sunEl: 4, sunAz: 0, lightEl: 9, lightAz: 205, sunColor: 0xffa860, sunInt: 2.6, hemiSky: 0xffb48c, hemiGround: 0x3a3050, hemiInt: 0.75,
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
    top: 0x2d6fd0, horizon: 0xf0d2a0, bottom: 0xc9a878, fog: 0xe4c999, fogNear: 2500, fogFar: 22000,
    skyTex: 'sky_epic_sunset', sunEl: 4, sunAz: 0, lightEl: 28, lightAz: 120, sunColor: 0xffe2b0, sunInt: 2.9, hemiSky: 0xffe0b0, hemiGround: 0x7a5a3a, hemiInt: 0.95,
    ocean: 0x0a6f7c, cloud: 0xfff0d8, cloudN: 14, cloudY: [1800, 3200], exposure: 0.95,
    sand: 0xeac27c, grass: [0xcaa45e, 0xb88f4c], rock: 0xa06c48, label: 'Désert',
  },
  night: {
    top: 0x04070f, horizon: 0x1c2a40, bottom: 0x05080f, fog: 0x141e30, fogNear: 2000, fogFar: 20000,
    skyTex: 'sky_moonburst_night', sunEl: 12, sunAz: 0, lightEl: 25, lightAz: 200, sunColor: 0x9db8e8, sunInt: 0.9, hemiSky: 0x3a4a70, hemiGround: 0x0a0e18, hemiInt: 0.7,
    ocean: 0x0a2030, cloud: 0x2a3550, cloudN: 22, cloudY: [1700, 3000], exposure: 1.1,
    sand: 0x6a6a60, grass: [0x1f3a2a, 0x2c4430], rock: 0x4a4a50, label: 'Nuit',
  },
  // Phase 2 : espace (pas d'océan, de relief ni de nuages ; étoiles + planète dessinées dans le shader du ciel)
  orbit: {
    space: true, top: 0x000004, horizon: 0x000008, bottom: 0x000004, fog: 0x000000, fogNear: 50000, fogFar: 60000,
    sunEl: 35, sunAz: 40, sunColor: 0xfff4e0, sunInt: 3.2, hemiSky: 0x6a88c8, hemiGround: 0x101018, hemiInt: 0.55,
    planet: { el: -28, az: 200, size: 0.30, col: 0x2d62b8, atmo: 0x6fb4ff }, stars: 1, neb: 0x14204a, nebAmt: 0.5,
    exposure: 1.0, label: 'Orbite',
  },
  hostile: {
    space: true, top: 0x000004, horizon: 0x080008, bottom: 0x000004, fog: 0x000000, fogNear: 50000, fogFar: 60000,
    sunEl: 20, sunAz: 300, sunColor: 0xffd0a0, sunInt: 3.0, hemiSky: 0xa06a5a, hemiGround: 0x101018, hemiInt: 0.5,
    planet: { el: -18, az: 120, size: 0.22, col: 0xa8472e, atmo: 0xff8a50 }, stars: 1, neb: 0x4a1020, nebAmt: 0.8,
    exposure: 1.0, label: 'Zone hostile',
  },
  nebula: {
    space: true, top: 0x000004, horizon: 0x050008, bottom: 0x000004, fog: 0x000000, fogNear: 50000, fogFar: 60000,
    sunEl: 50, sunAz: 150, sunColor: 0xd8c8ff, sunInt: 2.8, hemiSky: 0x7a58b8, hemiGround: 0x0c0818, hemiInt: 0.6,
    planet: { el: 10, az: 330, size: 0.14, col: 0x5a3a8a, atmo: 0xc890ff }, stars: 1, neb: 0x40206a, nebAmt: 1.2,
    exposure: 1.0, label: 'Nébuleuse',
  },
  homeworld: {
    space: true, top: 0x000004, horizon: 0x080404, bottom: 0x000004, fog: 0x000000, fogNear: 50000, fogFar: 60000,
    sunEl: 15, sunAz: 80, sunColor: 0xffe8c0, sunInt: 3.4, hemiSky: 0x90a8c0, hemiGround: 0x101014, hemiInt: 0.55,
    planet: { el: -10, az: 20, size: 0.42, col: 0x3a8a6a, atmo: 0x9affd8 }, stars: 1, neb: 0x103830, nebAmt: 0.7,
    exposure: 1.0, label: 'Monde natal',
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

    // Ciel : dégradé + skybox équirectangulaire (texMix) + étoiles / nébuleuse / planète pour l'espace
    this.skyTexCache = {};
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() },
        skyTex: { value: null }, texMix: { value: 0 }, starAmt: { value: 0 }, nebCol: { value: new THREE.Color() }, nebAmt: { value: 0 },
        planetDir: { value: new THREE.Vector3(0, -1, 0) }, planetCos: { value: 2 }, planetCol: { value: new THREE.Color() }, atmoCol: { value: new THREE.Color() },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;
        uniform sampler2D skyTex; uniform float texMix; uniform float starAmt; uniform vec3 nebCol; uniform float nebAmt;
        uniform vec3 planetDir; uniform float planetCos; uniform vec3 planetCol; uniform vec3 atmoCol;
        varying vec3 vDir;
        float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        vec3 stars(vec3 d, float scale, float thr){
          vec3 q = d * scale, id = floor(q); float h = hash3(id);
          float r = length(fract(q) - 0.5);
          float b = step(thr, h) * smoothstep(0.32, 0.0, r) * (0.5 + 0.5 * (h - thr) / (1.0 - thr));
          return vec3(b) * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), fract(h * 91.7));
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.45)) : mix(horizon, bottom, pow(clamp(-h * 4.0, 0.0, 1.0), 0.6));
          if (texMix > 0.0) {
            vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
            vec3 tc = texture2D(skyTex, uv).rgb;
            col = mix(col, tc, texMix * smoothstep(-0.015, 0.03, h));
          }
          if (starAmt > 0.0) {
            vec3 st = stars(d, 90.0, 0.985) + stars(d, 38.0, 0.992) * 1.4;
            float n = sin(d.x * 3.1 + sin(d.y * 4.3)) * sin(d.z * 2.3 + d.y * 3.7) + 0.35 * sin(d.x * 9.0 + d.z * 7.0);
            col += nebCol * nebAmt * pow(max(n, 0.0), 2.0) + st * starAmt;
          }
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * (pow(sd, 1200.0) * 7.0 + pow(sd, 30.0) * 0.35 + pow(sd, 4.0) * 0.14);
          if (planetCos < 1.5) {
            float c = dot(d, planetDir);
            if (c > planetCos) {
              float t = (c - planetCos) / (1.0 - planetCos);
              vec3 perp = normalize(d - planetDir * c + 1e-5);
              vec3 n = normalize(planetDir * sqrt(t) + perp * sqrt(1.0 - t));
              float lit = clamp(dot(n, normalize(sunDir)) * 0.85 + 0.2, 0.05, 1.0);
              float bands = 0.85 + 0.15 * sin(n.y * 14.0 + sin(n.x * 5.0 + n.z * 3.0) * 1.5);
              vec3 pc = planetCol * bands * lit;
              pc += atmoCol * pow(1.0 - t, 3.0) * (0.3 + 0.7 * lit);
              col = pc;
            } else {
              col += atmoCol * smoothstep(planetCos - 0.035, planetCos, c) * 0.5;
            }
          }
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
    this.waterMap = null;
    // Shader d'eau porté de assets/shaders/ref_water_godot.gdshader : deux couches de vagues défilant dans des directions opposées
    // (wave_direction 0.5,-0.2 et -0.5,0.5), mélangées 50/50, plus un reflet de Fresnel qui éclaircit et verdit les rasants.
    this.waterU = { uTime: { value: 0 } };
    this.oceanMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.waterU.uTime;
      sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader
        .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
          `vec3 mapA = texture2D( normalMap, vNormalMapUv + vec2(0.5, -0.2) * uTime * 0.004 ).xyz * 2.0 - 1.0;
           vec3 mapB = texture2D( normalMap, vNormalMapUv * 0.43 + vec2(-0.5, 0.5) * uTime * 0.004 ).xyz * 2.0 - 1.0;
           vec3 mapN = normalize( mix( mapA, mapB, 0.5 ) );`)
        .replace('#include <opaque_fragment>',
          `float wFr = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 5.0 );
           outgoingLight = mix( outgoingLight, outgoingLight * vec3( 0.7, 1.05, 1.2 ) + vec3( 0.02, 0.06, 0.08 ), wFr );
           #include <opaque_fragment>`);
    };
    new THREE.TextureLoader().load('assets/textures/water/psx_water.jpg', (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(110, 110); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.waterMap = t; this.oceanMat.map = t; this.oceanMat.needsUpdate = true;
    }, undefined, () => {});
    this.ocean = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), this.oceanMat);
    this.ocean.rotation.x = -Math.PI / 2; this.ocean.frustumCulled = false;
    scene.add(this.ocean);

    this.terrain = new THREE.Group(); scene.add(this.terrain);
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    this.puff = puffTexture();
  }

  loadSkyTex(name, cb) {
    if (this.skyTexCache[name]) { cb(this.skyTexCache[name]); return; }
    new THREE.TextureLoader().load(`assets/textures/sky/${name}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      this.skyTexCache[name] = t; cb(t);
    }, undefined, () => {});
  }

  refreshEnvMap() {
    if (this.envTex) this.envTex.dispose();
    this.envTex = this.pmrem.fromScene(this.envScene, 0.02).texture;
    this.scene.environment = this.envTex;
  }

  setTheme(name) {
    const t = THEME_DEFS[name] || THEME_DEFS.day; this.theme = t; this.themeName = name; this.space = !!t.space;
    const u = this.skyMat.uniforms;
    u.top.value.set(t.top); u.horizon.value.set(t.horizon); u.bottom.value.set(t.bottom); u.sunColor.value.set(t.sunColor);
    const dirOf = (elDeg, azDeg) => { const el = (elDeg * Math.PI) / 180, az = (azDeg * Math.PI) / 180; return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize(); };
    // sunDir = disque visible dans le ciel ; sunLight = direction de la lumière (peut être plus haute que le soleil de la skybox)
    u.sunDir.value.copy(dirOf(t.sunEl, t.sunAz));
    this.sunDir = dirOf(t.lightEl ?? t.sunEl, t.lightAz ?? t.sunAz);
    // Skybox
    u.texMix.value = 0;
    if (t.skyTex) { const mine = name; this.loadSkyTex(t.skyTex, (tex) => { if (this.themeName !== mine) return; u.skyTex.value = tex; u.texMix.value = 0.95; this.refreshEnvMap(); }); }
    // Espace
    u.starAmt.value = t.stars || (name === 'night' ? 0.4 : 0); u.nebAmt.value = t.nebAmt || 0; u.nebCol.value.set(t.neb || 0);
    if (t.planet) {
      u.planetDir.value.copy(dirOf(t.planet.el, t.planet.az)); u.planetCos.value = Math.cos(t.planet.size);
      u.planetCol.value.set(t.planet.col); u.atmoCol.value.set(t.planet.atmo);
    } else u.planetCos.value = 2;
    this.sun.color.set(t.sunColor); this.sun.intensity = t.sunInt;
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiInt;
    this.scene.fog = t.space ? null : new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.ocean.visible = !t.space; this.terrain.visible = !t.space; this.clouds.visible = !t.space;
    this.oceanMat.color.set(t.ocean || 0x0d5577).lerp(new THREE.Color(0xffffff), 0.22);
    this.renderer.toneMappingExposure = t.exposure;
    this.refreshEnvMap();
    this.scene.environmentIntensity = name === 'storm' ? 0.6 : t.space ? 0.5 : 0.9;
    this.oceanMat.envMapIntensity = 1.0;
    if (!t.space) this.buildClouds(t); else this.buildClouds({ cloudN: 0, cloudY: [0, 1], cloud: 0 });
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
    this.waterU.uTime.value = time;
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
