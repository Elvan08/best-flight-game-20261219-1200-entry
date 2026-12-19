// Seeded randomness for DAWNPOST. The archipelago, its clouds, its trees and
// the morning gusts are all grown from one seed, so a screenshot staging run
// and a player's run with the same seed see the same shattered isles.
// Nothing in the game calls Math.random() for world building.

/** mulberry32: tiny, fast, good enough for islands and clouds. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 hash of two integers — per-vertex island noise that does
 *  not depend on the order things happen to be generated in. */
export function hash2(a, b) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise over the world plane, for sea sparkle and cloud puffs. */
export function valueNoise(x, y, scale) {
  const gx = x / scale;
  const gy = y / scale;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** A seeded shuffle (Fisher–Yates) — used to scatter which village
 *  windows are lit without touching the island layout itself. */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Read ?seed= from the page URL, defaulting to the house seed. */
export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isInteger(raw) && raw > 0 ? raw : 1907;
}

/** Pick a value in [lo, hi) from an rng stream. */
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

/** Pick an integer in [lo, hi] inclusive from an rng stream. */
export function rangeInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
