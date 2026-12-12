import { Chess } from 'chess.js';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { THEME_LABEL, parsePack, type Puzzle } from './pack';
import { PuzzleRun } from './solve';

const FILE = new URL('../../public/puzzles/pack.json', import.meta.url);
const raw = readFileSync(FILE, 'utf8');
const puzzles: Puzzle[] = parsePack(JSON.parse(raw));

describe('puzzle pack', () => {
  it('is the documented format and size', () => {
    const json = JSON.parse(raw);
    expect(json.v).toBe(1);
    expect(json.source).toMatch(/Lichess/);
    expect(puzzles.length).toBeGreaterThanOrEqual(1500);
    expect(puzzles.length).toBeLessThanOrEqual(2000);
    expect(statSync(FILE).size).toBeLessThan(300_000);
    expect(gzipSync(raw).length).toBeLessThan(120_000);
  });

  it('rejects unknown formats', () => {
    expect(() => parsePack({ v: 2, puzzles: [] })).toThrow();
    expect(() => parsePack(null)).toThrow();
  });

  it('has about 75 puzzles in each 100-point band from 400 to 2800', () => {
    const bands = new Map<number, number>();
    for (const p of puzzles) bands.set(Math.floor(p.rating / 100) * 100, (bands.get(Math.floor(p.rating / 100) * 100) ?? 0) + 1);
    for (let b = 400; b <= 2800; b += 100) expect(bands.get(b), `band ${b}`).toBeGreaterThanOrEqual(60);
    expect([...bands.keys()].every((b) => b >= 400 && b <= 2800)).toBe(true);
  });

  it('is sorted by rating with unique ids', () => {
    expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].rating).toBeGreaterThanOrEqual(puzzles[i - 1].rating);
  });

  it('mixes themes, including the fun ones', () => {
    const count = (t: string) => puzzles.filter((p) => p.themes.includes(t)).length;
    for (const t of ['mateIn1', 'mateIn2', 'fork', 'pin', 'skewer', 'sacrifice', 'endgame', 'enPassant', 'underPromotion', 'smotheredMate', 'rookSacrifice']) {
      expect(count(t), t).toBeGreaterThan(10);
    }
    for (const p of puzzles) for (const t of p.themes) expect(THEME_LABEL[t], t).toBeDefined();
  });

  it('plays every solution line legally and ends it on the player\'s move', () => {
    for (const p of puzzles) {
      expect(p.moves.length % 2, p.id).toBe(0);
      const chess = new Chess(p.fen);
      for (const m of p.moves) {
        expect(() => chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }), `${p.id} ${m}`).not.toThrow();
      }
    }
  }, 30_000);

  it('is solved by its own solution through PuzzleRun', () => {
    for (const p of puzzles) {
      const run = new PuzzleRun(p);
      run.start();
      let last = null;
      for (let i = 1; i < p.moves.length; i += 2) {
        const m = p.moves[i];
        last = run.move(m.slice(0, 2), m.slice(2, 4), m[4] as 'q' | 'r' | 'b' | 'n' | undefined);
        expect(last.kind, `${p.id} ${m}`).toBe('correct');
      }
      expect(last && last.kind === 'correct' && last.solved, p.id).toBe(true);
    }
  }, 60_000);

  it('flags en passant and underpromotion puzzles truthfully', () => {
    for (const p of puzzles.filter((q) => q.themes.includes('enPassant'))) {
      const chess = new Chess(p.fen);
      const played = p.moves.map((m) => chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }));
      expect(played.some((m) => m.isEnPassant()), p.id).toBe(true);
    }
    for (const p of puzzles.filter((q) => q.themes.includes('underPromotion'))) {
      expect(p.moves.some((m) => m[4] && m[4] !== 'q'), p.id).toBe(true);
    }
  });
});
