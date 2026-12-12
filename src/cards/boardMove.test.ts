import { describe, expect, it } from 'vitest';
import { accepts, fenInfo, legalTargets, moveLabel, ownsSquare, parseUci, pieceAt, play, resolveSan } from './boardMove';

const BLACK_TO_MOVE = 'r4rk1/pp3ppp/2p5/4q3/4P3/2N5/PPP2QPP/R4RK1 b - - 0 28';
const ITALIAN = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7';

describe('fenInfo and labels', () => {
  it('reads side and move number', () => {
    expect(fenInfo(BLACK_TO_MOVE)).toEqual({ turn: 'black', moveNo: 28 });
    expect(fenInfo(ITALIAN)).toEqual({ turn: 'white', moveNo: 7 });
  });
  it('defaults on a bare placement', () => {
    expect(fenInfo('8/8/8/8/8/8/8/8')).toEqual({ turn: 'white', moveNo: 1 });
  });
  it('labels White and Black moves', () => {
    expect(moveLabel(fenInfo(ITALIAN), 'Bxf7+')).toBe('7.Bxf7+');
    expect(moveLabel(fenInfo(BLACK_TO_MOVE), 'Qc5')).toBe('28...Qc5');
  });
});

describe('resolveSan and parseUci', () => {
  it('finds the squares of a legal SAN move', () => {
    expect(resolveSan(ITALIAN, 'Bxf7+')).toMatchObject({ from: 'c4', to: 'f7' });
  });
  it('returns null for illegal or garbage moves, never throws', () => {
    expect(resolveSan(ITALIAN, 'Qh5')).toBeNull();
    expect(resolveSan('not a fen', 'e4')).toBeNull();
    expect(resolveSan(ITALIAN, '???')).toBeNull();
  });
  it('parses UCI with and without promotion', () => {
    expect(parseUci('e5c5')).toEqual({ from: 'e5', to: 'c5', promotion: undefined });
    expect(parseUci('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
    expect(parseUci('zz')).toBeNull();
  });
});

describe('puzzle helpers', () => {
  it('lists legal targets and ownership', () => {
    expect(legalTargets(BLACK_TO_MOVE, 'e5')).toContain('c5');
    expect(legalTargets(BLACK_TO_MOVE, 'e5')).toContain('d4');
    expect(legalTargets(BLACK_TO_MOVE, 'e4')).toEqual([]);
    expect(ownsSquare(BLACK_TO_MOVE, 'e5')).toBe(true);
    expect(ownsSquare(BLACK_TO_MOVE, 'e4')).toBe(false);
    expect(ownsSquare(BLACK_TO_MOVE, 'a5')).toBe(false);
  });
  it('plays a move and reports illegal ones as null', () => {
    const r = play(BLACK_TO_MOVE, 'e5', 'c5');
    expect(r).toMatchObject({ uci: 'e5c5', san: 'Qc5' });
    expect(play(BLACK_TO_MOVE, 'e5', 'e1')).toBeNull();
  });
  it('accepts the best move and listed alternatives only', () => {
    expect(accepts(['e5c5'], 'e5c5')).toBe(true);
    expect(accepts(['e5c5', 'e5b5'], 'e5b5')).toBe(true);
    expect(accepts(['e5c5'], 'e5d4')).toBe(false);
    expect(accepts(['e7e8q'], 'e7e8')).toBe(true);
    expect(accepts(['e7e8n'], 'e7e8q')).toBe(false);
  });
  it('names the piece on a square', () => {
    expect(pieceAt(BLACK_TO_MOVE, 'e5')).toBe('queen');
    expect(pieceAt(BLACK_TO_MOVE, 'a3')).toBeNull();
  });
});
