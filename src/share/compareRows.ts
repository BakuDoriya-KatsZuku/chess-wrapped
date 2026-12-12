import type { Stats } from '../stats/types';
import { fmtN } from '../ui/format';
import { championLabel, type ChallengePayload } from './challenge';

/** One side of a side-by-side comparison. Null = unknown (shown as a dash, never a winner). */
export interface SideStats {
  name: string;
  games: number;
  /** 0-100, one decimal. */
  winPct: number;
  streak: number | null;
  peak: number | null;
  opening: string | null;
  badges: number | null;
  champion: string | null;
}

export interface CompareRow {
  key: string;
  label: string;
  you: string;
  them: string;
  /** Higher is better for numeric rows; null for text rows and ties. */
  winner: 'you' | 'them' | null;
  /** Words, not numbers: drawn in the body font so long names wrap. */
  text?: boolean;
}

const shortOpening = (family: string) => family.replace(/ (Game|Defen[sc]e|Opening)$/, '');
const dash = '-';

export function sideFromStats(stats: Stats, name: string): SideStats {
  const peaks = stats.rating.lines.map((l) => l.peak.rating);
  const top = [stats.openings.topWhite, stats.openings.topBlack].filter((o) => o != null).sort((a, b) => b.games - a.games)[0];
  return {
    name,
    games: stats.volume.games,
    winPct: stats.results.winPct,
    streak: stats.streaks.longestWin?.length ?? null,
    peak: peaks.length ? Math.max(...peaks) : null,
    opening: top ? shortOpening(top.family) : null,
    badges: stats.trophies?.unlocked ?? null,
    champion: stats.champion?.best.name ?? null,
  };
}

/** The friend's numbers from a challenge link. Unsigned: the screen labels them "from their link". */
export function sideFromChallenge(c: ChallengePayload): SideStats {
  const peak = Math.max(0, ...c.k);
  return {
    name: c.a[0][1],
    games: c.g,
    winPct: c.w / 10,
    streak: c.s > 0 ? c.s : null,
    peak: peak > 0 ? peak : null,
    opening: null,
    badges: c.b ?? null,
    champion: c.c ? championLabel(c.c) : null,
  };
}

function numRow(key: string, label: string, a: number | null, b: number | null, fmt: (n: number) => string): CompareRow | null {
  if (a == null && b == null) return null;
  const winner = a != null && b != null && a !== b ? (a > b ? 'you' : 'them') : null;
  return { key, label, you: a == null ? dash : fmt(a), them: b == null ? dash : fmt(b), winner };
}

/** Rows both sides can fill. Rows where both values are unknown are left out. */
export function compareRows(you: SideStats, them: SideStats): CompareRow[] {
  const rows: Array<CompareRow | null> = [
    numRow('games', 'Games', you.games, them.games, fmtN),
    numRow('win', 'Win rate', you.winPct, them.winPct, (n) => `${Math.round(n * 10) / 10}%`),
    numRow('streak', 'Best streak', you.streak, them.streak, fmtN),
    numRow('peak', 'Peak rating', you.peak, them.peak, fmtN),
    numRow('badges', 'Badges', you.badges, them.badges, fmtN),
  ];
  if (you.opening || them.opening) rows.push({ key: 'opening', label: 'Top opening', you: you.opening ?? dash, them: them.opening ?? dash, winner: null, text: true });
  if (you.champion || them.champion) rows.push({ key: 'champion', label: 'Plays like', you: you.champion ?? dash, them: them.champion ?? dash, winner: null, text: true });
  return rows.filter((r): r is CompareRow => r != null);
}

/** Headline from the win-rate gap. Friendly, about win rate only. */
export function verdict(you: SideStats, them: SideStats): string {
  const gap = Math.round((you.winPct - them.winPct) * 10) / 10;
  if (gap > 0) return `You beat their win rate by ${gap} points.`;
  if (gap < 0) return `They lead your win rate by ${Math.abs(gap)} points.`;
  return 'Same win rate. Rematch?';
}

export interface HeadToHead { wins: number; losses: number; draws: number; games: number }

/** Record from the user's own games against one opponent name on one platform. */
export function headToHead(games: Array<{ opponent: { name: string }; result: 'win' | 'loss' | 'draw' }>, friend: string): HeadToHead {
  const key = friend.toLowerCase();
  const out: HeadToHead = { wins: 0, losses: 0, draws: 0, games: 0 };
  for (const g of games) {
    if (g.opponent.name.toLowerCase() !== key) continue;
    out.games++;
    if (g.result === 'win') out.wins++;
    else if (g.result === 'loss') out.losses++;
    else out.draws++;
  }
  return out;
}
