// Emberline world data: one burning pine valley, laid out along +z.
// The valley floor runs north; the lake, spot rings, fire line and the
// landing strip sit on that single run so a sortie reads as one story:
// refill, spot, drop, land. Everything is deterministic (seeded by index)
// so screenshot states and replays always show the same valley.

export const VALLEY = {
  length: 6000,        // metres of flyable valley before the headwall
  floorHalf: 95,       // half-width of the flat valley floor
  ceiling: 340,        // soft altitude ceiling (smoke deck)
};

export const LAKE = { z0: 820, z1: 1240, x0: -78, x1: 6, name: 'MIRROR LAKE' };
export const RUNWAY = { z0: 5250, z1: 5780, half: 17, name: 'EMBER STRIP 36' };

// Smoke columns the spotter must thread: tall, leaning, heat-carrying.
export const SMOKE_COLUMNS = [
  { x: -42, z: 1560, top: 235, lean: 26 },
  { x: 38, z: 1960, top: 265, lean: -30 },
  { x: -18, z: 2380, top: 250, lean: 20 },
  { x: 52, z: 2820, top: 285, lean: -24 },
  { x: -55, z: 3300, top: 270, lean: 34 },
  { x: 24, z: 3820, top: 255, lean: -18 },
  { x: -30, z: 4360, top: 240, lean: 22 },
  { x: 44, z: 4780, top: 225, lean: -26 },
];

// The fire line: three fronts. A water drop inside a front's ring and
// below drop altitude knocks that front down.
export const FIRE_FRONTS = [
  { id: 'A', x: -28, z: 3180, r: 62, label: 'FRONT A' },
  { id: 'B', x: 34, z: 3720, r: 62, label: 'FRONT B' },
  { id: 'C', x: -12, z: 4280, r: 62, label: 'FRONT C' },
];

// Spot rings: fly through the ring centre (lateral + altitude) to mark
// the fire's head for the ground crews.
export const SPOT_RINGS = [
  { x: -6, z: 1780, alt: 132, r: 46, label: 'SPOT 1' },
  { x: 26, z: 2220, alt: 158, r: 46, label: 'SPOT 2' },
  { x: -30, z: 2660, alt: 118, r: 46, label: 'SPOT 3' },
];

// Deterministic 0..1 hash from an integer seed.
export function hash01(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >> 13; x = (x * 1274126177) >>> 0; x ^= x >> 16;
  return (x >>> 0) / 4294967296;
}

// Terrain height at (x, z): flat floor, then pine slopes that climb to
// rocky ridges. A gentle bend keeps the valley from feeling like a ruler.
export function terrainHeight(x, z) {
  const bend = Math.sin(z * 0.00055) * 26;
  const d = Math.abs(x - bend);
  if (d <= VALLEY.floorHalf) return 2 + Math.sin(z * 0.01 + x * 0.05) * 1.5;
  const rise = d - VALLEY.floorHalf;
  const ridge = Math.sin(z * 0.004 + Math.sign(x - bend) * 1.7) * 22
              + Math.sin(z * 0.013) * 9;
  return 4 + Math.pow(rise, 1.28) * 0.34 + Math.max(0, ridge) * Math.min(1, rise / 90);
}

export function valleyBend(z) { return Math.sin(z * 0.00055) * 26; }

// Pine trees scattered on the slopes and floor edges, seeded by index.
export const PINES = (() => {
  const trees = [];
  for (let i = 0; i < 1500; i++) {
    const z = 60 + hash01(i * 3 + 1) * (VALLEY.length - 120);
    const side = hash01(i * 3 + 2) < 0.5 ? -1 : 1;
    const off = 34 + hash01(i * 3 + 3) * 210;
    const x = valleyBend(z) + side * off;
    if (z > LAKE.z0 - 30 && z < LAKE.z1 + 30 && x > LAKE.x0 - 14 && x < LAKE.x1 + 14) continue;
    if (z > RUNWAY.z0 - 60 && Math.abs(x) < 46) continue;
    trees.push({ x, z, h: 13 + hash01(i * 7) * 11, tone: hash01(i * 11) });
  }
  return trees.sort((a, b) => b.z - a.z);
})();

// Is (x,z) inside the lake rectangle (water scoop / refill zone)?
export function overLake(x, z) {
  return z >= LAKE.z0 && z <= LAKE.z1 && x >= LAKE.x0 && x <= LAKE.x1;
}
export function overRunway(x, z) {
  return z >= RUNWAY.z0 && z <= RUNWAY.z1 && Math.abs(x) <= RUNWAY.half;
}
