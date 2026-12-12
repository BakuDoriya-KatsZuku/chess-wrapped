import type { Game } from '../../data/types';
import type { Replay } from '../types';
import { isMateCp } from './accuracy';

/** Short-list sizes, spec v2 section 6. */
export const BEST_LIST = 6;
export const LEARN_LIST = 6;
export const RESIGN_LIST = 8;

export type ReplayGetter = (game: Game) => Replay | null;

export interface Candidate {
  game: Game;
  replay: Replay | null;
  /** Filter score used for ranking (card 13) or peak advantage in cp (card 14) or final material (card 12). */
  score: number;
}

export function userMoveCount(game: Game): number {
  const n = game.moves.length;
  return game.color === 'white' ? Math.ceil(n / 2) : Math.floor(n / 2);
}

const usable = (r: Replay | null): r is Replay => r !== null && !r.broken;

const byScoreThenId = (a: Candidate, b: Candidate) =>
  b.score - a.score || (a.game.id < b.game.id ? -1 : a.game.id > b.game.id ? 1 : 0);

/** User-view value of a Lichess server eval (White view in the data). */
function serverUserCp(game: Game, ply: number): number {
  const v = game.serverEvalsCp?.[ply] ?? 0;
  return game.color === 'white' ? v : -v;
}

/** Upset gap: how many rating points higher the opponent was (0 when lower or unknown). */
export function upsetGap(game: Game): number {
  const opp = game.opponent.rating;
  const me = game.userRatingBefore;
  if (opp == null || me == null) return 0;
  return Math.max(0, opp - me);
}

export const isMateWin = (game: Game): boolean => game.result === 'win' && game.endReason === 'checkmate';

/**
 * Card 13 filter score (no engine): 3 x sacrifice + 2 x mate + upset gap / 200 +
 * 2 x (platform accuracy >= 90) + 1 x (fewer than 30 moves).
 */
export function bestFilterScore(game: Game, replay: Replay | null): number {
  const sacrifice = usable(replay) && replay.sacrificePlies.length > 0;
  return (
    (sacrifice ? 3 : 0) +
    (isMateWin(game) ? 2 : 0) +
    upsetGap(game) / 200 +
    ((game.accuracy?.user ?? 0) >= 90 ? 2 : 0) +
    (userMoveCount(game) < 30 ? 1 : 0)
  );
}

/** Calls `step` between batches so a long selection does not freeze the page. */
export type Yielder = () => Promise<void>;
const YIELD_EVERY = 64;

export async function selectBest(games: Game[], getReplay: ReplayGetter, yielder?: Yielder): Promise<Candidate[]> {
  const out: Candidate[] = [];
  let n = 0;
  for (const game of games) {
    if (game.result !== 'win' || userMoveCount(game) < 15) continue;
    if (yielder && ++n % YIELD_EVERY === 0) await yielder();
    const replay = getReplay(game);
    out.push({ game, replay, score: bestFilterScore(game, replay) });
  }
  return out.sort(byScoreThenId);
}

/** Candidates for card 14: losses and draws where the user was clearly ahead at some point. */
export async function selectLearn(games: Game[], getReplay: ReplayGetter, yielder?: Yielder): Promise<Candidate[]> {
  const out: Candidate[] = [];
  let n = 0;
  for (const game of games) {
    if (game.result === 'win') continue;
    if (yielder && ++n % YIELD_EVERY === 0) await yielder();
    let peak = -Infinity;
    if (game.serverEvalsCp && game.serverEvalsCp.length > 0) {
      for (let p = 0; p < game.serverEvalsCp.length; p++) {
        const v = serverUserCp(game, p);
        if (v > peak) peak = v;
      }
      if (peak < 200) peak = -Infinity;
      else if (isMateCp(peak)) peak = 1000;
    }
    const replay = getReplay(game);
    if (usable(replay)) {
      let m = -Infinity;
      for (let p = 0; p < replay.materialTrack.length; p++) if (replay.materialTrack[p] > m) m = replay.materialTrack[p];
      if (m >= 3) peak = Math.max(peak, m * 100);
    }
    if (peak === -Infinity) continue;
    out.push({ game, replay, score: peak });
  }
  const preferred = (c: Candidate) => (c.game.speed === 'rapid' || c.game.speed === 'blitz' ? 1 : 0);
  return out.sort((a, b) => preferred(b) - preferred(a) || byScoreThenId(a, b));
}

/** Candidates for the resign check on card 12: resign losses with final material +2 or more. */
export async function selectResign(games: Game[], getReplay: ReplayGetter, yielder?: Yielder): Promise<Candidate[]> {
  const out: Candidate[] = [];
  let n = 0;
  for (const game of games) {
    if (game.result !== 'loss' || game.endReason !== 'resign') continue;
    if (yielder && ++n % YIELD_EVERY === 0) await yielder();
    const replay = getReplay(game);
    if (!usable(replay) || replay.materialTrack.length === 0) continue;
    const finalMaterial = replay.materialTrack[replay.materialTrack.length - 1];
    if (finalMaterial >= 2) out.push({ game, replay, score: finalMaterial });
  }
  return out.sort(byScoreThenId);
}
