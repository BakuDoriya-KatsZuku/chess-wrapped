import { UciEngine, type UciTransport } from './uci';

/** Stockfish 17.1 "lite single-threaded" WASM, shipped as static files (not bundled into the app). */
export const ENGINE_SCRIPT = 'engine/stockfish-17.1-lite-single-03e3232.js';

interface EngineEnv {
  WebAssembly?: unknown;
  Worker?: unknown;
  navigator?: { deviceMemory?: number; connection?: { saveData?: boolean } };
}

/** Why the engine must not run here, or null when it may. */
export function engineBlockedReason(env: EngineEnv = globalThis as unknown as EngineEnv): string | null {
  if (typeof env.WebAssembly === 'undefined') return 'no-webassembly';
  if (typeof env.Worker === 'undefined') return 'no-worker';
  const nav = env.navigator;
  if (typeof nav?.deviceMemory === 'number' && nav.deviceMemory < 2) return 'low-memory';
  if (nav?.connection?.saveData) return 'save-data';
  return null;
}

function workerTransport(url: string): UciTransport {
  const worker = new Worker(url);
  return {
    send: (line) => worker.postMessage(line),
    onLine: (cb) => {
      worker.onmessage = (e: MessageEvent) => {
        if (typeof e.data === 'string') cb(e.data);
      };
    },
    onError: (cb) => {
      worker.onerror = (e) => cb(e.message || 'worker error');
      worker.onmessageerror = () => cb('worker message error');
    },
    terminate: () => worker.terminate(),
  };
}

let shared: Promise<UciEngine | null> | null = null;

/**
 * Starts the engine worker (downloads and compiles the WASM) and resolves when it answers UCI.
 * The first call starts the load; later calls share it. Call it early (when the base fetch
 * starts) so the engine is ready by the time the games are. Resolves null when unavailable.
 */
export function loadEngine(): Promise<UciEngine | null> {
  if (shared) return shared;
  shared = (async () => {
    if (engineBlockedReason() !== null) return null;
    try {
      const engine = new UciEngine(workerTransport(`${import.meta.env.BASE_URL}${ENGINE_SCRIPT}`));
      if (await engine.init()) return engine;
      engine.dispose();
    } catch {
      // Worker construction failed (CSP, old browser): treated as unavailable.
    }
    return null;
  })();
  return shared;
}

/** Fire-and-forget early start for the app (safe to call more than once). */
export function warmUpEngine(): void {
  void loadEngine();
}

/** Stop the worker and forget it (a later loadEngine starts a new one). */
export async function disposeEngine(): Promise<void> {
  const p = shared;
  shared = null;
  (await p)?.dispose();
}
