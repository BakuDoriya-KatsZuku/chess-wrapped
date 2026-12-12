import { fetchChesscom } from '../data/chesscom';
import { fetchLichess } from '../data/lichess';
import { AccountError, type AccountData, type FetchProgress, type Platform } from '../data/types';

export const PLATFORM_NAME: Record<Platform, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

const USERNAME_RE: Record<Platform, RegExp> = {
  chesscom: /^[A-Za-z0-9_-]{3,25}$/,
  lichess: /^[A-Za-z0-9_-]{2,30}$/,
};

export const cleanUsername = (raw: string) => raw.trim().replace(/^@/, '');

/** v1 rule: null when valid or empty, else the inline error text. */
export function validateUsername(platform: Platform, raw: string): string | null {
  const name = cleanUsername(raw);
  if (!name) return null;
  return USERNAME_RE[platform].test(name) ? null : 'That does not look like a username.';
}

/** Copy for an account error, shown under that account's field (or on the loader for rate limits). */
export function accountErrorText(err: AccountError, username: string): string {
  const site = PLATFORM_NAME[err.platform];
  switch (err.kind) {
    case 'not_found':
      return `We could not find @${username} on ${site}. Check the spelling or switch platform.`;
    case 'closed':
      return 'This account is closed, so its games are not public.';
    case 'server':
      return `${site} is not answering right now. Try again in a few minutes.`;
    case 'rate_limited':
      return `${site} asked us to slow down too many times. Try again in a few minutes.`;
    default:
      return `We lost the connection to ${site}. Check your internet and try again.`;
  }
}

export interface RunInput {
  chesscom?: string;
  lichess?: string;
  year: number;
}

export interface RunResult {
  accounts: AccountData[];
  errors: Partial<Record<Platform, AccountError>>;
}

/**
 * Fetches both accounts at the same time (different hosts). Each account fails on its own,
 * so one bad username does not hide the other account's error.
 */
export async function fetchAccounts(
  input: RunInput,
  onProgress: (p: FetchProgress) => void,
  onRateLimitWait: (platform: Platform, secondsLeft: number) => void,
  signal: AbortSignal,
): Promise<RunResult> {
  const jobs: Array<[Platform, Promise<AccountData>]> = [];
  if (input.chesscom) {
    jobs.push(['chesscom', fetchChesscom(input.chesscom, input.year, { signal, onRateLimitWait: (s) => onRateLimitWait('chesscom', s) }, onProgress)]);
  }
  if (input.lichess) {
    jobs.push(['lichess', fetchLichess(input.lichess, input.year, { signal, onRateLimitWait: (s) => onRateLimitWait('lichess', s) }, onProgress)]);
  }
  const settled = await Promise.allSettled(jobs.map(([, p]) => p));
  const result: RunResult = { accounts: [], errors: {} };
  settled.forEach((s, i) => {
    const platform = jobs[i][0];
    if (s.status === 'fulfilled') result.accounts.push(s.value);
    else if (s.reason instanceof DOMException && s.reason.name === 'AbortError') throw s.reason;
    else result.errors[platform] = s.reason instanceof AccountError ? s.reason : new AccountError(platform, 'network', String(s.reason));
  });
  return result;
}
