// Builds src/data/static/champions.json: one style profile per champion, no games.
//
// Sources (free only, spec v2 section 5):
//   1. Lichess broadcast database, monthly files from 2020: https://database.lichess.org/ (CC BY-SA 4.0).
//   2. Games played before 1931 (public domain), from the Unlicense PGN collections
//      https://github.com/thechessdog/pawn (pre-1900) and https://github.com/thechessdog/knight (1900-1947;
//      only games dated 1930 or earlier are read).
//
// Usage: node scripts/build-champions.mjs --broadcast <dir of lichess_db_broadcast_*.pgn.zst>
//          --pd <pgn file or dir> [--pd ...] [--out src/data/static/champions.json] [--min-games 100]
// The champion roster is scripts/lib/champion-roster.mjs. A champion enters the pool with 100+ standard games.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStyleBundle } from './lib/style-bundle.mjs';
import { readGamesFromFile } from './lib/pgn-stream.mjs';
import { matchChampion, ROSTER } from './lib/champion-roster.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, all = false) => {
  const vals = [];
  for (let i = 0; i < args.length; i++) if (args[i] === `--${name}`) vals.push(args[i + 1]);
  return all ? vals : vals[0];
};
const broadcastDir = opt('broadcast');
const pdPaths = opt('pd', true);
const out = opt('out') ?? join(root, 'src/data/static/champions.json');
const minGames = Number(opt('min-games') ?? 100);
const LAST_PD_YEAR = 1930;
if (!broadcastDir && pdPaths.length === 0) throw new Error('Pass --broadcast <dir> and/or --pd <file or dir>');

const style = await loadStyleBundle();
const { buildProfile, featureNorms, replayGame, FEATURES, FEATURE_COUNT } = style;

const files = (p) => (statSync(p).isDirectory() ? readdirSync(p).sort().map((f) => join(p, f)) : [p]);
const NON_TEMPO = FEATURES.map((f, i) => (f.group === 'tempo' ? -1 : i)).filter((i) => i >= 0);

/** @type {Map<string, {champ: object, inputs: object[], sources: Set<string>}>} */
const pool = new Map();
const seen = new Set();
let read = 0;

function add(champ, source, game) {
  let e = pool.get(champ.id);
  if (!e) pool.set(champ.id, (e = { champ, inputs: [], sources: new Set() }));
  e.sources.add(source);
  e.inputs.push({ game, replay: replayGame({ ...game, userRatingBefore: null, userFinalClockSec: null, opponent: { rating: null } }) });
}

function handle(g, source) {
  const h = g.headers;
  if ((h.Variant ?? 'Standard') !== 'Standard') return;
  if (h.SetUp === '1' || h.FEN) return;
  const result = h.Result;
  if (result !== '1-0' && result !== '0-1' && result !== '1/2-1/2') return;
  const sides = [
    ['white', matchChampion(h.White, h.WhiteFideId)],
    ['black', matchChampion(h.Black, h.BlackFideId)],
  ];
  if (!sides[0][1] && !sides[1][1]) return;
  const parsed = style.parsePgn(`${Object.entries(h).map(([k, v]) => `[${k} "${v}"]`).join('\n')}\n\n${g.text}`);
  if (parsed.moves.length < 20) return;
  const key = `${h.White}|${h.Black}|${h.Date ?? ''}|${parsed.moves.slice(0, 40).join(' ')}`;
  if (seen.has(key)) return;
  seen.add(key);
  read++;
  for (const [color, champ] of sides) {
    if (!champ) continue;
    const mine = result === '1/2-1/2' ? 'draw' : (result === '1-0') === (color === 'white') ? 'win' : 'loss';
    add(champ, source, { moves: parsed.moves, color, result: mine });
  }
}

if (broadcastDir) {
  for (const f of files(broadcastDir).filter((f) => f.endsWith('.pgn.zst') || f.endsWith('.pgn'))) {
    for await (const g of readGamesFromFile(f)) handle(g, 'broadcast');
    console.error(`broadcast ${f.split('/').pop()}: ${read} games so far`);
  }
}
for (const p of pdPaths) {
  for (const f of files(p).filter((f) => f.endsWith('.pgn'))) {
    for await (const g of readGamesFromFile(f)) {
      const year = Number((g.headers.Date ?? '').slice(0, 4));
      if (!Number.isFinite(year) || year > LAST_PD_YEAR || year < 1800) continue;
      handle(g, 'pre1931');
    }
  }
}

const rows = [...pool.values()].map((e) => ({ ...e, games: e.inputs.length }));
rows.sort((a, b) => b.games - a.games);
console.log('Games per champion (standard, 20+ plies, deduplicated):');
for (const r of rows) console.log(`  ${r.champ.id.padEnd(16)} ${String(r.games).padStart(5)} ${r.games >= minGames ? 'IN POOL' : 'below ' + minGames} [${[...r.sources].join('+')}]`);
for (const c of ROSTER) if (!pool.has(c.id)) console.log(`  ${c.id.padEnd(16)}     0 below ${minGames}`);

const members = rows.filter((r) => r.games >= minGames);
const profiles = members.map((r) => ({ id: r.champ.id, profile: buildProfile(r.inputs) }));
const norms = featureNorms(profiles.map((p) => p.profile));
const round = (x) => Math.round(x * 1e5) / 1e5;
const pick = (arr) => NON_TEMPO.map((i) => round(arr[i]));

const data = {
  version: 1,
  built: new Date().toISOString().slice(0, 10),
  credit:
    'Champion styles: games from Lichess broadcasts (https://database.lichess.org/, CC BY-SA 4.0) and games played before 1931 (public domain, Unlicense collections thechessdog/pawn and thechessdog/knight). No games are shipped, only about 28 numbers per champion.',
  licence: 'CC BY-SA 4.0',
  sources: [
    { name: 'Lichess broadcast database', url: 'https://database.lichess.org/#broadcasts', licence: 'CC BY-SA 4.0' },
    { name: 'Games before 1931, thechessdog/pawn and thechessdog/knight', url: 'https://github.com/thechessdog/knight', licence: 'Unlicense (public domain)' },
  ],
  minGames,
  /** Feature keys of `f` and the norms, in order (tempo features are not used for champions). */
  featureKeys: NON_TEMPO.map((i) => FEATURES[i].key),
  norms: { mean: pick(norms.mean), sd: pick(norms.sd) },
  champions: members.map((r, idx) => ({
    id: r.champ.id,
    name: r.champ.name,
    list: r.champ.list,
    reign: r.champ.reign,
    games: r.games,
    sources: [...r.sources].sort(),
    f: pick(profiles[idx].profile.f),
  })),
};
if (data.champions.some((c) => c.f.some((x) => !Number.isFinite(x)))) {
  console.warn('WARNING: a champion has a non-finite feature');
}
data.champions.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(out, JSON.stringify(data));
console.log(`wrote ${out}: ${data.champions.length} champions, ${FEATURE_COUNT} features, tempo dropped`);
