import { describe, expect, it } from 'vitest';
import { lichessEnd, lichessSpeed, normalizeLichessGame, type LiGame } from './lichess';
import type { Game } from './types';

const base: LiGame = {
  id: 'abcd1234',
  rated: true,
  variant: 'standard',
  speed: 'blitz',
  createdAt: Date.UTC(2026, 2, 14, 21, 0, 0),
  lastMoveAt: Date.UTC(2026, 2, 14, 21, 6, 0),
  status: 'outoftime',
  players: {
    white: { user: { name: 'Alice', id: 'alice' }, rating: 1700, ratingDiff: 6 },
    black: { user: { name: 'Bob', id: 'bob' }, rating: 1750, ratingDiff: -6 },
  },
  winner: 'white',
  opening: { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' },
  moves: 'e4 c5 Nf3 d6 Bb5+ Bd7',
  clocks: [18003, 18003, 17500, 17000, 200, 16000],
};

describe('lichess mapping', () => {
  it('maps speeds', () => {
    expect(lichessSpeed('ultraBullet')).toBe('bullet');
    expect(lichessSpeed('classical')).toBe('classical');
    expect(lichessSpeed('correspondence')).toBe('daily');
  });
  it('maps statuses', () => {
    expect(lichessEnd('mate', 'black', 'white')).toEqual({ result: 'loss', endReason: 'checkmate' });
    expect(lichessEnd('timeout', 'white', 'white')).toEqual({ result: 'win', endReason: 'abandon' });
    expect(lichessEnd('stalemate', undefined, 'white')).toEqual({ result: 'draw', endReason: 'draw' });
  });
});

describe('normalizeLichessGame', () => {
  it('normalizes from the user side', () => {
    const g = normalizeLichessGame(base, 'alice') as Game;
    expect(g).toMatchObject({
      id: 'li:abcd1234', color: 'white', result: 'win', endReason: 'timeout', speed: 'blitz',
      userRatingBefore: 1700, userRatingAfter: 1706, durationSec: 360,
      openingFamily: 'Sicilian Defense', userFinalClockSec: 2,
    });
    expect(g.moves).toEqual(['e4', 'c5', 'Nf3', 'd6', 'Bb5', 'Bd7']);
    expect(g.clocksCs).toEqual(base.clocks);
    expect(g.opponent).toEqual({ name: 'Bob', rating: 1750, isComputer: false, isAnonymous: false, aiLevel: null });
  });
  it('flags computer opponents', () => {
    const g = normalizeLichessGame({ ...base, players: { ...base.players, black: { aiLevel: 5 } } }, 'alice') as Game;
    expect(g.opponent).toEqual({ name: 'Stockfish level 5', rating: null, isComputer: true, isAnonymous: false, aiLevel: 5 });
  });
  it('flags anonymous guests', () => {
    const g = normalizeLichessGame({ ...base, players: { ...base.players, black: { rating: 1500 } } }, 'alice') as Game;
    expect(g.opponent.isAnonymous).toBe(true);
  });
  it('skips aborted games and keeps variants apart', () => {
    expect(normalizeLichessGame({ ...base, status: 'aborted' }, 'alice')).toBeNull();
    expect(normalizeLichessGame({ ...base, variant: 'atomic' }, 'alice')).toEqual({ platform: 'lichess', variant: 'atomic', color: 'white', result: 'win' });
  });
});
