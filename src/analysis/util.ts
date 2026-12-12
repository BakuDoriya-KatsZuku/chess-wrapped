import type { Game } from '../data/types';
import type { GameRef } from '../stats/sections';
import type { Replay } from './types';

export type ReplayMap = Map<string, Replay>;

/** A replay that carries usable board facts (it replayed and had moves). */
export const usable = (r: Replay | undefined | null): r is Replay => r != null && !r.broken && r.plies > 0;

export function gameRef(g: Game): GameRef {
  return {
    id: g.id,
    url: g.url,
    platform: g.platform,
    speed: g.speed,
    color: g.color,
    ms: g.endMs,
    opponent: g.opponent.name,
    opponentRating: g.opponent.rating,
  };
}

export const pct = (part: number, whole: number): number => (whole > 0 ? (part / whole) * 100 : 0);
export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Games with a usable replay, in input order. */
export function withReplays(games: Game[], replays: ReplayMap): Array<{ game: Game; replay: Replay }> {
  const out: Array<{ game: Game; replay: Replay }> = [];
  for (const game of games) {
    const replay = replays.get(game.id);
    if (usable(replay)) out.push({ game, replay });
  }
  return out;
}
