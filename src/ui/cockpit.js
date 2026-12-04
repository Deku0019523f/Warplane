// Habitacle de MiG-23 peint en canvas : peinture turquoise usée, verrière à joint caoutchouc, viseur ASP-17,
// cadrans détaillés, interrupteurs et voyants. Dessiné une seule fois (module autonome, lancé au chargement).
const TAU = Math.PI * 2;
const BASE = new URL('../../assets/textures/', import.meta.url).href;
const loadImg = (n) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = BASE + n; });
// Faces de cadrans de la texture « priborA » (centre x, y, rayon en pixels de l'image 1024).
const FACE = { speed: [905, 560, 100], alt: [912, 365, 96], mach: [580, 512, 84], vario: [703, 625, 76], aoa: [745, 945, 72], rpm: [305, 935, 72], temp: [718, 775, 76], fuel: [905, 945, 76], clock: [910, 745, 90], hsi: [520, 320, 118], radalt: [738, 285, 86], egt: [330, 215, 70], gauge2: [313, 360, 76] };

export function drawCockpit(cv, T = {}) {
  const W = (cv.width = 1920), H = (cv.height = 1080);
  const g = cv.getContext('2d');
  let seed = 1337; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lin = (x0, y0, x1, y1, st) => { const gr = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  const rad = (x, y, r0, r1, st, x1 = x, y1 = y) => { const gr = g.createRadialGradient(x, y, r0, x1, y1, r1); st.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const TEAL = [[0, '#4aa89a'], [0.5, '#2f897e'], [1, '#1f625b']];

  // Peinture : dégradé, grain, rayures, crasse, arête usée, ombre portée.
  function paint(path, y0, y1, o = {}) {
    g.save();
    if (o.shadow) { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 34; g.shadowOffsetY = -10; }
    path(); g.fillStyle = lin(0, y0, 0, y1, o.stops || TEAL); g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    for (let i = 0; i < (o.n || 3200); i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.07)'; g.fillRect(rnd() * W, y0 + rnd() * (y1 - y0), 1 + rnd() * 3, 1 + rnd() * 2); }
    g.lineWidth = 1;
    for (let i = 0; i < (o.sc || 320); i++) {
      const x = rnd() * W, y = y0 + rnd() * (y1 - y0), l = 4 + rnd() * 26, a = rnd() * TAU;
      g.strokeStyle = rnd() < 0.62 ? `rgba(215,230,220,${0.08 + rnd() * 0.2})` : `rgba(15,35,32,${0.1 + rnd() * 0.2})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 16; i++) { const x = rnd() * W, y = y0 + rnd() * (y1 - y0); g.fillStyle = rad(x, y, 0, 50 + rnd() * 90, [[0, 'rgba(35,28,10,.13)'], [1, 'rgba(35,28,10,0)']]); g.fillRect(x - 160, y - 160, 320, 320); }
    path(); g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    g.restore();
    g.save(); path(); g.lineWidth = 2; g.strokeStyle = 'rgba(200,235,225,.38)'; g.stroke(); g.restore();
  }

  // ---------------------------------------------------------------- structure : cadre + ouverture de verrière
  const arch = () => { g.beginPath(); g.moveTo(150, 890); g.bezierCurveTo(130, 330, 420, 126, 960, 126); g.bezierCurveTo(1500, 126, 1790, 330, 1770, 890); g.closePath(); };
  paint(() => { g.beginPath(); g.rect(0, 0, W, H); }, 0, H, { n: 9000, sc: 900 });
  g.globalCompositeOperation = 'destination-out'; arch(); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
  // joint de verrière (liseré beige, caoutchouc noir, reflet)
  g.lineJoin = 'round';
  arch(); g.strokeStyle = '#7a6d49'; g.lineWidth = 60; g.stroke();
  arch(); g.strokeStyle = '#0c1011'; g.lineWidth = 40; g.stroke();
  g.save(); g.translate(0, -9); arch(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 4; g.stroke(); g.restore();
  g.save(); g.translate(0, 13); arch(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 6; g.stroke(); g.restore();
  // reflets légers sur le verre
  g.save(); arch(); g.clip();
  g.fillStyle = 'rgba(255,255,255,.045)';
  for (const [x, w] of [[430, 120], [640, 40], [1260, 80]]) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x + w, 100); g.lineTo(x + w - 260, 900); g.lineTo(x - 260, 900); g.closePath(); g.fill(); }
  g.restore();

  // arceau avant (cerclage du pare-brise blindé) et montants
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14;
  g.beginPath(); g.arc(960, 330, 178, 0, TAU); g.strokeStyle = "#0b1211"; g.lineWidth = 16; g.stroke();
  g.shadowColor = 'transparent';
  g.beginPath(); g.arc(960, 330, 187, Math.PI * 1.05, Math.PI * 1.7); g.strokeStyle = 'rgba(190,230,220,.35)'; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.arc(960, 330, 169, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.stroke();
  g.restore();
  const lamp = (x, y, r, col) => {
    g.save(); g.shadowColor = col; g.shadowBlur = r * 1.1;
    g.fillStyle = lin(x - r, y - r, x + r, y + r, [[0, '#cfd6d2'], [1, '#4a5250']]); g.beginPath(); g.arc(x, y, r * 1.25, 0, TAU); g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = rad(x - r * 0.3, y - r * 0.35, r * 0.1, r, [[0, '#ffffff'], [0.25, col], [1, '#241008']]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.38, r * 0.34, r * 0.2, -0.5, 0, TAU); g.fill();
    g.restore();
  };
  for (const [px, cols] of [[745, ['#f1e9cf', '#f1e9cf', '#3a1b14']], [1175, ['#f1e9cf', '#e0392b', '#3a1b14']]]) {
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 16;
    rr(px - 30, 215, 60, 190, 12); g.fillStyle = lin(px - 42, 0, px + 42, 0, [[0, '#26302f'], [0.5, '#0f1514'], [1, '#050707']]); g.fill();
    g.restore();
    rr(px - 30, 215, 60, 190, 12); g.strokeStyle = 'rgba(120,190,180,.45)'; g.lineWidth = 2.5; g.stroke();
    cols.forEach((c, i) => lamp(px, 253 + i * 52, 10, c));
  }

  // ---------------------------------------------------------------- consoles
  paint(() => { g.beginPath(); g.moveTo(0, 780); g.bezierCurveTo(270, 728, 540, 770, 722, 868); g.lineTo(745, 900); g.lineTo(1175, 900); g.lineTo(1198, 868); g.bezierCurveTo(1380, 770, 1650, 728, 1920, 780); g.lineTo(1920, 1080); g.lineTo(0, 1080); g.closePath(); }, 740, 1080, { shadow: true });
  const DK = [[0, '#37968a'], [0.5, '#27766c'], [1, '#18524c']];
  paint(() => { g.beginPath(); g.moveTo(0, 650); g.lineTo(230, 650); g.lineTo(385, 835); g.lineTo(385, 1080); g.lineTo(0, 1080); g.closePath(); }, 650, 1080, { shadow: true, stops: DK });
  paint(() => { g.beginPath(); g.moveTo(W, 650); g.lineTo(W - 230, 650); g.lineTo(W - 385, 835); g.lineTo(W - 385, 1080); g.lineTo(W, 1080); g.closePath(); }, 650, 1080, { shadow: true, stops: DK });

  // Détails réels des panneaux (texture panel2) et de la console gauche (levpan), fondus dans la peinture
  if (T.panel2) {
    for (const [x0, x1, flip] of [[0, 385, 0], [W - 385, W, 1]]) {
      g.save(); g.beginPath(); g.moveTo(x0, 650); g.lineTo(x1, 650); g.lineTo(x1, 1080); g.lineTo(x0, 1080); g.closePath(); g.clip();
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.55;
      g.drawImage(T.panel2, flip ? 512 : 0, 0, 512, 1024, x0, 640, 385, 440); g.restore();
    }
  }
  if (T.levpan) { g.save(); g.beginPath(); g.rect(0, 650, 385, 430); g.clip(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.7; g.drawImage(T.levpan, 0, 0, 1024, 512, 0, 650, 520, 430); g.restore(); }

  // viseur ASP-17 : capot noir, glace réflectrice, boîtier de sélection
  g.save();
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 24;
  g.beginPath(); g.moveTo(730, 700); g.lineTo(1190, 700); g.lineTo(1280, 900); g.lineTo(640, 900); g.closePath();
  g.fillStyle = lin(0, 640, 0, 900, [[0, '#2f373b'], [0.35, '#12171a'], [1, '#050708']]); g.fill();
  g.restore();
  g.save(); g.beginPath(); g.moveTo(730, 700); g.lineTo(1190, 700); g.lineTo(1280, 900); g.lineTo(640, 900); g.closePath(); g.clip();
  for (let y = 670; y < 900; y += 11) { g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(600, y); g.lineTo(1320, y); g.stroke(); }
  g.restore();
  g.beginPath(); g.moveTo(700, 640); g.lineTo(630, 900); g.strokeStyle = 'rgba(150,200,190,.25)'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.moveTo(1220, 640); g.lineTo(1290, 900); g.stroke();
  // glace réflectrice (verte, translucide)
  g.save(); g.beginPath(); g.ellipse(960, 700, 200, 30, 0, 0, TAU);
  g.fillStyle = lin(700, 600, 1220, 680, [[0, 'rgba(150,230,170,.30)'], [0.5, 'rgba(70,150,100,.38)'], [1, 'rgba(180,240,190,.22)']]); g.fill();
  g.lineWidth = 7; g.strokeStyle = '#06090a'; g.stroke();
  g.beginPath(); g.ellipse(960, 696, 160, 18, 0, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.stroke();
  g.restore();
  // boîtier de sélection (olive) + manettes
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  rr(838, 700, 244, 118, 9); g.fillStyle = lin(0, 700, 0, 818, [[0, '#6c7a5c'], [1, '#434e3b']]); g.fill(); g.restore();
  rr(838, 700, 244, 118, 9); g.strokeStyle = '#0b0f0a'; g.lineWidth = 3; g.stroke();
  const knob = (x, y, r) => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = r * 0.5; g.shadowOffsetY = r * 0.2;
    g.fillStyle = lin(x - r, y - r, x + r, y + r, [[0, '#eef0ea'], [0.5, '#7b8380'], [1, '#2b302f']]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#141817'; g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); g.fill();
    g.strokeStyle = '#d8ddd5'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.45, y - r * 0.4); g.stroke();
  };
  [872, 912, 1008, 1048].forEach((x) => knob(x, 742, 15));
  g.fillStyle = lin(0, 760, 0, 810, [[0, '#2b312a'], [1, '#12150f']]); rr(900, 765, 120, 38, 6); g.fill();
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.strokeStyle = lin(0, 740, 0, 810, [[0, '#e8ece4'], [1, '#858c85']]); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(960, 800); g.lineTo(948, 758); g.stroke(); g.restore();
  g.fillStyle = rad(944, 752, 1, 14, [[0, '#cfe6a8'], [1, '#4d6a2e']]); g.beginPath(); g.arc(946, 754, 12, 0, TAU); g.fill();
  const label = (t, x, y, size = 15, col = '#eef3ea', al = 'center') => {
    g.font = `600 ${size}px "Arial Narrow", Arial, sans-serif`; g.textAlign = al; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(t, x + 1, y + 1.4); g.fillStyle = col; g.fillText(t, x, y);
  };
  label('РУЧ', 872, 780, 14, '#e8ecdc'); label('СИНХ', 912, 780, 13, '#e8ecdc'); label('ГИРО', 1008, 780, 13, '#e8ecdc'); label('ТБ', 1048, 780, 14, '#e8ecdc');

  // ---------------------------------------------------------------- cadrans
  function glass(cx, cy, fr) {
    g.save(); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
    g.fillStyle = lin(cx - fr, cy - fr, cx + fr * 0.3, cy + fr * 0.7, [[0, 'rgba(255,255,255,.26)'], [0.45, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    g.fillStyle = rad(cx, cy, fr * 0.55, fr * 1.05, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    g.restore();
  }
  function dial(cx, cy, fr, d) {
    const a0 = ((d.a0 ?? -135) * Math.PI) / 180, a1 = ((d.a1 ?? 135) * Math.PI) / 180;
    const pt = (a, r) => [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
    (d.zones || []).forEach(([f0, f1, col]) => { g.strokeStyle = col; g.lineWidth = fr * 0.07; g.beginPath(); g.arc(cx, cy, fr * 0.9, a0 + (a1 - a0) * f0 - Math.PI / 2, a0 + (a1 - a0) * f1 - Math.PI / 2); g.stroke(); });
    const n = d.minor || 40;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, big = i % (d.every || 5) === 0;
      const [x0, y0] = pt(a, fr * 0.84), [x1, y1] = pt(a, fr * (big ? 0.67 : 0.76));
      g.strokeStyle = '#ecefe4'; g.lineWidth = big ? fr * 0.04 : fr * 0.02; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.fillStyle = '#ecefe4'; g.font = `600 ${fr * 0.17}px "Arial Narrow", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    (d.nums || []).forEach((t, i, arr) => { const a = a0 + ((a1 - a0) * i) / (arr.length - 1), [x, y] = pt(a, fr * 0.5); g.fillText(t, x, y); });
    if (d.title) { g.font = `600 ${fr * 0.12}px Arial, sans-serif`; g.fillStyle = '#d4dacf'; g.fillText(d.title, cx, cy + fr * 0.36); }
    const needle = (v, len, wid) => {
      const a = a0 + (a1 - a0) * v;
      g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
      g.translate(cx, cy); g.rotate(a); g.fillStyle = '#f4f2e6';
      g.beginPath(); g.moveTo(-wid, fr * 0.17); g.lineTo(-wid * 0.6, -fr * len); g.lineTo(0, -fr * (len + 0.06)); g.lineTo(wid * 0.6, -fr * len); g.lineTo(wid, fr * 0.17); g.closePath(); g.fill();
      g.restore();
    };
    needle(d.val ?? 0.3, 0.78, fr * 0.035);
    if (d.val2 != null) needle(d.val2, 0.5, fr * 0.05);
    g.fillStyle = rad(cx - fr * 0.03, cy - fr * 0.03, 0, fr * 0.13, [[0, '#a7aca7'], [1, '#262b2a']]); g.beginPath(); g.arc(cx, cy, fr * 0.1, 0, TAU); g.fill();
  }
  function adi(cx, cy, fr) {
    g.save(); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
    g.translate(cx, cy); g.rotate(0.1);
    const p = fr * 0.1;
    if (T.gyro) {
      const w = fr * 2.1, h = w * 4; g.drawImage(T.gyro, -w / 2, p - h / 2, w, h);
      g.strokeStyle = '#fff'; g.lineWidth = fr * 0.02; g.beginPath(); g.moveTo(-fr, p); g.lineTo(fr, p); g.stroke(); g.restore();
      g.save(); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
      g.fillStyle = rad(cx, cy, fr * 0.35, fr, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.6)']]); g.fillRect(cx - fr, cy - fr, fr * 2, fr * 2); g.restore();
      g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.strokeStyle = '#ffa420'; g.lineWidth = fr * 0.06; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(cx - fr * 0.5, cy); g.lineTo(cx - fr * 0.18, cy); g.lineTo(cx, cy + fr * 0.14); g.lineTo(cx + fr * 0.18, cy); g.lineTo(cx + fr * 0.5, cy); g.stroke(); g.restore();
      return;
    }
    g.fillStyle = lin(0, -fr * 1.5, 0, p, [[0, '#2a5c92'], [1, '#78acd8']]); g.fillRect(-fr * 2, -fr * 2, fr * 4, fr * 2 + p);
    g.fillStyle = lin(0, p, 0, fr * 1.5, [[0, '#8a5f38'], [1, '#3f2b19']]); g.fillRect(-fr * 2, p, fr * 4, fr * 2);
    g.strokeStyle = '#fff'; g.lineWidth = fr * 0.025; g.beginPath(); g.moveTo(-fr * 2, p); g.lineTo(fr * 2, p); g.stroke();
    g.fillStyle = '#fff'; g.font = `600 ${fr * 0.11}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const k of [-3, -2, -1, 1, 2, 3]) {
      const y = p - k * fr * 0.2, w = Math.abs(k) % 2 ? fr * 0.2 : fr * 0.36;
      g.lineWidth = fr * 0.02; g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke();
      if (Math.abs(k) % 2 === 0) { g.fillText(String(Math.abs(k) * 10), w / 2 + fr * 0.12, y); g.fillText(String(Math.abs(k) * 10), -w / 2 - fr * 0.12, y); }
    }
    g.restore();
    g.save(); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
    g.fillStyle = rad(cx, cy, fr * 0.35, fr, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.6)']]); g.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    g.restore();
    for (let i = -6; i <= 6; i++) { const a = (i * 10 * Math.PI) / 180, x0 = cx + Math.sin(a) * fr * 0.97, y0 = cy - Math.cos(a) * fr * 0.97, x1 = cx + Math.sin(a) * fr * (i % 3 ? 0.88 : 0.82), y1 = cy - Math.cos(a) * fr * (i % 3 ? 0.88 : 0.82); g.strokeStyle = '#f0f0e6'; g.lineWidth = fr * 0.028; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.strokeStyle = '#ffa420'; g.lineWidth = fr * 0.06; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - fr * 0.5, cy); g.lineTo(cx - fr * 0.18, cy); g.lineTo(cx, cy + fr * 0.14); g.lineTo(cx + fr * 0.18, cy); g.lineTo(cx + fr * 0.5, cy); g.stroke(); g.restore();
  }
  function hsi(cx, cy, fr) {
    g.save(); g.translate(cx, cy); g.rotate(-0.35);
    g.fillStyle = '#16191a'; g.beginPath(); g.arc(0, 0, fr, 0, TAU); g.fill();
    for (let i = 0; i < 72; i++) { const a = (i * 5 * Math.PI) / 180, big = i % 2 === 0; g.strokeStyle = '#ecefe4'; g.lineWidth = big ? fr * 0.035 : fr * 0.018; g.beginPath(); g.moveTo(Math.sin(a) * fr * 0.88, -Math.cos(a) * fr * 0.88); g.lineTo(Math.sin(a) * fr * (big ? 0.75 : 0.81), -Math.cos(a) * fr * (big ? 0.75 : 0.81)); g.stroke(); }
    g.fillStyle = '#ecefe4'; g.font = `600 ${fr * 0.16}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = (i * 30 * Math.PI) / 180, t = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'][i]; g.save(); g.translate(Math.sin(a) * fr * 0.6, -Math.cos(a) * fr * 0.6); g.rotate(a); g.fillText(t, 0, 0); g.restore(); }
    g.restore();
    g.fillStyle = '#f4f2e6'; g.beginPath(); g.moveTo(cx, cy - fr * 0.45); g.lineTo(cx + fr * 0.07, cy - fr * 0.1); g.lineTo(cx + fr * 0.38, cy + fr * 0.08); g.lineTo(cx + fr * 0.38, cy + fr * 0.16); g.lineTo(cx + fr * 0.07, cy + fr * 0.08); g.lineTo(cx + fr * 0.05, cy + fr * 0.34); g.lineTo(cx + fr * 0.16, cy + fr * 0.4); g.lineTo(cx + fr * 0.16, cy + fr * 0.46); g.lineTo(cx, cy + fr * 0.42); g.lineTo(cx - fr * 0.16, cy + fr * 0.46); g.lineTo(cx - fr * 0.16, cy + fr * 0.4); g.lineTo(cx - fr * 0.05, cy + fr * 0.34); g.lineTo(cx - fr * 0.07, cy + fr * 0.08); g.lineTo(cx - fr * 0.38, cy + fr * 0.16); g.lineTo(cx - fr * 0.38, cy + fr * 0.08); g.lineTo(cx - fr * 0.07, cy - fr * 0.1); g.closePath(); g.fill();
    g.fillStyle = '#ffa420'; g.beginPath(); g.moveTo(cx, cy - fr * 0.98); g.lineTo(cx - fr * 0.06, cy - fr * 0.84); g.lineTo(cx + fr * 0.06, cy - fr * 0.84); g.closePath(); g.fill();
  }
  function gauge(cx, cy, r, kind, d = {}) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = r * 0.3; g.shadowOffsetX = r * 0.05; g.shadowOffsetY = r * 0.1;
    g.fillStyle = '#0d2825'; g.beginPath(); g.arc(cx, cy, r * 1.12, 0, TAU); g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = lin(cx - r, cy - r, cx + r, cy + r, [[0, '#f3f5f1'], [0.3, '#939c98'], [0.62, '#4a5250'], [1, '#cdd3cf']]); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1.5; g.stroke();
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4, sx = cx + Math.cos(a) * r * 1.2, sy = cy + Math.sin(a) * r * 1.2; g.fillStyle = rad(sx - 1, sy - 1, 0, r * 0.07, [[0, '#9aa29e'], [1, '#2a302f']]); g.beginPath(); g.arc(sx, sy, r * 0.065, 0, TAU); g.fill(); }
    const fr = r * 0.86;
    g.fillStyle = rad(cx - fr * 0.3, cy - fr * 0.35, fr * 0.1, fr * 1.1, [[0, '#2a2f30'], [1, '#090b0c']]); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = r * 0.05; g.stroke();
    g.restore();
    const f = d.face && T.pribor && FACE[d.face];
    if (kind === 'adi') adi(cx, cy, fr);
    else if (f) {
      g.save(); g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
      g.drawImage(T.pribor, f[0] - f[2], f[1] - f[2], f[2] * 2, f[2] * 2, cx - fr, cy - fr, fr * 2, fr * 2); g.restore();
      if (d.val != null) { const a = (((d.a0 ?? -135) + ((d.a1 ?? 135) - (d.a0 ?? -135)) * d.val) * Math.PI) / 180;
        g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3; g.translate(cx, cy); g.rotate(a); g.fillStyle = '#f6f3e4';
        g.beginPath(); g.moveTo(-fr * 0.03, fr * 0.16); g.lineTo(-fr * 0.02, -fr * 0.78); g.lineTo(0, -fr * 0.84); g.lineTo(fr * 0.02, -fr * 0.78); g.lineTo(fr * 0.03, fr * 0.16); g.fill(); g.restore();
        g.fillStyle = rad(cx - fr * 0.03, cy - fr * 0.03, 0, fr * 0.13, [[0, '#a7aca7'], [1, '#262b2a']]); g.beginPath(); g.arc(cx, cy, fr * 0.09, 0, TAU); g.fill(); }
    } else if (kind === 'hsi') hsi(cx, cy, fr); else dial(cx, cy, fr, d);
    glass(cx, cy, fr);
  }
  const R = { zones: [[0.82, 1, '#c93a2c']] };
  // groupe gauche
  gauge(160, 800, 66, 'dial', { nums: ['0', '200', '400', '600', '800', '1000', '1200', '1400'], title: 'КМ/Ч', minor: 56, every: 7, val: 0.46, face: 'speed', zones: [[0.86, 1, '#c93a2c']] });
  gauge(300, 945, 108, 'adi');
  gauge(480, 850, 68, 'dial', { nums: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], title: 'ВЫСОТА', minor: 50, every: 5, val: 0.28, val2: 0.62, face: 'alt', a0: -150, a1: 150 });
  gauge(565, 995, 60, 'dial', { nums: ['-30', '-20', '-10', '0', '10', '20', '30'], title: 'М/С', minor: 30, every: 5, val: 0.52, face: 'vario', a0: -120, a1: 120 });
  gauge(122, 985, 58, 'dial', { nums: ['0', '2', '4', '6', '8'], title: 'G', minor: 24, every: 3, val: 0.3, face: 'aoa', a0: -120, a1: 120, zones: [[0.8, 1, '#c93a2c']] });
  // groupe droit
  gauge(W - 160, 800, 66, 'dial', { nums: ['0', '20', '40', '60', '80', '100', '120'], title: '%', minor: 48, every: 4, val: 0.78, face: 'rpm', zones: [[0.88, 1, '#c93a2c']] });
  gauge(W - 300, 945, 108, 'hsi', { face: 'hsi', val: 0.72, a0: -180, a1: 180 });
  gauge(W - 480, 850, 68, 'dial', { nums: ['4', '6', '8', '10', '12', '14'], title: '°C×100', minor: 40, every: 8, val: 0.55, face: 'temp', zones: [[0.85, 1, '#c93a2c']] });
  gauge(W - 565, 995, 60, 'dial', { nums: ['0', '1', '2', '3', '4'], title: 'КГ/СМ²', minor: 20, every: 5, val: 0.6, face: 'fuel', a0: -120, a1: 120, zones: [[0, 0.12, '#c93a2c'], [0.88, 1, '#c93a2c']] });
  gauge(W - 122, 985, 58, 'dial', { nums: ['0', '1', '2', '3'], title: 'ТОПЛ', minor: 18, every: 6, val: 0.7, face: 'clock', a0: -110, a1: 110, zones: [[0, 0.12, '#c93a2c']] });
  // petits cadrans centraux
  gauge(700, 990, 54, 'dial', { nums: ['0', '5', '10', '15', '20'], title: 'ЗАКР', minor: 20, every: 5, val: 0.4, face: 'mach', a0: -120, a1: 120 });
  gauge(W - 700, 990, 54, 'dial', { nums: ['0', '5', '10', '15', '20'], title: 'ВРЕМЯ', minor: 20, every: 5, val: 0.15, face: 'radalt', a0: -120, a1: 120 });

  // bandeau d'interrupteurs
  paint(() => rr(788, 950, 344, 96, 10), 950, 1046, { shadow: false, n: 600, sc: 60, stops: [[0, '#3e9c90'], [1, '#2a7a70']] });
  const toggle = (x, y, up) => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    g.fillStyle = lin(x - 16, y - 16, x + 16, y + 16, [[0, '#2c7d73'], [1, '#12403b']]); rr(x - 15, y - 15, 30, 30, 6); g.fill(); g.restore();
    g.fillStyle = lin(x - 12, y - 12, x + 12, y + 12, [[0, '#f0f2ee'], [1, '#5b6360']]); g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill();
    const tx = x + (up ? -3 : 3), ty = y + (up ? -36 : 30);
    g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 6; g.shadowOffsetX = 3; g.shadowOffsetY = 4;
    g.strokeStyle = lin(x - 6, 0, x + 6, 0, [[0, '#fafaf6'], [1, '#8b928e']]); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = rad(tx - 2, ty - 2, 1, 8, [[0, '#ffffff'], [1, '#aab0ab']]); g.beginPath(); g.arc(tx, ty, 7.5, 0, TAU); g.fill(); g.restore();
  };
  for (let i = 0; i < 8; i++) { toggle(822 + i * 44, 1010, i !== 2 && i !== 5); label(String(i + 1), 822 + i * 44, 965, 14); }


  // Détail de la console centrale (texture pribor) fondu sous le bandeau d'interrupteurs
  if (T.pribor2) { g.save(); rr(788, 950, 344, 96, 10); g.clip(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.4; g.drawImage(T.pribor2, 0, 0, 1024, 300, 788, 950, 344, 96); g.restore(); }

  // bloc de voyants (gauche) et grille d'aération (droite)
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; rr(60, 668, 214, 96, 6); g.fillStyle = '#0a0d0e'; g.fill(); g.restore();
  [['#d8382a', 0], ['#e3a02a', 1], ['#d8382a', 2], ['#38b255', 3], ['#d8382a', 4], ['#e3a02a', 5]].forEach(([c, i]) => {
    const x = 70 + (i % 3) * 68, y = 676 + Math.floor(i / 3) * 42;
    g.save(); g.shadowColor = c; g.shadowBlur = 10; g.fillStyle = lin(0, y, 0, y + 34, [[0, '#ffffff66'], [0.18, c], [1, '#2a0c08']]); rr(x, y, 60, 34, 5); g.fill(); g.restore();
  });
  g.save(); rr(W - 330, 672, 150, 104, 6); g.fillStyle = '#080b0c'; g.fill(); g.clip();
  for (let y = 680; y < 776; y += 9) { g.fillStyle = lin(0, y, 0, y + 5, [[0, '#2f383b'], [1, '#0b0e0f']]); g.fillRect(W - 326, y, 142, 5); }
  g.restore();
  rr(W - 330, 672, 150, 104, 6); g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 4; g.stroke();

  // voyants rouges, vis, leviers
  for (const [x, y, c] of [[70, 800, '#d8382a'], [292, 700, '#d8382a'], [W - 70, 690, '#d8382a'], [W - 290, 700, '#e3a02a'], [W - 82, 860, '#d8382a'], [640, 850, '#d8382a'], [1280, 850, '#d8382a']]) lamp(x, y, 12, c);
  for (let i = 0; i < 22; i++) { const x = 30 + rnd() * (W - 60), y = 700 + rnd() * 360; g.fillStyle = rad(x - 1, y - 1, 0, 6, [[0, '#8b9490'], [1, '#1d2524']]); g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3, y - 1); g.lineTo(x + 3, y + 1); g.stroke(); }
  // levier du train
  g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 10; g.shadowOffsetX = 4; g.shadowOffsetY = 6;
  g.strokeStyle = lin(60, 1030, 170, 900, [[0, '#757d7a'], [0.5, '#f1f3ef'], [1, '#8a918e']]); g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(62, 1030); g.lineTo(172, 905); g.stroke();
  g.fillStyle = rad(168, 900, 1, 17, [[0, '#ff8a7a'], [1, '#8a1c12']]); g.beginPath(); g.arc(172, 900, 16, 0, TAU); g.fill(); g.restore();
  // faisceau de câbles (droite)
  const wire = (c, dx) => { g.save(); g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.moveTo(W - 60 + dx, 540); g.bezierCurveTo(W - 40 + dx, 640, W - 190 + dx, 700, W - 250 + dx, 800); g.stroke(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.stroke(); g.restore(); };
  wire('#14181a', 0); wire('#d0a52a', 14); wire('#161a1b', 28); wire('#b8281e', 42);
  g.fillStyle = '#c8cdc5'; for (const [x, y] of [[W - 118, 668], [W - 150, 700], [W - 185, 735]]) { g.save(); g.translate(x, y); g.rotate(-0.8); g.fillRect(-22, -4, 56, 8); g.restore(); }

  // ---------------------------------------------------------------- lumière, patine, grain (uniquement sur la matière)
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lin(0, 0, W, H, [[0, 'rgba(255,238,190,.20)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,10,.34)']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(W / 2, 520, 430, 1180, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); }
  if (T.cink) { g.globalAlpha = 0.16; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(T.cink, 'repeat'); g.fillRect(0, 0, W, H); }
  if (T.nosbel) { g.globalAlpha = 0.22; g.globalCompositeOperation = 'soft-light'; g.drawImage(T.nosbel, 0, 0, W, H); }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

const cv = typeof document !== 'undefined' && document.getElementById('cockpit-cv');
if (cv) {
  const go = async () => {
    const names = ['priborA', 'gyro', 'panel2', 'levpan', 'cink', 'nosbel', 'pribor'];
    const imgs = await Promise.all(names.map((n) => loadImg(n + '.jpg')));
    const T = { pribor: imgs[0], gyro: imgs[1], panel2: imgs[2], levpan: imgs[3], cink: imgs[4], nosbel: imgs[5], pribor2: imgs[6] };
    drawCockpit(cv, T);
    // Réticule de viseur (texture opascetr : traits blancs sur noir) : la luminosité devient la transparence, teinte verte
    const r = document.getElementById('reticle'), ret = await loadImg('opascetr.jpg');
    if (r && ret) {
      const c = document.createElement('canvas'); c.width = c.height = 768; const x = c.getContext('2d');
      x.drawImage(ret, 0, 0, 768, 768); const d = x.getImageData(0, 0, 768, 768), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const l = Math.max(a[i], a[i + 1], a[i + 2]); a[i] = 130; a[i + 1] = 255; a[i + 2] = 150; a[i + 3] = l; }
      x.putImageData(d, 0, 0); r.src = c.toDataURL('image/png');
    }
  };
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(go);
}
