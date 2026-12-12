/**
 * Runs the real Stockfish 17.1 lite single-threaded build (the npm package, same files as public/engine)
 * in a Node child process over UCI, through the same UciEngine the browser uses.
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkResign, prepareGame } from './analyze';
import { OPERA_MOVES, mkGame, mkReplay } from './fixtures.testkit';
import { runPlan } from './plan';
import { UciEngine, type UciTransport } from './uci';

const SCRIPT = resolve('node_modules/stockfish/src/stockfish-17.1-lite-single-03e3232.js');

function nodeTransport(): UciTransport {
  const child: ChildProcessWithoutNullStreams = spawn(process.execPath, [SCRIPT]);
  const rl = createInterface({ input: child.stdout });
  return {
    send: (line) => void child.stdin.write(`${line}\n`),
    onLine: (cb) => void rl.on('line', cb),
    onError: (cb) => void child.on('error', (e) => cb(String(e))),
    terminate: () => void child.kill(),
  };
}

let engine: UciEngine;
beforeAll(async () => {
  engine = new UciEngine(nodeTransport());
  expect(await engine.init(60000)).toBe(true);
}, 90000);
afterAll(() => engine?.dispose());

describe('real Stockfish', () => {
  it('finds mate in 2 for the side to move', async () => {
    const fen = 'r5k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1';
    const res = await engine.evaluate(fen, { nodes: 800000, depth: 18, multipv: 2 });
    expect(res?.lines[0]).toMatchObject({ mate: 2, cp: 9998 });
    expect(res?.lines[0].pv[0]).toBe('b2b8');
  }, 60000);

  it('resign check reports "mate in 2" for a resigned winning position', async () => {
    // The user (White) resigned here although Rb8+ Rxb8 Rxb8# mates in 2.
    const game = mkGame({ result: 'loss', endReason: 'resign', color: 'white' });
    const prep = { before: [], after: ['r5k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1'], sans: ['x'], ucis: ['x'] };
    const r = await checkResign(game, prep, { evaluator: engine, stop: () => false });
    expect(r).toEqual({ userCp: 9998, mateIn: 2 });
  }, 60000);

  it('is deterministic: the same position and node count give the same lines', async () => {
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const a = await engine.evaluate(fen, { nodes: 15000 });
    const b = await engine.evaluate(fen, { nodes: 15000 });
    expect(a).toEqual(b);
    expect(a?.lines[0].nodes).toBeGreaterThanOrEqual(15000);
  }, 60000);

  it('analyses a whole game end to end (Opera Game): evals, accuracy, brilliant ply, timings', async () => {
    const game = mkGame({ id: 'opera' });
    const cand = { game, replay: mkReplay({ sacrificePlies: [18, 30] }), score: 6 };
    const t0 = Date.now();
    let best: unknown = null;
    const out = await runPlan({
      best: [cand],
      learn: [],
      resign: [],
      ctl: { evaluator: engine, stop: () => false },
      getReplay: () => null,
      onProgress: () => {},
      onBest: (b) => {
        best = b;
      },
      onLearn: () => {},
      onResign: () => {},
      onResult: () => {},
    });
    const ms = Date.now() - t0;
    console.log(`opera game (${OPERA_MOVES.length} plies) scanned + deep in ${ms} ms`, JSON.stringify(best));
    expect(out.stopped).toBe(false);
    expect(best).toMatchObject({ engine: true, byMate: true, moves: 17 });
    expect((best as { accuracy: number }).accuracy).toBeGreaterThan(60);
    expect(prepareGame(game)).not.toBeNull();
  }, 120000);
});
