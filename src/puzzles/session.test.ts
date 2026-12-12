import { describe, expect, it } from 'vitest';
import { puzzleMeme } from './memes';
import type { Puzzle } from './pack';
import { nextTarget, recordResult, sessionStats, startSession } from './session';

const pz = (id: string, rating: number, themes: string[] = []): Puzzle => ({ id, fen: '', moves: [], rating, themes });

describe('puzzle session', () => {
  it('starts at 1200 and has nothing to report', () => {
    const s = startSession();
    expect(s.rating).toBe(1200);
    expect(sessionStats(s)).toBeNull();
  });

  it('tracks rating, best, streak and the result log', () => {
    let s = startSession(1500);
    s = recordResult(s, pz('a', 1500), true, 'n');
    expect(s.rating).toBe(1524);
    expect(s.streak).toBe(1);
    s = recordResult(s, pz('b', 1520), true, 'q');
    expect(s.streak).toBe(2);
    expect(nextTarget(s)).toBe(s.rating + 100);
    const peak = s.rating;
    s = recordResult(s, pz('c', 1600), false, 'r');
    expect(s.streak).toBe(0);
    expect(nextTarget(s)).toBe(s.rating - 100);
    expect(s.best).toBe(peak);
    expect(sessionStats(s)).toEqual({
      solved: 2,
      tried: 3,
      rating: s.rating,
      bestRating: peak,
      log: [
        { id: 'a', solved: true, piece: 'n' },
        { id: 'b', solved: true, piece: 'q' },
        { id: 'c', solved: false, piece: 'r' },
      ],
    });
  });

  it('maps meme themes to bank moments', () => {
    expect(puzzleMeme(pz('a', 1, ['fork', 'enPassant']))?.ref).toBe('C1');
    expect(puzzleMeme(pz('a', 1, ['underPromotion']))?.ref).toBe('C3');
    expect(puzzleMeme(pz('a', 1, ['rookSacrifice', 'sacrifice']))?.ref).toBe('B10');
    expect(puzzleMeme(pz('a', 1, ['fork']))).toBeNull();
  });
});
