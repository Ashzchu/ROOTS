/**
 * Regenerate backend/seed_atlas.json from the sibling React frontend's
 * bundled dataset (../roots/src/mock/atlas.ts). Reconstructed utility —
 * the original scripts/atlas.mjs was not in the uploaded bundle.
 *
 * Usage (from the project root /home/user/uploads):
 *   node scripts/atlas.mjs
 * Requires the frontend's esbuild (roots/node_modules/.bin/esbuild).
 * The generated seed file is what backend/seed.py loads into an empty
 * demo database; regenerating it does not touch an existing database.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const frontend = resolve(root, '..', 'roots');
const atlasTs = resolve(frontend, 'src/mock/atlas.ts');
const esbuild = resolve(frontend, 'node_modules/.bin/esbuild');
if (!existsSync(atlasTs) || !existsSync(esbuild)) {
  console.error(`Expected frontend dataset at ${atlasTs} and esbuild at ${esbuild}.`);
  process.exit(1);
}
const bundle = resolve('/tmp', 'roots-atlas-bundle.mjs');
execFileSync(esbuild, [atlasTs, '--bundle', '--format=esm', `--outfile=${bundle}`, '--log-level=error']);
const { stories, contributors } = await import(bundle);
const out = resolve(root, 'backend/seed_atlas.json');
writeFileSync(out, JSON.stringify({ stories, contributors }, null, 1));
console.log(`Wrote ${out}: ${stories.length} stories, ${contributors.length} contributors.`);
