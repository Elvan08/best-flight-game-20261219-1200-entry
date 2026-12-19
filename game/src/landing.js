// Judging the arrival. Every dawn run ends the same way — the Posthorn
// coming down onto the home strip into the sunrise — and the landing is
// graded the way pilots grade each other: sink rate first, then speed,
// alignment with the strip, centreline discipline and whether the wheels
// were actually down. The same judge grades a ditching, a hillside arrival
// and a greased touchdown, so the end panel always has something to say.

import { RUNWAY, clamp, degToRad, wrapAngle } from './config.js';

export const RATINGS = ['CRASH', 'HARD', 'FIRM', 'SMOOTH', 'GREASED'];

/**
 * Judge a touchdown record from flight-model.js.
 * Returns { rating, score, survivable, reasons[] } — reasons are the plain
 * words the end panel shows ("sink 640 fpm", "12 m off centreline").
 */
export function judgeTouchdown(touch) {
  const reasons = [];
  const sinkFpm = Math.round(-touch.verticalSpeed * 196.85);
  const speedKt = Math.round(touch.speed * 1.94384);
  const headingError = Math.abs(wrapAngle(touch.heading - degToRad(RUNWAY.headingDeg)));
  const headingErrorDeg = Math.round((headingError * 180) / Math.PI);
  const centreline = Math.round(Math.abs(touch.y - RUNWAY.centreY));
  const bankDeg = Math.round(Math.abs((touch.roll * 180) / Math.PI));

  // Arrivals that are not landings at all.
  if (touch.overWater) {
    return {
      rating: 'DITCHED',
      score: 0,
      survivable: touch.verticalSpeed > -4 && touch.speed < 42,
      reasons: ['put down on the sea', `sink ${sinkFpm} fpm`, `${speedKt} kt at the splash`],
    };
  }
  if (!touch.onRunway) {
    const gentle = touch.verticalSpeed > -3.2 && touch.speed < 40 && bankDeg < 14;
    return {
      rating: gentle ? 'FIELD LANDING' : 'CRASH',
      score: gentle ? 250 : 0,
      survivable: gentle,
      reasons: [
        gentle ? 'down in a field, letters intact' : 'flew into the island',
        `sink ${sinkFpm} fpm`,
        `${speedKt} kt at impact`,
      ],
    };
  }

  // On the strip: grade it properly. Start from a perfect 1000 and deduct.
  let score = 1000;
  if (sinkFpm > 60) score -= Math.min(520, (sinkFpm - 60) * 0.85);
  reasons.push(`sink ${sinkFpm} fpm`);
  if (speedKt > 78) {
    score -= (speedKt - 78) * 7;
    reasons.push(`fast — ${speedKt} kt over the fence`);
  } else {
    reasons.push(`${speedKt} kt over the fence`);
  }
  if (headingErrorDeg > 4) {
    score -= (headingErrorDeg - 4) * 16;
    reasons.push(`${headingErrorDeg}° off runway heading`);
  }
  if (centreline > 6) {
    score -= (centreline - 6) * 9;
    reasons.push(`${centreline} m off centreline`);
  } else {
    reasons.push('on the centreline');
  }
  if (bankDeg > 7) {
    score -= (bankDeg - 7) * 14;
    reasons.push(`${bankDeg}° of bank at touchdown`);
  }
  if (!touch.gearDown) {
    score = Math.min(score, 320);
    reasons.push('belly landing — gear was up!');
  } else {
    reasons.push('gear down and locked');
  }
  // Floating halfway down the strip is its own sin: the far hedge is real.
  const pastThreshold = Math.round(touch.x - (RUNWAY.centreX - RUNWAY.thresholdBack));
  if (pastThreshold > 420) {
    score -= Math.min(260, (pastThreshold - 420) * 0.8);
    reasons.push(`floated ${pastThreshold} m past the threshold`);
  }
  score = Math.round(clamp(score, 0, 1000));

  let rating;
  if (sinkFpm > 900 || headingErrorDeg > 42 || bankDeg > 34) rating = 'CRASH';
  else if (score >= 880) rating = 'GREASED';
  else if (score >= 700) rating = 'SMOOTH';
  else if (score >= 470) rating = 'FIRM';
  else rating = 'HARD';

  return { rating, score: rating === 'CRASH' ? 0 : score, survivable: rating !== 'CRASH', reasons };
}

/** One-line verdict for the end panel, in the voice of the postmaster. */
export function postmasterVerdict(rating, delivered, total) {
  if (rating === 'GREASED' && delivered === total) return '“Every letter home, and not a rattle. Tea’s on.”';
  if (rating === 'GREASED') return '“Beautiful arrival. The missing letters, though…”';
  if (rating === 'SMOOTH') return '“Good flying. The dawn post is safe.”';
  if (rating === 'FIRM') return '“Firm, but the mail survived. Mostly.”';
  if (rating === 'HARD') return '“We’ll need a new undercarriage. And a lie-down.”';
  if (rating === 'FIELD LANDING') return '“A field, is it? Walk the letters in, then.”';
  if (rating === 'DITCHED') return '“The sea has the post today. Dry off.”';
  return '“Posthorn No. 9 will not fly tomorrow.”';
}
