// Îles procédurales : fonction de hauteur partagée par la simulation (collisions)
// et le rendu (maillage). Niveau de la mer = 0.
import { smoothstep } from '../utils/math.js';

const SEA_FLOOR = -9;

export function makeIslands(level, rng) {
  const count = 2 + Math.floor(level / 3);
  const islands = [];
  for (let i = 0; i < count; i++) {
    let x, z, r, tries = 0;
    do {
      const a = rng() * Math.PI * 2;
      const d = (i === 0 ? 4200 : 3500) + rng() * 5500;
      x = Math.cos(a) * d; z = Math.sin(a) * d;
      r = 1100 + rng() * 1300;
      tries++;
    } while (tries < 30 && islands.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1500));
    islands.push({ x, z, r, h: 110 + rng() * 230, seed: rng() * 100, base: i === 0 || rng() < 0.35 });
  }
  return islands;
}

export function rawHeight(islands, x, z) {
  let best = SEA_FLOOR;
  for (const il of islands) {
    const dx = x - il.x, dz = z - il.z;
    const d = Math.hypot(dx, dz);
    if (d >= il.r) continue;
    // Contour irrégulier
    const ang = Math.atan2(dz, dx);
    const wob = 1 + 0.18 * Math.sin(ang * 3 + il.seed) + 0.1 * Math.sin(ang * 7 + il.seed * 2);
    const dd = d / wob;
    if (dd >= il.r) continue;
    const t = 1 - dd / il.r;
    const n = 0.75 + 0.25 * Math.sin(x * 0.0045 + il.seed) * Math.sin(z * 0.0039 - il.seed) + 0.12 * Math.sin((x + z) * 0.013 + il.seed);
    const h = SEA_FLOOR + (il.h * n + 14 - SEA_FLOOR) * Math.pow(smoothstep(0, 0.85, t), 1.35);
    if (h > best) best = h;
  }
  return best;
}

// Hauteur "solide" (jamais sous 0).
export const groundHeight = (islands, x, z) => Math.max(0, rawHeight(islands, x, z));
