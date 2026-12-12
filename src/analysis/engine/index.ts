import type { StageContext } from '../../app/pipeline';
import type { Game } from '../../data/types';
import type { BackgroundStats } from '../../stats/sections';
import type { EngineResult } from '../types';
import type { Control } from './analyze';
import { fallbackBest, runPlan } from './plan';
import { getReplay } from './replayAccess';
import { BEST_LIST, LEARN_LIST, RESIGN_LIST, selectBest, selectLearn, selectResign } from './shortlist';
import { engineBlockedReason, loadEngine } from './worker';

export { ENGINE_CREDIT, STOCKFISH_LICENCE_PATH, STOCKFISH_SOURCE_URL } from './credit';
export { disposeEngine, engineBlockedReason, loadEngine, warmUpEngine } from './worker';

/** Wall-clock budget for both passes (spec v2 section 6). */
export const ENGINE_BUDGET_MS = 90000;

const results = new Map<string, EngineResult>();
/** Engine results of the games analysed in the last run, by game id (short-list games only). */
export const getEngineResults = (): ReadonlyMap<string, EngineResult> => results;

const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Engine stage: cards 13 Best game, 14 Game to learn from and the "resigned in a winning position"
 * line of card 12. Runs in the background after "ready" and never throws.
 *
 * 1. Short lists from the replays (no engine needed); card 13 gets its no-engine fallback at once.
 * 2. Stockfish in its own worker: pass 1 scan, pass 2 deep on key positions, within a 90 s budget.
 * 3. Cards are upgraded as each game finishes. Unavailable engine: card 13 stays on the fallback, card 14 stays null.
 */
export async function runEngine(ctx: StageContext): Promise<void> {
  const setBackground = (patch: Partial<BackgroundStats>) => ctx.update({ background: { ...ctx.getStats().background, ...patch } });
  try {
    results.clear();
    const games: Game[] = ctx.accounts.flatMap((a) => a.games);
    const [best, learn, resign] = [
      (await selectBest(games, getReplay, nextTick)).slice(0, BEST_LIST),
      (await selectLearn(games, getReplay, nextTick)).slice(0, LEARN_LIST),
      (await selectResign(games, getReplay, nextTick)).slice(0, RESIGN_LIST),
    ];
    const fallback = fallbackBest(best);
    if (fallback) ctx.update({ bestGame: fallback });

    if (ctx.signal.aborted) return;
    const total = best.length + learn.length + resign.length;
    if (engineBlockedReason() !== null) return setBackground({ engine: 'unavailable', engineProgress: null });
    if (total === 0) return setBackground({ engine: 'done', engineProgress: null });

    setBackground({ engine: 'running', engineProgress: { done: 0, total } });
    const engine = await loadEngine();
    if (!engine) return setBackground({ engine: 'unavailable', engineProgress: null });
    const startedAt = Date.now();
    const ctl: Control = {
      evaluator: engine,
      stop: () => ctx.signal.aborted || Date.now() - startedAt > ENGINE_BUDGET_MS || !engine.ok,
    };
    const outcome = await runPlan({
      best,
      learn,
      resign,
      ctl,
      getReplay,
      onProgress: (done, t) => setBackground({ engine: 'running', engineProgress: { done, total: t } }),
      onBest: (bestGame) => ctx.update({ bestGame }),
      onLearn: (l) => ctx.update({ learn: l }),
      onResign: (resignedWinning) => {
        const shame = ctx.getStats().shame;
        if (shame) ctx.update({ shame: { ...shame, resignedWinning } });
      },
      onResult: (id, r) => results.set(id, r),
    });
    // A run that produced nothing before the budget or a worker failure counts as unavailable.
    setBackground({ engine: outcome.analysed > 0 || !outcome.stopped ? 'done' : 'unavailable', engineProgress: null });
  } catch {
    if (!ctx.signal.aborted) setBackground({ engine: 'unavailable', engineProgress: null });
  }
}
