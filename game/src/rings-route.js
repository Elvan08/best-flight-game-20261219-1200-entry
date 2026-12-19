// The mail route: eight delivery rings threaded over the Shattered Isles in
// a fixed order. Each ring hangs over a village, a lighthouse or a gap
// between peaks, so flying the route is a tour of the whole archipelago —
// out east past the Widow's Tooth, south over the saltmarsh, then home west
// along the Anvil for a sunrise landing on Posthorn Isle. Only the active
// ring counts; the next one is shown dim so the pilot can plan the turn.

import { RUN, bearingTo, wrapAngle } from './config.js';

// x, y in metres; alt in metres; note is the address on the letter.
export const RINGS = [
  { x: -1700, y: -480, alt: 300, note: 'Brinewick — harbour letters' },
  { x: -720, y: 330, alt: 395, note: 'Gullspire — the keeper’s parcel' },
  { x: 430, y: 900, alt: 445, note: 'Ternfall gap — mind the Tooth' },
  { x: 1620, y: 760, alt: 370, note: 'Cinder Cay — bakery order' },
  { x: 2260, y: -260, alt: 315, note: 'Lamprey Rock — lighthouse oil' },
  { x: 1330, y: -1080, alt: 275, note: 'Saltmarsh Holm — seed packets' },
  { x: 60, y: -1430, alt: 255, note: 'The Anvil — smith’s invoice' },
  { x: -1480, y: -430, alt: 205, note: 'Mothlight — last letter home' },
];

/** Fresh route state for a new run. */
export function createRoute() {
  return {
    activeIndex: 0,
    delivered: 0,
    score: 0,
    lastCentre: null, // 0..1 how central the last threading was
    flashes: [], // recently delivered rings, for the renderer's green fade
  };
}

/** The ring the pilot must thread next, or null when the mail is done. */
export function activeRing(route) {
  return route.activeIndex < RINGS.length ? RINGS[route.activeIndex] : null;
}

/** The ring after the active one (drawn dim), or null. */
export function nextRing(route) {
  return route.activeIndex + 1 < RINGS.length ? RINGS[route.activeIndex + 1] : null;
}

/** Facing of a ring: square to the route leg that arrives at it, so a
 *  pilot flying the leg sees a circle, not a slit. */
export function ringFacing(index) {
  const ring = RINGS[index];
  const prev = index === 0 ? { x: -2850, y: -980 } : RINGS[index - 1];
  return bearingTo(prev.x, prev.y, ring.x, ring.y);
}

/**
 * Check the plane against the active ring. A delivery counts when the plane
 * comes within the ring's radius in 3D; the score rewards threading the
 * centre. Returns the delivery record, or null.
 */
export function checkRing(route, plane, time) {
  const ring = activeRing(route);
  if (!ring) return null;
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.alt - ring.alt;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > RUN.ringRadius) return null;

  const centrality = 1 - dist / RUN.ringRadius;
  const points = RUN.ringScore + Math.round(centrality * RUN.centreBonus);
  const delivery = {
    index: route.activeIndex,
    note: ring.note,
    centrality,
    points,
    centred: centrality > 0.72,
  };
  route.flashes.push({ index: route.activeIndex, at: time });
  route.activeIndex += 1;
  route.delivered += 1;
  route.score += points;
  route.lastCentre = centrality;
  return delivery;
}

/** Distance and bearing from the plane to the active ring, for the HUD. */
export function ringGuidance(route, plane) {
  const ring = activeRing(route);
  if (!ring) return null;
  const dx = ring.x - plane.x;
  const dy = ring.y - plane.y;
  return {
    ring,
    distance: Math.hypot(dx, dy),
    altitudeDelta: ring.alt - plane.alt,
    bearing: bearingTo(plane.x, plane.y, ring.x, ring.y),
    relativeBearing: wrapAngle(bearingTo(plane.x, plane.y, ring.x, ring.y) - plane.heading),
  };
}

/** Total route length in metres, start to last ring to the strip. */
export function routeLength() {
  let total = 0;
  let prev = { x: -2850, y: -980 };
  for (const ring of RINGS) {
    total += Math.hypot(ring.x - prev.x, ring.y - prev.y);
    prev = ring;
  }
  total += Math.hypot(-1750 - prev.x, 0 - prev.y) + 1750;
  return Math.round(total);
}
