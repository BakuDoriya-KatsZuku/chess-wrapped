export type Platform = 'chesscom' | 'lichess';
export type Speed = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';
export type Color = 'white' | 'black';
export type Result = 'win' | 'loss' | 'draw';
export type EndReason = 'checkmate' | 'resign' | 'timeout' | 'draw' | 'abandon' | 'other';

export const SPEEDS: Speed[] = ['bullet', 'blitz', 'rapid', 'classical', 'daily'];

/** One finished standard-chess game, seen from the user's side. */
export interface Game {
  id: string;
  platform: Platform;
  url: string;
  /** Game start in UTC ms. Falls back to end time when the start is unknown. */
  startMs: number;
  endMs: number;
  /** Seconds between start and end; null for daily/correspondence or when unknown. */
  durationSec: number | null;
  speed: Speed;
  rated: boolean;
  color: Color;
  result: Result;
  endReason: EndReason;
  userRatingBefore: number | null;
  userRatingAfter: number | null;
  /** isAnonymous: a Lichess guest without an account (never a rival). */
  opponent: { name: string; rating: number | null; isComputer: boolean; isAnonymous?: boolean };
  openingFamily: string | null;
  /** SAN moves without check marks, all plies. */
  moves: string[];
  /** User's clock (seconds) after their last move, when the source has clocks. */
  userFinalClockSec: number | null;
}

export interface VariantGame {
  platform: Platform;
  variant: string;
  color: Color;
  result: Result;
}

export interface AccountProfile {
  platform: Platform;
  /** Username as the site shows it. */
  username: string;
  joinedMs: number | null;
  /** Current ratings by speed, from the profile request. */
  ratings: Partial<Record<Speed, number>>;
}

export interface AccountData {
  profile: AccountProfile;
  games: Game[];
  variants: VariantGame[];
}

export type FetchErrorKind = 'not_found' | 'closed' | 'rate_limited' | 'network' | 'server';

export class AccountError extends Error {
  readonly kind: FetchErrorKind;
  readonly platform: Platform;
  constructor(platform: Platform, kind: FetchErrorKind, message: string) {
    super(message);
    this.kind = kind;
    this.platform = platform;
  }
}

export interface FetchProgress {
  platform: Platform;
  phase: 'profile' | 'games' | 'done' | 'error';
  games: number;
  /** Human text, e.g. "Fetching March". */
  label: string;
  /** 0-1 when known. */
  fraction: number | null;
}
