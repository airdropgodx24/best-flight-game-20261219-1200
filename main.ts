// EMBERLINE — threading a fire-spotter plane through smoke columns over
// a burning pine valley. Entry program (Node 22, standard library
// only, no network): copies game/ and screenshots/ beside this file to
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the kit's vendored buildDossier, unchanged.
//
// Play it: open game/index.html in a desktop browser (offline), or
// serve this folder with any static server. Arrows/WASD fly, R/F
// throttle, SPACE drops water, C swaps chase/cockpit, drag to steer.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('EMBERLINE: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  console.error('EMBERLINE: dossier refused: ' + (err as Error).message);
  process.exitCode = 1;
}
