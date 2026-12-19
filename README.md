# DAWNPOST — Letters Over the Shattered Isles

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Elvan08/best-flight-game-20261219-1200-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Elvan08/best-flight-game-20261219-1200-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A dawn mail flight over a broken archipelago. You are the pilot of
**Posthorn No. 9**, a little cream-and-scarlet mail plane, and eight
letters have to reach eight villages, lighthouses and gaps between the
peaks before the sun is properly up. Thread each glowing delivery ring in
order — centred threadings score more — mind the fuel tank and the gusts
off the north-west, then bring her home eastbound into the sunrise and
land on the home strip. The postmaster grades the arrival from
**GREASED** to **CRASH**: sink rate, speed over the fence, alignment,
centreline, and whether the gear was actually down.

## The flight

- **Chase view** over analytic island terrain — stacked contour isles,
  villages with lit windows, rotating lighthouse beams, sea glitter,
  clouds, gulls, and a soft shadow to judge height by.
- **Honest arcade physics**: throttle makes speed, pitch trades speed
  for altitude, bank turns the nose, slow-and-nose-high stalls the wing,
  fuel burns with the throttle, gusts shove you sideways.
- **Lit instruments**: ALT and SPD tapes, a scrolling HDG compass card
  with a target bug, attitude ball, fuel and throttle bars, wind arrow,
  radio altitude, vertical speed, letter pips and three-green gear lights.
- **A complete run**: title demo flight, eight-ring route, final approach
  with sequenced approach lights and PAPI, rollout, and a postmaster's
  verdict panel with the full score breakdown.
- **Synthesised sound**: engine hum tracking the throttle, wind noise,
  delivery chimes, stall beeper, touchdown thump, dawn fanfare. No audio
  files, no image assets, no network — vanilla JS on a 2D canvas.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W, ↓ / S | pitch up / down |
| ← → / A D | bank and turn |
| Mouse drag | steer like a stick |
| SHIFT / CTRL | throttle up / down |
| Mouse wheel | throttle trim |
| G | landing gear |
| B | wheel brake (rollout) |
| P | pause |
| M | mute |
| R | restart the run |
| ENTER / click | start, restart |

## Scoring

- Each ring: **400**, plus up to **300** for threading the centre.
- Landing: up to **1000** — sink rate, speed, alignment, centreline,
  bank, gear, and not floating halfway down the strip.
- Fuel left: **6 per unit**. Beating the 5:00 par: **2 per second**.
- A clean autopilot run scores about **5,100** before bonuses; the
  postmaster's panel breaks your total down line by line.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

Any static file server works too — the game is `game/index.html` plus the
ES modules in `game/src/`. Add `?seed=N` for a different archipelago
scatter, or `?shot=title|rings|approach|landed` for the deterministic
screenshot staging poses.

## Structure

- `main.ts` — entry point: pre-flight checks, copies `game/` +
  `screenshots/` to the output and writes `dossier.json` via the vendored
  make.fun library.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.
- `game/src/` — one job per module: `config`, `random`, `isles-terrain`,
  `flight-model`, `rings-route`, `landing`, `autopilot`, `audio-synth`,
  `input`, `render-world`, `render-plane`, `hud-instruments`, `screens`,
  `shots`, `main`.
- `screenshots/` — four renders of the real game (title, mid-route rings,
  final approach, landed verdict).
- `shots.json` — the staging scenes that produced the screenshots.

MIT licensed. Built for the make.fun best-flight-game bounty.
