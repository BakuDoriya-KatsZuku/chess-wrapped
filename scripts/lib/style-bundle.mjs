// Bundles src/analysis/style/offline.ts (feature code, replay, PGN parser, chess.js) into one ES
// module so the offline build scripts run the same code as the app. Returns the module.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** @param {string} [outDir] folder for the bundle (default /var/tmp/chess-wrapped-build) */
export async function loadStyleBundle(outDir = '/var/tmp/chess-wrapped-build') {
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, 'style-offline.mjs');
  const bundle = await rolldown({ input: join(root, 'src/analysis/style/offline.ts'), platform: 'node', logLevel: 'silent' });
  await bundle.write({ file, format: 'esm' });
  await bundle.close();
  return import(pathToFileURL(file).href + `?t=${Date.now()}`);
}

export const bundlePath = (outDir = '/var/tmp/chess-wrapped-build') => join(outDir, 'style-offline.mjs');
