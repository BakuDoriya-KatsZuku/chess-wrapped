import type { StageContext } from '../../app/pipeline';
import type { Game } from '../../data/types';
import type { BackgroundState } from '../../stats/sections';
import { replayGame } from '../replay';
import type { StyleProfile } from '../types';
import { loadChampions, loadStyleNorms, matchChampions } from './champion';
import { buildProfile } from './features';
import { computeKryptonite } from './kryptonite';
import { loadOpponent, opponentWindow, selectCandidates } from './opponents';
import { computePercentiles, loadBenchmark } from './percentiles';
import { pickTwin, type FetchedOpponent } from './twin';
import { makeYielder } from './yield';

/**
 * Style stage (spec v2 sections 5, 8, 10). Order: percentile lines and kryptonite (instant), champion
 * match (one replay pass over the user's games), then the opponent fetch for the twin in the
 * background. Never throws; stops quietly when `ctx.signal` aborts.
 */

/** The user's style profile from all standard games of all accounts, replayed in chunks so the UI stays alive. */
export async function userProfile(games: Game[], signal: AbortSignal): Promise<StyleProfile> {
  const maybeYield = makeYielder();
  const inputs = [];
  for (const game of games) {
    if (signal.aborted) break;
    inputs.push({ game, replay: replayGame(game) });
    await maybeYield();
  }
  return buildProfile(inputs);
}

export async function runStyle(ctx: StageContext): Promise<void> {
  const setOpponents = (opponents: BackgroundState, done = 0, total = 0) =>
    ctx.update({ background: { ...ctx.getStats().background, opponents, opponentsProgress: opponents === 'running' ? { done, total } : null } });
  try {
    const games = ctx.accounts.flatMap((a) => a.games);
    const candidates = selectCandidates(games);
    if (candidates.length > 0) setOpponents('running', 0, candidates.length);
    else setOpponents('done');

    // Instant parts: percentile lines (static benchmark) and kryptonite (own games).
    try {
      const bench = await loadBenchmark();
      if (bench && !ctx.signal.aborted) {
        const percentiles = computePercentiles(ctx.getStats(), bench);
        if (percentiles) ctx.update({ percentiles });
      }
    } catch {
      /* the percentile lines stay hidden */
    }
    try {
      const kryptonite = computeKryptonite(games);
      if (kryptonite && !ctx.signal.aborted) ctx.update({ kryptonite });
    } catch {
      /* the kryptonite card stays hidden */
    }
    if (ctx.signal.aborted) return;

    // The user's style profile, then the champion match (static files, no network).
    let user: StyleProfile | null = null;
    let norms: Awaited<ReturnType<typeof loadStyleNorms>> = null;
    try {
      user = await userProfile(games, ctx.signal);
      norms = await loadStyleNorms();
      const data = await loadChampions();
      if (user && norms && data && !ctx.signal.aborted) {
        const champion = matchChampions(user, norms, data);
        if (champion) ctx.update({ champion });
      }
    } catch {
      /* the champion card stays hidden */
    }
    if (ctx.signal.aborted) return;

    // Opponents in the background: one request at a time per host, hosts in parallel.
    if (candidates.length === 0) return;
    if (!user || !norms || user.games === 0) {
      setOpponents('unavailable');
      return;
    }
    const win = opponentWindow(ctx.getStats().year);
    const fetched: FetchedOpponent[] = [];
    let done = 0;
    let failed = 0;
    const stopped = new Set<string>();
    const lanes = new Map<string, typeof candidates>();
    for (const c of candidates) lanes.set(c.platform, [...(lanes.get(c.platform) ?? []), c]);
    await Promise.all(
      [...lanes.entries()].map(async ([platform, list]) => {
        for (const c of list) {
          if (ctx.signal.aborted) return;
          if (stopped.has(platform)) {
            failed++;
          } else {
            const out = await loadOpponent(c, ctx.getStats().year, win, ctx.signal);
            if (out.kind === 'profile') fetched.push({ candidate: c, profile: out.profile });
            else {
              failed++;
              if (out.kind === 'stop') stopped.add(platform);
            }
          }
          done++;
          if (!ctx.signal.aborted) setOpponents('running', done, candidates.length);
        }
      }),
    );
    if (ctx.signal.aborted) return;
    const twin = pickTwin(user, fetched, norms);
    ctx.update({ twin, background: { ...ctx.getStats().background, opponents: fetched.length === 0 && failed > 0 ? 'unavailable' : 'done', opponentsProgress: null } });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' || ctx.signal.aborted) return;
    try {
      setOpponents('unavailable');
    } catch {
      /* nothing left to do */
    }
  }
}
