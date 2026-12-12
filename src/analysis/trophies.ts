import type { Game } from '../data/types';
import type { Badge, TrophiesStats } from '../stats/sections';
import type { Stats } from '../stats/types';
import { BADGES, badgeBit, LEGENDARY_DANCE_BIT } from './badges';
import { gameRef, pct, usable, type ReplayMap } from './util';

const DAY_MS = 86_400_000;

/** Longest run of consecutive local days with at least one game. */
export function longestDayRun(games: Game[]): number {
  const days = new Set<number>();
  for (const g of games) {
    const d = new Date(g.endMs);
    days.add(Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS));
  }
  const sorted = [...days].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

/**
 * Card 11 Trophy cabinet: all 30 badges, the fastest mate (fewest moves, ties to the earliest) and the
 * longest game (most plies). Null below 10 games or with no badge. `stats` supplies streak, clock and
 * result totals for the badges that are not decided per game.
 */
export function computeTrophies(games: Game[], replays: ReplayMap, stats: Stats): TrophiesStats | null {
  if (games.length < 10) return null;
  const sorted = [...games].sort((a, b) => a.endMs - b.endMs);
  const count = new Map<number, number>();
  const first = new Map<number, Game>();
  let legendary = false;
  let forks = 0;
  let bulletWins = 0;
  let dailyWins = 0;
  let draws = 0;
  let firstDailyWin: Game | undefined;
  for (const g of sorted) {
    if (g.result === 'draw') draws++;
    if (g.result === 'win' && g.speed === 'bullet') bulletWins++;
    if (g.result === 'win' && g.speed === 'daily') {
      dailyWins++;
      firstDailyWin ??= g;
    }
    const r = replays.get(g.id);
    if (!usable(r)) continue;
    forks += r.knightForks;
    if (r.badges === 0) continue;
    if (r.badges & LEGENDARY_DANCE_BIT) legendary = true;
    for (const b of BADGES) {
      if (r.badges & badgeBit(b.id)) {
        count.set(b.id, (count.get(b.id) ?? 0) + 1);
        if (!first.has(b.id)) first.set(b.id, g);
      }
    }
  }
  const streak = stats.streaks.longestWin?.length ?? 0;
  const dayRun = longestDayRun(sorted);
  const drawPct = pct(draws, games.length);
  const totals = new Map<number, number>([
    [11, forks >= 50 ? forks : 0],
    [24, streak >= 10 ? streak : 0],
    [25, stats.clock.tag === 'Night Owl' ? Math.max(1, stats.clock.afterMidnight) : 0],
    [26, bulletWins >= 100 ? bulletWins : 0],
    [27, games.length >= 2000 ? games.length : 0],
    [28, dayRun >= 30 ? dayRun : 0],
    [29, games.length >= 100 && drawPct >= 15 ? draws : 0],
    [30, dailyWins],
  ]);
  const firstByTotal = new Map<number, Game | undefined>([[30, firstDailyWin]]);

  const badges: Badge[] = BADGES.map((def) => {
    const n = totals.has(def.id) ? totals.get(def.id)! : count.get(def.id) ?? 0;
    const g = first.get(def.id) ?? firstByTotal.get(def.id);
    const badge: Badge = { id: def.id, key: def.key, name: def.name, rule: def.rule, unlocked: n > 0, count: n };
    if (def.id === 20 && n > 0 && legendary) badge.legendary = true;
    if (n > 0 && g) badge.game = gameRef(g);
    return badge;
  });
  const unlocked = badges.filter((b) => b.unlocked).length;
  if (unlocked === 0) return null;

  let fastest: Game | null = null;
  let longest: Game | null = null;
  for (const g of sorted) {
    const plies = g.moves.length;
    if (plies === 0) continue;
    if (g.result === 'win' && g.endReason === 'checkmate' && (!fastest || plies < fastest.moves.length)) fastest = g;
    if (!longest || plies > longest.moves.length) longest = g;
  }
  return {
    unlocked,
    total: BADGES.length,
    badges,
    fastestMate: fastest ? { ...gameRef(fastest), moves: Math.ceil(fastest.moves.length / 2) } : null,
    longestGame: longest ? { ...gameRef(longest), moves: Math.ceil(longest.moves.length / 2) } : null,
  };
}
