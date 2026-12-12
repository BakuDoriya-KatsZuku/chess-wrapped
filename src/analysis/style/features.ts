import type { Color, EndReason, Result, Speed } from '../../data/types';
import type { Replay, StyleProfile } from '../types';
import { detectSystem } from './systems';

/**
 * Style profile features (spec v2 section 3). One vector per player: the user, each fetched
 * opponent and each champion. Every feature is a rate or share, so profiles built from different
 * numbers of games stay comparable. A feature without data (for example "vs 1.e4" for a player who
 * never met 1.e4) is NaN and counts as average (z = 0) in the similarity.
 *
 * The vector has FEATURE_COUNT numbers (the spec sketch says 26; the listed features add up to 35).
 */
export type FeatureGroup = 'repertoire' | 'structure' | 'activity' | 'outcomes' | 'tempo';

export interface FeatureDef {
  key: string;
  group: FeatureGroup;
  /** Plain label when the feature is high for both players; used in copy like "you both {label}". */
  pos: string;
  /** Label when the feature is low for both players; null when it reads badly. */
  neg: string | null;
}

export const FEATURES: FeatureDef[] = [
  // Repertoire (0-8)
  { key: 'w_e4', group: 'repertoire', pos: 'open 1.e4', neg: 'rarely open 1.e4' },
  { key: 'w_d4', group: 'repertoire', pos: 'open 1.d4', neg: 'rarely open 1.d4' },
  { key: 'w_flank', group: 'repertoire', pos: 'open on the flank', neg: 'skip flank openings' },
  { key: 'b_c5', group: 'repertoire', pos: 'answer 1.e4 with the Sicilian', neg: 'avoid the Sicilian' },
  { key: 'b_e5', group: 'repertoire', pos: 'answer 1.e4 with ...e5', neg: 'avoid 1...e5' },
  { key: 'b_e6c6', group: 'repertoire', pos: 'play the French or Caro-Kann', neg: 'avoid the French and Caro-Kann' },
  { key: 'b_nf6', group: 'repertoire', pos: 'answer 1.d4 with ...Nf6', neg: 'avoid ...Nf6 against 1.d4' },
  { key: 'b_d5', group: 'repertoire', pos: 'answer 1.d4 with ...d5', neg: 'avoid ...d5 against 1.d4' },
  { key: 'w_system', group: 'repertoire', pos: 'play set-up systems like the London', neg: 'avoid set-up systems' },
  // Structure (9-14)
  { key: 'castle_k', group: 'structure', pos: 'castle kingside', neg: 'rarely castle kingside' },
  { key: 'castle_q', group: 'structure', pos: 'castle queenside', neg: 'rarely castle queenside' },
  { key: 'castle_none', group: 'structure', pos: 'skip castling', neg: 'always find time to castle' },
  { key: 'castle_ply', group: 'structure', pos: 'castle late', neg: 'castle early' },
  { key: 'castle_opp', group: 'structure', pos: 'castle on opposite sides', neg: 'castle on the same side' },
  { key: 'early_queen', group: 'structure', pos: 'bring the queen out early', neg: 'keep the queen home early' },
  // Activity (15-24)
  { key: 'mv_p', group: 'activity', pos: 'push pawns', neg: 'move few pawns' },
  { key: 'mv_n', group: 'activity', pos: 'keep the knights busy', neg: 'move knights less' },
  { key: 'mv_b', group: 'activity', pos: 'keep the bishops busy', neg: 'move bishops less' },
  { key: 'mv_r', group: 'activity', pos: 'keep the rooks busy', neg: 'move rooks less' },
  { key: 'mv_q', group: 'activity', pos: 'move the queen a lot', neg: 'keep the queen quiet' },
  { key: 'mv_k', group: 'activity', pos: 'walk the king around', neg: 'keep the king still' },
  { key: 'captures', group: 'activity', pos: 'capture a lot', neg: 'keep the tension' },
  { key: 'checks', group: 'activity', pos: 'give lots of checks', neg: 'give few checks' },
  { key: 'sacs', group: 'activity', pos: 'sacrifice material', neg: 'rarely sacrifice' },
  { key: 'king_walk', group: 'activity', pos: 'march the king up the board', neg: null },
  // Outcomes (25-27)
  { key: 'draws', group: 'outcomes', pos: 'draw a lot', neg: 'play for a win' },
  { key: 'mate_wins', group: 'outcomes', pos: 'finish games with checkmate', neg: 'win without mating' },
  { key: 'plies', group: 'outcomes', pos: 'play long games', neg: 'play short games' },
  // Tempo (28-34), online only
  { key: 't_bullet', group: 'tempo', pos: 'play bullet', neg: 'avoid bullet' },
  { key: 't_blitz', group: 'tempo', pos: 'play blitz', neg: 'avoid blitz' },
  { key: 't_slow', group: 'tempo', pos: 'play rapid and classical', neg: 'skip rapid and classical' },
  { key: 't_daily', group: 'tempo', pos: 'play daily games', neg: null },
  { key: 't_clock20', group: 'tempo', pos: 'spend time early', neg: 'play the opening fast' },
  { key: 't_hour_sin', group: 'tempo', pos: 'play at the same hours', neg: 'play at the same hours' },
  { key: 't_hour_cos', group: 'tempo', pos: 'play at the same hours', neg: 'play at the same hours' },
];

export const FEATURE_COUNT = FEATURES.length;
export const GROUPS: FeatureGroup[] = ['repertoire', 'structure', 'activity', 'outcomes', 'tempo'];

/** Each group's weight is 1 (spec), split evenly over its features. */
export function featureWeights(includeTempo: boolean): number[] {
  const perGroup = new Map<FeatureGroup, number>();
  for (const f of FEATURES) perGroup.set(f.group, (perGroup.get(f.group) ?? 0) + 1);
  return FEATURES.map((f) => (f.group === 'tempo' && !includeTempo ? 0 : 1 / (perGroup.get(f.group) as number)));
}

/** The fields of a game the profile reads. A `Game` satisfies it; so does a Lichess/champion record. */
export interface ProfileGame {
  moves: string[];
  /** The side whose style is measured. */
  color: Color;
  result: Result;
  endReason?: EndReason;
  speed?: Speed | null;
  startMs?: number | null;
  timeControl?: { baseSec: number; incSec: number } | null;
  /** Remaining clock after each ply (both sides, ply order), centiseconds; -1 = unknown. */
  clocksCs?: number[] | null;
}

export interface ProfileInput {
  game: ProfileGame;
  replay: Replay;
}

export const PROFILE_VERSION = 1 as const;

/** Share of the clock used by the player's 20th move (0-1), or null without clocks. */
export function clockUsedByMove20(g: ProfileGame, moveNo = 20): number | null {
  if (!g.clocksCs || !g.timeControl || g.timeControl.baseSec <= 0) return null;
  const idx = (moveNo - 1) * 2 + (g.color === 'white' ? 0 : 1);
  const clk = g.clocksCs[idx];
  if (clk == null || clk < 0 || idx >= g.moves.length) return null;
  const { baseSec, incSec } = g.timeControl;
  const used = (baseSec + incSec * moveNo - clk / 100) / baseSec;
  return Math.min(1, Math.max(0, used));
}

function share(count: number, den: number): number {
  return den > 0 ? count / den : NaN;
}

/** UTC hour (fractional) of a game start. */
export function utcHour(ms: number): number {
  const d = new Date(ms);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/** Builds the style profile of one player from their games and replays (their side's replay). */
export function buildProfile(inputs: ProfileInput[]): StyleProfile {
  const f = new Array<number>(FEATURE_COUNT).fill(NaN);
  const n = inputs.length;
  if (n === 0) return { version: PROFILE_VERSION, games: 0, f };

  let whiteGames = 0;
  let e4 = 0, d4 = 0, system = 0;
  let blackVsE4 = 0, c5 = 0, e5 = 0, e6c6 = 0;
  let blackVsD4 = 0, nf6 = 0, d5 = 0;
  let castleK = 0, castleQ = 0, castleSum = 0, castled = 0, bothCastled = 0, oppSide = 0, earlyQueen = 0;
  const mv = { P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 };
  let userMoves = 0, captures = 0, checks = 0, sacs = 0, walk = 0;
  let draws = 0, wins = 0, mateWins = 0, plies = 0;
  const speed = { bullet: 0, blitz: 0, slow: 0, daily: 0 };
  let speedKnown = 0;
  let clockSum = 0, clockN = 0;
  let sinSum = 0, cosSum = 0, hourN = 0;

  for (const { game: g, replay: r } of inputs) {
    const white = g.color === 'white';
    const first = g.moves[0];
    const reply = g.moves[1];
    if (white) {
      whiteGames++;
      if (first === 'e4') e4++;
      else if (first === 'd4') d4++;
      if (detectSystem(g.moves, 'white')) system++;
    } else if (first === 'e4') {
      blackVsE4++;
      if (reply === 'c5') c5++;
      else if (reply === 'e5') e5++;
      else if (reply === 'e6' || reply === 'c6') e6c6++;
    } else if (first === 'd4') {
      blackVsD4++;
      if (reply === 'Nf6') nf6++;
      else if (reply === 'd5') d5++;
    }
    if (r.castle === 'K') castleK++;
    else if (r.castle === 'Q') castleQ++;
    if (r.castlePly != null) {
      castleSum += Math.floor(r.castlePly / 2) + 1;
      castled++;
      if (r.oppCastle) {
        bothCastled++;
        if (r.oppCastle !== r.castle) oppSide++;
      }
    }
    if (r.earlyQueen) earlyQueen++;
    userMoves += r.userMoves;
    for (const k of ['P', 'N', 'B', 'R', 'Q', 'K'] as const) {
      mv[k] += r.pieceMoves[k];
      captures += r.capturesBy[k];
    }
    checks += r.checksByUser;
    sacs += r.sacrificePlies.length;
    if (r.kingWalkQueensOn) walk++;
    if (g.result === 'draw') draws++;
    if (g.result === 'win') {
      wins++;
      if (r.mateBy != null) mateWins++;
    }
    plies += r.plies;
    if (g.speed) {
      speedKnown++;
      if (g.speed === 'bullet') speed.bullet++;
      else if (g.speed === 'blitz') speed.blitz++;
      else if (g.speed === 'daily') speed.daily++;
      else speed.slow++;
    }
    const used = clockUsedByMove20(g);
    if (used != null) {
      clockSum += used;
      clockN++;
    }
    if (g.startMs != null) {
      const a = (2 * Math.PI * utcHour(g.startMs)) / 24;
      sinSum += Math.sin(a);
      cosSum += Math.cos(a);
      hourN++;
    }
  }

  const set = (key: string, v: number) => {
    f[FEATURES.findIndex((d) => d.key === key)] = v;
  };
  set('w_e4', share(e4, whiteGames));
  set('w_d4', share(d4, whiteGames));
  set('w_flank', whiteGames > 0 ? (whiteGames - e4 - d4) / whiteGames : NaN);
  set('b_c5', share(c5, blackVsE4));
  set('b_e5', share(e5, blackVsE4));
  set('b_e6c6', share(e6c6, blackVsE4));
  set('b_nf6', share(nf6, blackVsD4));
  set('b_d5', share(d5, blackVsD4));
  set('w_system', share(system, whiteGames));
  set('castle_k', castleK / n);
  set('castle_q', castleQ / n);
  set('castle_none', 1 - (castleK + castleQ) / n);
  set('castle_ply', share(castleSum, castled));
  set('castle_opp', share(oppSide, bothCastled));
  set('early_queen', earlyQueen / n);
  set('mv_p', share(mv.P, userMoves));
  set('mv_n', share(mv.N, userMoves));
  set('mv_b', share(mv.B, userMoves));
  set('mv_r', share(mv.R, userMoves));
  set('mv_q', share(mv.Q, userMoves));
  set('mv_k', share(mv.K, userMoves));
  set('captures', share(captures, userMoves));
  set('checks', share(checks, userMoves));
  set('sacs', sacs / n);
  set('king_walk', walk / n);
  set('draws', draws / n);
  set('mate_wins', share(mateWins, wins));
  set('plies', plies / n);
  if (speedKnown > 0) {
    set('t_bullet', speed.bullet / speedKnown);
    set('t_blitz', speed.blitz / speedKnown);
    set('t_slow', speed.slow / speedKnown);
    set('t_daily', speed.daily / speedKnown);
  }
  set('t_clock20', share(clockSum, clockN));
  if (hourN > 0) {
    set('t_hour_sin', sinSum / hourN);
    set('t_hour_cos', cosSum / hourN);
  }
  return { version: PROFILE_VERSION, games: n, f };
}

/** Per-feature mean and standard deviation of a population of profiles (NaN values are skipped). */
export function featureNorms(profiles: StyleProfile[]): { mean: number[]; sd: number[] } {
  const mean: number[] = [];
  const sd: number[] = [];
  for (let i = 0; i < FEATURE_COUNT; i++) {
    const xs = profiles.map((p) => p.f[i]).filter((x) => Number.isFinite(x));
    const m = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    const v = xs.length > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) : 0;
    mean.push(m);
    sd.push(Math.sqrt(v));
  }
  return { mean, sd };
}
