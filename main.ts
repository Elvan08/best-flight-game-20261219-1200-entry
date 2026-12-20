// DAWNPOST — 36 Routes Over the Shattered Isles, a best-flight-game entry
// (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser loads offline —
// game/index.html plus its ES modules, no library, no network request.
// This program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the
// judge reads, using the vendored make.fun library.
//
// The flight itself: one little mail plane, Posthorn No. 9, in three
// refits, flying any of 36 catalogue mail routes (6–10 delivery rings
// over 18 named isle stops) in six weather classes — dawn calm to storm
// cell, sea fog to thermal lift — then a sunrise landing on the home
// strip graded GREASED to CRASH and a postmaster grade from S to E.
// Chase view over analytic island terrain, lit ALT/SPD/HDG instruments,
// keyboard and mouse, synthesised engine and chimes. Put 3 or 4 PNG or
// JPEG screenshots in screenshots/
// (the first by name is the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output is deterministic: no timestamps, no random values and no
// absolute paths are written anywhere, so two runs write the same bytes.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- DAWNPOST pre-flight: the postmaster's walk-around. Fail fast with a
// plain message naming the missing piece, before anything is copied, so a
// broken entry never reaches the dossier builder half-dressed. The checks
// are this game's own: the page, the flight model, the ring route, the
// landing judge and the screenshot set the brief asks for. ----
const REQUIRED_MODULES = [
  'config.js', 'catalog.js', 'random.js', 'isles-terrain.js', 'flight-model.js',
  'rings-route.js', 'landing.js', 'autopilot.js', 'audio-synth.js',
  'input.js', 'render-world.js', 'render-plane.js', 'hud-instruments.js',
  'screens.js', 'shots.js', 'main.js',
];

function preflight(root: string): { shots: string[]; modules: number; sourceLines: number } {
  if (!existsSync(join(root, 'vendor', 'makefun-game.ts'))) {
    throw new Error('dawnpost: vendor/makefun-game.ts is missing — the dossier has no builder');
  }
  const index = join(root, 'game', 'index.html');
  if (!existsSync(index)) {
    throw new Error('dawnpost: game/index.html is missing — the page a browser opens');
  }
  const indexHtml = readFileSync(index, 'utf8');
  if (!indexHtml.includes('./src/main.js')) {
    throw new Error('dawnpost: game/index.html does not load ./src/main.js — the plane has no pilot');
  }
  if (/(?:src|href)\s*=\s*"https?:\/\//.test(indexHtml)) {
    throw new Error('dawnpost: game/index.html references the network — the dawn post flies offline');
  }

  let sourceLines = 0;
  for (const name of REQUIRED_MODULES) {
    const path = join(root, 'game', 'src', name);
    if (!existsSync(path)) {
      throw new Error(`dawnpost: game/src/${name} is missing — the mail run is incomplete`);
    }
    sourceLines += readFileSync(path, 'utf8').split('\n').length;
  }

  // The signature systems must actually be wired, not just present: the
  // loop steps the flight model, checks the rings and judges the landing.
  const main = readFileSync(join(root, 'game', 'src', 'main.js'), 'utf8');
  for (const wiring of ['stepPlane(', 'checkRing(', 'judgeTouchdown(', 'drawHud(']) {
    if (!main.includes(wiring)) {
      throw new Error(`dawnpost: game/src/main.js never calls ${wiring} — a system is unwired`);
    }
  }
  // The catalogue must hold what the title promises: 18 stops, 6 weathers,
  // 3 refits, 6 grades, and the 36-route generator loop.
  const catalog = readFileSync(join(root, 'game', 'src', 'catalog.js'), 'utf8');
  const counts: Array<[string, number, number]> = [
    ['stops', (catalog.match(/note: '/g) ?? []).length, 18],
    ['weathers', (catalog.match(/visibility:/g) ?? []).length, 6],
    ['refits', (catalog.match(/blurb:/g) ?? []).length, 3],
    ['grades', (catalog.match(/minRatio:/g) ?? []).length, 6],
  ];
  for (const [name, found, want] of counts) {
    if (found !== want) {
      throw new Error(`dawnpost: catalogue holds ${found} ${name}, the title promises ${want}`);
    }
  }
  if (!catalog.includes('i < 36')) {
    throw new Error('dawnpost: catalogue route generator no longer builds 36 routes');
  }

  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir)) {
    throw new Error('dawnpost: screenshots/ is missing — it holds the game\'s own renders');
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`dawnpost: screenshots/ holds ${shots.length} images, need 3 or 4`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > 262144) {
      throw new Error(`dawnpost: screenshots/${shot} is ${bytes} bytes, over the 262144 a screenshot may be`);
    }
  }
  return { shots, modules: REQUIRED_MODULES.length, sourceLines };
}

const manifest = preflight(here);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the
// screenshot caps refuse an entry the judge could not hold.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // One deterministic summary line — the entry, its shape, the dossier
  // size. Nothing time-varying, so two runs print the same line.
  console.log(
    `dawnpost: 36 routes, 18 stops, 6 weathers, 3 refits, 6 grades; ` +
    `${manifest.modules} modules, ${manifest.sourceLines} source lines, ` +
    `${manifest.shots.length} screenshots (${manifest.shots.join(', ')}), ` +
    `dossier ${dossier.length} bytes`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
