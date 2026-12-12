import { describe, expect, it } from 'vitest';
import { UciEngine, parseInfo, type UciTransport } from './uci';

describe('parseInfo', () => {
  it('parses a cp score with multipv and pv', () => {
    const l = parseInfo('info depth 18 seldepth 24 multipv 2 score cp -28 nodes 311656 nps 1372933 hashfull 110 time 227 pv g1f3 d7d5 d2d4');
    expect(l).toEqual({ multipv: 2, depth: 18, cp: -28, mate: null, nodes: 311656, pv: ['g1f3', 'd7d5', 'd2d4'] });
  });
  it('parses mate scores as +/-(10000 - n)', () => {
    expect(parseInfo('info depth 4 multipv 1 score mate 2 nodes 100 pv b1b8 a8b8 b2b8')).toMatchObject({ cp: 9998, mate: 2 });
    expect(parseInfo('info depth 4 multipv 1 score mate -3 nodes 100 pv a1a2')).toMatchObject({ cp: -9997, mate: -3 });
  });
  it('ignores bound lines, string lines and lines without a pv', () => {
    expect(parseInfo('info depth 5 score cp 10 lowerbound nodes 5 pv e2e4')).toBeNull();
    expect(parseInfo('info string NNUE evaluation using nn-1.nnue')).toBeNull();
    expect(parseInfo('info depth 1 score cp 10 nodes 5')).toBeNull();
    expect(parseInfo('bestmove e2e4')).toBeNull();
  });
});

/** A scripted engine: answers uci / isready and a search with recorded output. */
function scripted(search: (fen: string, multipv: number) => string[]): UciTransport & { sent: string[]; failNext: () => void } {
  let onLine: (l: string) => void = () => {};
  let onError: (m: string) => void = () => {};
  let fen = '';
  let multipv = 1;
  let dead = false;
  const sent: string[] = [];
  return {
    sent,
    failNext: () => {
      dead = true;
    },
    onLine: (cb) => {
      onLine = cb;
    },
    onError: (cb) => {
      onError = cb;
    },
    terminate: () => {},
    send(line) {
      sent.push(line);
      if (dead) return void onError('boom');
      if (line === 'uci') queueMicrotask(() => onLine('uciok'));
      else if (line === 'isready') queueMicrotask(() => onLine('readyok'));
      else if (line.startsWith('setoption name MultiPV')) multipv = Number(line.split(' ').pop());
      else if (line.startsWith('position fen ')) fen = line.slice(13);
      else if (line.startsWith('go ')) queueMicrotask(() => search(fen, multipv).forEach(onLine));
    },
  };
}

describe('UciEngine', () => {
  it('handshakes, searches and returns the lines in multipv order', async () => {
    const t = scripted(() => [
      'info depth 17 multipv 2 score cp 20 nodes 90 pv g1f3',
      'info depth 17 multipv 1 score cp 41 nodes 90 pv e2e4 e7e5',
      'info depth 18 multipv 1 score cp 45 nodes 100 pv e2e4 c7c5',
      'info depth 18 multipv 2 score cp 24 nodes 100 pv g1f3 d7d5',
      'bestmove e2e4',
    ]);
    const engine = new UciEngine(t);
    expect(await engine.init(1000)).toBe(true);
    const res = await engine.evaluate('startfen', { nodes: 1000, depth: 18, multipv: 2 });
    expect(res?.lines.map((l) => [l.multipv, l.cp, l.pv[0]])).toEqual([[1, 45, 'e2e4'], [2, 24, 'g1f3']]);
    expect(t.sent).toContain('setoption name MultiPV value 2');
    expect(t.sent).toContain('go nodes 1000 depth 18');
    expect(t.sent).toContain('ucinewgame');
  });

  it('answers null after a worker failure instead of hanging', async () => {
    const t = scripted(() => ['bestmove e2e4']);
    const engine = new UciEngine(t);
    await engine.init(1000);
    t.failNext();
    expect(await engine.evaluate('x', { nodes: 10 })).toBeNull();
    expect(engine.ok).toBe(false);
    expect(await engine.evaluate('x', { nodes: 10 })).toBeNull();
  });

  it('init fails when the engine never answers', async () => {
    const silent: UciTransport = { send() {}, onLine() {}, onError() {}, terminate() {} };
    const engine = new UciEngine(silent);
    expect(await engine.init(30)).toBe(false);
    expect(engine.ok).toBe(false);
  });
});
