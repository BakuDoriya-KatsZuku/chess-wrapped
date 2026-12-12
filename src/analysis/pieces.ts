import { sharesTo100 } from '../stats/compute';
import type { Game } from '../data/types';
import type { PiecesStats } from '../stats/sections';
import type { PieceLetter } from './types';
import { pct, withReplays, type ReplayMap } from './util';

const PIECES: PieceLetter[] = ['P', 'N', 'B', 'R', 'Q', 'K'];
const ORDER: Array<PieceLetter | 'castle'> = ['P', 'N', 'B', 'R', 'Q', 'K', 'castle'];

function argmax<K extends string>(values: Record<K, number>, keys: K[]): { key: K; value: number } | null {
  let best: K | null = null;
  for (const k of keys) if (values[k] > 0 && (best == null || values[k] > values[best])) best = k;
  return best == null ? null : { key: best, value: values[best] };
}

/** Card 10 Pieces (spec v2): needs 10 standard games with a usable replay. */
export function computePieces(games: Game[], replays: ReplayMap): PiecesStats | null {
  const rows = withReplays(games, replays);
  if (rows.length < 10) return null;

  const moves = Object.fromEntries(ORDER.map((k) => [k, 0])) as Record<PieceLetter | 'castle', number>;
  const caps = Object.fromEntries(PIECES.map((k) => [k, 0])) as Record<PieceLetter, number>;
  const hunted = { P: 0, N: 0, B: 0, R: 0, Q: 0 };
  const mates = Object.fromEntries(PIECES.map((k) => [k, 0])) as Record<PieceLetter, number>;
  const castle = { K: { n: 0, w: 0 }, Q: { n: 0, w: 0 }, none: { n: 0, w: 0 } };
  let opposite = 0;
  let knightsHome = 0;
  let enPassant = 0;
  for (const { game, replay: r } of rows) {
    for (const k of ORDER) moves[k] += r.pieceMoves[k];
    for (const k of PIECES) {
      caps[k] += r.capturesBy[k];
      if (r.mateBy === k) mates[k]++;
    }
    for (const k of ['P', 'N', 'B', 'R', 'Q'] as const) hunted[k] += r.capturedByUser[k];
    const c = castle[r.castle ?? 'none'];
    c.n++;
    if (game.result === 'win') c.w++;
    if (r.castle && r.oppCastle && r.castle !== r.oppCastle) opposite++;
    knightsHome += r.knightHome;
    enPassant += r.enPassant;
  }

  const raw = ORDER.map((k) => moves[k]);
  const sh = sharesTo100(raw, 0);
  const shares = Object.fromEntries(ORDER.map((k, i) => [k, sh[i]])) as PiecesStats['shares'];
  const top = argmax(moves, PIECES) ?? { key: 'P' as PieceLetter, value: 0 };
  const nonPawn: Array<Exclude<PieceLetter, 'P'>> = ['K', 'Q', 'R', 'B', 'N'];
  let least: Exclude<PieceLetter, 'P'> | null = null;
  for (const k of nonPawn) if (least == null || moves[k] < moves[least]) least = k;
  const topCap = argmax(caps, PIECES);
  const topHunted = argmax(hunted, ['P', 'N', 'B', 'R', 'Q']);
  const topMate = argmax(mates, PIECES);
  const share3 = sharesTo100([castle.K.n, castle.Q.n, castle.none.n], 0);
  const cstat = (c: { n: number; w: number }, share: number) => ({ share, winPct: Math.round(pct(c.w, c.n)), games: c.n });

  return {
    shares,
    mostMoved: { piece: top.key, share: shares[top.key] },
    leastMoved: least ? { piece: least, share: shares[least] } : null,
    topCapturer: topCap ? { piece: topCap.key, captures: topCap.value } : null,
    mostHunted: topHunted ? { piece: topHunted.key, captured: topHunted.value } : null,
    matingPiece: topMate ? { piece: topMate.key, mates: topMate.value } : null,
    castling: {
      kingside: cstat(castle.K, share3[0]),
      queenside: cstat(castle.Q, share3[1]),
      never: cstat(castle.none, share3[2]),
    },
    oppositeSideGames: opposite,
    knightsHome,
    pawnsCaptured: hunted.P,
    enPassant,
  };
}
