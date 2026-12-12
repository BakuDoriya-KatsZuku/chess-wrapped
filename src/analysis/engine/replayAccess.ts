import type { Game } from '../../data/types';
import { replayGame } from '../replay';
import type { Replay } from '../types';

const cache = new WeakMap<Game, Replay>();

/** Replay of one game for the short-list filters (memoised per game object; chess.js pass, a few ms). */
export function getReplay(game: Game): Replay | null {
  let r = cache.get(game);
  if (!r) {
    r = replayGame(game);
    cache.set(game, r);
  }
  return r;
}
