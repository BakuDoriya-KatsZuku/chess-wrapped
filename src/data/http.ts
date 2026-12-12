import { AccountError, type Platform } from './types';

const RETRY_WAITS_MS = [60_000, 120_000, 120_000];

export interface HttpOptions {
  platform: Platform;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Called while waiting after HTTP 429, with seconds left. */
  onRateLimitWait?: (secondsLeft: number) => void;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function waitWithCountdown(ms: number, opts: HttpOptions) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    opts.onRateLimitWait?.(Math.ceil((end - Date.now()) / 1000));
    await sleep(Math.min(1000, end - Date.now()), opts.signal);
  }
  opts.onRateLimitWait?.(0);
}

/**
 * GET with the retry rules from the spec: on 429 wait 60 s, then 120 s (max 3 retries).
 * 404 -> not_found, 5xx -> server, network failure -> network.
 */
export async function getResponse(url: string, opts: HttpOptions): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { signal: opts.signal, headers: opts.headers });
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      throw new AccountError(opts.platform, 'network', 'Network request failed');
    }
    if (res.status === 429) {
      if (attempt >= RETRY_WAITS_MS.length) {
        throw new AccountError(opts.platform, 'rate_limited', 'Rate limited');
      }
      await waitWithCountdown(RETRY_WAITS_MS[attempt], opts);
      continue;
    }
    if (res.status === 404 || res.status === 410) throw new AccountError(opts.platform, 'not_found', 'Not found');
    if (res.status >= 500) throw new AccountError(opts.platform, 'server', `HTTP ${res.status}`);
    if (!res.ok) throw new AccountError(opts.platform, 'server', `HTTP ${res.status}`);
    return res;
  }
}

export async function getJson<T>(url: string, opts: HttpOptions): Promise<T> {
  const res = await getResponse(url, opts);
  return (await res.json()) as T;
}
