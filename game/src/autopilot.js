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
    // does not swing wide over the water; slow more when close and badly
    // angled, or the turn radius orbits the ring instead of threading it.
    if (ring.alt < 260) targetSpeed = 50;
    const distToRing = Math.hypot(ring.x - plane.x, ring.y - plane.y);
    const angleOff = Math.abs(wrapAngle(bearingTo(plane.x, plane.y, ring.x, ring.y) - plane.heading));
    if (distToRing < 800 && angleOff > 0.7) targetSpeed = 41;
  } else {
    // Catalogue routes end all over the archipelago, not just west of the
    // strip, so the approach is a proper join: unless already lined up on
    // final (west of the strip, near the centreline, heading east) or
    // committed low over the threshold, fly to the join point far west
    // and come back down the centreline like a real circuit.
    const fix = finalFix();
    const headingErrEast = Math.abs(wrapAngle(plane.heading - degToRad(RUNWAY.headingDeg)));
    const linedUp = plane.x < -650 && plane.x > -2900
      && Math.abs(plane.y) < 720 && headingErrEast < 1.0;
    const committed = plane.x >= -650 && Math.abs(plane.y) < 130
      && headingErrEast < 0.42 && plane.alt < RUNWAY.elevation + 85
      && (plane.x < 420 || plane.alt < RUNWAY.elevation + 32);
    if (!linedUp && !committed) {
      const join = { x: -2650, y: 0 };
      const distToFix = Math.hypot(fix.x - plane.x, fix.y - plane.y);
      if (plane.x < -1200 && distToFix < 1750) {
        // Already west of the strip (the classic run ends here): join the
        // fix directly instead of flying a full circuit to the join point.
        target = { x: fix.x, y: fix.y };
        targetAlt = fix.alt + 45;
        targetSpeed = 46;
      } else {
        target = plane.x < join.x - 150 ? { x: fix.x, y: fix.y } : join;
        // Join high enough to clear the Widow's Tooth (peak 320 m) on the
        // way west from the eastern stops.
        targetAlt = plane.x < join.x - 150 ? fix.alt + 55 : RUNWAY.elevation + 390;
        targetSpeed = 50;
      }
      return steerTowards(plane, target, targetAlt, targetSpeed);
    }
    {
      // On final: steer for a centreline point ahead of the nose (never
      // the aiming point itself — pass it still airborne and the steering
      // would swing round to chase a point behind the wing).
      const aim = touchdownPoint();
      // Aim across the centreline, not at it: the offset cancels wind
      // drift and converges the lateral error instead of paralleling it.
      target = {
        x: Math.max(aim.x, plane.x + 300),
        y: aim.y - plane.y * 0.95 - clamp((plane.wind?.y ?? 0) * 22, -55, 55),
      };
      const distToAim = Math.max(0, aim.x - plane.x);
      // Glidepath to the aiming point, steep enough that thermal lift
      // cannot float her the length of the strip.
      targetAlt = RUNWAY.elevation + Math.max(0, distToAim * 0.075);
      targetSpeed = FLIGHT.approachSpeed - 3;
      if (!plane.gearDown && plane.alt - RUNWAY.elevation < 190) {
        return { pitch: 0, roll: 0, throttleDelta: 0, gearToggle: true };
      }
      // Flare: inside the last stretch, trade speed for a gentle sink.
      if (plane.alt - RUNWAY.elevation < 9 && distToAim < 300) {
        return flareInput(plane);
      }
      // Feed the glidepath's own descent rate forward, or the altitude PD
      // settles a steady 25+ m above the path and floats past the strip.
      return steerTowards(plane, target, targetAlt, targetSpeed, -2.55);
    }
  }

  return steerTowards(plane, target, targetAlt, targetSpeed);
}

/** Heading/pitch/throttle PD control towards a point at an altitude. */
function steerTowards(plane, target, targetAlt, targetSpeed, climbBias = 0) {
  const desiredHeading = bearingTo(plane.x, plane.y, target.x, target.y);
  const headingError = wrapAngle(desiredHeading - plane.heading);
  // Bank into the turn, capped so the demo flight looks flown, not railed.
  const roll = clamp(headingError * 1.15, -0.78, 0.78);

  const altError = targetAlt - plane.alt;
  const desiredClimb = clamp(altError * 0.09 + climbBias, -6.5, 6.5);
  const pitchForClimb = Math.asin(clamp((desiredClimb + FLIGHT.sinkRate) / Math.max(plane.speed, 20), -0.5, 0.5));
  let pitch = clamp(pitchForClimb / FLIGHT.maxPitch, -1, 1);
  // Stall guard: slow flight trades altitude for speed first, always.
  if (plane.speed < 32 && !plane.onGround) pitch = Math.min(pitch, -0.18);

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
