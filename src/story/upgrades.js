// Améliorations Aether du hangar : achetées avec l'Aether gagné en campagne / survie. Aucune dépendance (testable sous Node).
export const UPGRADES = {
  armor: { name: 'Blindage Aether', desc: '+15 % de points de vie par niveau', max: 3, cost: [1500, 3000, 5500] },
  engine: { name: 'Propulsion Aether', desc: '+4 % vitesse max et accélération par niveau', max: 3, cost: [1500, 3000, 5500] },
  missiles: { name: 'Soute à missiles', desc: '+2 missiles par niveau', max: 3, cost: [1000, 2200, 4000] },
  bombs: { name: 'Soute à bombes', desc: '+1 bombe par niveau', max: 3, cost: [800, 1800, 3200] },
  flares: { name: 'Leurres étendus', desc: '+3 leurres par niveau', max: 3, cost: [600, 1400, 2600] },
};

export const emptyUpgrades = () => Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0]));

// Renvoie une copie des paramètres de l'avion avec les améliorations appliquées.
export function applyUpgrades(params, up) {
  if (!up) return params;
  const p = { ...params };
  p.hp = Math.round(p.hp * (1 + 0.15 * (up.armor || 0)));
  p.maxSpeed = Math.round(p.maxSpeed * (1 + 0.04 * (up.engine || 0)));
  p.accel = p.accel * (1 + 0.04 * (up.engine || 0));
  p.missiles += 2 * (up.missiles || 0);
  p.bombs += (up.bombs || 0);
  p.flares += 3 * (up.flares || 0);
  return p;
}

export const upgradeCost = (key, level) => (level >= UPGRADES[key].max ? null : UPGRADES[key].cost[level]);

// Achat : renvoie la nouvelle progression, ou null si impossible (niveau max / pas assez d'Aether).
export function buyUpgrade(progress, jetId, key) {
  const lvl = ((progress.upgrades || {})[jetId] || emptyUpgrades())[key] || 0;
  const cost = upgradeCost(key, lvl);
  if (cost == null || (progress.wallet || 0) < cost) return null;
  const ups = { ...(progress.upgrades || {}) };
  ups[jetId] = { ...emptyUpgrades(), ...(ups[jetId] || {}), [key]: lvl + 1 };
  return { ...progress, wallet: (progress.wallet || 0) - cost, upgrades: ups };
}
