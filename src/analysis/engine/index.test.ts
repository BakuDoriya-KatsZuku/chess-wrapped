import { describe, expect, it } from 'vitest';
import type { StageContext } from '../../app/pipeline';
import { sampleStats } from '../../stats/sample';
import type { Stats } from '../../stats/types';
import { ENGINE_CREDIT, STOCKFISH_SOURCE_URL, engineBlockedReason, runEngine } from './index';
import { OPERA_MOVES, mkGame } from './fixtures.testkit';

describe('engineBlockedReason', () => {
  const ok = { WebAssembly: {}, Worker: function () {}, navigator: { deviceMemory: 8 } };
  it('allows a normal browser', () => expect(engineBlockedReason(ok)).toBeNull());
  it('blocks without WebAssembly or Worker', () => {
    expect(engineBlockedReason({ ...ok, WebAssembly: undefined })).toBe('no-webassembly');
    expect(engineBlockedReason({ ...ok, Worker: undefined })).toBe('no-worker');
  });
  it('blocks low memory and Save-Data', () => {
    expect(engineBlockedReason({ ...ok, navigator: { deviceMemory: 1 } })).toBe('low-memory');
    expect(engineBlockedReason({ ...ok, navigator: { deviceMemory: 4, connection: { saveData: true } } })).toBe('save-data');
    expect(engineBlockedReason({ ...ok, navigator: {} })).toBeNull();
  });
});

describe('runEngine without a worker (Node has no Worker)', () => {
  it('sets the card 13 fallback, marks the engine unavailable and leaves card 14 null', async () => {
    let stats: Stats = { ...sampleStats(2026), bestGame: null, learn: null };
    const wins = Array.from({ length: 3 }, (_, i) => mkGame({ id: `w${i}`, moves: OPERA_MOVES }));
    const ctx: StageContext = {
      accounts: [{ profile: { platform: 'lichess', username: 'me', joinedMs: 0, ratings: {} }, games: wins, variants: [] }],
      year: 2026,
      signal: new AbortController().signal,
      getStats: () => stats,
      update: (p) => {
        stats = { ...stats, ...p, background: p.background ? { ...stats.background, ...p.background } : stats.background };
      },
    };
    await runEngine(ctx);
    expect(stats.background.engine).toBe('unavailable');
    expect(stats.background.engineProgress).toBeNull();
    expect(stats.learn).toBeNull();
    expect(stats.bestGame).toMatchObject({ engine: false, accuracy: null, brilliant: false, id: 'w0', moves: 17 });
  });
});

describe('credit', () => {
  it('names Stockfish, the licence and the source', () => {
    expect(ENGINE_CREDIT).toBe('Engine: Stockfish (GPLv3), source');
    expect(STOCKFISH_SOURCE_URL).toBe('https://github.com/nmrugg/stockfish.js');
  });
});
