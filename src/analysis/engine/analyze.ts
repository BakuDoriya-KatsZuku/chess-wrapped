import { Chess } from 'chess.js';
import type { Game } from '../../data/types';
import type { EngineResult, Replay } from '../types';
import { MATE_CP, isMateCp, moveAccuracy, gameAccuracy, winPct } from './accuracy';
import type { Evaluator, PositionEval } from './uci';

/** Pass 1: fixed 15,000 nodes per position, starting once 8 plies have been played. */
export const SCAN_NODES = 15000;
export const SCAN_FROM_PLY = 8;
/** Pass 2: depth 18 (or the node cap, about 1.5 s on a laptop) with MultiPV 2. Node caps keep runs deterministic. */
export const DEEP_DEPTH = 18;
export const DEEP_NODES = 800000;
/** A second move counts as correct when it is this close to the best one (cp). */
export const ACCEPT_CP = 30;

export interface Control {
  evaluator: Evaluator;
  /** True once the budget is spent or the run was aborted. */
  stop: () => boolean;
}

/** One game laid out ply by ply (chess.js). Index p is the p-th ply, 0-based. */
export interface Prepared {
  /** FEN before ply p. */
  before: string[];
  /** FEN after ply p. */
  after: string[];
  sans: string[];
  ucis: string[];
}

export function prepareGame(game: Game): Prepared | null {
  const chess = new Chess();
  const out: Prepared = { before: [], after: [], sans: [], ucis: [] };
  try {
    for (const san of game.moves) {
      const m = chess.move(san);
      out.before.push(m.before);
      out.after.push(m.after);
      out.sans.push(m.san);
      out.ucis.push(m.from + m.to + (m.promotion ?? ''));
    }
  } catch {
    return null;
  }
  return out.sans.length > 0 ? out : null;
}

const userSign = (game: Game) => (game.color === 'white' ? 1 : -1);
const userPlies = (game: Game, plies: number): number[] => {
  const out: number[] = [];
  for (let p = game.color === 'white' ? 0 : 1; p < plies; p += 2) out.push(p);
  return out;
};

/** Eval of a finished position from White's view, or null when the game is not over. */
function terminalWhiteCp(fen: string): number | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) return fen.split(' ')[1] === 'w' ? -MATE_CP : MATE_CP;
  if (c.isGameOver()) return 0;
  return null;
}

const sideToMoveIsWhite = (fen: string) => fen.split(' ')[1] === 'w';

/** Engine line score (side to move) as White-view cp. */
const toWhite = (fen: string, cp: number) => (sideToMoveIsWhite(fen) ? cp : -cp);

async function evalWhite(fen: string, ctl: Control, deep: boolean): Promise<{ cp: number; res: PositionEval | null } | null> {
  const t = terminalWhiteCp(fen);
  if (t !== null) return { cp: t, res: null };
  if (ctl.stop()) return null;
  const res = await ctl.evaluator.evaluate(
    fen,
    deep ? { nodes: DEEP_NODES, depth: DEEP_DEPTH, multipv: 2 } : { nodes: SCAN_NODES, multipv: 1 },
  );
  if (!res) return null;
  return { cp: toWhite(fen, res.lines[0].cp), res };
}

/**
 * Pass 1. Returns the eval after every ply (White view, mate as +/-(10000 - n)), or null when
 * the engine failed or the budget ran out. Plies before SCAN_FROM_PLY copy the first scanned value.
 */
export async function scanGame(game: Game, prep: Prepared, ctl: Control): Promise<{ evalCp: number[]; mode: EngineResult['mode'] } | null> {
  const plies = prep.sans.length;
  const server = game.serverEvalsCp;
  if (server && server.length >= plies - 1 && server.length > 0) {
    const evalCp = server.slice(0, plies);
    while (evalCp.length < plies) evalCp.push(terminalWhiteCp(prep.after[plies - 1]) ?? evalCp[evalCp.length - 1]);
    return { evalCp, mode: 'server' };
  }
  if (plies < SCAN_FROM_PLY) return null;
  const evalCp = new Array<number>(plies).fill(0);
  for (let p = SCAN_FROM_PLY - 1; p < plies; p++) {
    const r = await evalWhite(prep.after[p], ctl, false);
    if (!r) return null;
    evalCp[p] = r.cp;
  }
  for (let p = 0; p < SCAN_FROM_PLY - 1; p++) evalCp[p] = evalCp[SCAN_FROM_PLY - 1];
  return { evalCp, mode: 'scan' };
}

export interface MoveStat {
  ply: number;
  winBefore: number;
  winAfter: number;
  accuracy: number;
}

/** User moves from ply 8 on, with win % (user view) before and after. */
export function userMoveStats(game: Game, evalCp: number[]): MoveStat[] {
  const sign = userSign(game);
  const out: MoveStat[] = [];
  for (const p of userPlies(game, evalCp.length)) {
    if (p < SCAN_FROM_PLY) continue;
    const winBefore = winPct(sign * evalCp[p - 1]);
    const winAfter = winPct(sign * evalCp[p]);
    out.push({ ply: p, winBefore, winAfter, accuracy: moveAccuracy(winBefore, winAfter) });
  }
  return out;
}

export interface BestAnalysis {
  result: EngineResult;
  accuracy: number | null;
  brilliantPly: number | null;
  /** Key moment, 0-based ply of the user's move. */
  keyPly: number;
}

const BRILLIANT_MAX_LOSS = 2;
const BRILLIANT_MAX_BEFORE = 90;

/**
 * Card 13: accuracy, brilliant plies and key moment of one game. A brilliant ply is a user
 * sacrifice with win % loss <= 2 and win % before <= 90; the best three candidates from the scan
 * are confirmed with the deep pass.
 */
export async function analyzeBest(game: Game, prep: Prepared, replay: Replay | null, scan: { evalCp: number[]; mode: EngineResult['mode'] }, ctl: Control): Promise<BestAnalysis> {
  const { evalCp } = scan;
  const sign = userSign(game);
  const stats = userMoveStats(game, evalCp);
  const accuracy = gameAccuracy(stats.map((s) => s.accuracy));
  const sacrifices = new Set(replay && !replay.broken ? replay.sacrificePlies : []);
  const candidates = stats.filter((s) => sacrifices.has(s.ply) && s.winBefore - s.winAfter <= BRILLIANT_MAX_LOSS && s.winBefore <= BRILLIANT_MAX_BEFORE);
  let deepTried = 0;
  let mode = scan.mode;
  const brilliantPlies: number[] = [];
  for (const c of candidates) {
    if (deepTried >= 3 || ctl.stop()) break;
    deepTried++;
    const b = await evalWhite(prep.before[c.ply], ctl, true);
    const a = b && (await evalWhite(prep.after[c.ply], ctl, true));
    if (!b || !a) break;
    mode = 'scan+deep';
    const before = winPct(sign * b.cp);
    const after = winPct(sign * a.cp);
    if (before - after <= BRILLIANT_MAX_LOSS && before <= BRILLIANT_MAX_BEFORE) brilliantPlies.push(c.ply);
  }
  const plies = prep.sans.length;
  const mate = game.result === 'win' && game.endReason === 'checkmate';
  let keyPly: number;
  if (brilliantPlies.length > 0) keyPly = brilliantPlies[0];
  else if (mate) keyPly = plies - 1;
  else {
    // No brilliant move and no mate: the user move that gained the most win %.
    const swing = stats.reduce<MoveStat | null>((best, s) => (best === null || s.winAfter - s.winBefore > best.winAfter - best.winBefore ? s : best), null);
    keyPly = swing ? swing.ply : userPlies(game, plies).pop() ?? plies - 1;
  }
  const result: EngineResult = {
    mode,
    evalCp,
    userAccuracy: accuracy,
    brilliantPlies,
    turningPoint: null,
    finalEvalUser: sign * evalCp[evalCp.length - 1],
  };
  return { result, accuracy, brilliantPly: brilliantPlies[0] ?? null, keyPly };
}

/** Beauty score of a card 13 candidate, spec v2 card 13. */
export function beautyScore(brilliant: boolean, accuracy: number | null, mate: boolean, upsetGapPts: number): number {
  return (brilliant ? 40 : 0) + 0.5 * (accuracy ?? 0) + (mate ? 10 : 0) + Math.min(upsetGapPts / 20, 10);
}

export interface LearnAnalysis {
  result: EngineResult;
  /** 0-based ply of the missed move. */
  ply: number;
  fen: string;
  playedSan: string;
  playedUci: string;
  bestSan: string;
  bestUci: string;
  acceptUci: string[];
  winPctBefore: number;
  winPctAfter: number;
  pv: string[];
}

const TP_MIN_BEFORE = 75;
const TP_MAX_AFTER = 60;

/** UCI moves that count as correct: the best move, plus the second line when within 30 cp (or also a mate). */
export function acceptedMoves(lines: PositionEval['lines']): string[] {
  const best = lines[0];
  const out = [best.pv[0]];
  const second = lines[1];
  if (second) {
    const close = isMateCp(best.cp) ? isMateCp(second.cp) && second.cp > 0 : !isMateCp(second.cp) && best.cp - second.cp <= ACCEPT_CP;
    if (close) out.push(second.pv[0]);
  }
  return out;
}

const sanOf = (fen: string, uci: string): string => {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4, 5) || undefined }).san;
  } catch {
    return uci;
  }
};

/**
 * Card 14: user ply with the largest win % drop where win % before >= 75 and after <= 60, confirmed by
 * the deep pass (best move and moves within 30 cp). Looks at the three biggest candidates.
 */
export async function analyzeLearn(game: Game, prep: Prepared, scan: { evalCp: number[]; mode: EngineResult['mode'] }, ctl: Control): Promise<LearnAnalysis | null> {
  const { evalCp } = scan;
  const sign = userSign(game);
  const stats = userMoveStats(game, evalCp);
  const candidates = stats
    .filter((s) => s.winBefore >= TP_MIN_BEFORE && s.winAfter <= TP_MAX_AFTER)
    .sort((a, b) => b.winBefore - b.winAfter - (a.winBefore - a.winAfter) || a.ply - b.ply)
    .slice(0, 3);
  for (const c of candidates) {
    if (ctl.stop()) return null;
    const fen = prep.before[c.ply];
    const before = await evalWhite(fen, ctl, true);
    if (!before?.res) {
      if (!before) return null;
      continue;
    }
    const lines = before.res.lines;
    const accept = acceptedMoves(lines);
    const played = prep.ucis[c.ply];
    if (accept.includes(played)) continue;
    const after = await evalWhite(prep.after[c.ply], ctl, true);
    if (!after) return null;
    const winBefore = winPct(sign * before.cp);
    const winAfter = winPct(sign * after.cp);
    if (winBefore < TP_MIN_BEFORE || winAfter > TP_MAX_AFTER) continue;
    const bestUci = lines[0].pv[0];
    const pv = lines[0].pv.slice(0, 6);
    const result: EngineResult = {
      mode: 'scan+deep',
      evalCp,
      userAccuracy: gameAccuracy(stats.map((s) => s.accuracy)),
      brilliantPlies: [],
      turningPoint: { ply: c.ply, winPctBefore: winBefore, winPctAfter: winAfter, bestUci, bestSan: sanOf(fen, bestUci), pv },
      finalEvalUser: sign * evalCp[evalCp.length - 1],
    };
    return {
      result,
      ply: c.ply,
      fen,
      playedSan: prep.sans[c.ply],
      playedUci: played,
      bestSan: sanOf(fen, bestUci),
      bestUci,
      acceptUci: accept,
      winPctBefore: winBefore,
      winPctAfter: winAfter,
      pv,
    };
  }
  return null;
}

export interface ResignCheck {
  /** Cp from the user's view at the final position. */
  userCp: number;
  /** Moves until the user mates, when the engine sees a forced mate for the user. */
  mateIn: number | null;
}

/** Card 12: deep look at the position where the user resigned. Null when the budget ran out. */
export async function checkResign(game: Game, prep: Prepared, ctl: Control): Promise<ResignCheck | null> {
  const fen = prep.after[prep.after.length - 1];
  const sign = userSign(game);
  const r = await evalWhite(fen, ctl, true);
  if (!r) return null;
  const userCp = sign * r.cp;
  let mateIn: number | null = null;
  const top = r.res?.lines[0];
  if (top && top.mate !== null && userCp > 0) mateIn = Math.abs(top.mate);
  return { userCp, mateIn };
}

/** True when the final eval is +2.0 or better for the user, or a mate for the user. */
export const isWinningResign = (c: ResignCheck): boolean => c.userCp >= 200;
