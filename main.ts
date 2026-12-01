// Aurora Drift — hand-in program (Node 22, standard library only).
//
// The game is the game/ folder beside this file: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no libraries, no
// network). This program copies game/ and screenshots/ into the output
// directory (/output in the grader's container, or MAKEFUN_OUTPUT_DIR when
// you run it locally) and writes output/dossier.json there with the vendored
// make.fun library — the summary the judge reads. Run it like this:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally first with `node serve.ts`, then http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each, at most 993
// files and 48 MiB under game/, and no path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): { files: number; bytes: number; longPaths: string[] } {
  let files = 0;
  let bytes = 0;
  const longPaths: string[] = [];
  const walk = (at: string, shown: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const child = join(at, entry.name);
      const label = `${shown}/${entry.name}`;
      if (Buffer.byteLength(label) > GAME_PATH_MAX_BYTES) longPaths.push(label);
      if (entry.isDirectory()) walk(child, label);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(child).size;
      }
    }
  };
  walk(dir, 'game');
  return { files, bytes, longPaths };
}

function looksLikeImage(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return png || jpeg;
}

// When buildDossier refuses, say why in plain lines instead of stopping at
// the first reason: every over-cap path, every bad screenshot, and the
// missing pieces, each on its own line.
function whyRefused(): string[] {
  const reasons: string[] = [];
  const gameDir = join(targetDir, 'game');
  const shotsDir = join(targetDir, 'screenshots');
  if (!existsSync(gameDir)) reasons.push('dossier: game/ is missing (it holds the static game, index.html at its root)');
  else {
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) reasons.push('dossier: game/index.html is missing (the page a browser opens)');
    else if (statSync(index).size > INDEX_HTML_MAX_BYTES) reasons.push(`dossier cap: game/index.html is ${statSync(index).size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
    const tree = countTree(gameDir);
    if (tree.files > caps.game_max_files) reasons.push(`dossier cap: game/ has ${tree.files} files (max ${caps.game_max_files})`);
    if (tree.bytes > caps.game_max_bytes) reasons.push(`dossier cap: game/ files come to ${tree.bytes} bytes (max ${caps.game_max_bytes})`);
    for (const p of tree.longPaths.slice(0, 5)) reasons.push(`dossier cap: ${p} is over ${GAME_PATH_MAX_BYTES} bytes long`);
  }
  if (!existsSync(shotsDir)) reasons.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) reasons.push('dossier: screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) reasons.push(`dossier cap: screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (statSync(path).size > DOSSIER_MAX_BYTES) reasons.push(`dossier cap: screenshots/${name} is ${statSync(path).size} bytes (max ${DOSSIER_MAX_BYTES})`);
      else if (!looksLikeImage(path)) reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return reasons;
}

function handIn(): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(sourceDir, 'game'), join(targetDir, 'game'), { recursive: true });
  mkdirSync(join(targetDir, 'screenshots'), { recursive: true });
  if (existsSync(join(sourceDir, 'screenshots'))) {
    cpSync(join(sourceDir, 'screenshots'), join(targetDir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(targetDir, 'dossier.json'), buildDossier(targetDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const reasons = whyRefused();
    if (reasons.length === 0) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
    } else {
      console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
      for (const line of reasons) console.error(`  ${line}`);
      console.error(`(buildDossier stopped at the first it met: ${err.message})`);
    }
    process.exitCode = 1;
  }
}

handIn();
