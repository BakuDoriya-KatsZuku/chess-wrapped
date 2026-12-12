import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { Color, Result } from '../data/types';
import { badgeBit, DANCE_MOVES, LEGENDARY_DANCE_BIT } from './badges';
import type { PieceLetter, Replay } from './types';

/**
 * Board replay of one standard game (spec v2 section 3, "Replay output"): one chess.js pass over
 * `game.moves`. Never throws: a move list that does not replay sets `broken: true` and keeps the
 * fields collected up to the bad move.
 *
 * Ply convention: every ply value is a 0-based index into `game.moves` (ply 0 = White's first move).
 * `plies` is the number of moves replayed, and `materialTrack[i]` is the material after move i.
 */

/** The fields of a `Game` the replay reads. A `Game` satisfies it. */
export interface ReplayInput {
  moves: string[];
  color: Color;
  result: Result;
  userRatingBefore: number | null;
  userFinalClockSec: number | null;
  opponent: { rating: number | null; isComputer?: boolean };
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const LETTER: Record<PieceSymbol, PieceLetter> = { p: 'P', n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K' };
const KNIGHT_STEPS: Array<[number, number]> = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const FILES = 'abcdefgh';

const square = (file: number, rank: number): Square | null =>
  file < 0 || file > 7 || rank < 1 || rank > 8 ? null : (`${FILES[file]}${rank}` as Square);

const zeroLetters = (): Record<PieceLetter, number> => ({ P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 });

export function emptyReplay(): Replay {
  return {
    plies: 0, userMoves: 0, checksByUser: 0, captureChainMax: 0, enPassant: 0, knightHome: 0, knightForks: 0,
    pieceMoves: { ...zeroLetters(), castle: 0 },
    capturesBy: zeroLetters(),
    capturedByUser: { P: 0, N: 0, B: 0, R: 0, Q: 0 },
    mateBy: null,
    underpromo: { N: 0, B: 0, R: 0 },
    castle: null, castlePly: null, oppCastle: null,
    materialTrack: new Int8Array(0),
    sacrificePlies: [],
    queenHungPly: null,
    kingMaxRank: 1,
    kingWalkQueensOn: false,
    earlyQueen: false,
    stalemateByUser: false,
    finalFen: new Chess().fen(),
    broken: false,
    rookSacrifices: 0,
    sustainedMin: 0,
    stalemateAgainstUser: false,
    smotheredMate: false,
    backRankMate: false,
    vaticano: false,
    badges: 0,
  };
}

/** True when two bishops of one side stand on one rank, three files apart, with two enemy pawns between. */
function vaticano(chess: Chess, bishops: Set<Square>, enemy: 'w' | 'b'): boolean {
  if (bishops.size < 2) return false;
  const list = [...bishops];
  for (let i = 0; i < list.length; i++) {
    for (let j = 0; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a[1] !== b[1] || b.charCodeAt(0) - a.charCodeAt(0) !== 3) continue;
      const f = a.charCodeAt(0) - 97;
      const mid1 = chess.get(`${FILES[f + 1]}${a[1]}` as Square);
      const mid2 = chess.get(`${FILES[f + 2]}${a[1]}` as Square);
      if (mid1?.type === 'p' && mid1.color === enemy && mid2?.type === 'p' && mid2.color === enemy) return true;
    }
  }
  return false;
}

function findKing(chess: Chess, color: 'w' | 'b'): Square | null {
  const sq = chess.findPiece({ type: 'k', color });
  return sq.length ? sq[0] : null;
}

/**
 * Replays one game. `startFen` is for tests and custom positions only: standard games start from the
 * initial position, and the material track is then relative to the starting material.
 */
export function replayGame(game: ReplayInput, startFen?: string): Replay {
  const out = emptyReplay();
  const moves = game.moves;
  const user: 'w' | 'b' = game.color === 'white' ? 'w' : 'b';
  const enemy: 'w' | 'b' = user === 'w' ? 'b' : 'w';
  const homeKnight = new Set(user === 'w' ? ['b1', 'g1'] : ['b8', 'g8']);
  const track = new Int8Array(moves.length);
  /** Piece type the opponent captured at each ply (set only for opponent plies). */
  const lostPiece: Array<PieceSymbol | undefined> = new Array(moves.length);
  const queenCaptures: Array<{ ply: number; before: number }> = [];
  const bishops = new Set<Square>(user === 'w' ? ['c1', 'f1'] : ['c8', 'f8']);
  const queens = { w: 1, b: 1 };
  let diff = 0;
  let chain = 0;
  let n = 0;
  let last: Move | null = null;
  let chess: Chess;
  try {
    chess = new Chess(startFen);
  } catch {
    out.broken = true;
    return out;
  }
  if (startFen) {
    bishops.clear();
    queens.w = 0;
    queens.b = 0;
    for (const row of chess.board()) {
      for (const p of row) {
        if (!p) continue;
        const v = p.color === user ? VALUE[p.type] : -VALUE[p.type];
        diff += v;
        if (p.type === 'q') queens[p.color]++;
        if (p.type === 'b' && p.color === user) bishops.add(p.square);
      }
    }
    out.finalFen = startFen;
  }
  const startDiff = diff;
  const firstMover = chess.turn();

  try {
    for (let i = 0; i < moves.length; i++) {
      const m = chess.move(moves[i]);
      last = m;
      const mine = m.color === user;
      const cap = m.captured;
      const promo = m.promotion;

      // Capture chain and material.
      if (cap) {
        chain++;
        if (chain > out.captureChainMax) out.captureChainMax = chain;
        diff += mine ? VALUE[cap] : -VALUE[cap];
        if (cap === 'q') queens[m.color === 'w' ? 'b' : 'w']--;
      } else chain = 0;
      if (promo) {
        diff += mine ? VALUE[promo] - 1 : -(VALUE[promo] - 1);
        if (promo === 'q') queens[m.color]++;
      }
      track[i] = diff;
      n = i + 1;

      if (mine) {
        out.userMoves++;
        const san = m.san;
        const tail = san.charCodeAt(san.length - 1);
        if (tail === 43 /* + */ || tail === 35 /* # */) out.checksByUser++;
        const castleSide = m.flags.includes('k') ? 'K' : m.flags.includes('q') ? 'Q' : null;
        if (castleSide) {
          out.pieceMoves.castle++;
          if (out.castle == null) {
            out.castle = castleSide;
            out.castlePly = i;
          }
        } else {
          out.pieceMoves[LETTER[m.piece]]++;
        }
        if (cap) {
          out.capturesBy[LETTER[m.piece]]++;
          if (cap !== 'k') out.capturedByUser[LETTER[cap] as Exclude<PieceLetter, 'K'>]++;
          if (m.flags.includes('e')) out.enPassant++;
        }
        if (promo === 'n') out.underpromo.N++;
        else if (promo === 'b') out.underpromo.B++;
        else if (promo === 'r') out.underpromo.R++;
        if (m.piece === 'q' && out.userMoves <= 6) out.earlyQueen = true;

        if (m.piece === 'n') {
          if (homeKnight.has(m.to)) out.knightHome++;
          const f = m.to.charCodeAt(0) - 97;
          const r = Number(m.to[1]);
          let hits = 0;
          for (const [df, dr] of KNIGHT_STEPS) {
            const sq = square(f + df, r + dr);
            if (!sq) continue;
            const p = chess.get(sq);
            if (p && p.color === enemy && (p.type === 'k' || p.type === 'q' || p.type === 'r')) hits++;
          }
          if (hits >= 2) out.knightForks++;
        } else if (m.piece === 'k' && !castleSide) {
          const rank = Number(m.to[1]);
          const own = user === 'w' ? rank : 9 - rank;
          if (own > out.kingMaxRank) out.kingMaxRank = own;
          if (own >= 5 && queens.w > 0 && queens.b > 0) out.kingWalkQueensOn = true;
        } else if (m.piece === 'b') {
          bishops.delete(m.from);
          bishops.add(m.to);
        }
        if (promo === 'b') bishops.add(m.to);
      } else {
        if (m.flags.includes('k')) out.oppCastle ??= 'K';
        else if (m.flags.includes('q')) out.oppCastle ??= 'Q';
        if (cap) {
          lostPiece[i] = cap;
          bishops.delete(m.to);
          if (cap === 'q') queenCaptures.push({ ply: i, before: i > 0 ? track[i - 1] : startDiff });
        }
      }
      if (!out.vaticano && vaticano(chess, bishops, enemy)) out.vaticano = true;
    }
  } catch {
    out.broken = true;
  }

  out.plies = n;
  out.materialTrack = n === track.length ? track : track.slice(0, n);

  // Sacrifices: a user move after which material is down 2+ against the position before it, for 2 plies.
  const userParity = firstMover === user ? 0 : 1;
  for (let i = userParity; i + 2 < n; i += 2) {
    const base = i > 0 ? track[i - 1] : startDiff;
    if (track[i + 1] <= base - 2 && track[i + 2] <= base - 2) {
      out.sacrificePlies.push(i);
      if (lostPiece[i + 1] === 'r') out.rookSacrifices++;
    }
  }
  // Worst material held for two plies in a row.
  let worst = Math.min(0, startDiff);
  for (let i = 0; i + 1 < n; i++) worst = Math.min(worst, Math.max(track[i], track[i + 1]));
  out.sustainedMin = worst;
  // Hung queen: the opponent took the queen, material stayed 7+ down for 2 more plies (a trade does not count).
  for (const q of queenCaptures) {
    let hung = true;
    for (let k = q.ply; k <= Math.min(q.ply + 2, n - 1); k++) if (q.before - track[k] < 7) hung = false;
    if (hung) {
      out.queenHungPly = q.ply;
      break;
    }
  }

  if (last && !out.broken) {
    out.finalFen = chess.fen();
    const lastByUser = last.color === user;
    if (chess.isCheckmate() && lastByUser) {
      const piece = last.promotion ?? last.piece;
      out.mateBy = LETTER[piece];
      const king = findKing(chess, enemy);
      if (king) {
        const kf = king.charCodeAt(0) - 97;
        const kr = Number(king[1]);
        if (piece === 'n') {
          let boxed = true;
          for (let df = -1; df <= 1 && boxed; df++) {
            for (let dr = -1; dr <= 1; dr++) {
              if (df === 0 && dr === 0) continue;
              const sq = square(kf + df, kr + dr);
              if (!sq) continue;
              const p = chess.get(sq);
              if (!p || p.color !== enemy) {
                boxed = false;
                break;
              }
            }
          }
          out.smotheredMate = boxed;
        }
        const backRank = enemy === 'b' ? 8 : 1;
        if ((piece === 'r' || piece === 'q') && kr === backRank && Number(last.to[1]) === backRank) out.backRankMate = true;
      }
    } else if (chess.isStalemate()) {
      if (lastByUser) out.stalemateByUser = true;
      else out.stalemateAgainstUser = true;
    }
  } else if (last) {
    out.finalFen = chess.fen();
  }

  out.badges = gameBadges(out, game, last);
  return out;
}

/** Bitmask of the per-game badges (see badges.ts for the rules). */
function gameBadges(r: Replay, g: ReplayInput, last: Move | null): number {
  if (r.plies === 0) return 0;
  const win = g.result === 'win';
  const white = g.color === 'white';
  const userMovesTotal = r.userMoves;
  let mask = 0;
  const set = (id: number, cond: boolean) => {
    if (cond) mask |= badgeBit(id);
  };
  const mine = (i: number) => g.moves[white ? 2 * i : 2 * i + 1] as string | undefined;
  const theirs = (i: number) => g.moves[white ? 2 * i + 1 : 2 * i] as string | undefined;

  set(1, r.enPassant > 0);
  set(2, r.underpromo.N > 0);
  set(3, r.underpromo.R + r.underpromo.B > 0);
  const bong = mine(1) === (white ? 'Ke2' : 'Ke7');
  set(4, bong);
  set(5, bong && (theirs(1)?.startsWith('K') ?? false));
  const mated = r.mateBy != null;
  set(6, mated && !!last && !last.promotion && last.piece === 'p');
  set(7, r.smotheredMate);
  set(8, r.backRankMate);
  set(9, mated && userMovesTotal <= 4 && last?.san === (white ? 'Qxf7#' : 'Qxf2#'));
  const oppRating = g.opponent.rating;
  set(10, mated && userMovesTotal <= 17 && oppRating != null && g.userRatingBefore != null && oppRating >= g.userRatingBefore);
  set(12, r.captureChainMax >= 8);
  set(13, win && r.queenHungPly != null && r.queenHungPly < 28);
  set(14, win && r.rookSacrifices > 0);
  set(15, win && r.sustainedMin <= -5);
  set(16, r.stalemateAgainstUser && g.result === 'draw' && r.materialTrack[r.plies - 1] <= -5);
  set(17, win && r.kingWalkQueensOn);
  set(18, win && Math.ceil(r.plies / 2) >= 40 && r.castle == null);
  set(19, r.vaticano);
  const dance = r.plies >= 8 && g.moves.slice(0, 8).every((s) => s.startsWith('N'));
  set(20, dance);
  if (dance && r.plies >= DANCE_MOVES.length && DANCE_MOVES.every((s, i) => g.moves[i] === s)) mask |= LEGENDARY_DANCE_BIT;
  set(21, win && g.userFinalClockSec != null && g.userFinalClockSec <= 1);
  set(22, Math.ceil(r.plies / 2) >= 100);
  set(23, win && !g.opponent.isComputer && oppRating != null && g.userRatingBefore != null && oppRating - g.userRatingBefore >= 300);
  return mask;
}
