// Ashfall GP — the hand-in program (Node 22, standard library only).
//
// It takes this repository's game/ (the playable static files) and
// screenshots/ (the four real renders) and hands them in: it copies both
// into /output and writes /output/dossier.json with the vendored make.fun
// library, exactly the summary the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice in the grader and both runs must write the same
// bytes, so it writes nothing with a timestamp or a random value, and it
// leaves every file it writes readable (0644) and every directory (0755).

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit's gate states them: the dossier text is
// capped, at most four screenshots of at most 256 KiB each, game/ at most
// 993 entries and 48 MiB, no path over 1000 bytes.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

function checkInputs() {
  const problems = [];
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  } else {
    const indexBytes = statSync(join(gameDir, 'index.html')).size;
    if (indexBytes > 1048576) {
      problems.push(`game/index.html is ${indexBytes} bytes (max 1048576)`);
    }
  }
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds the four renders)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, not starting with . or -`);
      }
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/\.(png|jpg|jpeg)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
    }
  }
  return problems;
}

function makeReadable(root) {
  // The grader reads the outputs as another user, so every file and
  // directory left behind must be readable by everyone.
  // Never chmod the output directory itself: in the grader it is a
  // root-owned mount point and chmodding it fails EPERM as uid 65534.
  const walk = (dir, isRoot) => {
    if (!isRoot) chmodSync(dir, 0o755);
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path, false);
      else if (entry.isFile()) chmodSync(path, 0o644);
    }
  };
  walk(root, true);
}

const problems = checkInputs();
if (problems.length > 0) {
  fail(`refusing to hand in:\n  - ${problems.join('\n  - ')}`);
} else {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, dossierCaps));
    makeReadable(outDir);
    console.log(`main.ts: wrote ${outDir} (game/, screenshots/, dossier.json)`);
  } catch (err) {
    if (err instanceof DossierError) {
      fail(`no dossier.json written: ${err.message}`);
    } else {
      throw err;
    }
  }
}
