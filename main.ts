// ECHOCRYPT hand-in program (Node 22, standard library only, no install).
// Copies the static offline game in game/ and the screenshots in screenshots/ to
// /output, then writes /output/dossier.json with the vendored make.fun library so
// the judge reads exactly the summary the scorer recomputes. Deterministic:
// two runs over the same entry produce byte-identical output.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The bounty's scorer caps: dossier text budget, at most 4 screenshots of 256 KiB,
// game/ within 993 entries / 48 MiB / 1000-byte paths beside /output's own cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('ECHOCRYPT: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('ECHOCRYPT: dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
