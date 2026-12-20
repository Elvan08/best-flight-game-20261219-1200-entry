// The mail route being flown: one of the 36 catalogue routes from
// catalog.js, threaded ring by ring over the Shattered Isles in order.
// Route 1 is the classic eight-letter run; the other 35 tour 6–10 of the
// 18 named stops in their own weather. Only the active ring counts; the
// next one is shown dim so the pilot can plan the turn, and every ring
// pays the route's score multiplier (weather and length included).

import { RUN, bearingTo, wrapAngle } from './config.js';
import { ROUTES } from './catalog.js';

// The classic route's rings, kept as a named export for staging/tools.
export const RINGS = ROUTES[0].rings;

/** Fresh route state for a new run on a catalogue route definition. */
export function createRoute(def = ROUTES[0]) {
  return {
    def,
    rings: def.rings,
    activeIndex: 0,
    delivered: 0,
    score: 0,
    lastCentre: null, // 0..1 how central the last threading was
    flashes: [], // recently delivered rings, for the renderer's green fade
  };
}

/** The ring the pilot must thread next, or null when the mail is done. */
export function activeRing(route) {
  return route.activeIndex < route.rings.length ? route.rings[route.activeIndex] : null;
}

/** The ring after the active one (drawn dim), or null. */
export function nextRing(route) {
  return route.activeIndex + 1 < route.rings.length ? route.rings[route.activeIndex + 1] : null;
}

/** Facing of a ring: square to the route leg that arrives at it, so a
 *  pilot flying the leg sees a circle, not a slit. */
export function ringFacing(route, index) {
  const rings = route.rings ?? route;
  const ring = rings[index];
  const prev = index === 0 ? { x: -2850, y: -980 } : rings[index - 1];
  return bearingTo(prev.x, prev.y, ring.x, ring.y);
}

/**
 * Check the plane against the active ring. A delivery counts when the plane
 * comes within the ring's radius in 3D; the score rewards threading the
 * centre and pays the route multiplier. Returns the delivery record, or null.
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
  const base = RUN.ringScore + centrality * RUN.centreBonus;
  const points = Math.round(base * (route.def?.scoreMult ?? 1));
  const delivery = {
    index: route.activeIndex,
    note: ring.note,
    stop: ring.stop,
    nextStop: route.rings[route.activeIndex + 1]?.stop ?? null,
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

/** Total length of a route definition in metres (catalogue figure). */
export function routeLength(def = ROUTES[0]) {
  return def.distance;
}
