// Builds public/puzzles/pack.json from the Lichess puzzle database (CC0).
// Usage: node scripts/build-puzzles.mjs <lichess_db_puzzle.csv.zst | lichess_db_puzzle.csv> [out.json]
// Download: https://database.lichess.org/lichess_db_puzzle.csv.zst  (needs `zstd` on the PATH for .zst files)
//
// Pack: 25 rating bands (400-499 ... 2800-2899), 75 puzzles per band (about 1,875 in total).
// Filters (tier 1): Popularity >= 90, NbPlays >= 2000, RatingDeviation <= 80.
// Tier 1 has no puzzles below 600 or above 2600, so a band that cannot be filled uses tier 2:
// Popularity >= 75, NbPlays >= 1000, RatingDeviation <= 100. Short solutions (<= 3 player moves)
// are preferred, and each band mixes mates, forks, pins, skewers, sacrifices, endgames and fun themes.
// The result is deterministic: same input file, same pack.
import { spawn } from 'node:child_process';
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const input = process.argv[2];
if (!input) throw new Error('Pass lichess_db_puzzle.csv.zst (or .csv)');
const out = process.argv[3] ?? new URL('../public/puzzles/pack.json', import.meta.url).pathname;

const BAND_FIRST = 400;
const BAND_LAST = 2800;
const PER_BAND = 75;
const TIERS = [
  { pop: 90, plays: 2000, rd: 80 },
  { pop: 75, plays: 1000, rd: 100 },
];
// A line is the opponent's move, then player and opponent alternate, ending on the player's move.
const MAX_PLIES_PREFERRED = 6; // up to 3 player moves
const MAX_PLIES = 8; // up to 4 player moves

/** Themes worth showing after a solve, in priority order (at most 3 are kept per puzzle). */
const SHOWN = [
  'enPassant', 'underPromotion', 'smotheredMate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5',
  'backRankMate', 'fork', 'pin', 'skewer', 'rookSacrifice', 'sacrifice', 'discoveredAttack', 'hangingPiece',
  'trappedPiece', 'deflection', 'attraction', 'doubleCheck', 'quietMove', 'endgame',
];
/** Categories with a per-band quota; fun themes first because they are rare. */
const QUOTAS = [
  ['enPassant', 3], ['underPromotion', 2], ['smotheredMate', 2],
  ['mateIn1', 3], ['mateIn2', 6], ['mateIn3', 3], ['mate', 2], ['backRankMate', 3],
  ['fork', 8], ['pin', 6], ['skewer', 4], ['sacrifice', 8], ['endgame', 8],
  ['discoveredAttack', 3], ['hangingPiece', 3],
];
const FUN = new Set(['enPassant', 'underPromotion', 'smotheredMate']);

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

// ---- read ----
const lines = input.endsWith('.zst')
  ? spawn('zstd', ['-dc', input], { stdio: ['ignore', 'pipe', 'inherit'] }).stdout
  : createReadStream(input);
const rl = createInterface({ input: lines });
/** band -> rows */
const bands = new Map();
let read = 0;
let header = true;
for await (const line of rl) {
  if (header) { header = false; continue; }
  read++;
  const [id, fen, moves, ratingS, rdS, popS, playsS, themesS] = line.split(',');
  const rating = Number(ratingS);
  if (rating < BAND_FIRST || rating >= BAND_LAST + 100) continue;
  const pop = Number(popS), plays = Number(playsS), rd = Number(rdS);
  const tier = TIERS.findIndex((t) => pop >= t.pop && plays >= t.plays && rd <= t.rd);
  if (tier < 0) continue;
  const plies = moves.split(' ').length;
  if (plies > MAX_PLIES || plies < 2) continue;
  const themes = themesS.split(' ');
  const band = Math.floor(rating / 100) * 100;
  // The pack needs ~75 per band: keep every rare fun-theme puzzle and a 1/12 hash sample of the rest
  // (the sparse bands at both ends keep everything).
  const sparse = band <= 700 || band >= 2600;
  if (!sparse && !themes.some((t) => FUN.has(t)) && hash(id) % 12 !== 0) continue;
  if (!bands.has(band)) bands.set(band, []);
  bands.get(band).push({ id, fen, moves, rating, themes, tier, plies, rank: tier * 2 + (plies > MAX_PLIES_PREFERRED ? 1 : 0) });
}

// ---- select ----
const chosen = [];
for (let band = BAND_FIRST; band <= BAND_LAST; band += 100) {
  const pool = (bands.get(band) ?? []).sort((a, b) => a.rank - b.rank || hash(a.id + band) - hash(b.id + band));
  const picked = new Set();
  const take = (pred, n) => {
    let got = 0;
    for (const p of pool) {
      if (got >= n) break;
      if (picked.has(p) || !pred(p)) continue;
      picked.add(p);
      got++;
    }
  };
  for (const [theme, n] of QUOTAS) {
    // 'mate' here means a longer mate (mate in 4+), the short ones have their own quota.
    take((p) => (theme === 'mate' ? p.themes.includes('mate') && !p.themes.some((t) => /^mateIn[123]$/.test(t)) : p.themes.includes(theme)), n);
  }
  take(() => true, PER_BAND - picked.size);
  if (picked.size < PER_BAND) console.warn(`band ${band}: only ${picked.size} puzzles`);
  chosen.push(...picked);
}

// ---- validate, flag rook sacrifices, shape ----
const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const rows = [];
for (const p of chosen) {
  const uci = p.moves.split(' ');
  const chess = new Chess(p.fen);
  const play = (m) => chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  play(uci[0]);
  const user = chess.turn();
  const first = chess.moves({ verbose: true }).find((m) => m.from === uci[1].slice(0, 2) && m.to === uci[1].slice(2, 4));
  const themes = [...p.themes];
  if (first && first.piece === 'r' && p.themes.includes('sacrifice')) {
    const taken = first.captured ? PIECE_VALUE[first.captured] : 0;
    const after = new Chess(chess.fen());
    after.move(first.san);
    if (taken < 5 && after.isAttacked(first.to, user === 'w' ? 'b' : 'w')) themes.push('rookSacrifice');
  }
  for (const m of uci.slice(1)) play(m); // throws when the line is not legal
  const shown = SHOWN.filter((t) => themes.includes(t)).slice(0, 3);
  rows.push([p.id, p.fen, p.moves, p.rating, shown.join(' ')]);
}
rows.sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1));

const pack = {
  v: 1,
  source: 'Lichess open database, CC0',
  url: 'https://database.lichess.org/#puzzles',
  /** [id, FEN before the opponent's move, UCI moves (opponent first), rating, themes] */
  puzzles: rows,
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(pack));
const perBand = {};
for (const r of rows) perBand[Math.floor(r[3] / 100) * 100] = (perBand[Math.floor(r[3] / 100) * 100] ?? 0) + 1;
console.log(`read ${read} rows, wrote ${rows.length} puzzles to ${out}`);
console.log(JSON.stringify(perBand));
