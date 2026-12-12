import { describe, expect, it } from 'vitest';
import type { Puzzle } from './pack';
import { mulberry32, pickPuzzle } from './pick';

const make = (id: string, rating: number): Puzzle => ({ id, fen: '', moves: [], rating, themes: [] });
/** One puzzle per 25 rating points from 400 to 2800. */
const PACK = Array.from({ length: 97 }, (_, i) => make(`p${i}`, 400 + i * 25));

describe('pickPuzzle', () => {
  it('stays within +/-150 of the target', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const p = pickPuzzle(PACK, 1500, new Set(), mulberry32(seed));
      expect(p).not.toBeNull();
      expect(Math.abs(p!.rating - 1500)).toBeLessThanOrEqual(150);
    }
  });

  it('never repeats a seen puzzle', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 13; i++) {
      const p = pickPuzzle(PACK, 1500, seen, mulberry32(i))!;
      expect(seen.has(p.id)).toBe(false);
      seen.add(p.id);
    }
  });

  it('widens the window when the band is used up', () => {
    const inBand = PACK.filter((p) => Math.abs(p.rating - 1500) <= 150).map((p) => p.id);
    const p = pickPuzzle(PACK, 1500, new Set(inBand), mulberry32(3))!;
    expect(p).not.toBeNull();
    expect(Math.abs(p.rating - 1500)).toBeGreaterThan(150);
    expect(Math.abs(p.rating - 1500)).toBeLessThanOrEqual(200);
  });

  it('works at the ends of the pack', () => {
    expect(pickPuzzle(PACK, 400, new Set(), mulberry32(1))!.rating).toBeLessThanOrEqual(550);
    expect(pickPuzzle(PACK, 2800, new Set(), mulberry32(1))!.rating).toBeGreaterThanOrEqual(2650);
  });

  it('returns null only when everything was seen', () => {
    expect(pickPuzzle(PACK, 1500, new Set(PACK.map((p) => p.id)), mulberry32(1))).toBeNull();
  });

  it('is deterministic for a seed', () => {
    const a = pickPuzzle(PACK, 1200, new Set(), mulberry32(42))!.id;
    const b = pickPuzzle(PACK, 1200, new Set(), mulberry32(42))!.id;
    expect(a).toBe(b);
  });
});
