import type { StageContext } from '../app/pipeline';
import type { Game } from '../data/types';
import type { Stats } from '../stats/types';
import { championStudy, computeFuture } from './future';
import { computePersonality } from './personality';
import { computePieces } from './pieces';
import { replayMany } from './replayRunner';
import { computeShame } from './shame';
import { computeTrophies } from './trophies';
import type { Replay } from './types';
import { computeVariants } from './variants';

export { replayGame } from './replay';
export type { Replay } from './types';

/** Replays of the last `runAnalysis`, by `game.id`. Replaced at the end of each run. */
let replays = new Map<string, Replay>();

/**
 * Per-game replays of the standard games of the last analysis run (`game.id` -> Replay). Empty until the
 * replay step of `runAnalysis` finished; the engine and style stages run after it, so they can read it.
 * Check `replay.broken` before using the board facts.
 */
export function getReplays(): Map<string, Replay> {
  return replays;
}

/** The replay of one game, or null (not replayed yet or unknown). */
export function getReplay(game: Pick<Game, 'id'>): Replay | null {
  return replays.get(game.id) ?? null;
}

/** Runs a section computation; a failure leaves that section null instead of stopping the stage. */
function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

/**
 * Base analysis stage: board replay of every standard game (Web Worker pool, with a sliced main-thread
 * fallback), then cards 10 Pieces, C2 Variants, 11 Trophies, 12 Hall of shame (replay lines),
 * 18 Personality and 19 Your 2027. Runs before "Your Wrapped is ready" and never throws.
 */
export async function runAnalysis(ctx: StageContext): Promise<void> {
  try {
    const variants = ctx.accounts.flatMap((a) => a.variants);
    const games = ctx.accounts.flatMap((a) => a.games).sort((a, b) => a.endMs - b.endMs);
    // Variants need no replay, so the bonus card is ready at once (also with 0 standard games).
    ctx.update({ variants: safe(() => computeVariants(variants)) });
    if (games.length === 0) return;

    const done = await replayMany(games, { signal: ctx.signal });
    if (ctx.signal.aborted) return;
    replays = done;

    const hasLichess = ctx.accounts.some((a) => a.profile.platform === 'lichess');
    const pieces = safe(() => computePieces(games, done));
    const trophies = safe(() => computeTrophies(games, done, ctx.getStats()));
    const shame = safe(() => computeShame(games, done, hasLichess));
    const stats = ctx.getStats();
    const personality = safe(() => computePersonality(games, stats, pieces, trophies));
    const future = safe(() => computeFuture(games, stats));
    ctx.update({
      pieces,
      trophies,
      // The engine stage owns resignedWinning; keep it if the engine got there first.
      shame: shame ? { ...shame, resignedWinning: ctx.getStats().shame?.resignedWinning ?? null } : null,
      personality,
      future,
    });
    if (future) watchChampion(ctx);
  } catch {
    // Stages never throw: the cards that did not get data simply do not play.
  }
}

/**
 * The champion match arrives after this stage (style stage, background). When it does, add the champion
 * study tip to card 19. Stops when the run is aborted or after 4 minutes.
 */
function watchChampion(ctx: StageContext): void {
  if (typeof setInterval === 'undefined') return;
  let ticks = 0;
  const timer = setInterval(() => {
    const s: Stats = ctx.getStats();
    if (ctx.signal.aborted || ++ticks > 240 || !s.future) {
      clearInterval(timer);
      return;
    }
    if (!s.champion) return;
    clearInterval(timer);
    const entry = championStudy(s.champion);
    if (!s.future.study.some((e) => e.name === entry.name)) ctx.update({ future: { ...s.future, study: [...s.future.study, entry] } });
  }, 1000);
}
