// The autopilot: a steady-handed stand-in pilot that flies the whole mail
// run through the real controls — stick, throttle and gear — never by
// moving the plane directly. It exists for three honest jobs: the title
// screen's demo flight, the deterministic screenshot staging, and the
// headless proof that the route can actually be completed on one tank.
// A human can out-fly it; it banks late and flares early, like a student.

import { FLIGHT, RUNWAY, bearingTo, clamp, degToRad, wrapAngle } from './config.js';
import { activeRing } from './rings-route.js';
import { finalFix, touchdownPoint } from './isles-terrain.js';

/**
 * Decide one step of control input.
 * plane/route are the live state; phase is derived: rings first, then the
 * final fix, then the glidepath to the aiming point.
 * Returns { pitch, roll, throttleDelta, gearToggle } in flight-model units.
 */
export function autopilotInput(plane, route) {
  const ring = activeRing(route);
  let target;
  let targetSpeed = FLIGHT.cruiseSpeed;
  let targetAlt;

  if (ring) {
    target = { x: ring.x, y: ring.y };
    targetAlt = ring.alt;
    // Slow a touch for the tight low rings so the turn onto the next leg
    // does not swing wide over the water.
    if (ring.alt < 260) targetSpeed = 50;
  } else {
    const fix = finalFix();
    const distToFix = Math.hypot(fix.x - plane.x, fix.y - plane.y);
    if (plane.x > -520 && plane.alt > RUNWAY.elevation + 55) {
      // Missed approach: climb away west and rejoin the fix rather than
      // circling the strip at low altitude.
      target = { x: -2350, y: 0 };
      targetAlt = RUNWAY.elevation + 230;
      targetSpeed = 48;
      return steerTowards(plane, target, targetAlt, targetSpeed);
    }
    if (distToFix > 280 && plane.x < fix.x + 300) {
      target = { x: fix.x, y: fix.y };
      targetAlt = fix.alt + 45;
      targetSpeed = 46;
    } else {
      // On final: steer for a centreline point ahead of the nose (never
      // the aiming point itself — pass it still airborne and the steering
      // would swing round to chase a point behind the wing).
      const aim = touchdownPoint();
      target = { x: Math.max(aim.x, plane.x + 240), y: aim.y };
      const distToAim = Math.max(0, aim.x - plane.x);
      // 3.2-degree glidepath to the aiming point, floored at strip height.
      targetAlt = RUNWAY.elevation + Math.max(0, distToAim * 0.056);
      targetSpeed = FLIGHT.approachSpeed;
      if (!plane.gearDown && plane.alt - RUNWAY.elevation < 190) {
        return { pitch: 0, roll: 0, throttleDelta: 0, gearToggle: true };
      }
      // Flare: inside the last stretch, trade speed for a gentle sink.
      if (plane.alt - RUNWAY.elevation < 13 && distToAim < 300) {
        return flareInput(plane);
      }
    }
  }

  return steerTowards(plane, target, targetAlt, targetSpeed);
}

/** Heading/pitch/throttle PD control towards a point at an altitude. */
function steerTowards(plane, target, targetAlt, targetSpeed) {
  const desiredHeading = bearingTo(plane.x, plane.y, target.x, target.y);
  const headingError = wrapAngle(desiredHeading - plane.heading);
  // Bank into the turn, capped so the demo flight looks flown, not railed.
  const roll = clamp(headingError * 1.15, -0.78, 0.78);

  const altError = targetAlt - plane.alt;
  const desiredClimb = clamp(altError * 0.09, -6.5, 6.5);
  const pitchForClimb = Math.asin(clamp((desiredClimb + FLIGHT.sinkRate) / Math.max(plane.speed, 20), -0.5, 0.5));
  const pitch = clamp(pitchForClimb / FLIGHT.maxPitch, -1, 1);

  const speedError = targetSpeed - plane.speed;
  const throttleDelta = clamp(speedError * 0.09 + (altError > 30 ? 0.25 : 0), -1, 1);

  return { pitch, roll, throttleDelta, gearToggle: false };
}

/** The last seconds: nose up a little, throttle to idle, wings level.
 *  The pitch ask stays modest — haul too hard and she balloons, stalls
 *  and drops in, which the landing judge quite rightly calls a crash. */
function flareInput(plane) {
  const height = plane.alt - RUNWAY.elevation;
  // Ease the nose up as the strip rises, but never so much that she
  // floats the length of the runway in ground effect.
  const pitch = height > 8 ? 0.02 : height > 4 ? 0.06 : 0.1;
  const headingError = wrapAngle(degToRad(RUNWAY.headingDeg) - plane.heading);
  return {
    pitch,
    // Wings level for touchdown; lateral corrections belong to the
    // approach, not the flare.
    roll: clamp(headingError * 1.2 - plane.roll * 0.9, -0.3, 0.3),
    // Keep a whisper of power on: idle plus gear drag bleeds speed into
    // a stall-drop in seconds, full power floats her off the far end.
    throttleDelta: plane.speed > 34 ? -0.7 : plane.speed < 29 ? 0.3 : -0.3,
    gearToggle: false,
  };
}
