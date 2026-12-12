import { describe, expect, it } from 'vitest';
import { K_FACTOR, expectedScore, targetRating, updateRating } from './elo';

describe('puzzle Elo', () => {
  it('uses K = 48', () => {
    expect(K_FACTOR).toBe(48);
  });

  it('expects 50% against an equal rating and favours the higher rating', () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5);
    expect(expectedScore(1900, 1500)).toBeCloseTo(0.909, 2);
    expect(expectedScore(1500, 1900)).toBeCloseTo(0.091, 2);
    expect(expectedScore(1700, 1500) + expectedScore(1500, 1700)).toBeCloseTo(1);
  });

  it('moves a rating by K * (score - expected)', () => {
    expect(updateRating(1500, 1500, true)).toBe(1524);
    expect(updateRating(1500, 1500, false)).toBe(1476);
    // Beating a much harder puzzle pays almost the whole K; missing an easy one costs almost all of it.
    expect(updateRating(1200, 1600, true)).toBe(1200 + Math.round(48 * (1 - expectedScore(1200, 1600))));
    expect(updateRating(1600, 1200, false)).toBe(1600 - Math.round(48 * expectedScore(1600, 1200)));
  });

  it('gains less for an easy puzzle than for a hard one', () => {
    expect(updateRating(1500, 1300, true) - 1500).toBeLessThan(updateRating(1500, 1700, true) - 1500);
  });

  it('keeps the rating between 400 and 3000', () => {
    expect(updateRating(400, 3000, false)).toBeGreaterThanOrEqual(400);
    expect(updateRating(3000, 400, true)).toBeLessThanOrEqual(3000);
  });

  it('aims +100 after two solves in a row and -100 after a miss', () => {
    expect(targetRating(1500, 0, false)).toBe(1500);
    expect(targetRating(1500, 1, false)).toBe(1500);
    expect(targetRating(1500, 2, false)).toBe(1600);
    expect(targetRating(1500, 5, false)).toBe(1600);
    expect(targetRating(1500, 0, true)).toBe(1400);
    expect(targetRating(420, 0, true)).toBe(400);
  });
});
