// DAWNPOST — Letters Over the Shattered Isles.
// The game loop and state machine: title (autopilot demo behind the
// lettering), flying the mail run, paused, and the postmaster's verdict.
// Rendering is chase-view canvas; physics is flight-model.js; every system
// is its own module and this file only wires them together.

import { PALETTE, RUN } from './config.js';
import { seedFromUrl } from './random.js';
import { buildIsles } from './isles-terrain.js';
import { createPlane, stepPlane } from './flight-model.js';
import { RINGS, checkRing, createRoute } from './rings-route.js';
import { judgeTouchdown, postmasterVerdict } from './landing.js';
import { autopilotInput } from './autopilot.js';
import { buildSky, drawWorld } from './render-world.js';
import { drawPlane, drawPlaneShadow } from './render-plane.js';
import { drawHud } from './hud-instruments.js';
import { drawEnd, drawPause, drawTitle } from './screens.js';
import { createAudio } from './audio-synth.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = seedFromUrl(window.location.search);
const shotName = params.get('shot');

const game = {
  seed,
  isles: buildIsles(seed),
  sky: buildSky(seed),
  plane: createPlane(),
  route: createRoute(),
  mode: 'title', // title | flying | paused | ended
  time: 0,
  elapsed: 0,
  message: null,
  result: null,
  width: 1280,
  height: 720,
};

const audio = createAudio();
let wheelThrottle = 0;

function announce(text, colour) {
  game.message = { text, colour, until: game.time + 3.6 };
  if (statusLine) statusLine.textContent = text;
}

function startRun() {
  game.plane = createPlane();
  game.route = createRoute();
  game.elapsed = 0;
  game.result = null;
  game.mode = 'flying';
  announce('✉ Dawn post away — ring 1 over Brinewick', PALETTE.ringActive);
}

function finishRun(touch) {
  const judged = judgeTouchdown(touch);
  const delivered = game.route.delivered;
  const allHome = delivered === RINGS.length;
  const fuelBonus = judged.survivable ? Math.round(game.plane.fuel) * RUN.fuelBonusPerUnit : 0;
  const timeBonus = judged.survivable && allHome
    ? Math.max(0, Math.round((RUN.parTime - game.elapsed) * 2))
    : 0;
  const mins = Math.floor(game.elapsed / 60);
  const secs = Math.floor(game.elapsed % 60);
  game.result = {
    headline: !judged.survivable
      ? 'The post did not get through'
      : allHome
        ? 'All letters home!'
        : `${delivered} of ${RINGS.length} letters home`,
    verdict: postmasterVerdict(judged.rating, delivered, RINGS.length),
    rating: judged.rating,
    reasons: judged.reasons,
    delivered,
    ringScore: game.route.score,
    landingScore: judged.score,
    fuelLeft: game.plane.fuel,
    fuelBonus,
    timeText: `${mins}:${String(secs).padStart(2, '0')}`,
    timeBonus,
    total: game.route.score + judged.score + fuelBonus + timeBonus,
  };
  game.mode = 'ended';
  if (judged.survivable && allHome) audio.fanfare();
  if (statusLine) statusLine.textContent = `${game.result.headline}. ${judged.rating}.`;
}

const input = createInput(canvas, {
  onPause() {
    if (game.mode === 'flying') game.mode = 'paused';
    else if (game.mode === 'paused') game.mode = 'flying';
  },
  onMute() {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off' : 'Sound on', PALETTE.hudText);
  },
  onRestart() {
    if (game.mode === 'flying' || game.mode === 'paused' || game.mode === 'ended') startRun();
  },
  onConfirm() {
    audio.unlock();
    if (game.mode === 'title' || game.mode === 'ended') startRun();
  },
  onGesture() {
    audio.unlock();
  },
  onWheelThrottle(delta) {
    wheelThrottle += delta;
  },
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (game.mode === 'title' || game.mode === 'ended') startRun();
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  game.width = window.innerWidth;
  game.height = window.innerHeight;
  canvas.width = Math.round(game.width * dpr);
  canvas.height = Math.round(game.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

if (shotName) stageShot(game, shotName);

const STEP = 1 / 60;
let accumulator = 0;
let lastTimestamp = performance.now();

function simulate(dt) {
  game.time += dt;
  if (game.mode === 'title') {
    // Demo flight behind the title: the autopilot flies the real route.
    const demo = autopilotInput(game.plane, game.route);
    stepPlane(game.plane, demo, dt, { isles: game.isles, seed });
    checkRing(game.route, game.plane, game.time);
    if (game.route.delivered >= 2 || game.plane.alt < 60) {
      game.plane = createPlane();
      game.route = createRoute();
    }
    return;
  }
  if (game.mode !== 'flying') return;

  game.elapsed += dt;
  const controls = input.read();
  if (wheelThrottle !== 0) {
    game.plane.throttle = Math.max(0, Math.min(1, game.plane.throttle + wheelThrottle));
    wheelThrottle = 0;
  }
  const wasGear = game.plane.gearDown;
  const events = stepPlane(game.plane, controls, dt, { isles: game.isles, seed });
  if (game.plane.gearDown !== wasGear) {
    audio.gear();
    announce(game.plane.gearDown ? 'Gear down — three greens' : 'Gear up', PALETTE.hudText);
  }
  if (events.includes('fuel-empty')) announce('Fuel empty — glide her home!', PALETTE.hudBad);

  const delivery = checkRing(game.route, game.plane, game.time);
  if (delivery) {
    audio.ring(delivery.centred);
    if (game.route.delivered === RINGS.length) {
      announce('✉ All delivered — land east on the home strip', PALETTE.hudGood);
    } else {
      announce(
        `✉ ${delivery.note}  +${delivery.points}${delivery.centred ? '  CENTRED!' : ''}`,
        delivery.centred ? PALETTE.hudGood : PALETTE.ringActive,
      );
    }
  }

  if (events.includes('touchdown')) {
    const touch = game.plane.touchdown;
    const hardness = Math.min(1, Math.max(0, (-touch.verticalSpeed - 0.4) / 5));
    if (touch.onRunway && touch.verticalSpeed > -4.5 && touch.speed < 48) {
      // A landing, not an arrival: roll out, then the verdict.
      game.plane.onGround = true;
      game.plane.alt = touch.alt + 1.6;
      audio.touchdown(hardness);
      announce('Touchdown — rolling out…', PALETTE.hudGood);
      game.pendingResult = touch;
      game.rolloutUntil = game.time + 2.6;
    } else {
      audio.crash();
      finishRun(touch);
    }
  }

  // Rollout: keep rolling under physics, then judge.
  if (game.pendingResult) {
    if (game.plane.speed < 4 || game.time > game.rolloutUntil) {
      const touch = game.pendingResult;
      game.pendingResult = null;
      finishRun(touch);
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const frameDt = Math.min(0.1, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (game.mode !== 'paused') {
    accumulator += frameDt;
    while (accumulator >= STEP) {
      simulate(STEP);
      accumulator -= STEP;
    }
  }
  audio.update(game.plane, game.mode === 'flying' || game.mode === 'title');

  const view = {
    width: game.width,
    height: game.height,
    plane: game.plane,
    route: game.route,
    isles: game.isles,
    sky: game.sky,
    time: game.time,
    elapsed: game.elapsed,
    message: game.message,
    result: game.result,
    mode: game.mode,
    // On the verdict screen the plane slides left of the panel, still
    // rolling out on the strip in frame.
    planeOffsetX: game.mode === 'ended' ? -game.width * 0.235 : 0,
  };
  const cam = drawWorld(ctx, view);
  drawPlaneShadow(ctx, view, cam);
  drawPlane(ctx, view);
  if (game.mode !== 'ended') drawHud(ctx, view);
  if (game.mode === 'title') drawTitle(ctx, view);
  if (game.mode === 'paused') drawPause(ctx, view);
  if (game.mode === 'ended' && game.result) drawEnd(ctx, view);
}
requestAnimationFrame(frame);
