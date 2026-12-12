import { describe, expect, it } from 'vitest';
import { familyFromMoves, familyFromName } from './openings';

describe('openings', () => {
  it('takes the family from a Lichess name', () => {
    expect(familyFromName('Sicilian Defense: Najdorf Variation')).toBe('Sicilian Defense');
    expect(familyFromName('London System, with Bd3')).toBe('London System');
    expect(familyFromName(undefined)).toBeNull();
  });
  it('finds the family by the longest move prefix', () => {
    expect(familyFromMoves(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'])).toBe('Sicilian Defense');
    expect(familyFromMoves(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])).toBe('Italian Game');
    expect(familyFromMoves([])).toBeNull();
  });
});
