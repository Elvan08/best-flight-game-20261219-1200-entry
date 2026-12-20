# DAWNPOST — 36 Routes, 18 Isle Stops, 6 Weathers, 3 Refits, 6 Grades

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Elvan08/best-flight-game-20261219-1200-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Elvan08/best-flight-game-20261219-1200-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A dawn mail flight over a broken archipelago — now with a whole route
catalogue. You are the pilot of **Posthorn No. 9**, and the postmaster's
board lists **36 mail routes** threading **18 named isle stops** (6–10
letters each, 12.9–21.3 km), every route flown in one of **6 weather
classes** and one of **3 aircraft refits**, for one of **6 postmaster
grades** from S to E. Route 1 is the classic eight-letter dawn run;
leaf through the rest with Q/E on the title screen, pick a refit with F
(or 1/2/3), then thread each glowing delivery ring in order — centred
threadings score more — mind the fuel and the weather, and bring her
home eastbound into the sunrise. The landing is graded **GREASED** to
**CRASH**, and the whole run earns its postmaster grade.

## The catalogue (all of it real, all of it in `game/src/catalog.js`)

- **36 routes** generated deterministically as perimeter tours of the
  **18 stops** — Brinewick, Gullspire, Ternfall Gap, Cinder Cay, Lamprey
  Rock, Saltmarsh Holm, The Anvil, Mothlight, Far Lantern, North Sister,
  South Sister, Ember Reef, Widow's Tooth, Harbour Steps, Kittiwake
  Shoal, Dunlin Flats, Puffin Stack, Sable Head. Each route carries its
  own distance, par time, fuel allotment and score multiplier
  (×1.08–×1.74), all derived from its real leg lengths.
- **6 weathers**, each changing the wind field, the view and the pay:
  Dawn Calm, NW Crosswind, Squall Line (rain), Storm Cell (hard gusts,
  driving rain, ×1.45 weather pay), Sea Fog (visibility cut to 42%),
  Dawn Thermal (real rising-air lift in the flight model).
- **3 refits** with different thrust, drag, burn, tank, top speed,
  handling and stall speed in the physics: Posthorn Standard, Swift
  Courier (fast, thirsty, small tank), Longhaul Tanker (slow, frugal,
  huge tank). Fuel loaded is the route allotment scaled by the refit's
  burn and capped by its tank.
- **6 postmaster grades** — S Postmaster General, A Dawn Ace, B Trusted
  Courier, C Fair-Weather Postie, D Battered But Home, E Lost Post —
  by share of the route's achievable score and whether the post
  survived the arrival. The autopilot proof flies all 36 routes in all
  3 refits: every letter delivered in 108/108 combinations, on-strip
  landing in 107/108.

## The flight

- **Chase view** over analytic island terrain — stacked contour isles,
  villages with lit windows, rotating lighthouse beams, sea glitter,
  clouds, gulls, rain and fog by weather, a soft shadow to judge
  height by.
- **Honest arcade physics**: throttle makes speed, pitch trades speed
  for altitude, bank turns the nose, slow-and-nose-high stalls the
  wing, fuel burns with the throttle, gusts shove you sideways,
  thermals lift you.
- **Lit instruments**: ALT and SPD tapes, a scrolling HDG compass card
  with a target bug, attitude ball, fuel and throttle bars, wind arrow
  with the weather's name, radio altitude, vertical speed, letter pips
  for however many letters the route carries, three-green gear lights,
  and a guidance pill naming the next stop.
- **A complete run**: title catalogue over a live demo flight, the
  chosen route, a proper join onto final from wherever the route ends,
  sequenced approach lights and PAPI, rollout, and the postmaster's
  verdict panel with grade seal and full score breakdown.
- **Synthesised sound**: engine hum tracking the throttle, wind noise,
  delivery chimes, stall beeper, touchdown thump, dawn fanfare. No
  audio files, no image assets, no network — vanilla JS on a 2D canvas.

## Controls

| Input | Action |
| --- | --- |
| Q / E (title) | previous / next of the 36 routes |
| F or 1/2/3 (title) | cycle / pick the refit |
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

- Each ring: **400**, plus up to **300** for threading the centre,
  times the route multiplier (weather and length included).
- Landing: up to **1000** — sink rate, speed, alignment, centreline,
  bank, gear, and not floating halfway down the strip.
- Fuel left: **6 per unit**. Beating the route's par: **2 per second**.
- The total is measured against the route's achievable score for the
  S–E postmaster grade; the panel breaks it down line by line.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

Any static file server works too — the game is `game/index.html` plus
the ES modules in `game/src/`. Add `?seed=N` for a different
archipelago scatter, or `?shot=title|rings|approach|landed` for the
deterministic screenshot staging poses.

## Structure

- `main.ts` — entry point: pre-flight checks (including the catalogue
  counts the title promises), copies `game/` + `screenshots/` to the
  output and writes `dossier.json` via the vendored make.fun library.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.
- `game/src/` — one job per module: `config`, `catalog` (36 routes,
  18 stops, 6 weathers, 3 refits, 6 grades), `random`, `isles-terrain`,
  `flight-model`, `rings-route`, `landing`, `autopilot`,
  `audio-synth`, `input`, `render-world`, `render-plane`,
  `hud-instruments`, `screens`, `shots`, `main`.
- `screenshots/` — four renders of the real game (title catalogue,
  squall-route rings, final approach, landed verdict with grade seal).
- `shots.json` — the staging scenes that produced the screenshots.

MIT licensed. Built for the make.fun best-flight-game bounty.
