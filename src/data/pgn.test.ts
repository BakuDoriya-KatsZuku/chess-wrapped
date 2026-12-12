import { describe, expect, it } from 'vitest';
import { parseClock, parsePgn, pgnUtcToMs } from './pgn';

const PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[UTCDate "2026.11.03"]
[UTCTime "15:15:10"]
[White "alice"]
[Black "bob"]
[Result "1-0"]

1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:58.1]} 2. Qh5 (2. Nf3 Nc6) 2... Nc6 {[%clk 0:02:55]} 3. Bc4 Nf6?? 4. Qxf7# {[%clk 0:02:50.5]} 1-0`;

describe('parsePgn', () => {
  it('reads headers, moves without check marks or annotations, and clocks per ply', () => {
    const p = parsePgn(PGN);
    expect(p.headers.White).toBe('alice');
    expect(p.headers.UTCTime).toBe('15:15:10');
    expect(p.moves).toEqual(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7']);
    expect(p.clocks).toEqual([179.9, 178.1, null, 175, null, null, 170.5]);
  });

  it('skips nested variations', () => {
    const p = parsePgn('1. e4 (1. d4 d5 (1... Nf6 2. c4)) 1... c5 *');
    expect(p.moves).toEqual(['e4', 'c5']);
  });
});

describe('parseClock / pgnUtcToMs', () => {
  it('parses h:mm:ss with decimals', () => {
    expect(parseClock('[%clk 1:02:03.5]')).toBe(3723.5);
    expect(parseClock('no clock')).toBeNull();
  });
  it('parses UTC date and time', () => {
    expect(pgnUtcToMs('2026.11.03', '15:15:10')).toBe(Date.UTC(2026, 10, 3, 15, 15, 10));
    expect(pgnUtcToMs(undefined, '15:15:10')).toBeNull();
  });
});
