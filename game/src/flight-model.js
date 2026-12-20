// The Posthorn's flight model: arcade, but honest. Throttle makes speed,
// pitch trades speed for altitude, bank turns the nose, the wing stalls if
// you haul it slow and nose-high, fuel burns with the throttle, and the
// dawn gusts shove the little plane sideways. Pure functions over a plain
// state object — the browser loop, the screenshot autopilot and the node
// proof all step this exact code.

import { FLIGHT, WORLD, clamp, headingVector, rightVector, wrapAngle } from './config.js';
import { REFITS, WEATHERS } from './catalog.js';
import { heightAt, onRunway } from './isles-terrain.js';

/**
 * A fresh plane, airborne west of the isles at first light, in the chosen
 * refit (catalog.js) with the route's fuel load. The refit object rides
 * on the state so stepPlane flies its real thrust/drag/burn/handling.
 */
export function createPlane(refit = REFITS[0], fuel = refit.tank) {
  return {
    refit,
    x: -2850,
    y: -980,
    alt: 335,
    heading: (72 * Math.PI) / 180, // east-north-east, towards ring one
    pitch: 0.02,
    roll: 0,
    speed: FLIGHT.startSpeed,
    throttle: 0.68,
    fuel,
    fuelMax: fuel,
    gearDown: false,
    verticalSpeed: 0,
    stalled: false,
    onGround: false,
    propAngle: 0,
    time: 0,
  };
}

/**
 * The morning gust field: a slow seeded swell plus a sharper cross-gust
 * that builds and dies every half minute. Returns a wind vector (m/s the
 * air itself is moving) and its strength for the HUD needle.
 */
export function windAt(time, seed, weather = WEATHERS[1]) {
  const phase = (seed % 628) / 100;
  const swell = Math.sin(time * 0.11 + phase) * 0.6 + Math.sin(time * 0.043 + phase * 2) * 0.4;
  const gust = Math.max(0, Math.sin(time * 0.21 + phase * 3)) ** 3;
  // Wind blows mostly out of the north-west, across the route; the route's
  // weather class scales the steady push and the gust peaks separately,
  // so a Storm Cell shoves roughly twice as hard as the classic crosswind.
  const strength = (0.35 + Math.abs(swell) * 0.45) * FLIGHT.gustStrength * weather.wind
    + gust * 0.85 * FLIGHT.gustStrength * weather.gust;
  const dir = (-38 + swell * 22) * (Math.PI / 180); // direction air moves towards
  return {
    x: Math.sin(dir) * strength,
    y: Math.cos(dir) * strength,
    strength,
    gusting: gust * weather.gust > 0.5,
  };
}

/**
 * Advance the plane one step.
 * input: { pitch: -1..1 (positive = nose up), roll: -1..1 (positive = bank
 * right), throttleDelta: -1..1, gearToggle: bool }
 * env: { isles, seed, weather } — weather is the route's catalogue class.
 * Returns events that happened this step: 'stall-start', 'touchdown',
 * 'crash', 'fuel-empty'. Touchdown/crash details are attached to the state
 * as plane.touchdown for landing.js to judge.
 */
export function stepPlane(plane, input, dt, env) {
  const events = [];
  const refit = plane.refit ?? REFITS[0];
  const weather = env.weather ?? WEATHERS[1];
  plane.time += dt;
  const wind = windAt(plane.time, env.seed, weather);
  plane.wind = wind;
  plane.weather = weather;

  if (input.gearToggle && !plane.onGround) plane.gearDown = !plane.gearDown;

  // --- controls chase the stick, they do not snap to it ---
  const pitchTarget = clamp(input.pitch, -1, 1) * FLIGHT.maxPitch;
  const rollTarget = clamp(input.roll, -1, 1) * FLIGHT.maxRoll;
  plane.pitch += clamp(pitchTarget - plane.pitch, -refit.pitchRate * dt, refit.pitchRate * dt);
  plane.roll += clamp(rollTarget - plane.roll, -refit.rollRate * dt, refit.rollRate * dt);
  plane.throttle = clamp(plane.throttle + input.throttleDelta * FLIGHT.throttleRate * dt, 0, 1);
  if (plane.fuel <= 0) {
    if (plane.throttle > 0) events.push('fuel-empty');
    plane.throttle = 0;
  }

  // --- stall: slow and nose-high, the wing gives up and the nose drops ---
  const wasStalled = plane.stalled;
  plane.stalled = !plane.onGround && plane.speed < refit.stallSpeed && plane.pitch > 0.06;
  if (plane.stalled && !wasStalled) events.push('stall-start');
  const effectivePitch = plane.stalled ? Math.min(plane.pitch, -0.12) : plane.pitch;

  // --- speed: thrust minus drag minus the gravity bill for climbing ---
  const thrust = plane.throttle * refit.thrust;
  const drag = refit.dragK * plane.speed * plane.speed + (plane.gearDown ? FLIGHT.gearDrag : 0);
  const gravityBill = Math.sin(effectivePitch) * FLIGHT.gravityPitch;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityBill) * dt, FLIGHT.minSpeed, refit.maxSpeed);

  // --- turn: bank is what turns an aeroplane ---
  if (!plane.onGround) {
    const turnRate = (Math.tan(plane.roll) * 9.81) / Math.max(plane.speed, 20);
    plane.heading = wrapAngle(plane.heading + clamp(turnRate, -0.85, 0.85) * dt);
  } else {
    // Rolling on the strip: rudder only, and only while fast.
    plane.heading = wrapAngle(plane.heading + input.roll * 0.12 * dt * clamp(plane.speed / 30, 0, 1));
  }

  // --- climb: pitch and speed make altitude, slow flight sinks ---
  const sink = FLIGHT.sinkRate * clamp(FLIGHT.cruiseSpeed / Math.max(plane.speed, 12), 0.7, 2.6);
  let climb = Math.sin(effectivePitch) * plane.speed - sink;
  // Dawn Thermal weather: columns of rising air over the warming isles
  // lift the plane in slow swells — free altitude, if you ride it.
  if (weather.thermal > 0 && !plane.onGround) {
    const lift = 0.5 + 0.5 * Math.sin(plane.time * 0.45 + plane.x / 850 + plane.y / 1100);
    climb += weather.thermal * lift;
    plane.thermalLift = weather.thermal * lift;
  } else {
    plane.thermalLift = 0;
  }
  if (plane.stalled) climb -= 7.5;
  if (plane.alt > WORLD.ceiling && climb > 0) climb *= 0.25;
  plane.verticalSpeed = plane.onGround ? 0 : climb;

  // --- move through the air, and let the air move too ---
  const forward = headingVector(plane.heading);
  const right = rightVector(plane.heading);
  const drift = plane.onGround ? 0 : 1;
  plane.x += (forward.x * plane.speed + wind.x * drift) * dt;
  plane.y += (forward.y * plane.speed + wind.y * drift) * dt;
  // A banked wing also slides a little towards the low side in a gust.
  plane.x += right.x * Math.sin(plane.roll) * wind.strength * 0.22 * dt;
  plane.y += right.y * Math.sin(plane.roll) * wind.strength * 0.22 * dt;
  if (!plane.onGround) plane.alt += climb * dt;

  // --- fuel and propeller ---
  if (plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - Math.pow(plane.throttle, 1.5) * refit.fuelBurn * dt);
  }
  plane.propAngle = (plane.propAngle + dt * (4 + plane.throttle * 46)) % (Math.PI * 2);

  // --- ground contact ---
  const ground = heightAt(env.isles, plane.x, plane.y);
  if (plane.onGround) {
    plane.alt = ground;
    // Rolling drag brings the rollout to a stop; the B brake bites harder
    // for pilots who floated long and can see the far hedge coming.
    const braking = input.brake ? 5.2 : 0;
    plane.speed = Math.max(0, plane.speed - (2.6 + braking + plane.speed * 0.055) * dt);
    if (plane.throttle > 0.55 && plane.speed > 33) {
      plane.onGround = false; // a go-around off the strip is allowed
      plane.alt = ground + 1;
    }
  } else if (plane.alt <= ground + 1.6) {
    plane.touchdown = {
      x: plane.x,
      y: plane.y,
      alt: ground,
      speed: plane.speed,
      verticalSpeed: climb,
      heading: plane.heading,
      roll: plane.roll,
      gearDown: plane.gearDown,
      onRunway: onRunway(plane.x, plane.y),
      overWater: ground <= 0.5,
    };
    plane.alt = ground + 1.6;
    events.push('touchdown');
  }
  return events;
}

/** Height above the terrain directly below — what the radio altimeter says. */
export function heightAboveGround(plane, isles) {
  return plane.alt - heightAt(isles, plane.x, plane.y);
}
