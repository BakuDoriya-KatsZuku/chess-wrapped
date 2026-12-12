import { Chess, type PieceSymbol } from 'chess.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { START_RATING } from './elo';
import { puzzleMeme, type PuzzleMeme } from './memes';
import { readSeen, writeSeen } from './mode';
import { loadPack, type Puzzle } from './pack';
import { mulberry32, pickPuzzle } from './pick';
import { nextTarget, recordResult, startSession, type Session } from './session';
import { checkSquare, PuzzleRun } from './solve';

export type PuzzleStatus =
  /** Waiting for the pack. */
  | 'loading'
  | 'error'
  /** The opponent's first move is about to be played. */
  | 'opening'
  | 'playing'
  /** The player was right and the opponent is answering. */
  | 'replying'
  /** Missed. The right move is shown, then the player taps Next. */
  | 'wrong'
  | 'solved';

interface View {
  status: PuzzleStatus;
  puzzle: Puzzle | null;
  fen: string;
  lastMove: [string, string] | null;
  check: string | null;
  orientation: 'white' | 'black';
  selected: string | null;
  targets: Array<[string, boolean]>;
  hint: string | null;
  promo: { from: string; to: string } | null;
  /** Rating change of the puzzle just finished. */
  delta: number | null;
}

const EMPTY: View = {
  status: 'loading', puzzle: null, fen: '8/8/8/8/8/8/8/8 w - - 0 1', lastMove: null, check: null,
  orientation: 'white', selected: null, targets: [], hint: null, promo: null, delta: null,
};

const OPEN_MS = 650;
const REPLY_MS = 500;
const REVEAL_MS = 800;
const NEXT_MS = 1500;
const NEXT_MEME_MS = 3200;

const clampStart = (n: number) => Math.min(2800, Math.max(400, Math.round(n)));
const checkOf = (fen: string) => checkSquare(new Chess(fen));

export interface PuzzleGame extends View {
  session: Session;
  meme: PuzzleMeme | null;
  /** A piece is picked up or a promotion piece is being chosen: do not swap the screen. */
  busy: boolean;
  onSquare: (square: string) => void;
  choosePromotion: (piece: PieceSymbol) => void;
  hintMove: () => void;
  skip: () => void;
  next: () => void;
  retry: () => void;
  /** Esc: drops the picked-up piece or the promotion choice. Returns true when it did something. */
  escape: () => boolean;
}

/**
 * The puzzle player behind the loader's Solve mode. Loads the pack once Solve is first shown,
 * picks puzzles near the player's rating, plays the opponent's moves, checks the player's moves
 * and keeps the Elo session. Timers belong to the current puzzle and are cleared when it changes.
 */
export function usePuzzleGame(active: boolean, startRating: number | undefined, reduced: boolean): PuzzleGame {
  const [pack, setPack] = useState<Puzzle[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [session, setSession] = useState<Session>(() => startSession(startRating ? clampStart(startRating) : START_RATING));
  const [view, setView] = useState<View>(EMPTY);
  const run = useRef<PuzzleRun | null>(null);
  const timers = useRef<number[]>([]);
  const skips = useRef(0);
  const seen = useRef<Set<string> | null>(null);
  const scale = reduced ? 0.4 : 1;

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms * scale));
  }, [scale]);
  useEffect(() => clearTimers, [clearTimers]);

  // Load the pack the first time Solve is shown.
  useEffect(() => {
    if (!active || pack) return;
    let live = true;
    loadPack().then(
      (p) => live && setPack(p),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [active, pack, tries]);

  const startNext = useCallback((sess: Session, puzzles: Puzzle[]) => {
    clearTimers();
    seen.current ??= new Set(readSeen());
    const rnd = mulberry32(sess.start * 7919 + (sess.log.length + skips.current) * 104729);
    let puzzle = pickPuzzle(puzzles, nextTarget(sess), seen.current, rnd);
    if (!puzzle) {
      seen.current.clear();
      puzzle = pickPuzzle(puzzles, nextTarget(sess), seen.current, rnd);
    }
    if (!puzzle) {
      setView({ ...EMPTY, status: 'error' });
      return;
    }
    seen.current.add(puzzle.id);
    writeSeen(seen.current);
    const r = new PuzzleRun(puzzle);
    run.current = r;
    setView({ ...EMPTY, status: 'opening', puzzle, fen: puzzle.fen, orientation: r.player === 'w' ? 'white' : 'black' });
    later(() => {
      const m = r.start();
      setView((v) => ({ ...v, status: 'playing', fen: r.fen, lastMove: [m.from, m.to], check: checkSquare(r.chess) }));
    }, OPEN_MS);
  }, [clearTimers, later]);

  // First puzzle, once the pack is here.
  useEffect(() => {
    if (active && pack && !view.puzzle && view.status !== 'error') startNext(session, pack);
  }, [active, pack, view.puzzle, view.status, session, startNext]);

  // The rating arrives while the first puzzle is on screen: re-aim, unless the player is mid-move.
  useEffect(() => {
    if (startRating === undefined || session.log.length > 0 || clampStart(startRating) === session.start) return;
    const s = startSession(clampStart(startRating));
    setSession(s);
    if (pack && view.puzzle && !view.selected && !view.promo) startNext(s, pack);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new rating should re-aim
  }, [startRating]);

  const finish = useCallback((solved: boolean) => {
    const r = run.current;
    if (!r) return null;
    const next = recordResult(session, r.puzzle, solved, r.keyPiece);
    setSession(next);
    return next.rating - session.rating;
  }, [session]);

  const attempt = useCallback((from: string, to: string, promotion?: PieceSymbol) => {
    const r = run.current;
    if (!r) return;
    if (!promotion && r.needsPromotion(from, to)) {
      setView((v) => ({ ...v, promo: { from, to } }));
      return;
    }
    const res = r.move(from, to, promotion);
    if (res.kind === 'illegal') {
      setView((v) => ({ ...v, selected: null, targets: [], promo: null }));
      return;
    }
    if (res.kind === 'wrong') {
      const delta = finish(false);
      setView((v) => ({ ...v, status: 'wrong', selected: null, targets: [], promo: null, hint: null, delta, lastMove: [res.played.from, res.played.to] }));
      later(() => {
        const m = r.revealSolution();
        setView((v) => ({ ...v, fen: r.fen, lastMove: [m.from, m.to], check: checkSquare(r.chess) }));
      }, REVEAL_MS);
      return;
    }
    const { played, reply, solved } = res;
    const base = { selected: null, targets: [], promo: null, hint: null, fen: played.after, lastMove: [played.from, played.to] as [string, string], check: checkOf(played.after) };
    if (reply) {
      setView((v) => ({ ...v, ...base, status: 'replying' }));
      later(() => {
        const delta = solved ? finish(true) : null;
        setView((v) => ({ ...v, status: solved ? 'solved' : 'playing', fen: reply.after, lastMove: [reply.from, reply.to], check: checkOf(reply.after), delta }));
      }, REPLY_MS);
    } else {
      const delta = finish(true);
      setView((v) => ({ ...v, ...base, status: 'solved', delta }));
    }
  }, [finish, later]);

  // A solved puzzle moves on by itself after a beat (longer when there is a meme to read).
  const meme = view.puzzle && (view.status === 'solved' || view.status === 'wrong') ? puzzleMeme(view.puzzle) : null;
  useEffect(() => {
    if (view.status !== 'solved' || !pack) return;
    const id = window.setTimeout(() => startNext(session, pack), (meme ? NEXT_MEME_MS : NEXT_MS) * scale);
    return () => window.clearTimeout(id);
  }, [view.status, pack, session, startNext, meme, scale]);

  const onSquare = (square: string) => {
    const r = run.current;
    if (!r || view.status !== 'playing' || view.promo) return;
    if (view.selected === square) {
      setView((v) => ({ ...v, selected: null, targets: [] }));
    } else if (view.selected && view.targets.some(([t]) => t === square)) {
      attempt(view.selected, square);
    } else if (r.ownPiece(square)) {
      setView((v) => ({ ...v, selected: square, targets: r.targets(square), hint: null }));
    } else {
      setView((v) => ({ ...v, selected: null, targets: [] }));
    }
  };

  return {
    ...view,
    status: failed && !pack ? 'error' : view.status,
    session,
    meme,
    busy: view.selected !== null || view.promo !== null || view.status === 'replying',
    onSquare,
    choosePromotion: (piece) => view.promo && attempt(view.promo.from, view.promo.to, piece),
    hintMove: () => {
      const r = run.current;
      if (r && view.status === 'playing') setView((v) => ({ ...v, hint: r.hintSquare }));
    },
    skip: () => {
      if (!pack || !(view.status === 'playing' || view.status === 'opening')) return;
      skips.current++;
      startNext(session, pack);
    },
    next: () => {
      if (pack && (view.status === 'wrong' || view.status === 'solved')) startNext(session, pack);
    },
    retry: () => {
      setFailed(false);
      setTries((n) => n + 1);
    },
    escape: () => {
      if (view.promo) setView((v) => ({ ...v, promo: null }));
      else if (view.selected) setView((v) => ({ ...v, selected: null, targets: [] }));
      else return false;
      return true;
    },
  };
}
