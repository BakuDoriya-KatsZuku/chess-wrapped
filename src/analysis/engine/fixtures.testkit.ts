import type { Game } from '../../data/types';
import type { Replay } from '../types';

/** Morphy vs. Duke of Brunswick and Count Isouard, 1858 (the user plays White and mates). */
export const OPERA_MOVES = [
  'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6',
  'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7',
  'Qb8+', 'Nxb8', 'Rd8#',
];

export function mkGame(over: Partial<Game> = {}): Game {
  return {
    id: 'g1',
    platform: 'lichess',
    url: 'https://lichess.org/g1',
    startMs: 1,
    endMs: 2,
    durationSec: 300,
    speed: 'blitz',
    rated: true,
    color: 'white',
    result: 'win',
    endReason: 'checkmate',
    userRatingBefore: 1500,
    userRatingAfter: 1510,
    opponent: { name: 'opp', rating: 1500, isComputer: false },
    openingFamily: 'Philidor Defense',
    moves: OPERA_MOVES,
    userFinalClockSec: null,
    timeControl: null,
    clocksCs: null,
    accuracy: null,
    serverEvalsCp: null,
    ...over,
  };
}

export function mkReplay(over: { sacrificePlies?: number[]; material?: number[]; broken?: boolean } = {}): Replay {
  return {
    sacrificePlies: over.sacrificePlies ?? [],
    materialTrack: Int8Array.from(over.material ?? [0]),
    broken: over.broken ?? false,
  } as unknown as Replay;
}
