import type { Game, Platform, Speed } from '../data/types';
import type { ChampionStats, FutureStats } from '../stats/sections';
import type { Stats } from '../stats/types';
import { hour12 } from './format';
import { whiteSystem } from './systems';
import studyMap from './studyMap.json';
import { round1 } from './util';

type Tip = FutureStats['tips'][number];
interface Candidate extends Tip {
  /** games affected x deficit (deficit in win-% points). */
  rank: number;
}

const DAY_MS = 86_400_000;
const SESSION_GAP_MS = 30 * 60_000;
/** One win-% point is worth about this many rating points per game (K about 16, so 0.01 x 2 x 16). */
const RATING_PER_WIN_POINT = 0.32;
const DEFENCE_RE = /\bDefen[cs]e\b|Declined|Accepted|Countergambit|Counter-Gambit/i;

const clockMs = (g: Game) => (g.speed === 'daily' ? g.endMs : g.startMs);

/** Win % in the game that follows two losses in a row inside one session (30 min links). */
export function afterTwoLosses(games: Game[]): { cases: number; wins: number } {
  const live = games.filter((g) => !g.opponent.isComputer && g.speed !== 'daily').sort((a, b) => a.endMs - b.endMs);
  let cases = 0;
  let wins = 0;
  for (let i = 2; i < live.length; i++) {
    const [a, b, c] = [live[i - 2], live[i - 1], live[i]];
    if (a.result !== 'loss' || b.result !== 'loss') continue;
    if (b.startMs - a.endMs > SESSION_GAP_MS || c.startMs - b.endMs > SESSION_GAP_MS) continue;
    if (b.startMs < a.endMs || c.startMs < b.endMs) continue;
    cases++;
    if (c.result === 'win') wins++;
  }
  return { cases, wins };
}

/** Weakest faced opening or system: 20+ games and a score of 42% or less. */
function weakOpening(games: Game[]): { name: string; games: number; score: number } | null {
  const by = new Map<string, { games: number; points: number }>();
  for (const g of games) {
    const system = g.color === 'black' ? whiteSystem(g.moves) : null;
    const family = g.openingFamily;
    // As White the faced opening is the defence; as Black it is White's system or family.
    const name = system ?? (family && (g.color === 'white' ? DEFENCE_RE.test(family) : !DEFENCE_RE.test(family)) ? family : null);
    if (!name) continue;
    const e = by.get(name) ?? { games: 0, points: 0 };
    e.games++;
    e.points += g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0;
    by.set(name, e);
  }
  let worst: { name: string; games: number; score: number } | null = null;
  for (const [name, e] of by) {
    if (e.games < 20) continue;
    const score = (e.points / e.games) * 100;
    if (score <= 42 && (!worst || (50 - score) * e.games > (50 - worst.score) * worst.games)) worst = { name, games: e.games, score };
  }
  return worst;
}

/** Tips ranked by games affected x deficit; the top 3. Exported for tests. */
export function rankTips(games: Game[], stats: Stats): Tip[] {
  const out: Candidate[] = [];
  const overall = stats.results.winPct;

  // Tilt: win % after two losses in a row, 8+ points below overall, 30+ cases.
  const tilt = afterTwoLosses(games);
  if (tilt.cases >= 30) {
    const pct = (tilt.wins / tilt.cases) * 100;
    const deficit = overall - pct;
    if (deficit >= 8) {
      out.push({
        key: 'tilt', title: 'Take a break after two losses',
        detail: `After two losses in a row you win ${Math.round(pct)}%, against ${Math.round(overall)}% overall.`,
        games: tilt.cases, rank: tilt.cases * deficit,
      });
    }
  }

  // Bad hours: the worst 4-hour block, negative rating per game, 30+ games.
  const worstBlock = [...stats.clock.blocks].filter((b) => b.perGame != null && b.perGame < 0 && b.games >= 30)
    .sort((a, b) => a.perGame! - b.perGame!)[0];
  if (worstBlock) {
    const loss = -worstBlock.perGame!;
    const range = `${hour12(worstBlock.start)} to ${hour12(worstBlock.start + 4)}`;
    out.push({
      key: 'bad-hours', title: `Skip the ${range} block`,
      detail: `You lose ${round1(loss)} rating points per game from ${range}.`,
      games: worstBlock.games, rank: worstBlock.games * (loss / RATING_PER_WIN_POINT),
    });
  }

  // Weak opening: score 42% or less against one faced opening or system, 20+ games.
  const weak = weakOpening(games);
  if (weak) {
    out.push({
      key: 'weak-opening', title: `Brush up against the ${weak.name}`,
      detail: `You score ${Math.round(weak.score)}% against the ${weak.name}.`,
      games: weak.games, rank: weak.games * (50 - weak.score),
    });
  }

  // Clock: time losses above 25% of all losses.
  const losses = stats.results.losses;
  const onTime = stats.results.lossesOnTime;
  if (losses > 0 && onTime >= 10 && (onTime / losses) * 100 > 25) {
    const share = (onTime / losses) * 100;
    out.push({
      key: 'clock', title: 'Watch the clock',
      detail: `${Math.round(share)}% of your losses came on time.`,
      games: onTime, rank: onTime * (share - 25),
    });
  }

  // Colour gap: White minus Black win %, 8+ points.
  const gap = stats.results.winPctWhite - stats.results.winPctBlack;
  if (Math.abs(gap) >= 8) {
    const weakColour = gap > 0 ? 'Black' : 'White';
    const weakGames = gap > 0 ? stats.openings.blackGames : stats.openings.whiteGames;
    out.push({
      key: 'colour-gap', title: `Level up your ${weakColour} repertoire`,
      detail: `You win ${Math.round(stats.results.winPctWhite)}% as White and ${Math.round(stats.results.winPctBlack)}% as Black.`,
      games: weakGames, rank: weakGames * Math.abs(gap),
    });
  }
  return out.sort((a, b) => b.rank - a.rank).slice(0, 3).map(({ key, title, detail, games: n }) => ({ key, title, detail, games: n }));
}

/** Study entry from the top opening family (a played-as family, so the one with more games). */
export function studyFor(stats: Stats): FutureStats['study'] {
  const families = studyMap.families as Record<string, { name: string; why: string }>;
  const cands = [stats.openings.topWhite, stats.openings.topBlack].filter((o) => o != null).sort((a, b) => b.games - a.games);
  for (const o of cands) {
    const base = o.family.replace(/ (Declined|Accepted)$/, '');
    const hit = families[o.family] ?? families[base];
    if (hit) return [{ name: hit.name, why: hit.why }];
  }
  return [];
}

/** The champion-match study entry (the champion stage arrives after the base stage). */
export function championStudy(champion: ChampionStats): { name: string; why: string } {
  const tips = studyMap.champions as Record<string, string>;
  return { name: champion.best.name, why: tips[champion.best.id] ?? `Your champion match: replay a few of ${champion.best.name}'s games.` };
}

/** Least-squares line through (x, y) points. */
export function leastSquares(points: Array<[number, number]>): { slope: number; intercept: number } | null {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const [x, y] of points) {
    sx += x; sy += y; sxx += x * x; sxy += x * y;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return null;
  const slope = (n * sxy - sx * sy) / denom;
  return { slope, intercept: (sy - slope * sx) / n };
}

/**
 * Prediction for Dec 31 of the next year: least-squares line on the daily ratings of the last 6 months
 * (primary account, main speed), slope halved, the change clamped to +/-300. Needs 50 rated games.
 */
export function predictRating(stats: Stats): FutureStats['prediction'] {
  const line = stats.rating.lines.find((l) => l.platform === stats.mainPlatform);
  if (!line || line.games < 50 || line.points.length < 2) return null;
  const lastMs = line.points[line.points.length - 1].ms;
  const sixMonthsAgo = new Date(lastMs);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const recent = line.points.filter((p) => p.ms >= sixMonthsAgo.getTime());
  const fit = leastSquares(recent.map((p) => [(p.ms - lastMs) / DAY_MS, p.rating]));
  if (!fit) return null;
  const target = new Date(stats.year + 1, 11, 31).getTime();
  const days = Math.max(0, (target - lastMs) / DAY_MS);
  const change = Math.max(-300, Math.min(300, (fit.slope / 2) * days));
  return { platform: line.platform as Platform, speed: line.speed as Speed, from: line.end, to: Math.round(line.end + change) };
}

/** What if the worst 4-hour block (net rating loss over the year, 30+ games) had never happened? */
export function whatIf(games: Game[], stats: Stats): FutureStats['whatIf'] {
  const line = stats.rating.lines.find((l) => l.platform === stats.mainPlatform);
  if (!line) return null;
  const sums = [0, 4, 8, 12, 16, 20].map((start) => ({ start, games: 0, net: 0 }));
  for (const g of games) {
    if (g.platform !== line.platform || !g.rated || g.speed !== line.speed) continue;
    if (g.userRatingBefore == null || g.userRatingAfter == null) continue;
    const b = sums[Math.floor(new Date(clockMs(g)).getHours() / 4)];
    b.games++;
    b.net += g.userRatingAfter - g.userRatingBefore;
  }
  const worst = sums.filter((b) => b.games >= 30 && b.net < 0).sort((a, b) => a.net - b.net)[0];
  if (!worst) return null;
  return { blockStart: worst.start, rating: line.end - worst.net, gain: -worst.net };
}

/**
 * Card 19 Your 2027. Null without a tip (the card needs one). The champion study entry is added later by
 * the champion stage via `championStudy` (index.ts watches for it).
 */
export function computeFuture(games: Game[], stats: Stats): FutureStats | null {
  const tips = rankTips(games, stats);
  if (tips.length === 0) return null;
  return { tips, study: studyFor(stats), prediction: predictRating(stats), whatIf: whatIf(games, stats) };
}
