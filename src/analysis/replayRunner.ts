import type { Game } from '../data/types';
import { replayGame, type ReplayInput } from './replay';
import type { Replay } from './types';
import type { ReplayRequest, ReplayResponse } from './replay.worker';

const BATCH = 80;
/** Longest stretch the main thread may stay busy before yielding (fallback path). */
const SLICE_MS = 30;

export interface ReplayRunOptions {
  signal?: AbortSignal;
  /** Called with the number of games replayed so far. */
  onProgress?: (done: number, total: number) => void;
  /** Worker count; 0 forces the main-thread fallback. Default: up to 3, from hardwareConcurrency. */
  workers?: number;
}

const slim = (g: ReplayInput): ReplayInput => ({
  moves: g.moves,
  color: g.color,
  result: g.result,
  userRatingBefore: g.userRatingBefore,
  userFinalClockSec: g.userFinalClockSec,
  opponent: { rating: g.opponent.rating, isComputer: g.opponent.isComputer },
});

const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Replays many games without freezing the UI. Uses a small pool of Web Workers (replay.worker.ts);
 * where Workers are missing or fail, it replays on the main thread in slices of about 30 ms with a
 * yield between slices. Resolves with game.id -> Replay. Never rejects (aborting returns what is done).
 */
export async function replayMany(games: Game[], opts: ReplayRunOptions = {}): Promise<Map<string, Replay>> {
  const result = new Map<string, Replay>();
  const total = games.length;
  const batches: Game[][] = [];
  for (let i = 0; i < total; i += BATCH) batches.push(games.slice(i, i + BATCH));
  let next = 0;
  let done = 0;
  const finish = (batch: Game[], replays: Replay[]) => {
    batch.forEach((g, i) => result.set(g.id, replays[i]));
    done += batch.length;
    opts.onProgress?.(done, total);
  };
  const aborted = () => opts.signal?.aborted === true;
  const failed: Game[][] = [];

  const wantWorkers = opts.workers ?? Math.min(3, Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));
  const canWork = typeof Worker !== 'undefined' && wantWorkers > 0 && batches.length > 1;
  if (canWork) {
    const runWorker = () => new Promise<void>((resolve) => {
      let worker: Worker;
      try {
        worker = new Worker(new URL('./replay.worker.ts', import.meta.url), { type: 'module' });
      } catch {
        resolve();
        return;
      }
      let current: Game[] | null = null;
      let currentId = -1;
      const stop = () => {
        worker.terminate();
        resolve();
      };
      const feed = () => {
        if (aborted() || next >= batches.length) return stop();
        currentId = next++;
        current = batches[currentId];
        const req: ReplayRequest = { batch: currentId, games: current.map(slim) };
        worker.postMessage(req);
      };
      worker.onmessage = (e: MessageEvent<ReplayResponse>) => {
        if (current) finish(current, e.data.replays);
        current = null;
        feed();
      };
      worker.onerror = () => {
        if (current) failed.push(current);
        stop();
      };
      feed();
    });
    await Promise.all(Array.from({ length: Math.min(wantWorkers, batches.length) }, runWorker));
  }

  // Main-thread path: batches no worker handled (no Worker support, or a worker died).
  const rest = [...failed, ...batches.slice(next)];
  if (rest.length && !aborted()) {
    let sliceStart = performance.now();
    for (const batch of rest) {
      const replays: Replay[] = [];
      for (const g of batch) {
        replays.push(replayGame(g));
        if (performance.now() - sliceStart >= SLICE_MS) {
          await yieldToMain();
          sliceStart = performance.now();
          if (aborted()) break;
        }
      }
      if (aborted()) break;
      finish(batch, replays);
    }
  }
  return result;
}
