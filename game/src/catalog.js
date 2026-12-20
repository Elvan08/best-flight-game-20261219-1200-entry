// The dawn post catalogue: every route, stop, weather, refit and grade the
// game can actually fly. 36 mail routes are generated deterministically
// from 18 named isle stops (route 1 is the classic eight-letter run,
// unchanged), each route carries its own weather class, par time, fuel
// allotment and score multiplier, and the three Posthorn refits trade
// speed, tank and handling in the flight model itself — nothing here is
// a label without a mechanism behind it.

// ---- 18 named stops: x, y in metres, alt the ring hangs at, cargo note ----
export const STOPS = [
  { name: 'Brinewick', x: -1700, y: -480, alt: 300, note: 'Brinewick — harbour letters' },
  { name: 'Gullspire', x: -720, y: 330, alt: 395, note: 'Gullspire — the keeper’s parcel' },
  { name: 'Ternfall Gap', x: 430, y: 900, alt: 445, note: 'Ternfall gap — mind the Tooth' },
  { name: 'Cinder Cay', x: 1620, y: 760, alt: 370, note: 'Cinder Cay — bakery order' },
  { name: 'Lamprey Rock', x: 2260, y: -260, alt: 315, note: 'Lamprey Rock — lighthouse oil' },
  { name: 'Saltmarsh Holm', x: 1330, y: -1080, alt: 275, note: 'Saltmarsh Holm — seed packets' },
  { name: 'The Anvil', x: 60, y: -1430, alt: 255, note: 'The Anvil — smith’s invoice' },
  { name: 'Mothlight', x: -1480, y: -430, alt: 205, note: 'Mothlight — last letter home' },
  { name: 'Far Lantern', x: -2950, y: 250, alt: 340, note: 'Far Lantern — keeper’s tea' },
  { name: 'North Sister', x: -450, y: 1950, alt: 460, note: 'North Sister — wool bales’ manifest' },
  { name: 'South Sister', x: 2650, y: -1450, alt: 360, note: 'South Sister — net-mender’s twine' },
  { name: 'Ember Reef', x: 3050, y: 1250, alt: 330, note: 'Ember Reef — lamp wicks' },
  { name: 'Widow’s Tooth', x: 1180, y: 560, alt: 500, note: 'Widow’s Tooth — climbers’ post' },
  { name: 'Harbour Steps', x: -520, y: 430, alt: 245, note: 'Harbour Steps — ferry tickets' },
  { name: 'Kittiwake Shoal', x: -2400, y: 1250, alt: 265, note: 'Kittiwake Shoal — egg collectors’ permit' },
  { name: 'Dunlin Flats', x: 900, y: -2100, alt: 245, note: 'Dunlin Flats — salt pans’ ledger' },
  { name: 'Puffin Stack', x: 3200, y: -450, alt: 305, note: 'Puffin Stack — bird warden’s report' },
  { name: 'Sable Head', x: -2600, y: -1750, alt: 285, note: 'Sable Head — wreckers’ warning' },
];

// ---- 6 weather classes: wind/gust scale the gust field, visibility and
// fog/rain drive the renderer, thermal is real lift in the flight model,
// mult is what the postmaster pays for flying in it. ----
export const WEATHERS = [
  { name: 'Dawn Calm', wind: 0.45, gust: 0.3, visibility: 1, fog: 0, rain: 0, thermal: 0, mult: 1 },
  { name: 'NW Crosswind', wind: 1, gust: 1, visibility: 0.95, fog: 0.04, rain: 0, thermal: 0, mult: 1.1 },
  { name: 'Squall Line', wind: 1.45, gust: 1.9, visibility: 0.8, fog: 0.1, rain: 0.55, thermal: 0, mult: 1.25 },
  { name: 'Storm Cell', wind: 1.9, gust: 2.7, visibility: 0.62, fog: 0.16, rain: 1, thermal: 0, mult: 1.45 },
  { name: 'Sea Fog', wind: 0.7, gust: 0.5, visibility: 0.42, fog: 0.55, rain: 0, thermal: 0, mult: 1.3 },
  { name: 'Dawn Thermal', wind: 0.85, gust: 0.9, visibility: 1, fog: 0, rain: 0, thermal: 1.5, mult: 1.15 },
];

// ---- 3 refits of Posthorn No. 9: every number feeds stepPlane. ----
export const REFITS = [
  {
    name: 'Posthorn Standard', thrust: 13.5, dragK: 0.0021, fuelBurn: 0.78,
    tank: 165, maxSpeed: 88, rollRate: 2.1, pitchRate: 1.15, stallSpeed: 25,
    blurb: 'the honest all-rounder',
  },
  {
    name: 'Swift Courier', thrust: 15.2, dragK: 0.0018, fuelBurn: 1.08,
    tank: 145, maxSpeed: 97, rollRate: 2.45, pitchRate: 1.3, stallSpeed: 27,
    blurb: 'fast and thirsty, small tank',
  },
  {
    name: 'Longhaul Tanker', thrust: 12.8, dragK: 0.0022, fuelBurn: 0.55,
    tank: 200, maxSpeed: 80, rollRate: 1.8, pitchRate: 1, stallSpeed: 23,
    blurb: 'slow, frugal, huge tank',
  },
];

// ---- 6 postmaster grades, best to worst, by share of the route's
// achievable score (and whether the post survived the arrival). ----
export const GRADES = [
  { grade: 'S', title: 'Postmaster General', minRatio: 0.82 },
  { grade: 'A', title: 'Dawn Ace', minRatio: 0.68 },
  { grade: 'B', title: 'Trusted Courier', minRatio: 0.54 },
  { grade: 'C', title: 'Fair-Weather Postie', minRatio: 0.4 },
  { grade: 'D', title: 'Battered But Home', minRatio: 0.22 },
  { grade: 'E', title: 'Lost Post', minRatio: 0 },
];

export function gradeFor(ratio, survivable) {
  if (!survivable) return GRADES[GRADES.length - 1];
  return GRADES.find((g) => ratio >= g.minRatio) ?? GRADES[GRADES.length - 1];
}

const START = { x: -2850, y: -980 }; // airborne start, west of Brinewick
const FINAL_FIX = { x: -1750, y: 0 }; // then 1750 m down the strip line

function hash01(a, b, c) {
  let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function routeDistance(stops) {
  let total = 0;
  let prev = START;
  for (const stop of stops) {
    total += Math.hypot(stop.x - prev.x, stop.y - prev.y);
    prev = stop;
  }
  return total + Math.hypot(FINAL_FIX.x - prev.x, FINAL_FIX.y - prev.y) + 1750;
}

function makeRoute(index, stopIndexes, weatherIndex) {
  const stops = stopIndexes.map((i) => STOPS[i]);
  const weather = WEATHERS[weatherIndex];
  const distance = Math.round(routeDistance(stops));
  return {
    index,
    number: index + 1,
    name: index === 0
      ? 'The Classic Dawn Run'
      : `${stops[0].name} → ${stops[stops.length - 1].name}`,
    stops,
    rings: stops.map((s) => ({ x: s.x, y: s.y, alt: s.alt, note: s.note, stop: s.name })),
    weather,
    distance,
    // Par at a working cruise, fuel with a margin for the weather and
    // the join circuit — both derived from the real leg lengths.
    parTime: Math.round(Math.min(560, Math.max(210, distance / 42))),
    fuel: Math.round(Math.min(185, Math.max(72, 26 + distance / 118))),
    scoreMult: Math.round(weather.mult * (0.9 + stops.length * 0.03) * 100) / 100,
  };
}

/**
 * The 36-route catalogue. Route 1 is the classic eight. The rest are
 * perimeter tours of 6–10 stops: the 18 stops sorted by bearing around
 * the archipelago's heart, then walked in one direction with a seeded
 * stride of 1–2 stops, rotated to start nearest the airborne entry.
 * Legs stay smooth and tour-like — no zigzag backtracking — while the
 * 36 combinations of start, direction, stride and weather all differ.
 */
export const ROUTES = (() => {
  const centre = { x: 100, y: -150 };
  const byBearing = STOPS
    .map((stop, i) => ({ i, a: Math.atan2(stop.y - centre.y, stop.x - centre.x) }))
    .sort((p, q) => p.a - q.a)
    .map((entry) => entry.i);

  // Bearing slots of the western stops, nearest the airborne entry:
  // the tour starts there and walks the perimeter in one direction, so
  // no leg ever jumps across the archipelago.
  const westSlots = byBearing
    .map((stopIndex, slot) => ({ stopIndex, slot }))
    .filter(({ stopIndex }) => STOPS[stopIndex].x < -600)
    .map(({ slot }) => slot);

  const routes = [makeRoute(0, [0, 1, 2, 3, 4, 5, 6, 7], 1)];
  for (let i = 1; i < 36; i += 1) {
    const count = 6 + (i % 5); // 6..10 letters
    const dir = i % 2 ? 1 : -1;
    let pos = westSlots[Math.floor(hash01(i * 31, 1, 7) * westSlots.length)];
    const order = [];
    const seen = new Set();
    let guard = 0;
    while (order.length < count && guard < 60) {
      guard += 1;
      const stopIndex = byBearing[((pos % STOPS.length) + STOPS.length) % STOPS.length];
      const prev = order.length ? STOPS[order[order.length - 1]] : null;
      const leg = prev
        ? Math.hypot(STOPS[stopIndex].x - prev.x, STOPS[stopIndex].y - prev.y)
        : Infinity;
      // Skip stops already used or closer than a comfortable turn to the
      // previous letter — adjacent villages make impossible legs.
      if (!seen.has(stopIndex) && leg >= 850) {
        seen.add(stopIndex);
        order.push(stopIndex);
      }
      pos += dir * (1 + Math.floor(hash01(i * 31, guard, 3) * 3));
    }
    routes.push(makeRoute(i, order, i % WEATHERS.length));
  }
  return routes;
})();

/** Fuel actually loaded: the route allotment scaled by the refit's burn,
 *  capped by its tank — the Swift's small tank bites on the long routes. */
export function fuelFor(route, refit) {
  return Math.min(refit.tank, Math.round(route.fuel * (refit.fuelBurn / 0.78)));
}

/** Achievable-score estimate the grade ratio is measured against. */
export function maxScoreFor(route) {
  return Math.round(route.rings.length * 640 * route.scoreMult + 1000 + route.fuel * 3);
}

export const CATALOGUE = {
  routes: ROUTES.length,
  stops: STOPS.length,
  weathers: WEATHERS.length,
  refits: REFITS.length,
  grades: GRADES.length,
};
