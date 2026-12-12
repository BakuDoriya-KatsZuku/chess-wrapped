import { yearWindow } from '../../data/year';
import type { PercentileStats } from '../../stats/sections';
import type { Stats } from '../../stats/types';

/**
 * Percentile lines on cards 2 and 3, from the static benchmark (src/data/static/benchmark-2026.json,
 * built by scripts/build-benchmark.mjs from a sample of the Lichess open database, CC0).
 *
 * The benchmark holds quantiles (0..100, 101 values) of per-player rates among players active in the
 * sampled days: games per day and hours per day. A rate is compared to the same rate for the user
 * (games so far / days elapsed), so the "so far" case works the same as a full year. Win streak, busiest
 * day and the top speed's share have no fair comparison with a few sampled days (a few days of play is
 * far more concentrated in one speed than a year), so they stay null.
 */
export interface Benchmark {
  version: 1;
  /** Shown as the detail text, e.g. "Benchmark: sample of the Lichess open database, Nov 2026". */
  label: string;
  licence: string;
  sample: { month: string; days: number; games: number; players: number; note: string };
  /** Players with at least one standard rated game in the sample: games per day. */
  gamesPerDay: number[];
  /** Same population: estimated hours per day (from the clocks). */
  hoursPerDay: number[];
}

export const MIN_GAMES_GAMES = 10;
export const MIN_GAMES_HOURS = 10;

/**
 * Percentile (0-100) of a value in a table of 101 quantiles. Ties take the middle of the run, and the
 * result is capped to 1-99 so copy never claims "more than 100% of players".
 */
export function percentileOf(q: number[], v: number): number {
  if (!q.length || !Number.isFinite(v)) return 0;
  const last = q.length - 1;
  let lo = -1;
  let hi = -1;
  for (let i = 0; i <= last; i++) {
    if (q[i] >= v && lo < 0) lo = i;
    if (q[i] <= v) hi = i;
  }
  let p: number;
  if (hi < 0) p = 0;
  else if (lo < 0) p = last;
  else if (lo <= hi) p = (lo + hi) / 2;
  else p = hi + (v - q[hi]) / (q[lo] - q[hi]);
  const pct = (p / last) * 100;
  return Math.max(1, Math.min(99, Math.round(pct)));
}

export function computePercentiles(stats: Stats, bench: Benchmark, now = Date.now()): PercentileStats | null {
  const games = stats.volume.games;
  if (games < MIN_GAMES_GAMES) return null;
  const { since, until } = yearWindow(stats.year, now);
  const days = Math.max(1, (until - since) / 86_400_000);
  return {
    games: percentileOf(bench.gamesPerDay, games / days),
    hours: games >= MIN_GAMES_HOURS ? percentileOf(bench.hoursPerDay, stats.volume.hours / days) : null,
    topSpeedShare: null,
    longestWinStreak: null,
    busiestDay: null,
    source: bench.label,
  };
}

/** Loads the benchmark lazily (own chunk). Null when the file cannot be loaded. */
export async function loadBenchmark(): Promise<Benchmark | null> {
  try {
    const mod = await import('../../data/static/benchmark-2026.json');
    return (mod.default ?? mod) as unknown as Benchmark;
  } catch {
    return null;
  }
}
