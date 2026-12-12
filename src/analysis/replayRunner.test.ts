import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { mkGame } from './testKit';
import { replayGame } from './replay';
import { replayMany } from './replayRunner';

/** Seeded random legal games of 60-120 plies (so every run is the same). */
function randomGames(count: number): string[][] {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const out: string[][] = [];
  for (let g = 0; g < count; g++) {
    const chess = new Chess();
    const target = 60 + Math.floor(rnd() * 60);
    const sans: string[] = [];
    while (!chess.isGameOver() && sans.length < target) {
      const ms = chess.moves();
      const m = ms[Math.floor(rnd() * ms.length)];
      chess.move(m);
      sans.push(m.replace(/[+#]/g, ''));
    }
    out.push(sans);
  }
  return out;
}

describe('replayMany', () => {
  const pool = randomGames(40);
  const make = (n: number) => Array.from({ length: n }, (_, i) => mkGame({ moves: pool[i % pool.length] }));

  it('replays every game on the main thread without a long block (1,200 games)', async () => {
    const games = make(1200);
    let lastBeat = performance.now();
    let maxGap = 0;
    const beat = setInterval(() => {
      const now = performance.now();
      maxGap = Math.max(maxGap, now - lastBeat);
      lastBeat = now;
    }, 5);
    const progress: number[] = [];
    const t0 = performance.now();
    const map = await replayMany(games, { workers: 0, onProgress: (d) => progress.push(d) });
    const total = performance.now() - t0;
    clearInterval(beat);
    expect(map.size).toBe(1200);
    expect(progress[progress.length - 1]).toBe(1200);
    expect(map.get(games[5].id)?.finalFen).toBe(replayGame(games[5]).finalFen);
    expect([...map.values()].every((r) => !r.broken)).toBe(true);
    console.log(`[perf] 1200 games, ${(total / 1000).toFixed(1)} s total, longest main-thread block ${maxGap.toFixed(0)} ms`);
    // The slice is 30 ms; allow slack for a busy CI machine and GC.
    expect(maxGap).toBeLessThan(120);
  }, 60_000);

  it('stops early when aborted and never throws', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const map = await replayMany(make(200), { workers: 0, signal: ctrl.signal });
    expect(map.size).toBeLessThan(200);
  });

  it('marks unreplayable games as broken instead of failing the run', async () => {
    const games = [mkGame({ moves: ['e4', 'Zz9'] }), mkGame({ moves: pool[0] })];
    const map = await replayMany(games, { workers: 0 });
    expect(map.get(games[0].id)?.broken).toBe(true);
    expect(map.get(games[1].id)?.broken).toBe(false);
  });
});
