import type { Game } from '../data/types';
import type { PersonalityStats, PiecesStats, TrophiesStats } from '../stats/sections';
import type { Stats } from '../stats/types';
import { hour12 } from './format';

type Trait = PersonalityStats['traits'][number];

const ADJECTIVES: Record<string, string> = {
  Caffeinated: 'Fast games, late hours, one more cup.',
  Lightning: 'Half your games are bullet. Your premoves have premoves.',
  'Quick-Fire': 'Blitz is home. Five minutes is a long time to think.',
  Patient: 'You like a slower clock and a longer plan.',
  Thoughtful: 'One move a day, one big think each time.',
};
const NOUNS: Record<string, string> = {
  Tactician: 'Sharp positions, sharper finishes.',
  Diplomat: 'A good share of your games end in a handshake.',
  Climber: 'The rating graph points up and you keep following it.',
  Grinder: 'A thousand games and counting. The board knows your name.',
  Strategist: 'Plans over fireworks, every move with a reason.',
};

/** Score = value / threshold (a ratio), capped so one huge number cannot hide the rest. */
const score = (value: number, threshold: number) => Math.min(3, Math.round((value / threshold) * 100) / 100);
const n0 = (n: number) => Math.round(n).toLocaleString('en-US');

const NON_PAWN_TRAITS = {
  N: { key: 'knight-rider', name: 'Knight Rider', what: 'knight' },
  B: { key: 'bishop-pair-fan', name: 'Bishop Pair Fan', what: 'bishop' },
  R: { key: 'rook-roller', name: 'Rook Roller', what: 'rook' },
  Q: { key: 'queens-court', name: "Queen's Court", what: 'queen' },
} as const;

/** Favourite non-pawn piece from the piece shares (K counts only for the Tactician check). */
function favouritePiece(pieces: PiecesStats | null): 'N' | 'B' | 'R' | 'Q' | 'K' | null {
  if (!pieces) return null;
  let best: 'N' | 'B' | 'R' | 'Q' | 'K' | null = null;
  for (const k of ['N', 'B', 'R', 'Q', 'K'] as const) if (best == null || pieces.shares[k] > pieces.shares[best]) best = k;
  return best && pieces.shares[best] > 0 ? best : null;
}

/**
 * Card 18 Personality: v1 title rules ("The {Adjective} {Noun}", first match wins) plus the trait list
 * with the v2 traits Giant-Slayer, Comeback Kid and Clutch. Three traits, highest score first.
 * Null below 20 games. No negative labels.
 */
export function computePersonality(
  games: Game[], stats: Stats, pieces: PiecesStats | null, trophies: TrophiesStats | null,
): PersonalityStats | null {
  const total = games.length;
  if (total < 20) return null;
  const counts = stats.speeds.counts;
  const bulletBlitz = (counts.bullet + counts.blitz) / total;
  const bulletShare = counts.bullet / total;
  const mainSpeed = stats.mainSpeed ?? stats.speeds.top;
  const line = stats.rating.lines.find((l) => l.platform === stats.mainPlatform) ?? stats.rating.lines[0] ?? null;
  const net = line?.net ?? 0;
  const fav = favouritePiece(pieces);

  // Title.
  const adjective = bulletBlitz >= 0.75 && stats.clock.tag === 'Night Owl' ? 'Caffeinated'
    : bulletShare >= 0.5 ? 'Lightning'
      : mainSpeed === 'blitz' || mainSpeed === 'bullet' ? 'Quick-Fire'
        : mainSpeed === 'rapid' || mainSpeed === 'classical' ? 'Patient'
          : 'Thoughtful';
  const noun = stats.results.winsBy.checkmate >= 25 || fav === 'N' ? 'Tactician'
    : stats.results.drawPct >= 12 ? 'Diplomat'
      : net >= 100 ? 'Climber'
        : total >= 1000 ? 'Grinder'
          : 'Strategist';

  // Traits.
  const traits: Trait[] = [];
  const add = (key: string, name: string, blurb: string, s: number) => traits.push({ key, name, blurb, score: s });
  const nightShare = (stats.clock.byHour.slice(22).reduce((a, b) => a + b, 0) + stats.clock.byHour.slice(0, 5).reduce((a, b) => a + b, 0)) / total;
  const morningShare = stats.clock.byHour.slice(5, 10).reduce((a, b) => a + b, 0) / total;
  const window = `${hour12(stats.clock.peakWindowStart)} to ${hour12(stats.clock.peakWindowStart + 3)}`;
  if (stats.clock.tag === 'Night Owl') add('night-owl', 'Night Owl', `Peak hours: ${window}.`, score(Math.max(nightShare, 0.25), 0.25));
  if (stats.clock.tag === 'Early Bird') add('early-bird', 'Early Bird', `Peak hours: ${window}.`, score(Math.max(morningShare, 0.25), 0.25));
  if (pieces) {
    const four = (['N', 'B', 'R', 'Q'] as const);
    const sum = four.reduce((a, k) => a + pieces.shares[k], 0);
    let top: (typeof four)[number] = 'N';
    for (const k of four) if (pieces.shares[k] > pieces.shares[top]) top = k;
    if (sum > 0) {
      const t = NON_PAWN_TRAITS[top];
      add(t.key, t.name, `Your ${t.what} makes ${pieces.shares[top]}% of all your moves.`, score(pieces.shares[top] / sum, 0.25));
    }
  }
  const wins = stats.results.wins;
  const mateShare = wins > 0 ? stats.results.winsBy.checkmate / 100 : 0;
  if (mateShare >= 0.25) add('finisher', 'Finisher', `${stats.results.winsBy.checkmate}% of your wins end in checkmate.`, score(mateShare, 0.25));
  const streak = stats.streaks.longestWin?.length ?? 0;
  if (streak >= 8) add('streaker', 'Streaker', `${streak} wins in a row.`, score(streak, 8));
  if (net >= 100 && line) add('climber', 'Climber', `+${n0(net)} in ${line.speed} this year.`, score(net, 100));
  if (total >= 1000) add('marathoner', 'Marathoner', `${n0(total)} games this year.`, score(total, 1000));
  if (stats.results.drawPct >= 12) add('peacemaker', 'Peacemaker', `${stats.results.drawPct}% of your games end in a draw.`, score(stats.results.drawPct, 12));
  const upset = stats.giant.biggestUpset;
  if (upset && upset.gap >= 300) add('giant-slayer', 'Giant-Slayer', `Beat a player rated ${n0(upset.gap)} above you.`, score(upset.gap, 300));
  const comeback = trophies?.badges.find((b) => b.id === 15);
  if (comeback?.unlocked) {
    add('comeback-kid', 'Comeback Kid', `${comeback.count === 1 ? 'Won a game' : `Won ${comeback.count} games`} from 5+ points down.`, score(1 + Math.min(comeback.count, 5) / 10, 1));
  }
  if (stats.giant.clutchWins >= 3) {
    add('clutch', 'Clutch', `${stats.giant.clutchWins} wins with under 2 seconds left.`, score(stats.giant.clutchWins, 3));
  }
  traits.sort((a, b) => b.score - a.score);

  // Fillers keep the card at three traits (they always rank below a real trait).
  const fillers: Trait[] = [];
  const topSpeed = stats.speeds.top;
  fillers.push({ key: 'regular', name: 'Regular', blurb: `${n0(total)} games this year.`, score: 0.5 });
  fillers.push({
    key: 'speed-fan', name: `${topSpeed[0].toUpperCase()}${topSpeed.slice(1)} Fan`,
    blurb: `${Math.round((counts[topSpeed] / total) * 100)}% of your games are ${topSpeed}.`, score: 0.4,
  });
  if (stats.openings.topWhite || stats.openings.topBlack) {
    const o = (stats.openings.topWhite && stats.openings.topBlack
      ? (stats.openings.topWhite.games >= stats.openings.topBlack.games ? stats.openings.topWhite : stats.openings.topBlack)
      : stats.openings.topWhite ?? stats.openings.topBlack)!;
    fillers.push({ key: 'opening-loyalist', name: 'Opening Loyalist', blurb: `${o.family}: ${n0(o.games)} games.`, score: 0.3 });
  }
  const picked = [...traits, ...fillers].slice(0, 3);

  const title = `The ${adjective} ${noun}`;
  return {
    title,
    slug: `${adjective}-${noun}`.toLowerCase(),
    blurb: `${ADJECTIVES[adjective]} ${NOUNS[noun]}`,
    traits: picked,
  };
}
