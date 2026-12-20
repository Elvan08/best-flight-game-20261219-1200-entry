// Screenshot staging: ?shot=title|rings|approach|landed&seed=N places the
// Posthorn in a composed moment of the real game and lets the autopilot
// fly her there under the real rules for a fixed number of steps, so every
// screenshot is a genuine render of genuine flight — same physics, same
// HUD, same dawn — just deterministically posed. The staging code ships in
// the game; it changes nothing unless the shot parameter is present.

import { bearingTo, degToRad } from './config.js';
import { REFITS, ROUTES, fuelFor, gradeFor, maxScoreFor } from './catalog.js';
import { createPlane, stepPlane } from './flight-model.js';
import { createRoute } from './rings-route.js';
import { autopilotInput } from './autopilot.js';
import { judgeTouchdown } from './landing.js';

const STEP = 1 / 60;

/** Fly the autopilot for a fixed number of steps to settle the pose. */
function settle(game, steps) {
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(game.plane, game.route);
    stepPlane(game.plane, input, STEP, {
      isles: game.isles, seed: game.seed, weather: game.route.def.weather,
    });
    game.elapsed += STEP;
    game.time += STEP;
  }
}

/** Point the game's catalogue selection at a route/refit and build state. */
function select(game, routeIndex, refitIndex) {
  game.routeIndex = routeIndex;
  game.refitIndex = refitIndex;
  const def = ROUTES[routeIndex];
  const refit = REFITS[refitIndex];
  game.plane = createPlane(refit, fuelFor(def, refit));
  game.route = createRoute(def);
  return { def, refit, plane: game.plane, route: game.route };
}

/**
 * Pose the game for a named shot. Returns true when a shot was staged.
 * Each scene sets the plane, the route progress and the clock, then lets
 * the autopilot settle the dynamics so bank, pitch and speed are honest.
 */
export function stageShot(game, name) {
  let { plane, route } = select(game, 0, 0);
  game.message = null;
  game.result = null;

  if (name === 'title') {
    // Opening frame: title over the live run, posed a few hundred metres
    // short of ring one so the gold hoop hangs big over Brinewick beside
    // the lettering, isles on both sides, sun climbing on the right.
    game.mode = 'title';
    plane.x = -2120;
    plane.y = -688;
    plane.alt = 294;
    plane.heading = degToRad(64);
    plane.speed = 56;
    plane.throttle = 0.66;
    game.elapsed = 0;
    game.time = 14;
    settle(game, 55);
    return true;
  }

  if (name === 'rings') {
    // Mid-route on Route 15 (10 letters, Squall Line) in the Swift Courier
    // refit: three delivered, banking through rain onto the Widow's Tooth
    // ring — destination, weather and letter count all read on the HUD.
    ({ plane, route } = select(game, 14, 1));
    game.mode = 'flying';
    route.activeIndex = 3;
    route.delivered = 3;
    route.score = 2790;
    const prev = route.rings[2];
    const ring = route.rings[3];
    plane.x = prev.x + (ring.x - prev.x) * 0.52;
    plane.y = prev.y + (ring.y - prev.y) * 0.52;
    plane.alt = prev.alt + (ring.alt - prev.alt) * 0.52;
    plane.heading = bearingTo(prev.x, prev.y, ring.x, ring.y);
    plane.speed = 59;
    plane.throttle = 0.74;
    plane.fuel = 84;
    game.elapsed = 141;
    game.time = 141;
    const banner = `✉ ${prev.stop} — letter delivered! Next: ${ring.stop}`;
    game.message = { text: banner, until: game.time + 30 };
    settle(game, 80);
    game.message = { text: banner, until: game.time + 30 };
    return true;
  }

  if (name === 'approach') {
    // Final approach into the sunrise: gear down, strip ahead, approach
    // lights sequencing, PAPI lit, altitude and speed on the tapes.
    game.mode = 'flying';
    route.activeIndex = 8;
    route.delivered = 8;
    route.score = 6120;
    plane.x = -1380;
    plane.y = 26;
    plane.alt = 96;
    plane.heading = degToRad(90);
    plane.speed = 36;
    plane.throttle = 0.34;
    plane.fuel = 82;
    plane.gearDown = true;
    game.elapsed = 264;
    game.time = 264;
    game.message = { text: '✉ All delivered — bring her home', until: game.time + 30 };
    settle(game, 80);
    game.message = { text: '✉ All delivered — bring her home', until: game.time + 30 };
    return true;
  }

  if (name === 'landed') {
    // Rollout on the home strip with the postmaster's panel: the touchdown
    // is judged by the real landing judge from a greased arrival record.
    game.mode = 'ended';
    route.activeIndex = 8;
    route.delivered = 8;
    route.score = 6120;
    plane.x = 60;
    plane.y = 3;
    plane.alt = 15.6;
    plane.heading = degToRad(90);
    plane.speed = 13;
    plane.throttle = 0;
    plane.fuel = 74;
    plane.gearDown = true;
    plane.onGround = true;
    game.elapsed = 281;
    game.time = 281;
    const touch = {
      x: -210, y: 3, alt: 14, speed: 33.5, verticalSpeed: -0.55,
      heading: degToRad(90), roll: 0.02, gearDown: true,
      onRunway: true, overWater: false,
    };
    const judged = judgeTouchdown(touch);
    const timeBonus = Math.max(0, (route.def.parTime - game.elapsed) * 2);
    const total = route.score + judged.score + Math.round(plane.fuel) * 6 + timeBonus;
    const grade = gradeFor(total / maxScoreFor(route.def), judged.survivable);
    game.result = {
      headline: 'All letters home!',
      verdict: '“Every letter home, and not a rattle. Tea’s on.”',
      rating: judged.rating,
      reasons: judged.reasons,
      delivered: 8,
      totalStops: route.rings.length,
      routeLine: `Route ${route.def.number} · ${route.def.name} · ${route.def.weather.name} · ${plane.refit.name}`,
      grade: grade.grade,
      gradeTitle: grade.title,
      ringScore: route.score,
      landingScore: judged.score,
      fuelLeft: plane.fuel,
      fuelBonus: Math.round(plane.fuel) * 6,
      timeText: '4:41',
      parText: `${Math.floor(route.def.parTime / 60)}:${String(route.def.parTime % 60).padStart(2, '0')}`,
      timeBonus,
      total,
    };
    return true;
  }

  return false;
}
