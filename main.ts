// STARFORGE SALVAGE — the entrypoint the grader runs (Node 22, standard
// library only). It hands the game in: copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json with
// the kit's vendored library. It never deletes the output directory — it
// only fills it — so a run as another uid still works on a mounted /output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files, or
// a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
// Fail fast with a readable message when the game itself is missing, instead
// of letting the dossier builder report a bare tree.
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — the playable page must sit at game/\'s root');
  process.exit(1);
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(
    `main.ts: handed in game/ + ${shots.length} screenshot${shots.length === 1 ? '' : 's'} (${shots.join(', ')}) + dossier.json (${dossier.length} bytes, sha256 ${createHash('sha256').update(dossier).digest('hex').slice(0, 16)}…)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`(caps in force: text ${caps.text_max_bytes} B, screenshots ${caps.screenshots?.max} x ${caps.screenshots?.max_bytes} B, game ${caps.game_max_files} files / ${caps.game_max_bytes} B, paths ${caps.game_path_max_bytes} B; dossier caps: ${DOSSIER_MAX_IMAGES} images / ${DOSSIER_MAX_BYTES} B, index.html ${INDEX_HTML_MAX_BYTES} B, path ${GAME_PATH_MAX_BYTES} B)`);
  process.exitCode = 1;
}
