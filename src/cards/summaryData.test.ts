import { describe, expect, it } from 'vitest';
import { shortOpening, topPiece } from './summaryData';

describe('summary tiles', () => {
  it('shortens common opening names only', () => {
    expect(shortOpening('Italian Game')).toBe('Italian');
    expect(shortOpening('Sicilian Defense')).toBe('Sicilian');
    expect(shortOpening('French Defence')).toBe('French');
    expect(shortOpening('Reti')).toBe('Reti');
    expect(shortOpening("King's Indian Attack")).toBe("King's Indian Attack");
  });

  it('picks the most moved non-pawn piece', () => {
    const shares = { P: 40, N: 19, B: 16, R: 13, Q: 12, K: 6, castle: 3 };
    expect(topPiece(shares)?.name).toBe('Knight');
    expect(topPiece({ ...shares, Q: 25 })?.name).toBe('Queen');
  });

  it('returns null without shares or when no piece moved', () => {
    expect(topPiece(undefined)).toBeNull();
    expect(topPiece({ P: 100, N: 0, B: 0, R: 0, Q: 0, K: 0, castle: 0 })).toBeNull();
  });
});
