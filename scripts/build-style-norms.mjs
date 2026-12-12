// Builds src/data/static/style-norms.json: feature means and sds of online players, from the player
// sample written by scripts/build-benchmark.mjs (Lichess open database, CC0).
//
// Usage: node scripts/build-style-norms.mjs --sample /var/tmp/players-sample.ndjson --month 2026-11 \
//          [--max-players 5000] [--out src/data/static/style-norms.json]
// Each player's style profile is built with the same code as the app (src/analysis/style/features.ts and
// the replay), then the mean and sd of every feature over the players are stored. Work is split over
// worker threads.
import { createReadStream, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { bundlePath, loadStyleBundle } from './lib/style-bundle.mjs';

const SPEEDS = ['bullet', 'blitz', 'rapid', 'classical', 'daily'];
const SD_FLOOR = { t_daily: 0.05 };

async function profileOf(style, player) {
  const inputs = [];
  for (const g of player.games) {
    const parsed = style.parsePgn(g.text);
    if (parsed.moves.length < 4) continue;
    const tc = /^(\d+)\+(\d+)$/.exec(g.tc ?? '');
    const game = {
      moves: parsed.moves,
      color: g.color,
      result: g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (g.color === 'white') ? 'win' : 'loss',
      speed: SPEEDS[g.speed],
      startMs: g.startMs,
      timeControl: tc ? { baseSec: Number(tc[1]), incSec: Number(tc[2]) } : null,
      clocksCs: parsed.clocks.some((c) => c != null) ? parsed.clocks.map((c) => (c == null ? -1 : Math.round(c * 100))) : null,
    };
    inputs.push({ game, replay: style.replayGame({ ...game, userRatingBefore: null, userFinalClockSec: null, opponent: { rating: null } }) });
  }
  return inputs.length >= 30 ? style.buildProfile(inputs) : null;
}

if (!isMainThread) {
  const style = await import(workerData.bundle);
  const profiles = [];
  for (const line of workerData.lines) {
    const p = await profileOf(style, JSON.parse(line));
    if (p) profiles.push(p.f);
  }
  parentPort.postMessage(profiles);
} else {
  const args = process.argv.slice(2);
  const opt = (name, def) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : def;
  };
  const sample = opt('sample', '/var/tmp/players-sample.ndjson');
  const month = opt('month', '2026-11');
  const maxPlayers = Number(opt('max-players', 5000));
  const out = opt('out', 'src/data/static/style-norms.json');
  const style = await loadStyleBundle();
  const lines = [];
  let tail = '';
  read: for await (const chunk of createReadStream(sample, { encoding: 'utf8' })) {
    const parts = (tail + chunk).split('\n');
    tail = parts.pop() ?? '';
    for (const part of parts) {
      if (part) lines.push(part);
      if (lines.length >= maxPlayers) break read;
    }
  }
  const n = Math.min(availableParallelism(), 8);
  const chunks = Array.from({ length: n }, (_, i) => lines.filter((_, j) => j % n === i));
  const results = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise((resolve, reject) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: { lines: chunk, bundle: 'file://' + bundlePath() } });
          w.on('message', resolve);
          w.on('error', reject);
        }),
    ),
  );
  const profiles = results.flat().map((f) => ({ version: 1, games: 0, f }));
  const norms = style.featureNorms(profiles);
  // Almost nobody plays daily games, so the sd is tiny and one daily game would read as z = 3.
  norms.sd = norms.sd.map((sd, i) => Math.max(sd, SD_FLOOR[style.FEATURES[i].key] ?? 0));
  const round = (x) => Math.round(x * 1e5) / 1e5;
  const data = {
    version: 1,
    sample: {
      month,
      players: profiles.length,
      note:
        'Style profiles of players with 30+ standard rated games in the first days of the Lichess open database month (CC0), at most 100 games each. Mean and sd of each feature, in src/analysis/style/features.ts order.',
    },
    featureKeys: style.FEATURES.map((f) => f.key),
    mean: norms.mean.map(round),
    sd: norms.sd.map(round),
  };
  writeFileSync(out, JSON.stringify(data));
  console.log(`style norms from ${profiles.length} players -> ${out}`);
  style.FEATURES.forEach((f, i) => console.log(`  ${f.key.padEnd(12)} mean ${data.mean[i]}  sd ${data.sd[i]}`));
}
