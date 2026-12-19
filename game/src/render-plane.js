// The Posthorn No. 9 herself, drawn as a detailed vector aeroplane from the
// chase camera: cream fuselage with a scarlet cheatline, high wing with
// struts, spinning propeller, glass canopy, mail sacks in the back, spatted
// wheels when the gear is down, and navigation lights blinking into the
// dawn. She banks with the roll, pitches with the climb, and casts a soft
// shadow on sea and island alike so height can be judged at a glance.

import { clamp } from './config.js';
import { heightAt } from './isles-terrain.js';

/** Soft shadow on the terrain below, sized by height above it. */
export function drawPlaneShadow(ctx, view, cam) {
  const { plane, isles } = view;
  const ground = heightAt(isles, plane.x, plane.y);
  const height = Math.max(0, plane.alt - ground);
  const p = cam.project(plane.x, plane.y, ground + 0.5);
  if (!p) return;
  const spread = clamp(15 * p.scale + height * 0.05, 8, 120);
  const alpha = clamp(0.42 - height / 900, 0.05, 0.42);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.34);
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, spread);
  grad.addColorStop(0, `rgba(8, 20, 34, ${alpha})`);
  grad.addColorStop(1, 'rgba(8, 20, 34, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, spread, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw the plane at its chase-view anchor: lower centre of the frame,
 * sliding a little against the bank and pitch the way a real chase camera
 * lags behind the aeroplane.
 */
export function drawPlane(ctx, view) {
  const { width, height, plane, time } = view;
  const scale = height / 720;
  const anchorX = width / 2 - Math.sin(plane.roll) * width * 0.045 + (view.planeOffsetX || 0);
  const anchorY = height * 0.665 + plane.pitch * height * 0.1;
  const size = 118 * scale; // half wingspan on screen

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(1, 1 - Math.abs(plane.pitch) * 0.22);

  const cream = '#f4e8d2';
  const creamShade = '#d9c6a4';
  const scarlet = '#c23b2e';
  const scarletDark = '#93271e';
  const teal = '#1f6f6b';

  // Tailplane and fin first, behind everything.
  ctx.fillStyle = scarlet;
  ctx.beginPath();
  ctx.moveTo(-size * 0.34, size * 0.3);
  ctx.lineTo(size * 0.34, size * 0.3);
  ctx.lineTo(size * 0.27, size * 0.44);
  ctx.lineTo(-size * 0.27, size * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = scarletDark;
  ctx.beginPath();
  ctx.moveTo(-size * 0.045, size * 0.42);
  ctx.lineTo(0, -size * 0.02);
  ctx.lineTo(size * 0.07, size * 0.42);
  ctx.closePath();
  ctx.fill();
  // Rudder flash + registration stripe on the fin.
  ctx.fillStyle = cream;
  ctx.fillRect(-size * 0.012, size * 0.1, size * 0.05, size * 0.2);

  // Fuselage: a tapered body seen from behind-above, nose away from us.
  const body = ctx.createLinearGradient(-size * 0.2, 0, size * 0.2, 0);
  body.addColorStop(0, creamShade);
  body.addColorStop(0.42, cream);
  body.addColorStop(1, '#c9b18c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.62); // spinner backplate, far end
  ctx.bezierCurveTo(size * 0.17, -size * 0.5, size * 0.2, -size * 0.12, size * 0.15, size * 0.24);
  ctx.bezierCurveTo(size * 0.11, size * 0.42, size * 0.05, size * 0.5, 0, size * 0.52);
  ctx.bezierCurveTo(-size * 0.05, size * 0.5, -size * 0.11, size * 0.42, -size * 0.15, size * 0.24);
  ctx.bezierCurveTo(-size * 0.2, -size * 0.12, -size * 0.17, -size * 0.5, 0, -size * 0.62);
  ctx.closePath();
  ctx.fill();
  // Scarlet cheatline along the spine.
  ctx.fillStyle = scarlet;
  ctx.beginPath();
  ctx.moveTo(-size * 0.045, -size * 0.58);
  ctx.lineTo(size * 0.045, -size * 0.58);
  ctx.lineTo(size * 0.028, size * 0.4);
  ctx.lineTo(-size * 0.028, size * 0.4);
  ctx.closePath();
  ctx.fill();

  // Main wing: high-wing monoplane, slight dihedral, scarlet tips.
  const wingY = -size * 0.3;
  const dihedral = size * 0.075;
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, wingY, side * size, wingY);
    grad.addColorStop(0, cream);
    grad.addColorStop(0.78, creamShade);
    grad.addColorStop(0.8, scarlet);
    grad.addColorStop(1, scarletDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * size * 0.08, wingY - size * 0.1);
    ctx.lineTo(side * size, wingY - dihedral - size * 0.045);
    ctx.quadraticCurveTo(side * size * 1.03, wingY - dihedral, side * size, wingY - dihedral + size * 0.075);
    ctx.lineTo(side * size * 0.1, wingY + size * 0.13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 60, 40, 0.35)';
    ctx.lineWidth = Math.max(1, size * 0.012);
    ctx.stroke();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(90, 60, 40, 0.4)';
    ctx.beginPath();
    ctx.moveTo(side * size * 0.55, wingY - dihedral * 0.55 + size * 0.045);
    ctx.lineTo(side * size * 0.97, wingY - dihedral + size * 0.055);
    ctx.stroke();
    // Wing strut down to the fuselage.
    ctx.strokeStyle = '#7a6a52';
    ctx.lineWidth = Math.max(1.4, size * 0.028);
    ctx.beginPath();
    ctx.moveTo(side * size * 0.52, wingY - dihedral * 0.5 + size * 0.06);
    ctx.lineTo(side * size * 0.13, size * 0.16);
    ctx.stroke();
    // Roundel on each wing: teal ring, cream centre, scarlet heart.
    const rx = side * size * 0.68;
    const ry = wingY - dihedral * 0.68 + size * 0.012;
    ctx.fillStyle = teal;
    ctx.beginPath(); ctx.ellipse(rx, ry, size * 0.105, size * 0.052, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cream;
    ctx.beginPath(); ctx.ellipse(rx, ry, size * 0.068, size * 0.034, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = scarlet;
    ctx.beginPath(); ctx.ellipse(rx, ry, size * 0.034, size * 0.018, side * -0.06, 0, Math.PI * 2); ctx.fill();
    // Navigation light at the tip: port red, starboard green.
    const blink = Math.sin(time * 4.4) > 0.55;
    ctx.fillStyle = side < 0 ? '#ff5040' : '#3dff7a';
    ctx.globalAlpha = blink ? 1 : 0.55;
    ctx.beginPath();
    ctx.arc(side * size * 0.995, wingY - dihedral + size * 0.015, Math.max(2, size * 0.03), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Canopy glass with a dawn reflection, pilot's head inside.
  const canopy = ctx.createLinearGradient(0, -size * 0.42, 0, -size * 0.05);
  canopy.addColorStop(0, '#bfe3ea');
  canopy.addColorStop(0.5, '#5d8fa3');
  canopy.addColorStop(1, '#33566b');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.24, size * 0.115, size * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 44, 34, 0.55)';
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.stroke();
  ctx.fillStyle = '#e8b48c'; // pilot
  ctx.beginPath();
  ctx.arc(0, -size * 0.17, size * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f'; // leather helmet
  ctx.beginPath();
  ctx.arc(0, -size * 0.185, size * 0.054, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 170, 0.65)'; // sunrise streak on the glass
  ctx.beginPath();
  ctx.ellipse(size * 0.045, -size * 0.32, size * 0.03, size * 0.1, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Mail sacks visible behind the canopy — the whole point of the flight.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#b98d55';
    ctx.beginPath();
    ctx.ellipse(side * size * 0.075, size * 0.1, size * 0.062, size * 0.085, side * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6538';
    ctx.lineWidth = Math.max(1, size * 0.014);
    ctx.stroke();
    ctx.fillStyle = '#fff6e0';
    ctx.fillRect(side * size * 0.075 - size * 0.032, size * 0.065, size * 0.064, size * 0.045);
  }

  // Engine cowling + exhausts.
  ctx.fillStyle = scarletDark;
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.56, size * 0.13, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a30';
  for (const side of [-1, 1]) {
    ctx.fillRect(side * size * 0.13 - size * 0.016, -size * 0.5, size * 0.032, size * 0.09);
  }

  // Propeller: blurred disc plus two blades at the live angle.
  const propY = -size * 0.66;
  ctx.fillStyle = 'rgba(240, 235, 220, 0.13)';
  ctx.beginPath();
  ctx.ellipse(0, propY, size * 0.52, size * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 235, 220, 0.28)';
  ctx.lineWidth = Math.max(1, size * 0.014);
  ctx.beginPath();
  ctx.ellipse(0, propY, size * 0.52, size * 0.52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, propY);
  ctx.rotate(plane.propAngle);
  for (const flip of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(flip);
    ctx.fillStyle = 'rgba(58, 42, 32, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-size * 0.035, 0);
    ctx.lineTo(-size * 0.055, -size * 0.5);
    ctx.quadraticCurveTo(0, -size * 0.545, size * 0.055, -size * 0.5);
    ctx.lineTo(size * 0.035, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(-size * 0.052, -size * 0.5, size * 0.104, size * 0.045);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = scarlet;
  ctx.beginPath();
  ctx.arc(0, propY, size * 0.055, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear: spatted wheels on struts, or tucked away.
  if (plane.gearDown || plane.onGround) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#5a4c3c';
      ctx.lineWidth = Math.max(2, size * 0.045);
      ctx.beginPath();
      ctx.moveTo(side * size * 0.1, size * 0.14);
      ctx.lineTo(side * size * 0.24, size * 0.42);
      ctx.stroke();
      // Wheel spat in scarlet with a cream flash.
      ctx.fillStyle = scarlet;
      ctx.beginPath();
      ctx.ellipse(side * size * 0.26, size * 0.48, size * 0.075, size * 0.13, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cream;
      ctx.beginPath();
      ctx.ellipse(side * size * 0.26, size * 0.44, size * 0.045, size * 0.07, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c2c30';
      ctx.beginPath();
      ctx.ellipse(side * size * 0.26, size * 0.585, size * 0.052, size * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tail wheel.
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath();
    ctx.arc(0, size * 0.56, size * 0.038, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beacon strobe on the fin.
  if (Math.sin(time * 5.2) > 0.86) {
    ctx.fillStyle = 'rgba(255, 90, 80, 0.95)';
    ctx.beginPath();
    ctx.arc(0, size * 0.04, size * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
