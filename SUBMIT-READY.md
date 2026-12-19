# DAWNPOST — submit-ready notes

Entry for make.fun **best-flight-game-20261219-1200** ("Make the best
flight game"). Built 2026-12-19 inside the competition window
(2026-12-19T12:00Z – 2026-12-20T12:00Z).

## The game

**DAWNPOST — Letters Over the Shattered Isles.** Chase-view dawn mail
flight: thread 8 delivery rings over a broken archipelago in the little
mail plane Posthorn No. 9, manage fuel and north-west gusts, then land
eastbound on the home strip into the sunrise. Landing graded
GREASED/SMOOTH/FIRM/HARD/CRASH (plus FIELD LANDING / DITCHED) from sink
rate, speed, alignment, centreline, bank, gear and float distance.
Keyboard (arrows/WASD, Shift/Ctrl throttle, G gear, B brake, P pause,
M mute, R restart) + mouse-drag steering + wheel throttle trim.
Synthesised WebAudio (engine, wind, chimes, stall beeper, thump,
fanfare). Vanilla JS canvas, no assets, no network, seeded world.

## Files

- `main.ts` — own pre-flight (page, modules, wiring, 8 rings, screenshot
  caps), copies `game/` + `screenshots/`, writes `dossier.json` via the
  vendored library. Deterministic, no timestamps.
- `vendor/makefun-game.ts` — byte-identical to the kit copy
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129,
  verified with `cmp`).
- `game/index.html` + `game/src/` — 15 one-job modules, 2,998 source
  lines: config, random, isles-terrain, flight-model, rings-route,
  landing, autopilot, audio-synth, input, render-world, render-plane,
  hud-instruments, screens, shots, main.
- `screenshots/` — 4 real headless-Chrome renders, 1280×720 JPEG:
  1-title 155,186 B · 2-rings 124,848 B · 3-approach 116,954 B ·
  4-landed 78,431 B (all ≤ 262,144 B cap).
- README with the 3 live make.fun badges for this competition, MIT
  LICENSE with SPDX line, `.makefun/owner.json`, `shots.json`,
  `serve.ts` from the kit starter.

## Verification (all run 2026-12-19, in-window)

- `MAKEFUN_OUTPUT_DIR=out node main.ts` twice → byte-identical output
  (`diff -r` empty), dossier 753,659 bytes (≤ 1.5 MiB).
- Autopilot proof (node, real physics/controls, 5 seeds): 8/8 rings,
  ring score ~3,230, touchdown on the strip, rating SMOOTH 711–800,
  fuel ~36 left, ~261 s. Route is completable on one tank with margin.
- Headless Chrome: page loads with no console errors (~33 fps on the
  shared VM), all four `?shot=` scenes render the brief: chase view over
  readable island terrain, plane in frame, ring/runway ahead, lit
  ALT/SPD/HDG instruments.
- Kit check (space kit CLI, `--worktree`): snapshot PASS (28 files,
  660,651 B), license_osi PASS (MIT), entrypoint PASS (main.ts/node22).
  competition_open FAIL is expected — it refers to the closed space
  competition, not this one.

## Mock judge vs starter kit (Block Dodger)

| Criterion | DAWNPOST | Starter | Notes |
| --- | --- | --- | --- |
| Screenshot brief completeness | 5/5 | 1/5 | Chase view + terrain + plane + ring/runway + ALT/SPD/HDG in every frame; starter is abstract blocks |
| Mechanic depth | 5/5 | 1/5 | Physics, stall, fuel, gusts, ordered rings, gear, graded landing, score breakdown |
| Feel | 4/5 | 2/5 | Bank/pitch lag, prop, shadow, chimes, engine hum; canvas 2D limits true 3D feel |
| Originality / art | 5/5 | 1/5 | Named world + mail-run hook, dawn palette, villages, lighthouses, postmaster verdict |
| Structure | 5/5 | 3/5 | 15 single-job modules, pure sim proven headlessly, deterministic staging |
| **Total** | **24/25** | **8/25** | Target was ≥20/25 with no criterion below 4 — met |

Honest weaknesses: pseudo-3D canvas (no true 3D terrain mesh), home-isle
plateau reads flat on final, autopilot landing is SMOOTH not GREASED,
and the field will likely be thousands of entries — top-50 is a lottery
even for a strong entry.

## Submit (parent session)

Bundle + submit are the parent session's job. Repo:
Elvan08/best-flight-game-20261219-1200-entry (public, created in-window).
Verify fee is still free and `can_submit` before submitting; do not pay
any entry fee.
