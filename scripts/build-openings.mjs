// Builds src/data/openings.json from the Lichess chess-openings dataset (CC0).
// Usage: node scripts/build-openings.mjs <dir with a.tsv..e.tsv>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';

const dir = process.argv[2];
if (!dir) throw new Error('Pass the folder that holds a.tsv..e.tsv');
const families = new Set();
const lines = []; // [SAN moves without +/#, joined by space, family]
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(join(dir, `${f}.tsv`), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [, name, pgn] = row.split('\t');
    const family = name.split(':')[0].trim();
    families.add(family);
    const chess = new Chess();
    const sans = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/);
    // Validate every move, then store SAN without check marks as the key.
    for (const san of sans) chess.move(san);
    lines.push([sans.map((m) => m.replace(/[+#]/g, '')).join(' '), family]);
  }
}
lines.sort((a, b) => b[0].length - a[0].length);
writeFileSync(
  new URL('../src/data/openings.json', import.meta.url),
  JSON.stringify({ source: 'lichess-org/chess-openings (CC0)', families: [...families].sort(), lines }),
);
console.log(`families=${families.size} lines=${lines.length}`);
