import { replayGame, type ReplayInput } from './replay';
import type { Replay } from './types';

/** Web Worker: replays batches of games off the main thread (see replayRunner.ts). */
export interface ReplayRequest {
  batch: number;
  games: ReplayInput[];
}
export interface ReplayResponse {
  batch: number;
  replays: Replay[];
}

self.onmessage = (e: MessageEvent<ReplayRequest>) => {
  const replays = e.data.games.map((g) => replayGame(g));
  const response: ReplayResponse = { batch: e.data.batch, replays };
  (self as unknown as Worker).postMessage(response, replays.map((r) => r.materialTrack.buffer));
};
