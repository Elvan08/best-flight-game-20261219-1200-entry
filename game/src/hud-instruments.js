// The instrument panel: lit dials and tapes over the dawn. Altitude and
// speed tapes flank the view, a compass strip runs across the top, and the
// lower corners carry fuel, throttle, wind, letters and score. Everything
// a pilot needs is readable at screenshot size — big numerals, dark glass
// panels, amber backlight — because the brief asks for instruments that
// are visibly ON, not decoration.

import { PALETTE, clamp, radToDeg, toFeet, toFpm, toKnots, wrapAngle } from './config.js';
import { ringGuidance } from './rings-route.js';
import { heightAboveGround } from './flight-model.js';
import { roundRect } from './render-world.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour = PALETTE.hudDim, align = 'center') {
  ctx.fillStyle = colour;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, colour = PALETTE.hudText, align = 'center') {
  ctx.fillStyle = colour;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Draw the full HUD for the flying/title states. */
export function drawHud(ctx, view) {
  const { width, height, plane, route, isles, time } = view;
  const s = height / 720;

  drawCompass(ctx, view, s);
  drawTape(ctx, {
    x: 18 * s, y: height * 0.3, w: 104 * s, h: height * 0.4, s,
    title: 'ALT', unit: 'FT', current: toFeet(plane.alt),
    step: 200, span: 1600, format: (v) => String(Math.round(v)),
  });
  drawTape(ctx, {
    x: width - 122 * s, y: height * 0.3, w: 104 * s, h: height * 0.4, s,
    title: 'SPD', unit: 'KT', current: toKnots(plane.speed),
    step: 20, span: 120, format: (v) => String(Math.round(v)),
    dangerBelow: 52,
  });
  drawEnginePanel(ctx, view, s);
  drawMailPanel(ctx, view, s);
  // The attitude ball and AGL strip sit where the title's controls card
  // lands; the tapes and compass already prove the instruments are lit.
  if (view.mode !== 'title') drawAttitude(ctx, view, s);
  // On the title screen the lettering owns the top centre; the guidance
  // pill would fight the envelope seal, so it waits for the run itself.
  if (view.mode !== 'title') drawGuidance(ctx, view, s);

  // Radio altitude + vertical speed, under the attitude ball.
  const cx = width / 2;
  if (view.mode !== 'title') {
    const agl = Math.max(0, Math.round(toFeet(heightAboveGround(plane, isles))));
    const vs = Math.round(toFpm(plane.verticalSpeed) / 10) * 10;
    const cy = height - 44 * s;
    panel(ctx, cx - 168 * s, cy - 24 * s, 336 * s, 48 * s);
    label(ctx, 'AGL', cx - 128 * s, cy - 11 * s, 12 * s);
    value(ctx, `${agl} FT`, cx - 78 * s, cy + 9 * s, 21 * s, agl < 220 ? PALETTE.hudWarn : PALETTE.hudText);
    label(ctx, 'V/S', cx + 44 * s, cy - 11 * s, 12 * s);
    value(ctx, `${vs > 0 ? '+' : ''}${vs}`, cx + 104 * s, cy + 9 * s, 21 * s,
      vs < -650 ? PALETTE.hudBad : PALETTE.hudText);
  }

  // Warnings, impossible to miss.
  const warnings = [];
  if (plane.stalled) warnings.push({ text: '⚠ STALL', colour: PALETTE.hudBad });
  if (plane.fuel <= 0) warnings.push({ text: 'FUEL EMPTY — GLIDE HOME', colour: PALETTE.hudBad });
  else if (plane.fuel < 18) warnings.push({ text: 'LOW FUEL', colour: PALETTE.hudWarn });
  if (!plane.gearDown && route.delivered === route.rings.length && plane.alt < 260) {
    warnings.push({ text: 'GEAR UP — PRESS G', colour: PALETTE.hudWarn });
  }
  warnings.forEach((warning, i) => {
    if (Math.sin(time * 6) < -0.55 && warning.colour === PALETTE.hudBad) return; // flash
    const y = height * 0.262 + i * 40 * s;
    panel(ctx, cx - 190 * s, y - 19 * s, 380 * s, 38 * s);
    value(ctx, warning.text, cx, y + 1, 22 * s, warning.colour);
  });

  // Transient message banner (delivery notes, phase changes).
  if (view.message && time < view.message.until && view.mode !== 'title') {
    const y = height * 0.192;
    ctx.font = `800 ${25 * s}px ${FONT}`;
    const w = ctx.measureText(view.message.text).width + 56 * s;
    panel(ctx, cx - w / 2, y - 24 * s, w, 48 * s);
    value(ctx, view.message.text, cx, y + 1, 25 * s, view.message.colour || PALETTE.hudText);
  }
}

function drawCompass(ctx, view, s) {
  const { width, plane, route } = view;
  const headingDeg = ((radToDeg(plane.heading) % 360) + 360) % 360;
  const w = 470 * s;
  const x = width / 2 - w / 2;
  const y = 14 * s;
  const h = 62 * s;
  panel(ctx, x, y, w, h);
  label(ctx, 'HDG', x + 34 * s, y + h / 2, 13 * s);
  value(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, x + 96 * s, y + h / 2 + 1, 27 * s);

  // Scrolling compass card.
  const cardX = x + 150 * s;
  const cardW = w - 166 * s;
  const pxPerDeg = cardW / 96;
  ctx.save();
  roundRect(ctx, cardX, y + 6 * s, cardW, h - 12 * s, 7);
  ctx.clip();
  ctx.fillStyle = 'rgba(20, 34, 52, 0.9)';
  ctx.fillRect(cardX, y, cardW, h);
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = wrapAngle((deg - headingDeg) * Math.PI / 180) * 180 / Math.PI;
    const tx = cardX + cardW / 2 + offset * pxPerDeg;
    if (tx < cardX || tx > cardX + cardW) continue;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.hudText : PALETTE.hudDim;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 14 * s);
    ctx.lineTo(tx, y + h - (major ? 28 : 21) * s);
    ctx.stroke();
    if (major) label(ctx, cardinals[deg], tx, y + 17 * s, 15 * s, PALETTE.hudText);
    else if (deg % 30 === 0) label(ctx, String(deg / 10), tx, y + 16 * s, 12 * s);
  }
  // Target bug: where the active ring (or the strip) sits on the card.
  const guidance = ringGuidance(route, plane);
  const targetBearing = guidance ? guidance.bearing : Math.PI / 2;
  const relDeg = radToDeg(wrapAngle(targetBearing - plane.heading));
  if (Math.abs(relDeg) < 55) {
    const tx = cardX + cardW / 2 + relDeg * pxPerDeg;
    ctx.fillStyle = guidance ? PALETTE.ringActive : PALETTE.hudGood;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 12 * s);
    ctx.lineTo(tx - 7 * s, y + h - 24 * s);
    ctx.lineTo(tx + 7 * s, y + h - 24 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Lubber line.
  ctx.fillStyle = PALETTE.ringActive;
  ctx.beginPath();
  ctx.moveTo(cardX + cardW / 2 - 7 * s, y + 4 * s);
  ctx.lineTo(cardX + cardW / 2 + 7 * s, y + 4 * s);
  ctx.lineTo(cardX + cardW / 2, y + 15 * s);
  ctx.closePath();
  ctx.fill();
}

function drawTape(ctx, tape) {
  const { x, y, w, h, s, title, unit, current, step, span, format } = tape;
  panel(ctx, x, y, w, h);
  label(ctx, title, x + w / 2, y + 17 * s, 14 * s);
  label(ctx, unit, x + w / 2, y + 34 * s, 11 * s);
  const tapeTop = y + 48 * s;
  const tapeH = h - 104 * s;
  const midY = tapeTop + tapeH / 2;
  ctx.save();
  roundRect(ctx, x + 7 * s, tapeTop, w - 14 * s, tapeH, 6);
  ctx.clip();
  ctx.fillStyle = 'rgba(18, 30, 48, 0.92)';
  ctx.fillRect(x, tapeTop, w, tapeH);
  const pxPerUnit = tapeH / span;
  const first = Math.floor((current - span / 2) / step) * step;
  for (let v = first; v <= current + span / 2; v += step) {
    const ty = midY - (v - current) * pxPerUnit;
    const major = Math.round(v / step) % 2 === 0;
    ctx.strokeStyle = tape.dangerBelow !== undefined && v < tape.dangerBelow
      ? PALETTE.hudBad : PALETTE.hudDim;
    ctx.lineWidth = major ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x + w - (major ? 30 : 20) * s, ty);
    ctx.lineTo(x + w - 10 * s, ty);
    ctx.stroke();
    if (major && v >= 0) {
      label(ctx, format(v), x + 30 * s, ty, 14 * s, PALETTE.hudText, 'left');
    }
  }
  ctx.restore();
  // Current-value window.
  const winY = midY - 19 * s;
  roundRect(ctx, x + 8 * s, winY, w - 16 * s, 38 * s, 7);
  ctx.fillStyle = '#0c1626';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ringActive;
  ctx.lineWidth = 2;
  ctx.stroke();
  const danger = tape.dangerBelow !== undefined && current < tape.dangerBelow;
  value(ctx, format(current), x + w / 2 - 6 * s, midY + 1, 25 * s, danger ? PALETTE.hudBad : PALETTE.hudText);
  ctx.fillStyle = PALETTE.ringActive;
  ctx.beginPath();
  ctx.moveTo(x + w - 8 * s, midY - 7 * s);
  ctx.lineTo(x + w - 8 * s, midY + 7 * s);
  ctx.lineTo(x + w - 18 * s, midY);
  ctx.closePath();
  ctx.fill();
}

function drawEnginePanel(ctx, view, s) {
  const { height, plane } = view;
  const x = 18 * s;
  const y = height - 168 * s;
  const w = 238 * s;
  const h = 150 * s;
  panel(ctx, x, y, w, h);

  label(ctx, 'FUEL', x + 36 * s, y + 22 * s, 13 * s, PALETTE.hudDim, 'left');
  value(ctx, `${Math.ceil(plane.fuel)}`, x + w - 18 * s, y + 22 * s, 20 * s,
    plane.fuel < 18 ? PALETTE.hudBad : PALETTE.hudText, 'right');
  bar(ctx, x + 16 * s, y + 38 * s, w - 32 * s, 15 * s, plane.fuel / (plane.fuelMax || 100),
    plane.fuel < 18 ? PALETTE.hudBad : plane.fuel < 38 ? PALETTE.hudWarn : PALETTE.hudGood);

  label(ctx, 'THROTTLE', x + 36 * s, y + 72 * s, 13 * s, PALETTE.hudDim, 'left');
  value(ctx, `${Math.round(plane.throttle * 100)}%`, x + w - 18 * s, y + 72 * s, 20 * s, PALETTE.hudText, 'right');
  bar(ctx, x + 16 * s, y + 88 * s, w - 32 * s, 15 * s, plane.throttle, PALETTE.ringActive);

  // Wind: arrow + knots, amber when a gust is shoving.
  const wind = plane.wind || { x: 0, y: 0, strength: 0, gusting: false };
  const windKt = Math.round(toKnots(wind.strength));
  label(ctx, (plane.weather?.name ?? 'WIND').toUpperCase(), x + 16 * s, y + 124 * s, 11.5 * s, PALETTE.hudDim, 'left');
  const ax = x + 126 * s;
  const ay = y + 124 * s;
  const relWind = wrapAngle(Math.atan2(wind.x, wind.y) - plane.heading);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(relWind);
  ctx.strokeStyle = wind.gusting ? PALETTE.hudWarn : PALETTE.hudText;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, 11 * s);
  ctx.lineTo(0, -12 * s);
  ctx.moveTo(-6 * s, -5 * s);
  ctx.lineTo(0, -13 * s);
  ctx.lineTo(6 * s, -5 * s);
  ctx.stroke();
  ctx.restore();
  value(ctx, `${windKt} KT${wind.gusting ? ' GUST' : ''}`, x + w - 18 * s, y + 124 * s, 17 * s,
    wind.gusting ? PALETTE.hudWarn : PALETTE.hudText, 'right');
}

function bar(ctx, x, y, w, h, fraction, colour) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(120, 150, 175, 0.28)';
  ctx.fill();
  const filled = clamp(fraction, 0, 1) * w;
  if (filled > 4) {
    ctx.save();
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.clip();
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, filled, h);
    ctx.restore();
  }
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(255, 233, 196, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMailPanel(ctx, view, s) {
  const { width, height, plane, route, elapsed } = view;
  const w = 238 * s;
  const x = width - w - 18 * s;
  const y = height - 168 * s;
  const h = 150 * s;
  panel(ctx, x, y, w, h);

  label(ctx, `LETTERS · ROUTE ${route.def.number}`, x + 18 * s, y + 24 * s, 13 * s, PALETTE.hudDim, 'left');
  value(ctx, `${route.delivered}/${route.rings.length}`, x + w - 18 * s, y + 24 * s, 26 * s, PALETTE.hudText, 'right');
  // Envelope pips, sized to however many letters this route carries.
  const pipW = Math.min(20, (w / s - 44) / route.rings.length - 5);
  for (let i = 0; i < route.rings.length; i += 1) {
    const ex = x + 20 * s + i * (pipW + 5) * s;
    const ey = y + 52 * s;
    const done = i < route.delivered;
    const active = i === route.activeIndex;
    ctx.fillStyle = done ? PALETTE.hudGood : active ? PALETTE.ringActive : 'rgba(157, 184, 201, 0.35)';
    roundRect(ctx, ex, ey, pipW * s, 14 * s, 2.5 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 22, 38, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + pipW * s / 2, ey + 8 * s);
    ctx.lineTo(ex + pipW * s, ey);
    ctx.stroke();
  }

  label(ctx, 'SCORE', x + 18 * s, y + 92 * s, 13 * s, PALETTE.hudDim, 'left');
  value(ctx, String(route.score), x + w - 18 * s, y + 92 * s, 24 * s, PALETTE.hudText, 'right');
  label(ctx, 'TIME', x + 18 * s, y + 124 * s, 13 * s, PALETTE.hudDim, 'left');
  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);
  value(ctx, `${mins}:${String(secs).padStart(2, '0')}`, x + 118 * s, y + 124 * s, 20 * s, PALETTE.hudText, 'right');
  // Gear state, three greens when down.
  label(ctx, 'GEAR', x + 150 * s, y + 124 * s, 13 * s, PALETTE.hudDim, 'left');
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = plane.gearDown ? PALETTE.hudGood : 'rgba(157, 184, 201, 0.3)';
    ctx.beginPath();
    ctx.arc(x + 196 * s + i * 15 * s, y + 124 * s, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAttitude(ctx, view, s) {
  const { width, height, plane } = view;
  const cx = width / 2;
  const cy = height - 140 * s;
  const r = 50 * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.55;
  ctx.fillStyle = '#4a7fb5';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a3e';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#fff6e0';
  ctx.fillRect(-r * 1.6, pitchPx - 1.4, r * 3.2, 2.8);
  ctx.strokeStyle = 'rgba(255, 246, 224, 0.75)';
  ctx.lineWidth = 1.6;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = pitchPx - deg * r * 0.027;
    const half = (deg % 20 === 0 ? 0.42 : 0.26) * r;
    ctx.beginPath();
    ctx.moveTo(-half, ly);
    ctx.lineTo(half, ly);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = PALETTE.ringActive;
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy);
  ctx.lineTo(cx - r * 0.22, cy);
  ctx.lineTo(cx - r * 0.22, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.72, cy);
  ctx.lineTo(cx + r * 0.22, cy);
  ctx.lineTo(cx + r * 0.22, cy + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ringActive;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'ATTITUDE', cx, cy - r - 12 * s, 11 * s);
}

function drawGuidance(ctx, view, s) {
  const { width, height, plane, route, time } = view;
  const guidance = ringGuidance(route, plane);
  const cx = width / 2;
  const cy = height * 0.335;
  if (guidance) {
    // Off-screen / turn arrow towards the active ring.
    const rel = guidance.relativeBearing;
    if (Math.abs(rel) > 0.34) {
      const ax = cx + Math.sign(rel) * width * 0.21;
      ctx.save();
      ctx.translate(ax, cy);
      ctx.rotate(Math.sign(rel) * Math.PI / 2 + clamp(rel, -1, 1) * 0.35);
      ctx.fillStyle = PALETTE.ringActive;
      ctx.globalAlpha = 0.75 + Math.sin(time * 5) * 0.25;
      ctx.beginPath();
      ctx.moveTo(0, -26 * s);
      ctx.lineTo(17 * s, 14 * s);
      ctx.lineTo(0, 4 * s);
      ctx.lineTo(-17 * s, 14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const distText = guidance.distance > 1000
      ? `${(guidance.distance / 1000).toFixed(1)} KM`
      : `${Math.round(guidance.distance)} M`;
    const altText = `${guidance.altitudeDelta >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(toFeet(guidance.altitudeDelta)))} FT`;
    const text = `✉ ${route.activeIndex + 1}/${route.rings.length} ${guidance.ring.stop}  ·  ${distText}  ·  ${altText}`;
    ctx.font = `800 ${19 * s}px ${FONT}`;
    const w = ctx.measureText(text).width + 44 * s;
    panel(ctx, cx - w / 2, height * 0.088, w, 40 * s);
    value(ctx, text, cx, height * 0.088 + 21 * s, 19 * s, PALETTE.ringActive);
  } else {
    const text = '✉ ALL DELIVERED — LAND ON THE STRIP ▸ EAST';
    ctx.font = `800 ${19 * s}px ${FONT}`;
    const w = ctx.measureText(text).width + 44 * s;
    panel(ctx, cx - w / 2, height * 0.088, w, 40 * s);
    value(ctx, text, cx, height * 0.088 + 21 * s, 19 * s, PALETTE.hudGood);
  }
}
