// Mini bibliothèque mathématique (sans dépendance) — utilisée par la simulation.
// Repère : Y vers le haut, avant de l'avion = +Z, gauche du pilote = +X.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const vadd = (a, b) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const vsub = (a, b) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const vmul = (a, s) => vec(a.x * s, a.y * s, a.z * s);
export const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const vcross = (a, b) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const vlen = (a) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const vdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const vnorm = (a) => { const l = vlen(a) || 1; return vec(a.x / l, a.y / l, a.z / l); };
export const vlerp = (a, b, t) => vec(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));

export const quat = (x = 0, y = 0, z = 0, w = 1) => ({ x, y, z, w });
export function qmul(a, b) {
  return quat(
    a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
  );
}
export function qaxis(ax, ay, az, ang) {
  const s = Math.sin(ang / 2);
  return quat(ax * s, ay * s, az * s, Math.cos(ang / 2));
}
export function qnorm(q) {
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return quat(q.x / l, q.y / l, q.z / l, q.w / l);
}
export const qconj = (q) => quat(-q.x, -q.y, -q.z, q.w);
export function qrot(q, v) {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return vec(
    v.x + q.w * tx + (q.y * tz - q.z * ty),
    v.y + q.w * ty + (q.z * tx - q.x * tz),
    v.z + q.w * tz + (q.x * ty - q.y * tx)
  );
}
// Quaternion qui oriente +Z vers `dir` (up monde = Y).
export function qlook(dir, up = vec(0, 1, 0)) {
  const f = vnorm(dir);
  let r = vcross(up, f);
  if (vlen(r) < 1e-5) r = vec(1, 0, 0);
  r = vnorm(r);
  const u = vcross(f, r);
  // matrice colonnes (r,u,f) -> quaternion
  const m00 = r.x, m01 = u.x, m02 = f.x, m10 = r.y, m11 = u.y, m12 = f.y, m20 = r.z, m21 = u.z, m22 = f.z;
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = quat((m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s); }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = quat(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s); }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = quat((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s); }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = quat((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s); }
  return qnorm(q);
}
export function qnlerp(a, b, t) {
  let d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const s = d < 0 ? -1 : 1;
  return qnorm(quat(lerp(a.x, b.x * s, t), lerp(a.y, b.y * s, t), lerp(a.z, b.z * s, t), lerp(a.w, b.w * s, t)));
}

// Générateur pseudo-aléatoire déterministe.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Distance minimale segment p0-p1 / point c.
export function segPointDist(p0, p1, c) {
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((c.x - p0.x) * dx + (c.y - p0.y) * dy + (c.z - p0.z) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(p0.x + dx * t - c.x, p0.y + dy * t - c.y, p0.z + dz * t - c.z);
}
