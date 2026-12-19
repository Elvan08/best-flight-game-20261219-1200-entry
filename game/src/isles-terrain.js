// The Shattered Isles: a dawn archipelago of broken, steep little islands
// scattered over a calm sea. Terrain is analytic — every island is a radial
// height profile with seeded angular noise — so heightAt() is exact, cheap
// and identical in the browser, in the autopilot proof and in a screenshot
// staging run. The renderer draws the same profiles as stacked contour
// rings, which is what makes the land read as terrain from the chase view.

import { RUNWAY, clamp } from './config.js';
import { makeRng, hash2, range } from './random.js';

// The named isles the mail route threads between. Positions are authored so
// the ring route (rings-route.js) always has land in frame; heights stay
// below the ring altitudes except where a gap is meant to feel tight.
const NAMED_ISLES = [
  { name: 'Posthorn Isle', x: 0, y: 0, radius: 780, peak: 96, home: true },
  { name: 'Brinewick', x: -1750, y: -620, radius: 560, peak: 150, village: true },
  { name: 'Gullspire', x: -820, y: 520, radius: 470, peak: 235 },
  { name: 'Ternfall', x: 420, y: 1080, radius: 620, peak: 290 },
  { name: 'Widow’s Tooth', x: 1180, y: 560, radius: 380, peak: 320 },
  { name: 'Cinder Cay', x: 1780, y: 880, radius: 520, peak: 190, village: true },
  { name: 'Lamprey Rock', x: 2350, y: -180, radius: 430, peak: 165, lighthouse: true },
  { name: 'Saltmarsh Holm', x: 1420, y: -1180, radius: 640, peak: 110, village: true },
  { name: 'The Anvil', x: 120, y: -1620, radius: 560, peak: 205 },
  { name: 'Mothlight', x: -1680, y: -760, radius: 500, peak: 140, lighthouse: true },
  { name: 'Far Lantern', x: -2950, y: 250, radius: 600, peak: 180, lighthouse: true },
  { name: 'North Sister', x: -450, y: 1950, radius: 700, peak: 260 },
  { name: 'South Sister', x: 2650, y: -1450, radius: 660, peak: 175 },
  { name: 'Ember Reef', x: 3050, y: 1250, radius: 540, peak: 150 },
];

/**
 * Grow the archipelago from a seed: the named isles plus a seeded scatter of
 * smaller skerries so no heading ever shows empty sea for long. Each island
 * carries its contour noise, trees and houses precomputed — generation is
 * done once, rendering only projects.
 */
export function buildIsles(seed) {
  const rng = makeRng(seed ^ 0x15e5);
  const isles = NAMED_ISLES.map((isle, index) => finishIsle(isle, index, rng));

  // Seeded skerries: small, low, everywhere the route might look.
  let placed = 0;
  let guard = 0;
  while (placed < 30 && guard < 400) {
    guard += 1;
    const x = range(rng, -4600, 4600);
    const y = range(rng, -3400, 3400);
    if (isles.some((isle) => Math.hypot(isle.x - x, isle.y - y) < isle.radius + 420)) continue;
    // Keep the final approach corridor west of the strip clear of land.
    if (x > -2400 && x < 600 && Math.abs(y) < 420) continue;
    isles.push(finishIsle(
      { name: '', x, y, radius: range(rng, 190, 420), peak: range(rng, 35, 130) },
      isles.length,
      rng,
    ));
    placed += 1;
  }
  return isles;
}

function finishIsle(isle, index, rng) {
  // Angular radius noise, one value per contour vertex, shared by every
  // contour level so the rings nest instead of crossing.
  const vertices = 30;
  const noise = [];
  for (let i = 0; i < vertices; i += 1) {
    noise.push(0.78 + hash2(index * 131 + 7, i * 17 + 3) * 0.44);
  }
  const finished = { ...isle, index, vertices, noise, trees: [], houses: [] };

  // Pine trees on the slopes, denser low down where the soil is.
  const treeCount = Math.round(isle.radius / 9);
  for (let i = 0; i < treeCount; i += 1) {
    const angle = rng() * Math.PI * 2;
    const t = Math.pow(rng(), 0.7); // 0 at shore, 1 at summit
    const r = isle.radius * (1 - t * 0.82) * 0.92;
    const x = isle.x + Math.cos(angle) * r;
    const y = isle.y + Math.sin(angle) * r;
    const h = profileHeight(finished, x, y);
    if (h > 6 && h < isle.peak * 0.86) {
      finished.trees.push({ x, y, h, size: range(rng, 9, 17) });
    }
  }

  // Village houses near the shore of the inhabited isles — the addresses
  // the letters are for. Warm windows are drawn by the renderer.
  if (isle.village || isle.home) {
    const houseCount = isle.home ? 7 : 11;
    for (let i = 0; i < houseCount; i += 1) {
      const angle = rng() * Math.PI * 2;
      const r = isle.radius * range(rng, 0.42, 0.78);
      const x = isle.x + Math.cos(angle) * r;
      const y = isle.y + Math.sin(angle) * r;
      if (isle.home && Math.abs(y) < 150 && x > -560 && x < 560) continue; // keep the strip clear
      const h = profileHeight(finished, x, y);
      if (h > 4) finished.houses.push({ x, y, h, size: range(rng, 13, 22), warm: rng() });
    }
  }
  return finished;
}

/** Height of one island's profile at a point (0 outside its shore). */
export function profileHeight(isle, x, y) {
  const dx = x - isle.x;
  const dy = y - isle.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= isle.radius * 1.25) return 0;
  // Sample the same angular noise the contours use, interpolated.
  const angle = Math.atan2(dy, dx);
  const turn = ((angle / (Math.PI * 2)) % 1 + 1) % 1;
  const slot = turn * isle.vertices;
  const i0 = Math.floor(slot) % isle.vertices;
  const i1 = (i0 + 1) % isle.vertices;
  const frac = slot - Math.floor(slot);
  const shore = isle.radius * (isle.noise[i0] + (isle.noise[i1] - isle.noise[i0]) * frac);
  if (dist >= shore) return 0;
  const t = 1 - dist / shore; // 0 shore -> 1 centre
  // Steep broken-isle profile: quick rise off the beach, craggy top.
  return isle.peak * Math.pow(t, 1.35) * (0.86 + 0.14 * Math.sin(t * 9 + isle.index));
}

/**
 * Terrain height anywhere. The home isle is flattened around the runway so
 * the strip sits on a plateau at RUNWAY.elevation with a grass apron.
 */
export function heightAt(isles, x, y) {
  let height = 0;
  for (const isle of isles) {
    const dx = x - isle.x;
    const dy = y - isle.y;
    if (dx * dx + dy * dy > (isle.radius * 1.3) ** 2) continue;
    const h = profileHeight(isle, x, y);
    if (h > height) height = h;
  }
  // Runway plateau: blend the natural hill down to strip elevation.
  const along = x - RUNWAY.centreX;
  const across = Math.abs(y - RUNWAY.centreY);
  if (along > -RUNWAY.length / 2 - 260 && along < RUNWAY.length / 2 + 260 && across < 300) {
    const edgeAlong = clamp((RUNWAY.length / 2 + 260 - Math.abs(along)) / 260, 0, 1);
    const edgeAcross = clamp((300 - across) / 190, 0, 1);
    const blend = Math.min(edgeAlong, edgeAcross);
    const plateau = RUNWAY.elevation + Math.max(0, across - 90) * 0.05;
    height = height * (1 - blend) + Math.min(height, plateau) * blend;
    if (across < 70 && Math.abs(along) < RUNWAY.length / 2 + 60) {
      height = RUNWAY.elevation;
    }
  }
  return height;
}

/** Is a point over the runway surface itself (not just the plateau)? */
export function onRunway(x, y) {
  return (
    Math.abs(x - RUNWAY.centreX) <= RUNWAY.length / 2 &&
    Math.abs(y - RUNWAY.centreY) <= RUNWAY.width / 2
  );
}

/** The aiming point for touchdown, in world coordinates. */
export function touchdownPoint() {
  return {
    x: RUNWAY.centreX - RUNWAY.thresholdBack + RUNWAY.touchdownForward,
    y: RUNWAY.centreY,
    alt: RUNWAY.elevation,
  };
}

/** The final-approach fix: lined up on the strip, west of the threshold. */
export function finalFix() {
  return { x: RUNWAY.centreX - 1750, y: RUNWAY.centreY, alt: RUNWAY.elevation + 98 };
}
