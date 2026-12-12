/**
 * UCI plumbing for Stockfish. The engine runs in its own Worker (browser) or process (tests) and
 * only ever sees plain UCI text, so the app's own code stays separate from the GPLv3 engine.
 */
import { mateToCp } from './accuracy';

export interface UciLine {
  multipv: number;
  depth: number;
  /** Side-to-move view, mate as +/-(10000 - n). */
  cp: number;
  /** Mate distance in moves from the side to move (negative: being mated), else null. */
  mate: number | null;
  nodes: number;
  pv: string[];
}

/** Parse one `info ... score ... pv ...` line. Returns null for lines without a score and pv. */
export function parseInfo(line: string): UciLine | null {
  if (!line.startsWith('info ')) return null;
  const t = line.trim().split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let nodes = 0;
  let cp: number | null = null;
  let mate: number | null = null;
  let pv: string[] = [];
  for (let i = 1; i < t.length; i++) {
    const k = t[i];
    if (k === 'depth') depth = Number(t[++i]);
    else if (k === 'multipv') multipv = Number(t[++i]);
    else if (k === 'nodes') nodes = Number(t[++i]);
    else if (k === 'score') {
      const kind = t[++i];
      const v = Number(t[++i]);
      if (kind === 'cp') cp = v;
      else if (kind === 'mate') {
        mate = v;
        cp = mateToCp(v);
      }
      // lowerbound / upperbound markers follow the value; skip them
      if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') return null;
    } else if (k === 'pv') {
      pv = t.slice(i + 1);
      break;
    }
  }
  if (cp === null || pv.length === 0 || !Number.isFinite(cp)) return null;
  return { multipv, depth, cp, mate, nodes, pv };
}

export interface EvalOptions {
  /** Hard node limit (deterministic). */
  nodes: number;
  /** Optional depth limit; the search stops at whichever limit comes first. */
  depth?: number;
  multipv?: number;
}

export interface PositionEval {
  /** Best line first. Scores are from the side to move. */
  lines: UciLine[];
}

/** Anything that can evaluate a FEN. Null means the engine is gone or the run was aborted. */
export interface Evaluator {
  evaluate(fen: string, options: EvalOptions): Promise<PositionEval | null>;
}

/** Minimal message pipe to an engine: a Worker in the browser, a child process in tests. */
export interface UciTransport {
  send(line: string): void;
  onLine(cb: (line: string) => void): void;
  onError(cb: (message: string) => void): void;
  terminate(): void;
}

/** Sequential UCI driver. One search at a time; calls are queued. */
export class UciEngine implements Evaluator {
  private waiter: ((line: string) => boolean) | null = null;
  private failed = false;
  private multipv = 1;
  private queue: Promise<unknown> = Promise.resolve();

  private readonly transport: UciTransport;

  constructor(transport: UciTransport) {
    this.transport = transport;
    transport.onLine((line) => {
      if (this.waiter && this.waiter(line)) this.waiter = null;
    });
    transport.onError(() => {
      this.failed = true;
      // Unblock a pending wait so callers see a failure instead of hanging.
      const w = this.waiter;
      this.waiter = null;
      w?.('__error__');
    });
  }

  get ok(): boolean {
    return !this.failed;
  }

  private waitFor(done: (line: string) => boolean, timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.waiter = null;
        resolve(false);
      }, timeoutMs);
      this.waiter = (line) => {
        if (line === '__error__') {
          clearTimeout(timer);
          resolve(false);
          return true;
        }
        if (!done(line)) return false;
        clearTimeout(timer);
        resolve(true);
        return true;
      };
    });
  }

  /** Handshake. Resolves false when the engine does not answer (wasm failed to load, etc.). */
  async init(timeoutMs = 30000): Promise<boolean> {
    const uciok = this.waitFor((l) => l === 'uciok', timeoutMs);
    this.transport.send('uci');
    if (!(await uciok)) return this.fail();
    this.transport.send('setoption name Hash value 16');
    const ready = this.waitFor((l) => l === 'readyok', timeoutMs);
    this.transport.send('isready');
    return (await ready) ? true : this.fail();
  }

  private fail(): false {
    this.failed = true;
    return false;
  }

  evaluate(fen: string, options: EvalOptions): Promise<PositionEval | null> {
    const run = () => this.search(fen, options);
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => null);
    return next;
  }

  private async search(fen: string, o: EvalOptions): Promise<PositionEval | null> {
    if (this.failed) return null;
    const multipv = o.multipv ?? 1;
    if (multipv !== this.multipv) {
      this.transport.send(`setoption name MultiPV value ${multipv}`);
      this.multipv = multipv;
    }
    // A fresh game each time keeps the result independent of earlier searches (determinism).
    this.transport.send('ucinewgame');
    this.transport.send(`position fen ${fen}`);
    const best = new Map<number, UciLine>();
    const finished = this.waitFor((line) => {
      const info = parseInfo(line);
      if (info) {
        const prev = best.get(info.multipv);
        if (!prev || info.depth >= prev.depth) best.set(info.multipv, info);
        return false;
      }
      return line.startsWith('bestmove');
    }, 60000);
    this.transport.send(`go nodes ${o.nodes}${o.depth ? ` depth ${o.depth}` : ''}`);
    if (!(await finished)) {
      this.transport.send('stop');
      this.failed = true;
      return null;
    }
    const lines = [...best.values()].sort((a, b) => a.multipv - b.multipv);
    return lines.length > 0 ? { lines } : null;
  }

  dispose(): void {
    this.failed = true;
    try {
      this.transport.send('quit');
    } catch {
      // already gone
    }
    this.transport.terminate();
  }
}
