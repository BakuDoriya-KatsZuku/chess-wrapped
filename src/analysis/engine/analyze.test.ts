import { describe, expect, it } from 'vitest';
import {
  type Control,
  acceptedMoves,
  analyzeBest,
  analyzeLearn,
  beautyScore,
  checkResign,
  prepareGame,
  scanGame,
  userMoveStats,
} from './analyze';
import { fallbackBest, runPlan } from './plan';
import { OPERA_MOVES, mkGame, mkReplay } from './fixtures.testkit';
import { bestFilterScore, selectBest, selectLearn, selectResign, userMoveCount } from './shortlist';
import type { Evaluator, PositionEval, UciLine } from './uci';
import { mateToCp } from './accuracy';

const line = (cp: number, pv: string[], multipv = 1, mate: number | null = null): UciLine => ({ multipv, depth: 18, cp, mate, nodes: 1, pv });

/** Scripted evaluator. Scan evals come from `scan[p]` (White view, after ply p); deep results by FEN. */
function fake(prep: ReturnType<typeof prepareGame> & object, scan: (p: number) => number, deep: Record<string, UciLine[]> = {}) {
  const byFen = new Map<string, number>();
  prep.after.forEach((f, p) => byFen.set(f, scan(p)));
  const calls = { scan: 0, deep: 0 };
  const evaluator: Evaluator = {
    async evaluate(fen, o): Promise<PositionEval | null> {
      const white = fen.split(' ')[1] === 'w';
      if (o.multipv === 2) {
        calls.deep++;
        const d = deep[fen];
        if (!d) {
          const v = byFen.get(fen) ?? 0;
          return { lines: [line(white ? v : -v, ['e2e4'])] };
        }
        return { lines: d };
      }
      calls.scan++;
      const v = byFen.get(fen) ?? 0;
      return { lines: [line(white ? v : -v, ['e2e4'])] };
    },
  };
  return { evaluator, calls };
}
const never: () => boolean = () => false;

describe('scan', () => {
  it('uses server evals and skips the engine', async () => {
    const game = mkGame({ serverEvalsCp: OPERA_MOVES.map((_, i) => i * 10) });
    const prep = prepareGame(game)!;
    const { evaluator, calls } = fake(prep, () => 0);
    const scan = await scanGame(game, prep, { evaluator, stop: never });
    expect(scan?.mode).toBe('server');
    expect(scan?.evalCp[5]).toBe(50);
    expect(calls.scan).toBe(0);
  });

  it('scans from ply 8 and copies the first value backwards; the mate position is not sent to the engine', async () => {
    const game = mkGame();
    const prep = prepareGame(game)!;
    const { evaluator, calls } = fake(prep, (p) => 30 + p);
    const scan = await scanGame(game, prep, { evaluator, stop: never });
    expect(scan?.mode).toBe('scan');
    expect(calls.scan).toBe(OPERA_MOVES.length - 8); // plies 7..31 (ply 32 is mate)
    expect(scan?.evalCp[0]).toBe(37);
    expect(scan?.evalCp[7]).toBe(37);
    expect(scan?.evalCp[10]).toBe(40);
    expect(scan?.evalCp[32]).toBe(mateToCp(0) * -1); // black is mated: +10000 for White
  });

  it('gives up (null) when the budget runs out', async () => {
    const game = mkGame();
    const prep = prepareGame(game)!;
    const { evaluator } = fake(prep, () => 0);
    let n = 0;
    expect(await scanGame(game, prep, { evaluator, stop: () => ++n > 5 })).toBeNull();
  });
});

describe('turning point (card 14)', () => {
  // User is White (even plies). Eval +400 (win 81 %) until ply 19, then the user throws it away at ply 20.
  const game = mkGame({ result: 'loss', endReason: 'resign', moves: OPERA_MOVES.slice(0, 30) });
  const prep = prepareGame(game)!;
  const scanFn = (p: number) => (p < 20 ? 400 : p === 22 ? 150 : 0);
  const before20 = prep.before[20];

  it('picks the biggest drop and accepts moves within 30 cp of the best', async () => {
    const { evaluator } = fake(prep, scanFn, {
      [before20]: [line(400, ['d1d8', 'a8d8'], 1), line(375, ['a1d1'], 2)],
    });
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    const a = await analyzeLearn(game, prep, scan, ctl);
    expect(a).not.toBeNull();
    expect(a!.ply).toBe(20);
    expect(a!.fen).toBe(before20);
    expect(a!.playedSan).toBe('Bxb5+');
    expect(a!.bestUci).toBe('d1d8');
    expect(a!.acceptUci).toEqual(['d1d8', 'a1d1']);
    expect(a!.winPctBefore).toBeGreaterThanOrEqual(75);
    expect(a!.winPctAfter).toBeLessThanOrEqual(60);
    expect(a!.result.turningPoint).toMatchObject({ ply: 20, bestUci: 'd1d8' });
  });

  it('a second line more than 30 cp worse is not accepted', () => {
    expect(acceptedMoves([line(400, ['a2a3']), line(369, ['b2b3'], 2)])).toEqual(['a2a3']);
    expect(acceptedMoves([line(400, ['a2a3']), line(370, ['b2b3'], 2)])).toEqual(['a2a3', 'b2b3']);
    expect(acceptedMoves([line(mateToCp(2), ['a2a3'], 1, 2), line(120, ['b2b3'], 2)])).toEqual(['a2a3']);
    expect(acceptedMoves([line(mateToCp(2), ['a2a3'], 1, 2), line(mateToCp(4), ['b2b3'], 2, 4)])).toEqual(['a2a3', 'b2b3']);
  });

  it('skips the candidate when the played move is among the accepted ones', async () => {
    const { evaluator } = fake(prep, scanFn, {
      [before20]: [line(400, ['d1d8']), line(390, ['c4b5'], 2)], // c4b5 is the move played
    });
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    expect(await analyzeLearn(game, prep, scan, ctl)).toBeNull();
  });

  it('skips drops that are not from a winning position', async () => {
    const { evaluator } = fake(prep, (p) => (p < 20 ? 100 : -300));
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    expect(await analyzeLearn(game, prep, scan, ctl)).toBeNull();
  });
});

describe('best game (card 13)', () => {
  const game = mkGame({ accuracy: { user: 95, opp: 80 } });
  const prep = prepareGame(game)!;
  // The queen sacrifice Qb8+ is ply 30: +300 before and after (loss 0, win % 75 <= 90).
  const scanFn = (p: number) => (p < 18 ? 50 : p < 30 ? 300 : 320);

  it('marks the first confirmed sacrifice as brilliant and uses it as the key moment', async () => {
    const { evaluator, calls } = fake(prep, scanFn);
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    const a = await analyzeBest(game, prep, mkReplay({ sacrificePlies: [18, 30] }), scan, ctl);
    // Ply 18 (Nxb5): 50 -> 300 is a gain, so it also qualifies as brilliant by the rule (loss <= 2, win % before <= 90).
    expect(a.result.brilliantPlies).toEqual([18, 30]);
    expect(a.keyPly).toBe(18);
    expect(a.result.mode).toBe('scan+deep');
    expect(calls.deep).toBe(4);
    expect(a.accuracy).toBeGreaterThan(95);
    expect(a.result.finalEvalUser).toBe(10000);
  });

  it('a sacrifice that loses win % is not brilliant; falls back to the mate', async () => {
    const lossy = (p: number) => (p < 30 ? 300 : p === 30 ? -100 : 9000);
    const { evaluator } = fake(prep, lossy);
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    const a = await analyzeBest(game, prep, mkReplay({ sacrificePlies: [30] }), scan, ctl);
    expect(a.result.brilliantPlies).toEqual([]);
    expect(a.keyPly).toBe(32);
  });

  it('does not call a sacrifice brilliant when the user was already above 90 %', async () => {
    const { evaluator } = fake(prep, (p) => (p < 30 ? 900 : 920));
    const ctl: Control = { evaluator, stop: never };
    const scan = (await scanGame(game, prep, ctl))!;
    const a = await analyzeBest(game, prep, mkReplay({ sacrificePlies: [30] }), scan, ctl);
    expect(a.brilliantPly).toBeNull();
  });

  it('user move stats cover the user plies from ply 8 only', () => {
    const stats = userMoveStats(game, new Array(33).fill(0));
    expect(stats[0].ply).toBe(8);
    expect(stats.every((s) => s.ply % 2 === 0)).toBe(true);
    expect(stats.length).toBe(13);
  });

  it('beauty score follows the spec formula', () => {
    expect(beautyScore(true, 90, true, 100)).toBe(40 + 45 + 10 + 5);
    expect(beautyScore(false, null, false, 1000)).toBe(10);
  });
});

describe('resign check (card 12)', () => {
  it('reports the mate in N for the user', async () => {
    // White rooks vs. a back-rank king; Black (the user) to move? No: the user is White, Black to move is irrelevant here.
    const fen = 'r5k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1';
    const game = mkGame({ result: 'loss', endReason: 'resign', color: 'white' });
    const prep = { before: [], after: [fen], sans: ['x'], ucis: ['x'] };
    const evaluator: Evaluator = { evaluate: async () => ({ lines: [line(mateToCp(2), ['b2b8', 'a8b8', 'b1b8'], 1, 2), line(500, ['b1a1'], 2)] }) };
    const r = await checkResign(game, prep, { evaluator, stop: never });
    expect(r).toEqual({ userCp: 9998, mateIn: 2 });
  });

  it('sees the user as winning when the opponent is mated in N from the opponent turn, and flips for Black', async () => {
    const game = mkGame({ result: 'loss', endReason: 'resign', color: 'black' });
    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1'; // Black to move
    const prep = { before: [], after: [fen], sans: ['x'], ucis: ['x'] };
    const evaluator: Evaluator = { evaluate: async () => ({ lines: [line(300, ['g8f8'])] }) };
    const r = await checkResign(game, prep, { evaluator, stop: never });
    expect(r).toEqual({ userCp: 300, mateIn: null }); // side to move is Black = user, +300 for them
  });
});

describe('short lists', () => {
  const win = (id: string, over = {}) => mkGame({ id, ...over });
  it('card 13: wins with 15+ user moves, ranked by the filter score, ties by id', async () => {
    const short = win('short', { moves: OPERA_MOVES.slice(0, 20) }); // 10 user moves
    const mate = win('b-mate');
    const sac = win('a-sac', { endReason: 'resign' });
    const plain = win('c-plain', { endReason: 'resign', moves: OPERA_MOVES.slice(0, 32) });
    const loss = win('loss', { result: 'loss' });
    const replays: Record<string, ReturnType<typeof mkReplay>> = { 'a-sac': mkReplay({ sacrificePlies: [18] }) };
    const out = await selectBest([short, mate, sac, plain, loss], (g) => replays[g.id] ?? mkReplay(), undefined);
    expect(out.map((c) => c.game.id)).toEqual(['a-sac', 'b-mate', 'c-plain']);
    expect(userMoveCount(short)).toBe(10);
    // 3 (sacrifice) + 1 (< 30 moves)
    expect(bestFilterScore(sac, replays['a-sac'])).toBe(4);
    // 2 (mate) + 1 (< 30 moves) + 400/200 upset + 2 (accuracy 95)
    expect(bestFilterScore(win('x', { accuracy: { user: 95, opp: 1 }, opponent: { name: 'o', rating: 1900, isComputer: false } }), mkReplay())).toBe(2 + 1 + 2 + 2);
  });

  it('card 14: losses and draws that reached +3 material or +2.0 on the server', async () => {
    const mat = win('mat', { result: 'loss', speed: 'bullet' });
    const mat2 = win('mat2', { result: 'draw', speed: 'blitz' });
    const low = win('low', { result: 'loss' });
    const server = win('srv', { result: 'loss', speed: 'rapid', color: 'black', serverEvalsCp: [0, -100, -250, 0] });
    const nowin = win('won'); // a win never qualifies
    const replays: Record<string, ReturnType<typeof mkReplay>> = {
      mat: mkReplay({ material: [0, 3, 0] }),
      mat2: mkReplay({ material: [0, 4, 0] }),
      low: mkReplay({ material: [0, 2, 0] }),
    };
    const out = await selectLearn([mat, mat2, low, server, nowin], (g) => replays[g.id] ?? null);
    // rapid and blitz first (peak: srv 250 cp, mat2 400), bullet last
    expect(out.map((c) => c.game.id)).toEqual(['mat2', 'srv', 'mat']);
  });

  it('card 12: resign losses with final material +2 or more, best first', async () => {
    const a = win('a', { result: 'loss', endReason: 'resign' });
    const b = win('b', { result: 'loss', endReason: 'resign' });
    const c = win('c', { result: 'loss', endReason: 'timeout' });
    const d = win('d', { result: 'loss', endReason: 'resign' });
    const replays: Record<string, ReturnType<typeof mkReplay>> = {
      a: mkReplay({ material: [0, 2] }),
      b: mkReplay({ material: [0, 9] }),
      c: mkReplay({ material: [0, 9] }),
      d: mkReplay({ material: [0, 1] }),
    };
    const out = await selectResign([a, b, c, d], (g) => replays[g.id]);
    expect(out.map((x) => x.game.id)).toEqual(['b', 'a']);
  });
});

describe('plan and budget fallback', () => {
  const game = mkGame({ id: 'opera', accuracy: { user: 95, opp: 80 } });
  const cand = { game, replay: mkReplay({ sacrificePlies: [18, 30] }), score: 6 };

  it('fallback: top filter game, key moment is the first sacrifice, no accuracy', () => {
    const b = fallbackBest([cand]);
    expect(b).toMatchObject({ id: 'opera', engine: false, accuracy: null, brilliant: false, keyPly: 19, keyMoveSan: 'Nxb5', byMate: true, moves: 17 });
    expect(b!.fenBefore.startsWith('r2qkb1r/pp2pppp/2p1b3') || b!.fenBefore.includes(' w ')).toBe(true);
    const noSac = fallbackBest([{ ...cand, replay: mkReplay() }]);
    expect(noSac).toMatchObject({ keyPly: 33, keyMoveSan: 'Rd8#' });
    expect(fallbackBest([])).toBeNull();
  });

  it('a budget that runs out before the first game leaves no engine result', async () => {
    const prep = prepareGame(game)!;
    const { evaluator } = fake(prep, () => 0);
    let n = 0;
    const events: string[] = [];
    const out = await runPlan({
      best: [cand],
      learn: [],
      resign: [],
      ctl: { evaluator, stop: () => ++n > 3 },
      getReplay: () => null,
      onProgress: (d, t) => events.push(`${d}/${t}`),
      onBest: () => events.push('best'),
      onLearn: () => events.push('learn'),
      onResign: () => events.push('resign'),
      onResult: () => events.push('result'),
    });
    expect(events).toEqual(['0/1', 'resign']); // empty resign list: checked 0, count 0
    expect(out).toMatchObject({ analysed: 0, total: 1, stopped: true });
  });

  it('reports progress per game and upgrades card 13', async () => {
    const prep = prepareGame(game)!;
    const { evaluator } = fake(prep, (p) => (p < 18 ? 50 : 300));
    const events: string[] = [];
    let best: unknown = null;
    const out = await runPlan({
      best: [cand],
      learn: [],
      resign: [],
      ctl: { evaluator, stop: never },
      getReplay: () => null,
      onProgress: (d, t) => events.push(`${d}/${t}`),
      onBest: (b) => {
        best = b;
      },
      onLearn: () => {},
      onResign: () => {},
      onResult: () => {},
    });
    expect(events).toEqual(['0/1', '1/1']);
    expect(out).toMatchObject({ analysed: 1, total: 1, stopped: false });
    expect(best).toMatchObject({ engine: true, brilliant: true, keyPly: 19 });
  });
});
