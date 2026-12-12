import { SPEEDS, type AccountData, type Game, type Platform, type Speed } from '../data/types';
import type { DatedValue, OpeningStat, OpponentRecord, RatingLine, Stats, Streak } from './types';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Sections filled later by the replay, engine, style and puzzle stages (see src/app/pipeline.ts). */
export const EMPTY_SECTIONS = {
  pieces: null, variants: null, trophies: null, shame: null, bestGame: null, learn: null, twin: null,
  kryptonite: null, champion: null, personality: null, puzzles: null, future: null, percentiles: null,
} satisfies Partial<Stats>;
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const localDayKey = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Rounds shares to one decimal so the largest bucket absorbs the rounding and the sum is exactly 100.0. */
export function sharesTo100(counts: number[], decimals = 1): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return counts.map(() => 0);
  const f = 10 ** decimals;
  const out = counts.map((c) => Math.round((c / total) * 100 * f) / f);
  const diff = Math.round((100 - out.reduce((a, b) => a + b, 0)) * f) / f;
  if (diff !== 0) {
    const i = counts.indexOf(Math.max(...counts));
    out[i] = Math.round((out[i] + diff) * f) / f;
  }
  return out;
}

/** Speed with the most rated games; ties go to the faster speed (SPEEDS order). */
export function mainSpeedOf(games: Game[]): Speed | null {
  const counts = new Map<Speed, number>();
  for (const g of games) if (g.rated) counts.set(g.speed, (counts.get(g.speed) ?? 0) + 1);
  let best: Speed | null = null;
  for (const s of SPEEDS) {
    const c = counts.get(s) ?? 0;
    if (c > 0 && (best == null || c > (counts.get(best) ?? 0))) best = s;
  }
  return best;
}

function topBy<T>(items: Map<string, T>, score: (t: T) => number): [string, T] | null {
  let best: [string, T] | null = null;
  for (const e of items) if (best == null || score(e[1]) > score(best[1])) best = e;
  return best;
}

function openingStat(games: Game[], filter: (family: string) => boolean, min = 1): OpeningStat | null {
  const by = new Map<string, { games: number; wins: number }>();
  for (const g of games) {
    if (!g.openingFamily || !filter(g.openingFamily)) continue;
    const e = by.get(g.openingFamily) ?? { games: 0, wins: 0 };
    e.games++;
    if (g.result === 'win') e.wins++;
    by.set(g.openingFamily, e);
  }
  const top = topBy(by, (e) => e.games);
  if (!top || top[1].games < min) return null;
  return { family: top[0], games: top[1].games, winPct: round1(pct(top[1].wins, top[1].games)) };
}

/** Family names that describe Black's choice (a defence, a declined/accepted gambit, a countergambit). */
const isDefence = (family: string) => /\bDefen[cs]e\b|Declined|Accepted|Countergambit|Counter-Gambit/i.test(family);
/** Hour-of-day time for a game. Daily games use the end time (their start can be days earlier). */
const clockMs = (g: Game) => (g.speed === 'daily' ? g.endMs : g.startMs);

function longestStreak(games: Game[], want: 'win' | 'loss'): Streak | null {
  let best: Streak | null = null;
  let length = 0;
  let startMs = 0;
  for (const g of games) {
    if (g.result !== want) {
      length = 0;
      continue;
    }
    if (length === 0) startMs = g.startMs;
    length++;
    if (!best || length > best.length) best = { length, startMs, endMs: g.endMs };
  }
  return best;
}

function ratingLine(platform: Platform, games: Game[]): RatingLine | null {
  const speed = mainSpeedOf(games);
  if (!speed) return null;
  const rated = games.filter((g) => g.rated && g.speed === speed && g.userRatingAfter != null);
  if (rated.length < 10) return null;
  const first = rated[0];
  const last = rated[rated.length - 1];
  const start = first.userRatingBefore ?? first.userRatingAfter!;
  const end = last.userRatingAfter!;
  let low: DatedValue = { rating: Infinity, ms: 0 };
  let peak: DatedValue = { rating: -Infinity, ms: 0 };
  const perDay = new Map<string, DatedValue>();
  for (const g of rated) {
    const r = g.userRatingAfter!;
    if (r < low.rating) low = { rating: r, ms: g.endMs };
    if (r > peak.rating) peak = { rating: r, ms: g.endMs };
    perDay.set(localDayKey(g.endMs), { rating: r, ms: g.endMs });
  }
  // Second speed: the next speed by rated games, with 10+ rated games.
  let secondary: RatingLine['secondary'] = null;
  const bySpeed = new Map<Speed, Game[]>();
  for (const g of games) {
    if (!g.rated || g.speed === speed || g.userRatingAfter == null) continue;
    bySpeed.set(g.speed, [...(bySpeed.get(g.speed) ?? []), g]);
  }
  const next = [...bySpeed.entries()].sort((a, b) => b[1].length - a[1].length || SPEEDS.indexOf(a[0]) - SPEEDS.indexOf(b[0]))[0];
  if (next && next[1].length >= 10) {
    const gs = next[1];
    const s0 = gs[0].userRatingBefore ?? gs[0].userRatingAfter!;
    secondary = {
      speed: next[0],
      net: gs[gs.length - 1].userRatingAfter! - s0,
      games: gs.length,
      peak: Math.max(...gs.map((g) => g.userRatingAfter!)),
    };
  }
  return { platform, speed, start, end, low, peak, net: end - start, points: [...perDay.values()], games: rated.length, secondary };
}

/** Turns fetched accounts into the numbers the M1 cards show. Games must be standard chess, already filtered to the year. */
export function computeStats(accounts: AccountData[], year: number, now = Date.now()): Stats {
  const withGames = accounts.map((a) => ({ ...a, games: [...a.games].sort((x, y) => x.endMs - y.endMs) }));
  const all = withGames.flatMap((a) => a.games).sort((x, y) => x.endMs - y.endMs);
  const total = all.length;

  // Primary account: more standard games; ties go to Chess.com.
  const primary = [...withGames].sort(
    (a, b) => b.games.length - a.games.length || (a.profile.platform === 'chesscom' ? -1 : 1),
  )[0];
  const mainPlatform: Platform = primary?.profile.platform ?? 'chesscom';
  const mainSpeed = mainSpeedOf(all);
  const primaryMain = primary
    ? primary.games.filter((g) => g.rated && g.speed === mainSpeedOf(primary.games))
    : [];

  // Intro
  const joinYears = accounts.map((a) => a.profile.joinedMs).filter((m): m is number => m != null).map((m) => new Date(m).getFullYear());

  // Volume
  const hours = Math.round(all.reduce((s, g) => s + (g.speed !== 'daily' && g.durationSec ? g.durationSec : 0), 0) / 3600);
  const byMonth = Array(12).fill(0) as number[];
  const byDay = new Map<string, { ms: number; games: number }>();
  for (const g of all) {
    byMonth[new Date(g.endMs).getMonth()]++;
    const k = localDayKey(g.endMs);
    const e = byDay.get(k) ?? { ms: g.endMs, games: 0 };
    e.games++;
    byDay.set(k, e);
  }
  const busiest = topBy(byDay, (e) => e.games);

  // Speeds
  const counts = Object.fromEntries(SPEEDS.map((s) => [s, 0])) as Record<Speed, number>;
  for (const g of all) counts[g.speed]++;
  const topSpeed = SPEEDS.reduce((best, s) => (counts[s] > counts[best] ? s : best), SPEEDS[0]);

  // Clock
  const byHour = Array(24).fill(0) as number[];
  const byWeekday = Array(7).fill(0) as number[];
  for (const g of all) {
    const d = new Date(clockMs(g));
    byHour[d.getHours()]++;
    byWeekday[d.getDay()]++;
  }
  let peakWindowStart = 0;
  let peakWindowGames = -1;
  for (let h = 0; h < 24; h++) {
    const w = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24];
    if (w > peakWindowGames) { peakWindowGames = w; peakWindowStart = h; }
  }
  const peakWeekday = byWeekday.indexOf(Math.max(...byWeekday));
  const tag: Stats['clock']['tag'] =
    peakWindowStart >= 22 || peakWindowStart < 5 ? 'Night Owl'
      : peakWindowStart < 10 ? 'Early Bird'
        : peakWindowStart < 17 ? 'Daylight Player' : 'Prime-Time Player';
  const blocks = [0, 4, 8, 12, 16, 20].map((start) => {
    const inBlock = primaryMain.filter((g) => {
      const h = new Date(clockMs(g)).getHours();
      return h >= start && h < start + 4;
    });
    const deltas = inBlock
      .filter((g) => g.userRatingBefore != null && g.userRatingAfter != null)
      .map((g) => g.userRatingAfter! - g.userRatingBefore!);
    const m = deltas.length >= 30 ? mean(deltas) : null;
    return { start, games: inBlock.length, perGame: m == null ? null : round1(m) };
  });

  // Results
  const wins = all.filter((g) => g.result === 'win');
  const losses = all.filter((g) => g.result === 'loss');
  const draws = total - wins.length - losses.length;
  const [winPct, lossPct, drawPct] = sharesTo100([wins.length, losses.length, draws]);
  const asWhite = all.filter((g) => g.color === 'white');
  const asBlack = all.filter((g) => g.color === 'black');
  const winsByCounts = [
    wins.filter((g) => g.endReason === 'checkmate').length,
    wins.filter((g) => g.endReason === 'resign').length,
    wins.filter((g) => g.endReason === 'timeout' || g.endReason === 'abandon').length,
    wins.filter((g) => g.endReason === 'other' || g.endReason === 'draw').length,
  ];
  const [wbMate, wbResign, wbTime, wbOther] = sharesTo100(winsByCounts, 0);

  // Streaks (computer games excluded)
  const human = all.filter((g) => !g.opponent.isComputer);
  const live = human.filter((g) => g.speed !== 'daily');
  let afterLossN = 0, afterLossW = 0, afterWinN = 0, afterWinW = 0, quickRequeues = 0;
  for (let i = 1; i < live.length; i++) {
    const prev = live[i - 1];
    const next = live[i];
    const gap = next.startMs - prev.endMs;
    if (gap < 0 || gap > 30 * 60_000) continue; // session link: next game within 30 min
    if (prev.result === 'loss') {
      afterLossN++;
      if (next.result === 'win') afterLossW++;
      if (gap <= 30_000) quickRequeues++;
    } else if (prev.result === 'win') {
      afterWinN++;
      if (next.result === 'win') afterWinW++;
    }
  }

  // Rating
  const lines = withGames
    .map((a) => ratingLine(a.profile.platform, a.games))
    .filter((l): l is RatingLine => l != null)
    .sort((a, b) => (a.platform === mainPlatform ? -1 : b.platform === mainPlatform ? 1 : 0));
  const months = Array.from({ length: 12 }, (_, m) => {
    const gs = all.filter((g) => new Date(g.endMs).getMonth() === m);
    const pm = primaryMain.filter((g) => new Date(g.endMs).getMonth() === m && g.userRatingBefore != null && g.userRatingAfter != null);
    return {
      month: m,
      games: gs.length,
      winPct: Math.round(pct(gs.filter((g) => g.result === 'win').length, gs.length)),
      net: pm.length ? pm.reduce((s, g) => s + (g.userRatingAfter! - g.userRatingBefore!), 0) : null,
    };
  }).filter((m) => m.games >= 20);
  const bestMonth = months.length >= 2
    ? [...months].sort((a, b) => b.winPct - a.winPct || b.games - a.games)[0]
    : null;

  // Giant-slayer
  let biggestUpset: Stats['giant']['biggestUpset'] = null;
  for (const g of all) {
    if (g.result !== 'win' || !g.rated || g.opponent.isComputer) continue;
    if (g.opponent.rating == null || g.userRatingBefore == null) continue;
    const gap = g.opponent.rating - g.userRatingBefore;
    if (gap >= 100 && (!biggestUpset || gap > biggestUpset.gap)) {
      biggestUpset = {
        gap, userRating: g.userRatingBefore, opponent: g.opponent.name, opponentRating: g.opponent.rating,
        ms: g.endMs, platform: g.platform, speed: g.speed,
      };
    }
  }
  const clutchWins = wins.filter((g) => g.speed !== 'daily' && g.userFinalClockSec != null && g.userFinalClockSec < 2.13).length;
  const oppAvg = (r: Game['result']) => {
    const m = mean(primaryMain.filter((g) => g.result === r && g.opponent.rating != null).map((g) => g.opponent.rating!));
    return m == null ? null : Math.round(m);
  };

  // Openings (minimum 5 games per colour)
  const whiteWithMoves = asWhite.filter((g) => g.moves.length > 0);
  const firstMoveMap = new Map<string, { games: number; wins: number }>();
  for (const g of whiteWithMoves) {
    const e = firstMoveMap.get(g.moves[0]) ?? { games: 0, wins: 0 };
    e.games++;
    if (g.result === 'win') e.wins++;
    firstMoveMap.set(g.moves[0], e);
  }
  const firstMoves = whiteWithMoves.length >= 5
    ? [...firstMoveMap.entries()]
      .sort((a, b) => b[1].games - a[1].games)
      .slice(0, 3)
      .map(([move, e]) => ({
        move, games: e.games,
        share: Math.round(pct(e.games, whiteWithMoves.length)),
        winPct: Math.round(pct(e.wins, e.games)),
      }))
    : [];
  const enoughWhite = asWhite.length >= 5;
  const enoughBlack = asBlack.length >= 5;

  // Rivals (computers excluded, 3+ games)
  const opp = new Map<string, OpponentRecord>();
  for (const g of human) {
    if (g.opponent.isAnonymous) continue;
    const key = `${g.platform}:${g.opponent.name.toLowerCase()}`;
    const r = opp.get(key) ?? { name: g.opponent.name, platform: g.platform, wins: 0, losses: 0, draws: 0, games: 0 };
    r.games++;
    if (g.result === 'win') r.wins++;
    else if (g.result === 'loss') r.losses++;
    else r.draws++;
    opp.set(key, r);
  }
  const score = (r: OpponentRecord) => r.wins + r.draws / 2;
  const rivalsPool = [...opp.values()].filter((r) => r.games >= 3);
  const nemesis = rivalsPool
    .filter((r) => r.losses > r.wins)
    .sort((a, b) => b.losses - a.losses || b.games - a.games || score(a) - score(b))[0] ?? null;
  const victim = rivalsPool
    .filter((r) => r.wins > r.losses)
    .sort((a, b) => b.wins - a.wins || b.games - a.games || score(b) - score(a))[0] ?? null;

  // Versus (two accounts, each with 10+ games)
  let versus: Stats['versus'] = null;
  if (withGames.length === 2 && withGames.every((a) => a.games.length >= 10)) {
    const shares = sharesTo100(withGames.map((a) => a.games.length), 0);
    versus = {
      sides: withGames.map((a, i) => {
        const ms = mainSpeedOf(a.games);
        const peakRating = ms
          ? Math.max(...a.games.filter((g) => g.rated && g.speed === ms && g.userRatingAfter != null).map((g) => g.userRatingAfter!))
          : -Infinity;
        const sc = Object.fromEntries(SPEEDS.map((s) => [s, 0])) as Record<Speed, number>;
        for (const g of a.games) sc[g.speed]++;
        return {
          platform: a.profile.platform,
          username: a.profile.username,
          games: a.games.length,
          share: shares[i],
          winPct: round1(pct(a.games.filter((g) => g.result === 'win').length, a.games.length)),
          peak: ms && Number.isFinite(peakRating) ? { speed: ms, rating: peakRating } : null,
          topSpeed: SPEEDS.reduce((best, s) => (sc[s] > sc[best] ? s : best), SPEEDS[0]),
          topOpening: openingStat(a.games, () => true)?.family ?? null,
        };
      }),
    };
  }

  return {
    year,
    inProgress: new Date(now).getFullYear() === year,
    accounts: withGames.map((a) => ({
      platform: a.profile.platform,
      username: a.profile.username,
      games: a.games.length,
      joinedMs: a.profile.joinedMs,
    })),
    mainPlatform,
    mainSpeed,
    intro: { memberSinceYear: joinYears.length ? Math.min(...joinYears) : null },
    volume: { games: total, hours, busiestDay: busiest ? busiest[1] : null, byMonth },
    versus,
    speeds: { counts, total, top: topSpeed },
    clock: {
      byHour, byWeekday, peakWindowStart, peakWeekday, tag,
      afterMidnight: byHour.slice(0, 5).reduce((a, b) => a + b, 0),
      blocks,
    },
    results: {
      wins: wins.length, losses: losses.length, draws,
      winPct, lossPct, drawPct,
      winPctWhite: round1(pct(asWhite.filter((g) => g.result === 'win').length, asWhite.length)),
      winPctBlack: round1(pct(asBlack.filter((g) => g.result === 'win').length, asBlack.length)),
      winsBy: { checkmate: wbMate, resign: wbResign, timeout: wbTime, other: wbOther },
      lossesOnTime: losses.filter((g) => g.endReason === 'timeout').length,
    },
    streaks: {
      longestWin: longestStreak(human, 'win'),
      longestLoss: longestStreak(human, 'loss'),
      winPctAfterLoss: afterLossN >= 20 ? Math.round(pct(afterLossW, afterLossN)) : null,
      winPctAfterWin: afterWinN >= 20 ? Math.round(pct(afterWinW, afterWinN)) : null,
      quickRequeues,
    },
    rating: { lines, bestMonth },
    giant: { biggestUpset, clutchWins, avgOpp: { won: oppAvg('win'), lost: oppAvg('loss'), drew: oppAvg('draw') } },
    openings: {
      whiteGames: asWhite.length,
      blackGames: asBlack.length,
      firstMoves,
      // Family names describe the whole opening, so the user's own choice is the non-defence family
      // as White and the defence family as Black (see the faced* heuristic below).
      topWhite: enoughWhite ? openingStat(asWhite, (f) => !isDefence(f)) ?? openingStat(asWhite, () => true) : null,
      topBlack: enoughBlack ? openingStat(asBlack, isDefence) ?? openingStat(asBlack, () => true) : null,
      facedWhite: enoughWhite ? openingStat(asWhite, isDefence) : null,
      facedBlack: enoughBlack ? openingStat(asBlack, (f) => !isDefence(f)) : null,
    },
    rivals: { nemesis, victim, uniqueOpponents: opp.size },
    ...EMPTY_SECTIONS,
    background: { engine: 'pending', engineProgress: null, opponents: 'pending', opponentsProgress: null },
  };
}
