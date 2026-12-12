// Builds src/data/static/benchmark-2026.json (percentile benchmark) and a sample of players' games for
// scripts/build-style-norms.mjs, from the start of one monthly file of the Lichess open database
// (standard rated games, CC0, https://database.lichess.org/).
//
// A full month is about 30 GB compressed, so this reads a prefix (the first days of the month):
//   curl -r 0-<bytes> -o head.pgn.zst https://database.lichess.org/standard/lichess_db_standard_rated_2026-11.pgn.zst
//   zstd -dc head.pgn.zst | node scripts/build-benchmark.mjs --month 2026-11 --out src/data/static/benchmark-2026.json \
//        --sample /var/tmp/players-sample.ndjson
// (zstd reports an error at the cut-off; the games read before it are used. The last game is dropped.)
//
// Method (documented in the output "sample.note"): per player, games per day and estimated hours per
// day over the days covered, for players with at least one game (bots excluded). Hours come from the clocks: time used by both sides = 2 x base + increment x plies - final clocks.
import { closeSync, createReadStream, openSync, writeFileSync, writeSync } from 'node:fs';
import { readGames } from './lib/pgn-stream.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const month = opt('month', '2026-11');
const out = opt('out', 'src/data/static/benchmark-2026.json');
const samplePath = opt('sample', '/var/tmp/players-sample.ndjson');
const input = opt('input');
const SAMPLE_MOD = Number(opt('sample-mod', 25));
const SAMPLE_MIN_GAMES = 30;
const SAMPLE_KEEP_GAMES = 100;

const SPEED_RE = /Rated (UltraBullet|Bullet|Blitz|Rapid|Classical|Correspondence)/i;
const SPEED_INDEX = { ultrabullet: 0, bullet: 0, blitz: 1, rapid: 2, classical: 3, correspondence: 4 };

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Seconds of play from the last two clocks. Returns null without clocks. */
function durationSec(text, base, inc) {
  const last = text.lastIndexOf('[%clk ');
  if (last < 0) return null;
  const prev = text.lastIndexOf('[%clk ', last - 1);
  if (prev < 0) return null;
  const parse = (at) => {
    const m = /^\[%clk (\d+):(\d+):(\d+)/.exec(text.slice(at, at + 24));
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
  };
  const a = parse(last);
  const b = parse(prev);
  if (a == null || b == null) return null;
  let plies = 0;
  for (let i = text.indexOf('[%clk '); i >= 0; i = text.indexOf('[%clk ', i + 6)) plies++;
  return Math.max(0, 2 * base + inc * plies - a - b);
}

const players = new Map(); // name -> { n, secs, sp: [5], kept: [] | null }
let games = 0;
let firstMs = Infinity;
let lastMs = 0;
let held = null; // the previous game, so the last (possibly cut) game is dropped

function take(g) {
  const h = g.headers;
  const m = SPEED_RE.exec(h.Event ?? '');
  const speed = m ? SPEED_INDEX[m[1].toLowerCase()] : null;
  if (speed == null || !h.White || !h.Black || h.Result === '*') return;
  if (h.WhiteTitle === 'BOT' || h.BlackTitle === 'BOT') return;
  const [d, t] = [h.UTCDate, h.UTCTime];
  const ms = d && t ? Date.UTC(...d.split('.').map((x, i) => (i === 1 ? Number(x) - 1 : Number(x))), ...t.split(':').map(Number)) : null;
  if (ms != null) {
    if (ms < firstMs) firstMs = ms;
    if (ms > lastMs) lastMs = ms;
  }
  const tc = /^(\d+)\+(\d+)$/.exec(h.TimeControl ?? '');
  const secs = tc && speed !== 4 ? durationSec(g.text, Number(tc[1]), Number(tc[2])) : null;
  games++;
  for (const color of ['White', 'Black']) {
    let name = h[color];
    let p = players.get(name);
    // Copy the key: a header capture is a slice that would keep its whole input chunk alive.
    if (!p) players.set((name = Buffer.from(name).toString()), (p = { n: 0, secs: 0, secsN: 0, sp: [0, 0, 0, 0, 0], kept: hash(name) % SAMPLE_MOD === 0 ? [] : null }));
    p.n++;
    p.sp[speed]++;
    if (secs != null) {
      p.secs += secs;
      p.secsN++;
    }
    if (p.kept && p.kept.length < SAMPLE_KEEP_GAMES) {
      p.kept.push({ color: color.toLowerCase(), result: h.Result, speed, startMs: ms, tc: h.TimeControl ?? null, text: Buffer.from(g.text) });
    }
  }
}

const stream = input ? createReadStream(input, { encoding: 'utf8' }) : process.stdin;
stream.setEncoding?.('utf8');
try {
  for await (const g of readGames(stream)) {
    if (held) take(held);
    held = g;
    if (games % 500000 === 0 && games > 0) console.error(`${games} games, ${players.size} players`);
  }
} catch (err) {
  console.error('stream ended early:', err.message);
}
// `held` is dropped on purpose (it may be cut off).

const days = Math.max(1, (lastMs - firstMs) / 86_400_000);
const quantiles = (values) => {
  const v = Float64Array.from(values).sort();
  return Array.from({ length: 101 }, (_, p) => Math.round(v[Math.round((p / 100) * (v.length - 1))] * 1e4) / 1e4);
};
const gamesPerDay = [];
const hoursPerDay = [];
for (const p of players.values()) {
  gamesPerDay.push(p.n / days);
  // Hours: scale the timed games to all of the player's games.
  if (p.secsN > 0) hoursPerDay.push(((p.secs / p.secsN) * p.n) / 3600 / days);
  else hoursPerDay.push(0);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const [yy, mm] = month.split('-').map(Number);
const bench = {
  version: 1,
  label: `Benchmark: sample of the Lichess open database, ${MONTHS[mm - 1]} ${yy}`,
  licence: 'CC0 (Lichess open database, https://database.lichess.org/)',
  sample: {
    month,
    days: Math.round(days * 100) / 100,
    games,
    players: players.size,
    note:
      'First days of the monthly standard rated file (a full month is about 30 GB). Per-player rates over those days for players with at least one game (bots excluded). Hours estimated from clocks.',
  },
  gamesPerDay: quantiles(gamesPerDay),
  hoursPerDay: quantiles(hoursPerDay),
};
writeFileSync(out, JSON.stringify(bench));
console.log(`benchmark: ${games} games, ${players.size} players, ${bench.sample.days} days -> ${out}`);

// Sample of players for the style norms: 30+ games, at most 100 games each, at most --max-sample players.
const maxSample = Number(opt('max-sample', 8000));
let written = 0;
const sampleFd = openSync(samplePath, 'w');
for (const [name, p] of players) {
  if (!p.kept || p.n < SAMPLE_MIN_GAMES || written >= maxSample) continue;
  writeSync(sampleFd, JSON.stringify({ name, games: p.kept.map((k) => ({ ...k, text: k.text.toString() })) }) + '\n');
  written++;
}
closeSync(sampleFd);
console.log(`sample: ${written} players with ${SAMPLE_MIN_GAMES}+ games -> ${samplePath}`);
