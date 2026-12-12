import { describe, expect, it } from 'vitest';
import { beats, topShare } from './percentile';

describe('percentile copy', () => {
  it('turns "more than p%" into "top (100 - p)%"', () => {
    expect(topShare(94)).toBe(6);
    expect(topShare(88)).toBe(12);
    expect(topShare(50)).toBe(50);
  });
  it('never says top 0% or top 100%', () => {
    expect(topShare(100)).toBe(1);
    expect(topShare(99.6)).toBe(1);
    expect(topShare(0)).toBe(99);
  });
  it('rounds and clamps the beaten share', () => {
    expect(beats(61.4)).toBe(61);
    expect(beats(100)).toBe(99);
    expect(beats(0)).toBe(1);
  });
});
