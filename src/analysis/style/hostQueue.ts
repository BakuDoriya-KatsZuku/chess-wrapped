import type { Platform } from '../../data/types';

/**
 * One request at a time per host (spec v2 section 10). Lichess and Chess.com each get a queue; the
 * two queues run at the same time. Opponent fetches use it; other late fetches (compare with a
 * friend) can join the same queue with `enqueue`. A task that throws does not block the queue.
 */
const tails = new Map<Platform, Promise<unknown>>();

export function enqueue<T>(platform: Platform, task: () => Promise<T>): Promise<T> {
  const prev = tails.get(platform) ?? Promise.resolve();
  const run = prev.then(task, task);
  tails.set(platform, run.catch(() => undefined));
  return run;
}
