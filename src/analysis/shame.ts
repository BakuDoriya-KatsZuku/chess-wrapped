import type { Game } from '../data/types';
import type { ShameStats } from '../stats/sections';
import { gameRef, usable, type ReplayMap } from './util';

/** Number of card 12 lines with a value above 0 (the card needs 2; lines at 0 are hidden). */
export function shameLineCount(s: ShameStats | null): number {
  if (!s) return 0;
  return (s.shortestLoss ? 1 : 0) + (s.queensHung > 0 ? 1 : 0) + (s.stalematedWon > 0 ? 1 : 0)
    + ((s.lostToSf1 ?? 0) > 0 ? 1 : 0) + ((s.resignedWinning?.count ?? 0) > 0 ? 1 : 0);
}

/**
 * Card 12 Hall of shame, replay lines (spec v2). `hasLichess` is true when one of the accounts is a Lichess
 * account (the Stockfish level 1 line is Lichess only). `resignedWinning` belongs to the engine stage
 * and stays null here. Returns null when no line has a value.
 */
export function computeShame(games: Game[], replays: ReplayMap, hasLichess: boolean): ShameStats | null {
  let shortest: { game: Game; moves: number } | null = null;
  let queensHung = 0;
  let stalematedWon = 0;
  let lostToSf1 = 0;
  for (const g of [...games].sort((a, b) => a.endMs - b.endMs)) {
    const r = replays.get(g.id);
    if (g.result === 'loss' && (g.endReason === 'checkmate' || g.endReason === 'resign') && usable(r) && r.userMoves >= 2) {
      if (!shortest || r.userMoves < shortest.moves) shortest = { game: g, moves: r.userMoves };
    }
    if (g.result === 'loss' && g.platform === 'lichess' && g.opponent.aiLevel === 1) lostToSf1++;
    if (!usable(r)) continue;
    if (r.queenHungPly != null) queensHung++;
    if (g.result === 'draw' && r.stalemateByUser && r.materialTrack[r.plies - 1] >= 5) stalematedWon++;
  }
  const stats: ShameStats = {
    shortestLoss: shortest ? { ...gameRef(shortest.game), moves: shortest.moves } : null,
    queensHung,
    stalematedWon,
    lostToSf1: hasLichess ? lostToSf1 : null,
    resignedWinning: null,
  };
  return shameLineCount(stats) > 0 ? stats : null;
}
