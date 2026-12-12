import { describe, expect, it } from 'vitest';
import { gameAccuracy, mateToCp, moveAccuracy, winPct } from './accuracy';

describe('win %', () => {
  it('is 50 at 0 cp and symmetric', () => {
    expect(winPct(0)).toBe(50);
    expect(winPct(250) + winPct(-250)).toBeCloseTo(100, 9);
  });
  it('matches the Lichess curve', () => {
    expect(winPct(100)).toBeCloseTo(59.1, 1);
    expect(winPct(300)).toBeCloseTo(75.1, 1);
    expect(winPct(-200)).toBeCloseTo(32.4, 1);
  });
  it('clamps centipawns at +/-1000 and treats mate as 0 or 100', () => {
    expect(winPct(5000)).toBeCloseTo(winPct(1000), 9);
    expect(winPct(mateToCp(3))).toBe(100);
    expect(winPct(mateToCp(-2))).toBe(0);
  });
});

describe('mate scores', () => {
  it('maps mate in N to +/-(10000 - n)', () => {
    expect(mateToCp(2)).toBe(9998);
    expect(mateToCp(-2)).toBe(-9998);
    expect(mateToCp(0)).toBe(-10000);
  });
});

describe('move and game accuracy', () => {
  it('a move that keeps the win % scores about 100', () => {
    expect(moveAccuracy(60, 60)).toBeCloseTo(100, 3);
    expect(moveAccuracy(60, 65)).toBe(100);
  });
  it('drops with the win % loss (Lichess formula)', () => {
    expect(moveAccuracy(80, 70)).toBeCloseTo(103.1668 * Math.exp(-0.4354) - 3.1669, 6);
    expect(moveAccuracy(80, 70)).toBeCloseTo(63.6, 1);
    expect(moveAccuracy(90, 10)).toBeLessThan(5);
  });
  it('is capped to 0-100', () => {
    expect(moveAccuracy(0, 100)).toBe(100);
    expect(moveAccuracy(100, 0)).toBeGreaterThanOrEqual(0);
  });
  it('game accuracy is the mean of the move accuracies', () => {
    expect(gameAccuracy([100, 80, 60])).toBe(80);
    expect(gameAccuracy([])).toBeNull();
  });
});
