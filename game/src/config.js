// DAWNPOST — Letters Over the Shattered Isles.
// One dawn mail run: thread eight delivery rings over a broken archipelago,
// mind the fuel and the gusts, then put the little post plane down on the
// home strip before the sun is properly up.
//
// This module is the game's single tuning table: world scale, flight limits,
// the dawn palette and the scoring weights all live here so the flight model,
// the renderer and the HUD can never disagree about a number.

export const GAME_TITLE = 'DAWNPOST';
export const GAME_SUBTITLE = 'Letters Over the Shattered Isles';
export const PLANE_NAME = 'Posthorn No. 9';

// ---- world scale (metres everywhere; the HUD converts for display) ----
export const WORLD = {
  seaLevel: 0,
  ceiling: 1150, // soft ceiling: the model eases pitch down above this
  viewRange: 6500, // islands/rings beyond this are not drawn
  cloudField: 9000, // clouds wrap inside a square this wide around the plane
};

// ---- flight envelope ----
export const FLIGHT = {
  startSpeed: 54, // m/s, airborne start on the mail run
  cruiseSpeed: 56,
  approachSpeed: 37,
  stallSpeed: 25, // below this (nose up) the wing lets go
  maxSpeed: 88,
  minSpeed: 14,
  maxPitch: 0.46, // rad, about 26 degrees
  maxRoll: 0.92, // rad, about 53 degrees of bank
  pitchRate: 1.15, // rad/s the nose chases the stick
  rollRate: 2.1,
  throttleRate: 0.55, // full idle->firewall in under two seconds
  thrustAccel: 13.5, // m/s^2 at full throttle, before drag and gravity
  dragK: 0.0021, // quadratic drag coefficient
  gravityPitch: 8.6, // how hard a climb bleeds speed (arcade, not 9.81)
  sinkRate: 1.15, // m/s of sink at cruise, grows as speed falls off
  gearDrag: 1.7, // m/s^2 of extra drag with the wheels down
  fuelTank: 100,
  fuelBurn: 0.85, // per second at full throttle, scaled by throttle^1.5
  gustStrength: 3.4, // m/s of sideways push at a gust's peak
};

// ---- the mail run ----
export const RUN = {
  ringRadius: 58, // metres; generous, the challenge is the route not the hoop
  ringScore: 400,
  centreBonus: 300, // extra for threading the middle of a ring
  fuelBonusPerUnit: 6,
  parTime: 300, // seconds; finishing under par earns the difference x2
};

// ---- home strip: an east-facing runway on Posthorn Isle ----
export const RUNWAY = {
  centreX: 0,
  centreY: 0,
  headingDeg: 90, // land towards the sunrise
  length: 760,
  width: 46,
  elevation: 14, // the flattened top of the home isle
  thresholdBack: 380, // threshold is this far west of centre
  touchdownForward: 150, // aiming point, metres past the threshold
};

// ---- dawn palette: one sunrise, shared by sky, sea, isles and HUD ----
export const PALETTE = {
  skyTop: '#2b3a67',
  skyMid: '#7a5a8c',
  skyLow: '#e8845f',
  skyGlow: '#ffc46b',
  sunCore: '#fff3c4',
  seaDeep: '#173f5e',
  seaMid: '#1d5a7a',
  seaGlint: '#ffb877',
  sand: '#e8c98f',
  grassLow: '#4d8a5a',
  grassMid: '#3c7350',
  grassHigh: '#2c5a44',
  rock: '#6b5a63',
  peak: '#8a7683',
  tree: '#1f4d38',
  ringActive: '#ffd34d',
  ringNext: '#7fd4c9',
  ringDone: '#8fe388',
  asphalt: '#3a3f4a',
  hudPanel: 'rgba(10, 18, 30, 0.78)',
  hudEdge: 'rgba(255, 195, 107, 0.55)',
  hudText: '#ffe9c4',
  hudDim: '#9db8c9',
  hudGood: '#8fe388',
  hudWarn: '#ffb347',
  hudBad: '#ff6b5e',
};

// Display conversions for the instruments.
export const toFeet = (metres) => metres * 3.28084;
export const toKnots = (mps) => mps * 1.94384;
export const toFpm = (mps) => mps * 196.85;
export const radToDeg = (rad) => (rad * 180) / Math.PI;
export const degToRad = (deg) => (deg * Math.PI) / 180;

// Heading is stored as radians clockwise from north, the aviation way:
// 0 = north, PI/2 = east. These two helpers are the only place that
// convention is turned into x/y vectors (x east, y north).
export function headingVector(heading) {
  return { x: Math.sin(heading), y: Math.cos(heading) };
}
export function rightVector(heading) {
  return { x: Math.cos(heading), y: -Math.sin(heading) };
}
export function bearingTo(fromX, fromY, toX, toY) {
  return Math.atan2(toX - fromX, toY - fromY);
}
export function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
