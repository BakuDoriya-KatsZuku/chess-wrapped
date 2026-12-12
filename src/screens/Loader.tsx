import { Chess } from 'chess.js';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PLATFORM_NAME } from '../app/run';
import { FAMOUS_GAMES, playbackDelay, type FamousGame } from '../data/famousGames';
import type { FetchProgress, Platform } from '../data/types';
import { readMode, writeMode, type LoaderMode } from '../puzzles/mode';
import { sessionStats, solvedCount } from '../puzzles/session';
import { checkSquare } from '../puzzles/solve';
import { usePuzzleGame } from '../puzzles/usePuzzleGame';
import type { PuzzleSessionStats } from '../stats/types';
import { ScreenEgg } from '../eggs/CardEgg';
import { Frame, useLayout } from '../story/Frame';
import { CloseIcon, Meme, Wordmark } from '../story/chrome';
import { Board } from '../ui/Board';
import { fmtN } from '../ui/format';
import { useReducedMotion } from '../ui/useReducedMotion';
import { solveCopy } from '../puzzles/copy';
import { PuzzleBoard, PuzzleCredit, SessionDots, SolveActions, StreakPill } from './PuzzleParts';
import './shared.css';
import './Loader.css';

export type LoaderPhase = 'fetching' | 'crunching' | 'ready';

export interface LoaderProps {
  year: number;
  inProgress: boolean;
  accounts: Array<{ platform: Platform; username: string }>;
  phase: LoaderPhase;
  progress: Partial<Record<Platform, FetchProgress>>;
  /** Seconds left in a rate-limit wait, per platform. 0 or missing = not waiting. */
  rateLimitWait: Partial<Record<Platform, number>>;
  /** E.g. "No 2026 games on Lichess. We used Chess.com." */
  note: string | null;
  /**
   * The player's main-speed rating from the profile, once known. Solve mode starts its puzzles
   * near it (1200 until it arrives). Optional: the App passes it when the profile request is done.
   */
  startRating?: number;
  /** Called with the puzzle session (card C3) when the user played Solve mode, else null. */
  onReady: (puzzles: PuzzleSessionStats | null) => void;
  onCancel: () => void;
}

interface Snap {
  fen: string;
  san: string;
  lastMove: [string, string] | null;
  check: string | null;
}

/** Replays a game once; frames[0] is the starting position. */
function replay(game: FamousGame): Snap[] {
  const chess = new Chess();
  const frames: Snap[] = [{ fen: chess.fen(), san: '', lastMove: null, check: null }];
  for (const san of game.moves) {
    const m = chess.move(san);
    frames.push({ fen: chess.fen(), san: m.san, lastMove: [m.from, m.to], check: checkSquare(chess) });
  }
  return frames;
}

const moveLabel = (ply: number, san: string) => `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '...'}${san}`;

/**
 * Auto-plays the famous games and moves on to the next one by itself, with a short pause on the
 * final position. With reduced motion nothing plays by itself: one move per tap instead.
 */
function useWatch(enabled: boolean, reduced: boolean) {
  const [index, setIndex] = useState(0);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(true);
  const game = FAMOUS_GAMES[index];
  const frames = useMemo(() => replay(game), [game]);
  const last = frames.length - 1;

  const step = useCallback(() => {
    if (ply >= last) {
      setIndex((i) => (i + 1) % FAMOUS_GAMES.length);
      setPly(0);
    } else {
      setPly(ply + 1);
    }
  }, [ply, last]);

  useEffect(() => {
    if (!enabled || reduced || !playing) return;
    const id = window.setTimeout(step, playbackDelay(game, ply));
    return () => window.clearTimeout(id);
  }, [enabled, reduced, playing, game, ply, step]);

  return {
    index,
    game,
    ply,
    frame: frames[ply],
    playing: playing && !reduced,
    togglePlay: () => setPlaying((p) => !p),
    step,
  };
}

function phaseText(phase: LoaderPhase, progress: LoaderProps['progress'], accounts: LoaderProps['accounts']): string {
  if (phase === 'crunching') return 'Crunching numbers';
  if (phase === 'ready') return 'All done';
  const started = accounts.some(({ platform }) => {
    const p = progress[platform];
    return p && p.phase !== 'profile';
  });
  return started ? 'Fetching games' : 'Finding your accounts';
}

/** 0-1 when every account reports a fraction; null when it is not known yet. */
function overallFraction(phase: LoaderPhase, progress: LoaderProps['progress'], accounts: LoaderProps['accounts']): number | null {
  if (phase !== 'fetching') return 1;
  if (accounts.length === 0) return null;
  let sum = 0;
  for (const { platform } of accounts) {
    const p = progress[platform];
    if (!p) return null;
    if (p.phase === 'done') sum += 1;
    else if (p.fraction === null) return null;
    else sum += p.fraction;
  }
  return sum / accounts.length;
}

function progressText(p: FetchProgress): string {
  const site = PLATFORM_NAME[p.platform];
  if (/games$/.test(p.label) || p.games === 0) return `${site}: ${p.label}`;
  return `${site}: ${p.label} - ${fmtN(p.games)} games`;
}

const SITE_CLASS: Record<Platform, string> = { chesscom: 'cw-ld-pill--cc', lichess: 'cw-ld-pill--li' };

const READY_ARROW = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export default function Loader({ year, accounts, phase, progress, rateLimitWait, note, startRating, onReady, onCancel }: LoaderProps) {
  const layout = useLayout();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<LoaderMode>(readMode);
  const solve = mode === 'solve';
  const watch = useWatch(!solve, reduced);
  const pz = usePuzzleGame(solve, startRating, reduced);
  const { game, ply, frame } = watch;
  const ready = phase === 'ready';
  const desktop = layout === 'desktop';

  const switchMode = useCallback((m: LoaderMode) => {
    setMode(m);
    writeMode(m);
  }, []);
  /** "Your Wrapped is ready": the puzzle session goes to card C3 when any puzzle was finished. */
  const open = () => onReady(sessionStats(pz.session));

  // One stable key listener that always sees the latest state.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    onKey.current = (e) => {
      if (e.key === 'Escape') {
        if (!(solve && pz.escape())) onCancel();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (solve && pz.promo) {
        if (k === 'q' || k === 'r' || k === 'b' || k === 'n') {
          e.preventDefault();
          pz.choosePromotion(k);
        }
        return;
      }
      // Enter belongs to a focused button or link; the letter shortcuts are free everywhere here.
      const onControl = (e.target as HTMLElement | null)?.closest('button, a, input');
      if (k === 'enter' && ready && !onControl) open();
      else if (k === 's' && !solve) switchMode('solve');
      else if (k === 'h' && solve) pz.hintMove();
    };
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const fraction = overallFraction(phase, progress, accounts);
  const waits = accounts.filter(({ platform }) => (rateLimitWait[platform] ?? 0) > 0);
  const total = Math.ceil(game.moves.length / 2);
  const boardLabel = `${game.title}, ${game.players}, ${ply === 0 ? 'starting position' : `after ${moveLabel(ply, frame.san)}`}`;
  const upNext = (desktop ? [1, 2, 3] : [1, 2]).map((k) => FAMOUS_GAMES[(watch.index + k) % FAMOUS_GAMES.length]);

  /** The big button. In Watch it sits in the progress card; in Solve it goes below the puzzle. */
  const readyButton = (
    <button type="button" className="cw-cta cw-ld-ready" onClick={open} autoFocus={!solve} data-component-id="loader-ready">
      Your Wrapped is ready
      {READY_ARROW}
    </button>
  );

  const status = (
    <div className="cw-ld-fetch" data-component-id="loader-progress">
      <div className="cw-ld-fetch__row">
        <span role="status">{phaseText(phase, progress, accounts)}</span>
        {fraction !== null && <span className="cw-mono">{Math.round(fraction * 100)}%</span>}
      </div>
      <div
        className={`cw-ld-bar${fraction === null ? ' is-wait' : ''}`}
        role="progressbar"
        aria-label="Loading your games"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={fraction === null ? undefined : Math.round(fraction * 100)}
      >
        <i style={fraction === null ? undefined : ({ '--p': `${Math.round(fraction * 100)}%` } as CSSProperties)} />
      </div>
      <ul className="cw-ld-pills">
        {accounts.map(({ platform }) => {
          const p = progress[platform];
          const done = p?.phase === 'done';
          return (
            <li key={platform} className={`cw-ld-pill ${SITE_CLASS[platform]}`}>
              {!done && <span className="cw-ld-spin" aria-hidden="true" />}
              {p ? progressText(p) : `${PLATFORM_NAME[platform]}: Finding your account`}
            </li>
          );
        })}
      </ul>
      {waits.length > 0 && (
        <div role="status" className="cw-ld-wait">
          {waits.map(({ platform }) => (
            <p key={platform}>
              {accounts.length > 1 && `${PLATFORM_NAME[platform]}: `}
              The chess servers asked us to slow down. Retrying in {rateLimitWait[platform]} s.
            </p>
          ))}
        </div>
      )}
      {note && <p className="cw-ld-note" role="status">{note}</p>}
      {ready && !solve && readyButton}
    </div>
  );

  const header = (
    <header className="cw-header">
      <Wordmark year={year} />
      <div className="cw-header__actions">
        <button className="cw-iconbtn" type="button" aria-label="Cancel and go back" onClick={onCancel}><CloseIcon /></button>
      </div>
    </header>
  );

  // ---------- Solve ----------
  if (solve) {
    const copy = solveCopy(pz);
    const readyBlock = ready && (
      <div className="cw-pz-ready">
        {readyButton}
        <p>Finish this one first if you like. We&apos;ll wait.</p>
      </div>
    );
    const meme = pz.meme && <Meme key={pz.puzzle?.id} line={pz.meme.line} className="cw-pz-meme" style={{ '--meme-delay': '0ms' } as CSSProperties} />;
    const credit = <PuzzleCredit id={pz.puzzle?.id ?? null} />;
    const toWatch = () => switchMode('watch');

    if (!desktop) {
      return (
        <Frame layout="mobile" gradient="night" tone="dark" className="cw-ld cw-pz">
          {header}
          <main className="cw-stage">
            {status}
            <div className="cw-pz-meta">
              <div className="cw-pz-meta__l">
                <p className="cw-pz-meta__t" role="status">{copy.title}</p>
                <p className="cw-pz-meta__s">{copy.sub}</p>
              </div>
              <StreakPill n={pz.session.streak} />
            </div>
            <div className="cw-pz-boardwrap"><PuzzleBoard g={pz} /></div>
            <SolveActions g={pz} onWatch={toWatch} />
            {pz.status === 'error' && <button type="button" className="cw-ghost" onClick={pz.retry}>Try again</button>}
            {meme ?? credit}
            {readyBlock}
          </main>
          <ScreenEgg screen="loader" layout={layout} />
      </Frame>
      );
    }

    const playingNow = pz.status === 'playing' || pz.status === 'opening' || pz.status === 'replying';
    const picked = startRating === undefined
      ? 'Starting around 1,200 until we know your rating.'
      : `Picked near your ${fmtN(pz.session.start)} rating.`;
    const lede = playingNow ? <>{pz.orientation === 'white' ? 'White' : 'Black'} to play. {picked}</> : copy.sub;
    const tried = pz.session.log.length;
    return (
      <Frame layout="desktop" gradient="night" tone="dark" className="cw-ld cw-pz">
        {header}
        <main className="cw-stage">
          <div className="cw-ld-left">
            <span className="cw-eyebrow cw-tag">{pz.puzzle ? `Puzzle · rated ${fmtN(pz.puzzle.rating)}` : 'Puzzles'}</span>
            <h1 className="cw-h1" role="status">{copy.title}</h1>
            <p className="cw-body cw-ld-lede">{lede}</p>
            {status}
            {readyBlock}
            {pz.status === 'error' && <button type="button" className="cw-ghost cw-pz-retry" onClick={pz.retry}>Try again</button>}
            {meme}
            {credit}
          </div>
          <div className="cw-ld-right cw-pz-right">
            <div className="cw-pz-boardwrap"><PuzzleBoard g={pz} /></div>
            <div className="cw-pz-panel">
              <div className="cw-pz-streakslot"><StreakPill n={pz.session.streak} long /></div>
              <div className="cw-pz-stats">
                <div className="cw-sticker cw-pz-stat"><b>{solvedCount(pz.session)}/{tried}</b><span>solved</span></div>
                <div className="cw-sticker cw-pz-stat"><b>{fmtN(pz.session.rating)}</b><span>puzzle rating</span></div>
              </div>
              <div>
                <p className="cw-pz-meta__s cw-pz-session">This session</p>
                <SessionDots g={pz} />
              </div>
              <SolveActions g={pz} onWatch={toWatch} />
            </div>
          </div>
        </main>
        <div className="cw-ld-foot">
          <span className="cw-footer__hint">
            {ready && <><span className="cw-kbd">Enter</span> open my Wrapped<span className="cw-footer__sep">&middot;</span></>}
            <span className="cw-kbd">H</span> hint<span className="cw-footer__sep">&middot;</span>
            <span className="cw-kbd">Esc</span> to cancel
          </span>
        </div>
        <ScreenEgg screen="loader" layout={layout} />
      </Frame>
    );
  }

  // ---------- Watch ----------
  const board = (
    <div className={`cw-ld-boardwrap${reduced ? ' is-tappable' : ''}`} onClick={reduced ? watch.step : undefined}>
      <Board fen={frame.fen} lastMove={frame.lastMove} check={frame.check} label={boardLabel} />
    </div>
  );

  const caption = <Meme key={game.id} line={game.caption.spicy} className="cw-ld-caption" />;

  const controls = (
    <div className="cw-ld-controls">
      {reduced ? (
        <button type="button" className="cw-ghost" onClick={watch.step}>Next move</button>
      ) : (
        <button type="button" className="cw-ghost" onClick={watch.togglePlay}>{watch.playing ? 'Pause' : 'Play'}</button>
      )}
    </div>
  );

  const toggle = (
    <label className="cw-ld-mode" data-component-id="loader-mode">
      <span>Solve puzzles while you wait</span>
      <input type="checkbox" role="switch" checked={false} onChange={() => switchMode('solve')} />
      <span className="cw-ld-switch" aria-hidden="true" />
    </label>
  );

  const nextList = (
    <div>
      <p className="cw-ld-h">Up next</p>
      <ol className="cw-ld-next">
        {upNext.map((n, i) => (
          <li key={n.id}>
            <span className="cw-ld-next__n">{i + 1}</span>
            <span><b>{n.title}</b>{desktop ? <span className="cw-ld-next__m">{n.players}</span> : ` - ${n.players}`}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  if (!desktop) {
    return (
      <Frame layout="mobile" gradient="night" tone="dark" className="cw-ld">
        {header}
        <main className="cw-stage">
          {status}
          <div className="cw-ld-head">
            <div className="cw-ld-head__row">
              <p className="cw-ld-head__t">{game.title}</p>
              <p className="cw-ld-head__count">
                {ply === 0 ? 'Start' : <><span className="cw-ld-pill-move">{moveLabel(ply, frame.san)}</span> {Math.ceil(ply / 2)}/{total}</>}
              </p>
            </div>
            <p className="cw-ld-head__m">{game.players} &middot; {game.meta}</p>
          </div>
          <div className="cw-ld-stack">{board}</div>
          {caption}
          {controls}
          {toggle}
          {/* The progress card grows with a note, a wait or the ready button; the list gives way. */}
          {!(ready || waits.length > 0 || note) && nextList}
        </main>
        <ScreenEgg screen="loader" layout={layout} />
      </Frame>
    );
  }

  // Desktop: left column = progress, mode switch and up next; right = board with move list and caption.
  const row = Math.ceil(ply / 2);
  const rowsToShow = ply === 0 ? [] : [row - 2, row - 1, row].filter((n) => n >= 1);
  return (
    <Frame layout="desktop" gradient="night" tone="dark" className="cw-ld">
      {header}
      <main className="cw-stage">
        <div className="cw-ld-left">
          <span className="cw-eyebrow cw-tag">Hang tight</span>
          <h1 className="cw-h1">Unpacking your year.</h1>
          {status}
          {toggle}
          {nextList}
        </div>
        <div className="cw-ld-right">
          <div>
            <div className="cw-ld-head">
              <p className="cw-ld-head__t">{game.title}</p>
              <p className="cw-ld-head__m">{game.players} &middot; {game.meta}</p>
            </div>
            <div className="cw-ld-boardcol">{board}</div>
          </div>
          <div className="cw-ld-side">
            <div className="cw-ld-moves" data-component-id="loader-movelist">
              <p className="cw-ld-h">{ply === 0 ? 'Starting position' : `Move ${row} of ${total}`}</p>
              <ol aria-label="Recent moves">
                {rowsToShow.map((n) => (
                  <MoveRow key={n} n={n} game={game} ply={ply} />
                ))}
              </ol>
            </div>
            {caption}
            {controls}
          </div>
        </div>
      </main>
      <div className="cw-ld-foot">
        <span className="cw-footer__hint">
          <span className="cw-kbd">S</span> switch to puzzles<span className="cw-footer__sep">&middot;</span>
          <span className="cw-kbd">Esc</span> to cancel
        </span>
      </div>
      <ScreenEgg screen="loader" layout={layout} />
      </Frame>
  );
}

function MoveRow({ n, game, ply }: { n: number; game: FamousGame; ply: number }) {
  const white = game.moves[2 * n - 2];
  const black = game.moves[2 * n - 1];
  const whiteShown = 2 * n - 1 <= ply;
  const blackShown = 2 * n <= ply;
  return (
    <>
      <li className="n">{n}.</li>
      <li className={ply === 2 * n - 1 ? 'cur' : undefined}>{whiteShown ? white : ''}</li>
      <li className={ply === 2 * n ? 'cur' : undefined}>{blackShown ? black : ''}</li>
    </>
  );
}
