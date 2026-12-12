import type { Game } from '../../data/types';
import type { BestGameStats, GameRef, LearnStats, ShameStats } from '../../stats/sections';
import type { EngineResult, Replay } from '../types';
import {
  type BestAnalysis,
  type Control,
  type LearnAnalysis,
  type Prepared,
  analyzeBest,
  analyzeLearn,
  beautyScore,
  checkResign,
  isWinningResign,
  prepareGame,
  scanGame,
  type ResignCheck,
} from './analyze';
import { type Candidate, isMateWin, upsetGap, userMoveCount } from './shortlist';

export function gameRef(game: Game): GameRef {
  return {
    id: game.id,
    url: game.url,
    platform: game.platform,
    speed: game.speed,
    color: game.color,
    ms: game.endMs,
    opponent: game.opponent.name,
    opponentRating: game.opponent.rating,
  };
}

function bestStats(game: Game, prep: Prepared, keyPly0: number, accuracy: number | null, brilliant: boolean, engine: boolean): BestGameStats {
  return {
    ...gameRef(game),
    opening: game.openingFamily,
    keyPly: keyPly0 + 1,
    keyMoveSan: prep.sans[keyPly0],
    fenBefore: prep.before[keyPly0],
    accuracy,
    brilliant,
    byMate: isMateWin(game),
    engine,
    moves: userMoveCount(game),
  };
}

/**
 * Card 13 without the engine: the top filter game; the key moment is the first sacrifice,
 * else the mate, else the user's last move. Null when no candidate can be laid out.
 */
export function fallbackBest(candidates: Candidate[]): BestGameStats | null {
  for (const c of candidates.slice(0, 3)) {
    const prep = prepareGame(c.game);
    if (!prep) continue;
    const plies = prep.sans.length;
    const lastUser = c.game.color === 'white' ? (plies % 2 === 1 ? plies - 1 : plies - 2) : plies % 2 === 0 ? plies - 1 : plies - 2;
    const sacrifice = c.replay && !c.replay.broken ? c.replay.sacrificePlies[0] : undefined;
    const key = sacrifice !== undefined && sacrifice < plies ? sacrifice : isMateWin(c.game) ? plies - 1 : lastUser;
    return bestStats(c.game, prep, Math.max(0, key), null, false, false);
  }
  return null;
}

export interface PlanInput {
  best: Candidate[];
  learn: Candidate[];
  resign: Candidate[];
  ctl: Control;
  getReplay: (game: Game) => Replay | null;
  onProgress: (done: number, total: number) => void;
  onBest: (s: BestGameStats) => void;
  onLearn: (s: LearnStats) => void;
  onResign: (s: NonNullable<ShameStats['resignedWinning']>) => void;
  onResult: (gameId: string, r: EngineResult) => void;
}

export interface PlanOutcome {
  /** Games fully analysed. */
  analysed: number;
  total: number;
  /** True when the budget ran out (or the run aborted) before every task finished. */
  stopped: boolean;
}

const isPreferredSpeed = (g: Game) => g.speed === 'rapid' || g.speed === 'blitz';

type ResignRow = { c: Candidate; check: ResignCheck };
type BestRow = { c: Candidate; prep: Prepared; a: BestAnalysis; beauty: number };
type LearnRow = { c: Candidate; a: LearnAnalysis };

/** Card 14 pick: rapid and blitz first, then the biggest win % drop. Earlier candidates win ties. */
const betterLearn = (y: LearnRow, x: LearnRow): boolean => {
  const py = isPreferredSpeed(y.c.game) ? 1 : 0;
  const px = isPreferredSpeed(x.c.game) ? 1 : 0;
  if (py !== px) return py > px;
  return y.a.winPctBefore - y.a.winPctAfter > x.a.winPctBefore - x.a.winPctAfter;
};

/** Order: card 12 final positions (cheap), then card 13 games, then card 14 games. */
export async function runPlan(input: PlanInput): Promise<PlanOutcome> {
  const { ctl } = input;
  const total = input.resign.length + input.best.length + input.learn.length;
  let done = 0;
  const tick = () => input.onProgress(++done, total);
  input.onProgress(0, total);

  // Card 12: how many resign losses were actually winning.
  const checks: ResignRow[] = [];
  for (const c of input.resign) {
    if (ctl.stop()) break;
    const prep = prepareGame(c.game);
    if (prep) {
      const check = await checkResign(c.game, prep, ctl);
      if (!check) break;
      checks.push({ c, check });
    }
    tick();
  }
  if (checks.length > 0 || input.resign.length === 0) {
    const winning = checks.filter((r) => isWinningResign(r.check));
    const mates = winning.filter((r) => r.check.mateIn !== null).sort((a, b) => (a.check.mateIn ?? 0) - (b.check.mateIn ?? 0));
    const top = mates[0] ?? [...winning].sort((a, b) => b.check.userCp - a.check.userCp)[0];
    input.onResign({
      count: winning.length,
      checked: checks.length,
      bestMateIn: mates[0]?.check.mateIn ?? null,
      game: top ? gameRef(top.c.game) : null,
    });
  }

  // Card 13: scan, accuracy, brilliant plies; the beauty score picks the game.
  const bests: BestRow[] = [];
  for (const c of input.best) {
    if (ctl.stop()) break;
    const prep = prepareGame(c.game);
    if (prep) {
      const scan = await scanGame(c.game, prep, ctl);
      if (!scan) break;
      const a = await analyzeBest(c.game, prep, c.replay, scan, ctl);
      input.onResult(c.game.id, a.result);
      bests.push({ c, prep, a, beauty: beautyScore(a.brilliantPly !== null, a.accuracy, isMateWin(c.game), upsetGap(c.game)) });
      const top = bests.reduce((x, y) => (y.beauty > x.beauty ? y : x));
      input.onBest(bestStats(top.c.game, top.prep, top.a.keyPly, top.a.accuracy, top.a.brilliantPly !== null, true));
    }
    tick();
  }

  // Card 14: turning point of the games where the user was winning.
  const learns: LearnRow[] = [];
  for (const c of input.learn) {
    if (ctl.stop()) break;
    const prep = prepareGame(c.game);
    if (prep) {
      const scan = await scanGame(c.game, prep, ctl);
      if (!scan) break;
      const a = await analyzeLearn(c.game, prep, scan, ctl);
      if (a) {
        input.onResult(c.game.id, a.result);
        learns.push({ c, a });
        const top = learns.reduce((x, y) => (betterLearn(y, x) ? y : x));
        input.onLearn({
          ...gameRef(top.c.game),
          opening: top.c.game.openingFamily,
          ply: top.a.ply + 1,
          fen: top.a.fen,
          playedSan: top.a.playedSan,
          bestSan: top.a.bestSan,
          bestUci: top.a.bestUci,
          acceptUci: top.a.acceptUci,
          winPctBefore: Math.round(top.a.winPctBefore),
          winPctAfter: Math.round(top.a.winPctAfter),
        });
      } else if (ctl.stop()) break;
    }
    tick();
  }

  return { analysed: done, total, stopped: done < total };
}
