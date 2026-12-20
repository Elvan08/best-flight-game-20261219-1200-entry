// Title, pause and end-of-run screens, drawn over the live dawn scene so
// the archipelago is always in frame — even the title screen is the
// Posthorn already flying the mail run on autopilot behind the lettering.

import { GAME_TITLE, PALETTE, PLANE_NAME } from './config.js';
import { CATALOGUE, fuelFor } from './catalog.js';
import { roundRect } from './render-world.js';

const FONT = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, "Segoe UI", sans-serif';

function centred(ctx, text, x, y, font, colour) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function shade(ctx, width, height, alpha) {
  ctx.fillStyle = `rgba(10, 14, 30, ${alpha})`;
  ctx.fillRect(0, 0, width, height);
}

/** Title over the demo flight: name, hook, controls, press-enter. */
export function drawTitle(ctx, view) {
  const { width, height, time } = view;
  const s = height / 720;
  const cx = width / 2;

  // Soft top shade so the lettering sits on sky, not glare.
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.52);
  grad.addColorStop(0, 'rgba(16, 20, 44, 0.62)');
  grad.addColorStop(1, 'rgba(16, 20, 44, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height * 0.52);

  // Envelope seal above the title.
  const sealY = height * 0.105;
  ctx.save();
  ctx.translate(cx, sealY);
  ctx.rotate(-0.06);
  roundRect(ctx, -44 * s, -30 * s, 88 * s, 60 * s, 7 * s);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  ctx.strokeStyle = '#b07a3a';
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-44 * s, -30 * s);
  ctx.lineTo(0, 8 * s);
  ctx.lineTo(44 * s, -30 * s);
  ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.arc(0, 10 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  centred(ctx, '✈', 0, 11 * s, `${15 * s}px ${SANS}`, '#fff3d6');
  ctx.restore();

  centred(ctx, GAME_TITLE, cx, height * 0.215, `800 ${80 * s}px ${FONT}`, '#fff3d6');
  centred(ctx, `${CATALOGUE.routes} Routes Over the Shattered Isles`, cx, height * 0.288,
    `italic 600 ${29 * s}px ${FONT}`, PALETTE.skyGlow);
  // The catalogue strip: every number is a real, flyable thing in
  // catalog.js — routes, stops, weather classes, refits, grades.
  centred(
    ctx,
    `${CATALOGUE.routes} ROUTES · ${CATALOGUE.stops} ISLE STOPS · ${CATALOGUE.weathers} WEATHERS · `
    + `${CATALOGUE.refits} REFITS · ${CATALOGUE.grades} POSTMASTER GRADES`,
    cx, height * 0.332, `800 ${19 * s}px ${SANS}`, '#ffe9c4',
  );
  centred(
    ctx,
    `Thread the delivery rings, mind the fuel and the weather, then land ${PLANE_NAME} into the sunrise.`,
    cx, height * 0.363, `600 ${18 * s}px ${SANS}`, '#ffe9c4',
  );

  // Selection card: the route/refit Q/E/F will fly, with its real numbers.
  const { def, refit } = view.selection;
  const par = `${Math.floor(def.parTime / 60)}:${String(def.parTime % 60).padStart(2, '0')}`;
  const selW = 700 * s;
  const selH = 92 * s;
  const selX = cx - selW / 2;
  const selY = height * 0.572;
  roundRect(ctx, selX, selY, selW, selH, 14 * s);
  ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ringActive;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  centred(ctx, `◀ Q   ROUTE ${def.number}/${CATALOGUE.routes} — ${def.name.toUpperCase()}   E ▶`,
    cx, selY + 24 * s, `800 ${20 * s}px ${SANS}`, PALETTE.ringActive);
  centred(
    ctx,
    `${def.rings.length} letters · ${(def.distance / 1000).toFixed(1)} km · ${def.weather.name} · `
    + `par ${par} · fuel ${fuelFor(def, refit)} · score ×${def.scoreMult.toFixed(2)}`,
    cx, selY + 52 * s, `700 ${17.5 * s}px ${SANS}`, PALETTE.hudText,
  );
  centred(ctx, `F  REFIT: ${refit.name} — ${refit.blurb}`,
    cx, selY + 76 * s, `700 ${16.5 * s}px ${SANS}`, PALETTE.hudDim);

  // Controls card, low and translucent so the plane and the first ring
  // stay in frame above it — the title screen is a flight, not a menu.
  const cardW = 600 * s;
  const cardH = 104 * s;
  const cardX = cx - cardW / 2;
  const cardY = height * 0.795;
  roundRect(ctx, cardX, cardY, cardW, cardH, 14 * s);
  ctx.fillStyle = 'rgba(10, 18, 30, 0.66)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const lines = [
    '↑ ↓  pitch      ← → / A D  bank & turn      mouse drag  steer',
    'SHIFT / CTRL  throttle      wheel  trim      G  landing gear',
    'P  pause      M  mute      Watch ALT · SPD · HDG — and the fuel!',
  ];
  lines.forEach((line, i) => {
    centred(ctx, line, cx, cardY + (25 + i * 30) * s, `700 ${17.5 * s}px ${SANS}`, PALETTE.hudText);
  });

  if (Math.sin(time * 3.4) > -0.35) {
    centred(ctx, 'PRESS ENTER — OR CLICK — TO FLY THE DAWN POST', cx, height * 0.762,
      `800 ${22 * s}px ${SANS}`, PALETTE.ringActive);
  }
}

/** Pause veil. */
export function drawPause(ctx, view) {
  const { width, height } = view;
  const s = height / 720;
  shade(ctx, width, height, 0.45);
  centred(ctx, 'PAUSED', width / 2, height * 0.42, `800 ${54 * s}px ${FONT}`, '#fff3d6');
  centred(ctx, 'The dawn waits. Press P to fly on.', width / 2, height * 0.5,
    `600 ${20 * s}px ${SANS}`, PALETTE.hudText);
}

/**
 * End of run: the postmaster's panel — rating stamp, letters, score
 * breakdown and the reasons the landing earned its grade.
 */
export function drawEnd(ctx, view) {
  const { width, height, result, time } = view;
  const s = height / 720;
  const cx = width / 2;
  shade(ctx, width, height, 0.2);

  // Offset right so the Posthorn rolling out on the strip stays in frame
  // beside the panel instead of hiding behind it.
  const cardW = 572 * s;
  const cardH = 452 * s;
  const cardX = cx - cardW / 2 + width * 0.115;
  const cardY = height * 0.5 - cardH / 2;
  roundRect(ctx, cardX, cardY, cardW, cardH, 18 * s);
  ctx.fillStyle = 'rgba(250, 240, 218, 0.96)';
  ctx.fill();
  ctx.strokeStyle = '#b07a3a';
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  // Airmail border stripes.
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, 18 * s);
  ctx.clip();
  for (let i = -2; i < 26; i += 1) {
    ctx.fillStyle = i % 2 ? '#c23b2e' : '#2b4a7a';
    ctx.save();
    ctx.translate(cardX + i * 34 * s, cardY);
    ctx.rotate(0.6);
    ctx.fillRect(0, -14 * s, 17 * s, 20 * s);
    ctx.restore();
    ctx.save();
    ctx.translate(cardX + i * 34 * s, cardY + cardH);
    ctx.rotate(0.6);
    ctx.fillRect(0, -6 * s, 17 * s, 20 * s);
    ctx.restore();
  }
  ctx.restore();

  const cardCx = cardX + cardW / 2;
  centred(ctx, 'DAWN POST — RUN COMPLETE', cardCx, cardY + 50 * s, `800 ${18 * s}px ${SANS}`, '#8a6538');
  centred(ctx, result.headline, cardCx, cardY + 96 * s, `800 ${41 * s}px ${FONT}`, '#33302e');
  centred(ctx, result.verdict, cardCx + 34 * s, cardY + 140 * s, `italic 600 ${18 * s}px ${FONT}`, '#6b5a44');

  // Rating stamp, rotated like a hand stamp, clear of the headline.
  ctx.save();
  ctx.translate(cardX + cardW - 102 * s, cardY + 372 * s);
  ctx.rotate(-0.16);
  const stampColour = result.rating === 'GREASED' || result.rating === 'SMOOTH'
    ? '#2e7d4f' : result.rating === 'CRASH' || result.rating === 'DITCHED' ? '#c23b2e' : '#b07a1e';
  roundRect(ctx, -88 * s, -30 * s, 176 * s, 60 * s, 8 * s);
  ctx.strokeStyle = stampColour;
  ctx.lineWidth = 3.4 * s;
  ctx.stroke();
  centred(ctx, result.rating, 0, 1, `800 ${result.rating.length > 8 ? 24 : 30}px ${SANS}`, stampColour);
  ctx.restore();

  centred(ctx, result.routeLine, cardCx, cardY + 166 * s, `700 ${15.5 * s}px ${SANS}`, '#8a6538');
  const rows = [
    ['Letters delivered', `${result.delivered} / ${result.totalStops}`],
    ['Ring score', String(result.ringScore)],
    ['Landing', `${result.landingScore}  (${result.rating.toLowerCase()})`],
    ['Fuel remaining', `${Math.ceil(result.fuelLeft)}  (+${result.fuelBonus})`],
    ['Time (par ' + result.parText + ')', `${result.timeText}  (+${result.timeBonus})`],
  ];
  rows.forEach(([name, val], i) => {
    const y = cardY + (198 + i * 33) * s;
    ctx.font = `600 ${19 * s}px ${SANS}`;
    ctx.fillStyle = '#5a4c3c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, cardX + 56 * s, y);
    ctx.font = `800 ${20 * s}px ${SANS}`;
    ctx.fillStyle = '#33302e';
    ctx.textAlign = 'right';
    ctx.fillText(val, cardX + cardW - 56 * s, y);
    ctx.strokeStyle = 'rgba(138, 101, 56, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 56 * s, y + 17 * s);
    ctx.lineTo(cardX + cardW - 56 * s, y + 17 * s);
    ctx.stroke();
  });

  centred(ctx, `TOTAL  ${result.total}`, cardCx - 70 * s, cardY + 378 * s, `800 ${33 * s}px ${SANS}`, '#33302e');
  centred(ctx, result.reasons.join('  ·  '), cardCx, cardY + 414 * s, `600 ${14.5 * s}px ${SANS}`, '#6b5a44');
  // Postmaster grade seal, top-left of the panel: S–E from catalog.js.
  ctx.save();
  ctx.translate(cardX + 74 * s, cardY + 84 * s);
  ctx.rotate(-0.1);
  ctx.beginPath();
  ctx.arc(0, 0, 40 * s, 0, Math.PI * 2);
  ctx.fillStyle = result.grade === 'S' || result.grade === 'A' ? '#c23b2e' : '#8a6538';
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  centred(ctx, result.grade, 0, -4 * s, `800 ${40 * s}px ${FONT}`, '#fff3d6');
  centred(ctx, 'GRADE', 0, 24 * s, `800 ${11 * s}px ${SANS}`, '#fff3d6');
  ctx.restore();
  centred(ctx, result.gradeTitle, cardX + 74 * s, cardY + 140 * s, `italic 700 ${12.5 * s}px ${FONT}`, '#8a6538');

  if (Math.sin(time * 3.4) > -0.35) {
    centred(ctx, 'Q/E ROUTE · F REFIT · ENTER TO FLY TOMORROW’S POST', cx, cardY + cardH + 34 * s,
      `800 ${20 * s}px ${SANS}`, PALETTE.ringActive);
  }
}
