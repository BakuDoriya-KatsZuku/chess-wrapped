import { describe, expect, it } from 'vitest';
import type { Puzzle } from './pack';
import { PuzzleRun } from './solve';

const puzzle = (fen: string, moves: string, themes: string[] = []): Puzzle => ({ id: 'test', fen, moves: moves.split(' '), rating: 1500, themes });

describe('PuzzleRun', () => {
  // Lichess puzzle 00008: the opponent (black) plays f2g3 first, then white finds the rest.
  const P8 = '00008';
  const mk8 = () => puzzle('r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24', 'f2g3 e6e7 b2b1 b3c1 b1c1 h6c1');

  it('plays the opponent first and puts the player on the other side', () => {
    const run = new PuzzleRun(mk8());
    expect(run.player).toBe('w');
    const m = run.start();
    expect(`${m.from}${m.to}`).toBe('f2g3');
    expect(run.expected).toBe('e6e7');
    expect(run.hintSquare).toBe('e6');
    expect(run.keyPiece).toBe('r');
    expect(P8).toBe('00008');
  });

  it('accepts the solution line, plays the replies and reports a solve on the last move', () => {
    const run = new PuzzleRun(mk8());
    run.start();
    const first = run.move('e6', 'e7');
    expect(first.kind).toBe('correct');
    if (first.kind !== 'correct') return;
    expect(first.solved).toBe(false);
    expect(`${first.reply!.from}${first.reply!.to}`).toBe('b2b1');
    const second = run.move('b3', 'c1');
    expect(second.kind).toBe('correct');
    if (second.kind !== 'correct') return;
    expect(second.solved).toBe(false);
    const third = run.move('h6', 'c1');
    expect(third.kind).toBe('correct');
    if (third.kind !== 'correct') return;
    expect(third.solved).toBe(true);
    expect(third.reply).toBeNull();
  });

  it('rejects a legal move that is not the solution and leaves the position unchanged', () => {
    const run = new PuzzleRun(mk8());
    run.start();
    const before = run.fen;
    const res = run.move('h6', 'h7');
    expect(res.kind).toBe('wrong');
    expect(run.fen).toBe(before);
    expect(run.expected).toBe('e6e7');
    expect(run.revealSolution().san).toBe('Rxe7');
  });

  it('treats an illegal move as nothing', () => {
    const run = new PuzzleRun(mk8());
    run.start();
    expect(run.move('a1', 'a5').kind).toBe('illegal');
    expect(run.move('e6', 'e7').kind).toBe('correct');
  });

  it('accepts an alternative checkmate', () => {
    // Black plays b7b6, then both Re8# and Ra8# mate. The solution lists Re8.
    const fen = '6k1/1p3ppp/8/8/8/8/5PPP/R3R1K1 b - - 0 1';
    const alt = new PuzzleRun(puzzle(fen, 'b7b6 e1e8'));
    alt.start();
    const res = alt.move('a1', 'a8');
    expect(res.kind).toBe('correct');
    if (res.kind === 'correct') expect(res.solved).toBe(true);
    const main = new PuzzleRun(puzzle(fen, 'b7b6 e1e8'));
    main.start();
    expect(main.move('e1', 'e8').kind).toBe('correct');
  });

  it('does not accept a non-mating alternative', () => {
    const run = new PuzzleRun(puzzle('6k1/1p3ppp/8/8/8/8/5PPP/R3R1K1 b - - 0 1', 'b7b6 e1e8'));
    run.start();
    expect(run.move('g1', 'f1').kind).toBe('wrong');
  });

  it('asks for a promotion piece and checks that it is the right one', () => {
    // Underpromotion: the pawn on e7 must promote to a knight (Lichess puzzle erSYy shape).
    const fen = '8/1p2Ppk1/5Qp1/2P5/8/7P/6PK/5q2 b - - 0 38';
    const make = () => {
      const run = new PuzzleRun(puzzle(fen, 'f1f6 e7e8n g7f8 e8f6', ['underPromotion']));
      run.start();
      return run;
    };
    expect(make().needsPromotion('e7', 'e8')).toBe(true);
    expect(make().needsPromotion('c5', 'c6')).toBe(false);
    expect(make().move('e7', 'e8').kind).toBe('illegal'); // piece missing
    expect(make().move('e7', 'e8', 'q').kind).toBe('wrong');
    const right = make().move('e7', 'e8', 'n');
    expect(right.kind).toBe('correct');
  });

  it('lets the player capture en passant', () => {
    const run = new PuzzleRun(puzzle('7k/1p5p/p7/P1p5/8/8/5pK1/8 b - - 0 51', 'b7b5 a5b6 f2f1q g2f1', ['enPassant']));
    run.start();
    const res = run.move('a5', 'b6');
    expect(res.kind).toBe('correct');
    if (res.kind === 'correct') expect(res.played.isEnPassant()).toBe(true);
  });

  it('lists legal targets with captures marked', () => {
    const run = new PuzzleRun(mk8());
    run.start();
    const targets = new Map(run.targets('e6'));
    expect(targets.get('e7')).toBe(true); // captures the rook
    expect(run.ownPiece('e6')).toBe('r');
    expect(run.ownPiece('a7')).toBeNull();
  });
});
