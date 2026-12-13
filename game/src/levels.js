// levels.js — 36 vaults across 4 biomes; each biome adds one rule.
// Ember: keys+gates. Frost: rune gates cycle. Verdant: portals + more
// wardens. Void: everything, tighter flood clock, crowned golem warden.

export const BIOMES = [
  { id: 'ember', name: 'Ember Vaults', rule: 'Bronze key opens the gate',
    sky: ['#2b1206', '#571f08'], floorA: '#ecca9c', floorB: '#dfba82',
    wallTop: '#b06a35', wallSide: '#7a441f', wallDark: '#542c12', accent: '#ffb03a', glow: '#ffd27a' },
  { id: 'frost', name: 'Frost Vaults', rule: 'Rune gates open and close',
    sky: ['#071a2e', '#0e3355'], floorA: '#e9f4fb', floorB: '#d4e7f3',
    wallTop: '#7fb2d9', wallSide: '#40688c', wallDark: '#27455e', accent: '#7ce7ff', glow: '#d8f6ff' },
  { id: 'verdant', name: 'Verdant Vaults', rule: 'Portal pair shortcuts the deep',
    sky: ['#06240f', '#0e4a22'], floorA: '#e2edae', floorB: '#d2e096',
    wallTop: '#4e8c3a', wallSide: '#2f5c26', wallDark: '#1c3d17', accent: '#ffe066', glow: '#fff3b0' },
  { id: 'void', name: 'Void Vaults', rule: 'The crowned golem hunts you',
    sky: ['#160726', '#33105c'], floorA: '#d3bdf0', floorB: '#c2a6e4',
    wallTop: '#7a55b8', wallSide: '#4a2d7a', wallDark: '#2c1850', accent: '#ff6ec7', glow: '#ffc2e8' },
];

const NAMES = [
  'First Ember', 'Cinder Steps', 'Bronze Door', 'Ashen Turn', 'Forge Heart', 'Ember Crown',
  'Coal Gallery', 'Spark Corridor', 'Ember Throne',
  'First Frost', 'Rune Clock', 'Frozen Gate', 'Glacier Turn', 'Winter Key', 'Frost Crown',
  'Ice Gallery', 'Rime Corridor', 'Frost Throne',
  'First Bloom', 'Portal Roots', 'Thorn Gate', 'Canopy Turn', 'Verdant Key', 'Bloom Crown',
  'Moss Gallery', 'Fern Corridor', 'Bloom Throne',
  'First Void', 'Starless Steps', 'Crowned Gate', 'Abyss Turn', 'Void Key', 'The Deep Crown',
  'Echo Gallery', 'Umbra Corridor', 'Void Throne',
];

export const LEVELS = NAMES.map((name, i) => {
  const biome = Math.floor(i / 9);
  const step = i % 9;
  return {
    index: i,
    name,
    biome,
    w: 12 + biome * 2 + (step > 5 ? 2 : 0),
    h: 8 + biome + (step > 5 ? 2 : 0),
    braid: 4 + biome * 3 + step,
    keys: 1,
    runeGates: biome >= 1 ? 2 + step : 0,
    portals: biome >= 2,
    gems: 6 + biome * 2,
    wardens: Math.min(1 + biome + (step >= 6 ? 1 : 0), 5),
    crowned: biome === 3 && step >= 6,
    floodSec: 155 - biome * 18 - step * 3,
    seed: 20261213 + i * 7919,
  };
});

export function gradeFor(steps, par, heartsLeft) {
  const ratio = par > 0 ? steps / par : 1;
  if (ratio <= 1.15 && heartsLeft >= 3) return { grade: 'S', stars: 3 };
  if (ratio <= 1.45) return { grade: 'A', stars: 3 };
  if (ratio <= 2.0) return { grade: 'B', stars: 2 };
  return { grade: 'C', stars: 1 };
}
