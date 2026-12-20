// Rendering the Shattered Isles from the chase camera: a hand-rolled
// perspective projection on a 2D canvas. Sky, sun and clouds first, then
// the sea, then every island as stacked shaded contour rings (far to near),
// the runway with its lamps, and finally the delivery rings hanging over
// the villages. No images, no libraries — every pixel is drawn from the
// same analytic terrain the flight model collides with.

import { PALETTE, RUNWAY, WORLD, clamp, degToRad, headingVector, rightVector, wrapAngle } from './config.js';
import { ringFacing } from './rings-route.js';
import { makeRng, range, valueNoise } from './random.js';

/**
 * The chase camera: behind and above the plane, looking along its heading
 * with a little of its pitch and roll borrowed for feel. project() turns a
 * world point (x east, y north, alt up) into screen space, or null when
 * the point is behind the camera.
 */
export function createCamera(plane, width, height) {
  const forward = headingVector(plane.heading);
  const right = rightVector(plane.heading);
  const back = plane.onGround ? 46 : 42;
  const camX = plane.x - forward.x * back;
  const camY = plane.y - forward.y * back;
  const camAlt = plane.alt + (plane.onGround ? 13 : 11.5);
  const camPitch = plane.pitch * 0.55 - 0.055; // look slightly down at the world
  const camRoll = -plane.roll * 0.32;
  const focal = height * 1.08;
  const cx = width / 2;
  const cy = height * 0.46;
  const cosP = Math.cos(camPitch);
  const sinP = Math.sin(camPitch);
  const cosR = Math.cos(camRoll);
  const sinR = Math.sin(camRoll);

  function project(x, y, alt) {
    const dx = x - camX;
    const dy = y - camY;
    const fwdDist = dx * forward.x + dy * forward.y;
    const rightDist = dx * right.x + dy * right.y;
    const upDist = alt - camAlt;
    const zc = fwdDist * cosP + upDist * sinP;
    if (zc < 6) return null;
    const yc = upDist * cosP - fwdDist * sinP;
    let sx = (rightDist / zc) * focal;
    let sy = -(yc / zc) * focal;
    // Borrow a slice of the plane's bank so turns feel like turns.
    const rx = sx * cosR - sy * sinR;
    const ry = sx * sinR + sy * cosR;
    return { x: cx + rx, y: cy + ry, depth: zc, scale: focal / zc };
  }

  return { project, camX, camY, camAlt, forward, right, focal, cx, cy };
}

/** Clouds and birds, grown once from the seed and wrapped around the plane. */
export function buildSky(seed) {
  const rng = makeRng(seed ^ 0xc10d);
  const clouds = [];
  for (let i = 0; i < 90; i += 1) {
    clouds.push({
      x: range(rng, -WORLD.cloudField / 2, WORLD.cloudField / 2),
      y: range(rng, -WORLD.cloudField / 2, WORLD.cloudField / 2),
      alt: range(rng, 480, 820),
      size: range(rng, 130, 330),
      puffs: 4 + Math.floor(rng() * 4),
      warm: rng(),
    });
  }
  const flocks = [];
  for (let i = 0; i < 5; i += 1) {
    flocks.push({
      cx: range(rng, -3200, 3200),
      cy: range(rng, -2600, 2600),
      alt: range(rng, 190, 330),
      radius: range(rng, 160, 320),
      speed: range(rng, 0.05, 0.1),
      phase: rng() * Math.PI * 2,
      birds: 5 + Math.floor(rng() * 5),
    });
  }
  return { clouds, flocks };
}

function wrapAround(value, centre, span) {
  let v = value;
  while (v - centre > span / 2) v -= span;
  while (v - centre < -span / 2) v += span;
  return v;
}

/** Draw everything that is not the plane and not the HUD. */
export function drawWorld(ctx, view) {
  const { width, height, plane, isles, route, sky, time } = view;
  const cam = createCamera(plane, width, height);
  view.cam = cam;

  drawSky(ctx, view, cam);
  drawSea(ctx, view, cam);
  drawIsles(ctx, view, cam);
  drawRunway(ctx, view, cam);
  drawRings(ctx, view, cam);
  drawBirds(ctx, view, cam, time);
  drawClouds(ctx, view, cam);
  drawWeather(ctx, view);
  return cam;
}

/**
 * The route's weather made visible: sea fog washes the world pale and
 * shortens the view, squall/storm rain streaks past the camera. Driven
 * by the same catalogue numbers that scale the wind in flight-model.js.
 */
function drawWeather(ctx, view) {
  const { width, height, route, time } = view;
  const weather = route.def.weather;
  if (weather.fog > 0) {
    const grad = ctx.createLinearGradient(0, height * 0.25, 0, height);
    grad.addColorStop(0, `rgba(226, 216, 222, ${weather.fog * 0.35})`);
    grad.addColorStop(1, `rgba(214, 204, 214, ${weather.fog * 0.72})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  if (weather.rain > 0) {
    ctx.strokeStyle = `rgba(205, 225, 245, ${0.16 + weather.rain * 0.3})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const drops = Math.round(90 * weather.rain);
    for (let i = 0; i < drops; i += 1) {
      // Deterministic streak field scrolling with the clock.
      const seedX = ((i * 2654435761) >>> 0) % 1000 / 1000;
      const seedY = ((i * 40503) >>> 0) % 1000 / 1000;
      const x = ((seedX + time * 0.13) % 1) * (width + 80) - 40;
      const y = ((seedY + time * 0.85) % 1) * (height + 60) - 30;
      ctx.moveTo(x, y);
      // Rain slants with the actual wind the flight model is applying.
      ctx.lineTo(x - 7 + (view.plane.wind?.x ?? 0) * 1.6, y + 22);
    }
    ctx.stroke();
  }
}

function drawSky(ctx, view, cam) {
  const { width, height, plane } = view;
  const horizon = cam.project(cam.camX + cam.forward.x * 30000, cam.camY + cam.forward.y * 30000, 0);
  const horizonY = horizon ? clamp(horizon.y, height * 0.18, height * 0.85) : height * 0.52;
  view.horizonY = horizonY;

  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.8, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.skyGlow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizonY + 42);

  // The sun, low in the east: a glow and a core placed by azimuth so it
  // swings across the sky as the pilot turns towards or away from dawn.
  const sunAzimuth = degToRad(96);
  const rel = wrapAngle(sunAzimuth - plane.heading);
  if (Math.abs(rel) < 1.5) {
    const sx = cam.cx + Math.tan(rel) * cam.focal;
    const sy = horizonY - height * 0.055;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, height * 0.42);
    glow.addColorStop(0, 'rgba(255, 220, 150, 0.85)');
    glow.addColorStop(0.25, 'rgba(255, 170, 100, 0.38)');
    glow.addColorStop(1, 'rgba(255, 150, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, horizonY + 42);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sx, sy, height * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }

  // Last stars, fading in the upper sky opposite the sunrise.
  ctx.fillStyle = 'rgba(255, 244, 214, 0.5)';
  for (let i = 0; i < 46; i += 1) {
    const sx = ((i * 373.7) % width + width) % width;
    const sy = ((i * 191.3) % (height * 0.3));
    const twinkle = 0.35 + 0.3 * Math.sin(view.time * 1.7 + i * 2.3);
    ctx.globalAlpha = twinkle * clamp(1 - sy / (height * 0.3), 0, 1);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawSea(ctx, view, cam) {
  const { width, height, plane, time } = view;
  const horizonY = view.horizonY;
  const grad = ctx.createLinearGradient(0, horizonY, 0, height);
  grad.addColorStop(0, '#3d6f8e');
  grad.addColorStop(0.18, PALETTE.seaMid);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Sun glitter path on the water when facing the sunrise.
  const rel = Math.abs(wrapAngle(degToRad(96) - plane.heading));
  if (rel < 0.9) {
    const sx = cam.cx + Math.tan(wrapAngle(degToRad(96) - plane.heading)) * cam.focal;
    const glitter = ctx.createLinearGradient(0, horizonY, 0, height);
    glitter.addColorStop(0, 'rgba(255, 184, 119, 0.5)');
    glitter.addColorStop(1, 'rgba(255, 184, 119, 0.05)');
    ctx.fillStyle = glitter;
    ctx.beginPath();
    ctx.moveTo(sx - 26, horizonY);
    ctx.lineTo(sx + 26, horizonY);
    ctx.lineTo(sx + width * 0.17, height);
    ctx.lineTo(sx - width * 0.17, height);
    ctx.closePath();
    ctx.fill();
  }

  // Wave grid: lines of latitude/longitude on the sea give speed and
  // altitude something to read against. Only the near field is drawn.
  ctx.strokeStyle = 'rgba(190, 225, 240, 0.16)';
  ctx.lineWidth = 1;
  const step = 260;
  const rangeM = 4200;
  const baseX = Math.floor((plane.x - rangeM) / step) * step;
  const baseY = Math.floor((plane.y - rangeM) / step) * step;
  for (let gx = baseX; gx < plane.x + rangeM; gx += step) {
    traceSeaLine(ctx, cam, gx, plane.y - rangeM, gx, plane.y + rangeM);
  }
  for (let gy = baseY; gy < plane.y + rangeM; gy += step) {
    traceSeaLine(ctx, cam, plane.x - rangeM, gy, plane.x + rangeM, gy);
  }

  // Sparkle flecks drifting with the swell, their brightness breathing
  // with seeded value noise so the sea never sparkles in lockstep.
  for (let i = 0; i < 70; i += 1) {
    const wx = plane.x + Math.sin(i * 127.1 + Math.floor(time * 0.4)) * 2600;
    const wy = plane.y + Math.cos(i * 311.7 + Math.floor(time * 0.4)) * 2600;
    const p = cam.project(wx, wy, 0);
    if (p && p.y > horizonY && p.y < height) {
      const shimmer = valueNoise(wx + time * 60, wy, 340);
      ctx.fillStyle = `rgba(255, 214, 160, ${0.12 + shimmer * 0.4})`;
      ctx.fillRect(p.x, p.y, Math.max(1, p.scale * 7), 1.4);
    }
  }
}

function traceSeaLine(ctx, cam, x1, y1, x2, y2) {
  // Sample along the line so perspective bends it correctly near the camera.
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const p = cam.project(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 0);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

const CONTOUR_SHADES = [
  PALETTE.sand, '#7fae62', PALETTE.grassLow, PALETTE.grassMid,
  '#35684c', PALETTE.grassHigh, '#4a5a52', PALETTE.rock, PALETTE.peak,
];

function drawIsles(ctx, view, cam) {
  const { plane, isles, time } = view;
  const sorted = isles
    .map((isle) => ({ isle, dist: Math.hypot(isle.x - plane.x, isle.y - plane.y) }))
    .filter((entry) => entry.dist < WORLD.viewRange + entry.isle.radius)
    .sort((a, b) => b.dist - a.dist);

  for (const { isle, dist } of sorted) {
    // Dawn haze: far isles melt towards the sky colour.
    const haze = clamp((dist - 2600) / 4200, 0, 0.62);
    const levels = 9;
    for (let level = 0; level < levels; level += 1) {
      const t = level / levels;
      const ringRadius = isle.radius * Math.pow(1 - t, 0.92);
      const alt = isle.peak * Math.pow(t, 1.25);
      ctx.beginPath();
      let any = false;
      for (let i = 0; i <= isle.vertices; i += 1) {
        const slot = i % isle.vertices;
        const angle = (slot / isle.vertices) * Math.PI * 2;
        const r = ringRadius * isle.noise[slot];
        const p = cam.project(isle.x + Math.cos(angle) * r, isle.y + Math.sin(angle) * r, alt);
        if (!p) continue;
        if (!any) { ctx.moveTo(p.x, p.y); any = true; }
        else ctx.lineTo(p.x, p.y);
      }
      if (!any) continue;
      ctx.closePath();
      ctx.fillStyle = mixHex(CONTOUR_SHADES[level], '#c98a7a', haze);
      ctx.fill();
      if (level > 0) {
        ctx.strokeStyle = 'rgba(30, 40, 40, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    if (dist < 3400) drawTreesAndHouses(ctx, view, cam, isle);
    if (isle.lighthouse && dist < 5200) drawLighthouse(ctx, view, cam, isle, time);
  }
}

function drawTreesAndHouses(ctx, view, cam, isle) {
  ctx.fillStyle = PALETTE.tree;
  for (const tree of isle.trees) {
    const p = cam.project(tree.x, tree.y, tree.h);
    if (!p || p.depth > 3400) continue;
    const size = clamp(tree.size * p.scale, 1.5, 26);
    if (size < 2.2) continue;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - size);
    ctx.lineTo(p.x - size * 0.34, p.y);
    ctx.lineTo(p.x + size * 0.34, p.y);
    ctx.closePath();
    ctx.fill();
  }
  for (const house of isle.houses) {
    const p = cam.project(house.x, house.y, house.h);
    if (!p || p.depth > 3000) continue;
    const w = clamp(house.size * p.scale, 2, 34);
    if (w < 3) continue;
    const h = w * 0.62;
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = '#a34a3a';
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.58, p.y - h);
    ctx.lineTo(p.x, p.y - h - w * 0.42);
    ctx.lineTo(p.x + w * 0.58, p.y - h);
    ctx.closePath();
    ctx.fill();
    // A lit window: somebody is up, waiting for the post.
    ctx.fillStyle = house.warm > 0.35 ? '#ffd98a' : '#5a6a7a';
    ctx.fillRect(p.x - w * 0.14, p.y - h * 0.62, Math.max(1.5, w * 0.26), Math.max(1.5, h * 0.34));
  }
}

function drawLighthouse(ctx, view, cam, isle, time) {
  const baseAlt = isle.peak * 0.82;
  const base = cam.project(isle.x, isle.y, baseAlt);
  const top = cam.project(isle.x, isle.y, baseAlt + 46);
  if (!base || !top) return;
  const w = clamp(9 * base.scale, 2, 20);
  // Striped tower.
  for (let i = 0; i < 4; i += 1) {
    const y0 = base.y + (top.y - base.y) * (i / 4);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / 4);
    ctx.fillStyle = i % 2 ? '#c94f42' : '#f2ead8';
    ctx.fillRect(top.x - w / 2, y1, w, y0 - y1);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(top.x, top.y, Math.max(2, w * 0.42), 0, Math.PI * 2);
  ctx.fill();
  // Rotating beam, sweeping the dawn sea.
  const beamAngle = time * 0.55 + isle.index * 1.7;
  const beamLen = clamp(340 * base.scale, 30, 420);
  const grad = ctx.createLinearGradient(top.x, top.y, top.x + Math.cos(beamAngle) * beamLen, top.y + Math.sin(beamAngle) * beamLen * 0.24);
  grad.addColorStop(0, 'rgba(255, 233, 168, 0.5)');
  grad.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + Math.cos(beamAngle - 0.07) * beamLen, top.y + Math.sin(beamAngle - 0.07) * beamLen * 0.24);
  ctx.lineTo(top.x + Math.cos(beamAngle + 0.07) * beamLen, top.y + Math.sin(beamAngle + 0.07) * beamLen * 0.24);
  ctx.closePath();
  ctx.fill();
}

function drawRunway(ctx, view, cam) {
  const { plane, time } = view;
  const dist = Math.hypot(plane.x - RUNWAY.centreX, plane.y - RUNWAY.centreY);
  if (dist > WORLD.viewRange) return;
  const halfL = RUNWAY.length / 2;
  const halfW = RUNWAY.width / 2;
  const elev = RUNWAY.elevation;
  const corner = (along, across, alt = elev) => cam.project(RUNWAY.centreX + along, RUNWAY.centreY + across, alt);

  // Grass apron, then the asphalt strip.
  polygon(ctx, [corner(-halfL - 70, -halfW - 46), corner(halfL + 70, -halfW - 46), corner(halfL + 70, halfW + 46), corner(-halfL - 70, halfW + 46)], '#527a4e');
  polygon(ctx, [corner(-halfL, -halfW), corner(halfL, -halfW), corner(halfL, halfW), corner(-halfL, halfW)], PALETTE.asphalt);

  // Threshold piano keys and the big 09.
  ctx.fillStyle = 'rgba(245, 240, 225, 0.92)';
  for (let i = -2; i <= 2; i += 1) {
    polygon(ctx, [
      corner(-halfL + 12, i * 8 - 2.4), corner(-halfL + 52, i * 8 - 2.4),
      corner(-halfL + 52, i * 8 + 2.4), corner(-halfL + 12, i * 8 + 2.4),
    ], 'rgba(245, 240, 225, 0.92)');
  }
  // Centreline dashes.
  for (let along = -halfL + 90; along < halfL - 40; along += 64) {
    polygon(ctx, [
      corner(along, -1.1), corner(along + 34, -1.1), corner(along + 34, 1.1), corner(along, 1.1),
    ], 'rgba(245, 240, 225, 0.85)');
  }
  // Touchdown zone marks.
  for (const side of [-1, 1]) {
    polygon(ctx, [
      corner(-halfL + 130, side * 9 - 2), corner(-halfL + 190, side * 9 - 2),
      corner(-halfL + 190, side * 9 + 2), corner(-halfL + 130, side * 9 + 2),
    ], 'rgba(245, 240, 225, 0.8)');
  }

  // Edge lamps, threshold greens, far-end reds — lit for the dawn arrival.
  const lamp = (along, across, colour, size = 3.2) => {
    const p = corner(along, across, elev + 1.2);
    if (!p) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(size * p.scale * 0.32, 1.1, 5), 0, Math.PI * 2);
    ctx.fill();
  };
  for (let along = -halfL; along <= halfL; along += 63) {
    lamp(along, -halfW - 3, '#ffe9a8');
    lamp(along, halfW + 3, '#ffe9a8');
  }
  for (let across = -halfW; across <= halfW; across += 9) {
    lamp(-halfL - 4, across, '#7dff8a', 4);
    lamp(halfL + 4, across, '#ff7a6b', 4);
  }
  // Approach light row reaching west over the water, sequenced flashers.
  for (let i = 1; i <= 7; i += 1) {
    const along = -halfL - i * 62;
    const flash = (Math.floor(time * 2.4) + i) % 7 === 0;
    lamp(along, 0, flash ? '#ffffff' : '#ffd98a', flash ? 6 : 3.6);
    lamp(along, -7, '#ffe9a8', 2.6);
    lamp(along, 7, '#ffe9a8', 2.6);
  }
  // PAPI: two red, two white when on the glidepath.
  const glide = plane.alt - elev - Math.max(0, -halfL - plane.x) * 0.056;
  for (let i = 0; i < 4; i += 1) {
    lamp(-halfL + 150, -halfW - 16 - i * 7, glide > (i - 1.5) * 7 ? '#ffffff' : '#ff5a4d', 4.4);
  }

  // The post office and its little tower, south of the strip.
  const office = cam.project(120, -150, elev);
  if (office && office.depth < 3600) {
    const w = clamp(64 * office.scale, 4, 130);
    const h = w * 0.42;
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(office.x - w / 2, office.y - h, w, h);
    ctx.fillStyle = '#8a4034';
    ctx.beginPath();
    ctx.moveTo(office.x - w * 0.56, office.y - h);
    ctx.lineTo(office.x, office.y - h - w * 0.3);
    ctx.lineTo(office.x + w * 0.56, office.y - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(office.x - w * 0.36 + i * w * 0.2, office.y - h * 0.66, Math.max(2, w * 0.1), Math.max(2, h * 0.34));
    }
    // Tower with a beacon.
    ctx.fillStyle = '#d9cbae';
    ctx.fillRect(office.x + w * 0.52, office.y - h * 2.1, w * 0.2, h * 2.1);
    ctx.fillStyle = Math.sin(time * 3.2) > 0 ? '#7dff8a' : '#2c5a3a';
    ctx.beginPath();
    ctx.arc(office.x + w * 0.62, office.y - h * 2.18, Math.max(2, w * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  // Windsock, telling the truth about the gusts.
  const sockBase = cam.project(-halfL + 90, halfW + 42, elev);
  const sockTop = cam.project(-halfL + 90, halfW + 42, elev + 15);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#d9d9d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockTop.x, sockTop.y);
    ctx.stroke();
    const wind = plane.wind || { x: 1, y: 0, strength: 2 };
    const len = clamp(17 * sockTop.scale, 4, 34);
    const droop = clamp(1 - wind.strength / 6, 0.1, 0.85);
    ctx.fillStyle = '#ff8a4d';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + len, sockTop.y + len * droop * 0.55);
    ctx.lineTo(sockTop.x + len * 0.92, sockTop.y + len * droop * 0.55 + 4);
    ctx.lineTo(sockTop.x, sockTop.y + 4);
    ctx.closePath();
    ctx.fill();
  }
}

function polygon(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRings(ctx, view, cam) {
  const { route, plane, time } = view;
  // Draw far rings first so the active one always sits on top.
  const order = route.rings.map((ring, index) => ({ ring, index, dist: Math.hypot(ring.x - plane.x, ring.y - plane.y) }))
    .filter((entry) => entry.dist < WORLD.viewRange * route.def.weather.visibility + 900)
    .sort((a, b) => b.dist - a.dist);

  for (const { ring, index } of order) {
    const isActive = index === route.activeIndex;
    const isNext = index === route.activeIndex + 1;
    const flash = route.flashes.find((f) => f.index === index);
    const flashAge = flash ? time - flash.at : Infinity;
    if (!isActive && !isNext && flashAge > 2.4) continue;

    const facing = ringFacing(route, index);
    const right = rightVector(facing);
    const radius = 58;
    const points = [];
    for (let i = 0; i < 44; i += 1) {
      const a = (i / 44) * Math.PI * 2;
      const p = cam.project(
        ring.x + right.x * Math.cos(a) * radius,
        ring.y + right.y * Math.cos(a) * radius,
        ring.alt + Math.sin(a) * radius,
      );
      points.push(p);
    }
    if (points.some((p) => !p)) continue;
    const centre = cam.project(ring.x, ring.y, ring.alt);
    if (!centre) continue;

    let colour = PALETTE.ringNext;
    let alpha = isNext ? 0.5 : 0.85;
    let width = clamp(3.4 * centre.scale, 1.6, 15);
    if (isActive) {
      colour = PALETTE.ringActive;
      alpha = 0.96;
      width = clamp(5.2 * centre.scale, 2.4, 22);
    }
    if (flashAge <= 2.4) {
      colour = PALETTE.ringDone;
      alpha = clamp(1 - flashAge / 2.4, 0, 1);
    }

    // Beacon column of light under the active ring, visible across the isles.
    if (isActive) {
      const foot = cam.project(ring.x, ring.y, 0);
      if (foot) {
        const grad = ctx.createLinearGradient(0, centre.y, 0, foot.y);
        grad.addColorStop(0, 'rgba(255, 211, 77, 0.4)');
        grad.addColorStop(1, 'rgba(255, 211, 77, 0.02)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(26 * centre.scale, 3, 60);
        ctx.beginPath();
        ctx.moveTo(centre.x, centre.y);
        ctx.lineTo(foot.x, foot.y);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    if (isActive) {
      // Translucent disc + pulsing halo so the target reads at a glance.
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 211, 77, 0.13)';
      ctx.fill();
      ctx.shadowColor = PALETTE.ringActive;
      ctx.shadowBlur = 18 + Math.sin(time * 4.2) * 7;
    }
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Chevrons on the rim, pointing the way through.
    ctx.fillStyle = colour;
    for (let i = 0; i < 4; i += 1) {
      const p = points[(i * 11 + 5) % 44];
      const s = clamp(7 * centre.scale, 2.5, 15);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s);
      ctx.lineTo(p.x + s * 0.8, p.y + s * 0.6);
      ctx.lineTo(p.x - s * 0.8, p.y + s * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    // Letter badge at the top of the hoop.
    const top = points[11];
    const badge = clamp(15 * centre.scale, 7, 34);
    ctx.fillStyle = isActive ? '#fff3d6' : 'rgba(230, 245, 240, 0.9)';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    roundRect(ctx, top.x - badge * 0.72, top.y - badge * 0.5, badge * 1.44, badge, badge * 0.24);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(top.x - badge * 0.72, top.y - badge * 0.5);
    ctx.lineTo(top.x, top.y + badge * 0.12);
    ctx.lineTo(top.x + badge * 0.72, top.y - badge * 0.5);
    ctx.strokeStyle = '#b07a3a';
    ctx.stroke();
    // Ring number under the hoop.
    ctx.fillStyle = colour;
    ctx.font = `700 ${clamp(17 * centre.scale, 10, 30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(index + 1), centre.x, centre.y + clamp(66 * centre.scale, 16, 96));
    ctx.restore();
  }
}

function drawBirds(ctx, view, cam, time) {
  ctx.strokeStyle = 'rgba(40, 34, 52, 0.75)';
  ctx.lineWidth = 2;
  for (const flock of view.sky.flocks) {
    for (let i = 0; i < flock.birds; i += 1) {
      const a = time * flock.speed + flock.phase + i * 0.16;
      const x = flock.cx + Math.cos(a) * (flock.radius + i * 14);
      const y = flock.cy + Math.sin(a) * (flock.radius + i * 14);
      const p = cam.project(x, y, flock.alt + Math.sin(time * 2 + i) * 4);
      if (!p || p.depth > 3200) continue;
      const s = clamp(4.4 * p.scale, 2, 13);
      const flap = Math.sin(time * 9 + i * 1.7) * s * 0.55;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap);
      ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.3, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.3, p.x + s, p.y - flap);
      ctx.stroke();
    }
  }
}

function drawClouds(ctx, view, cam) {
  const { plane, sky } = view;
  const drawn = [];
  for (const cloud of sky.clouds) {
    const x = wrapAround(cloud.x, plane.x, WORLD.cloudField);
    const y = wrapAround(cloud.y, plane.y, WORLD.cloudField);
    const dist = Math.hypot(x - plane.x, y - plane.y);
    if (dist > 5600 || dist < 260) continue;
    const p = cam.project(x, y, cloud.alt);
    if (!p) continue;
    drawn.push({ cloud, p, dist });
  }
  drawn.sort((a, b) => b.dist - a.dist);
  for (const { cloud, p } of drawn) {
    const w = cloud.size * p.scale;
    if (w < 14) continue;
    const alpha = clamp(0.5 - p.depth / 14000, 0.14, 0.5);
    for (let i = 0; i < cloud.puffs; i += 1) {
      const offset = (i / (cloud.puffs - 1) - 0.5) * w * 0.92;
      const puffR = w * (0.24 - Math.abs(i / (cloud.puffs - 1) - 0.5) * 0.16);
      const grad = ctx.createRadialGradient(p.x + offset, p.y, 1, p.x + offset, p.y, puffR);
      const warm = cloud.warm > 0.5 ? '255, 196, 160' : '238, 226, 238';
      grad.addColorStop(0, `rgba(${warm}, ${alpha})`);
      grad.addColorStop(1, `rgba(${warm}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x + offset, p.y, puffR, puffR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Blend two #rrggbb colours; t=0 keeps a, t=1 gives b. */
export function mixHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
}
