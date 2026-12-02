// Lantern Deep — hand-in program (Node 22, standard library only).
//
// The game lives in game/ as plain static files and the screenshots in
// screenshots/. This program copies both into the grader's output
// directory and writes dossier.json there with the vendored make.fun
// library, exactly as the kit asks. Outside the grader, set
// MAKEFUN_OUTPUT_DIR to a local directory instead of /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It is deterministic: same repository in, same bytes out, so the
// grader's two runs agree.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps mirror the gate in the kit's reference/gate.json: at most four
// screenshots of 256 KiB, game/ at most 993 entries and 48 MiB, paths at
// most 1000 bytes, dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), {
      recursive: true,
    });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`lantern-deep: wrote ${outDir}/dossier.json`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`lantern-deep: dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
