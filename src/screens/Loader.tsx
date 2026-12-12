import { Chess } from 'chess.js';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { PLATFORM_NAME } from '../app/run';
import { FAMOUS_GAMES, type FamousGame } from '../data/famousGames';
import type { FetchProgress, Platform } from '../data/types';
import type { Tone } from '../stats/types';
import { Frame, useLayout } from '../story/Frame';
import { CloseIcon, Meme, Wordmark } from '../story/chrome';
import { Board } from '../ui/Board';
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
  /** Tone of the game captions. Falls back to the stored tone, then Spicy. */
  tone?: Tone;
  onReady: () => void;
  onCancel: () => void;
}

const MOVE_MS = 1000;
const START_HOLD_MS = 1200;
const END_HOLD_MS = 4500;
const TONE_KEY = 'cw-tone';

function storedTone(): Tone {
  try {
    const t = localStorage.getItem(TONE_KEY);
    return t === 'mild' || t === 'spicy' || t === 'unhinged' ? t : 'spicy';
  } catch {
    return 'spicy';
  }
}

function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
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
    let check: string | null = null;
    if (chess.inCheck()) {
      for (const [r, row] of chess.board().entries()) {
        for (const [c, sq] of row.entries()) {
          if (sq && sq.type === 'k' && sq.color === chess.turn()) check = `${'abcdefgh'[c]}${8 - r}`;
        }
      }
    }
    frames.push({ fen: chess.fen(), san: m.san, lastMove: [m.from, m.to], check });
  }
  return frames;
}

const moveLabel = (ply: number, san: string) => `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '...'}${san}`;

/** Auto-plays the famous games: ~1 move per second, or one move per tap when motion is reduced. */
function useWatch(reduced: boolean) {
  const [index, setIndex] = useState(0);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(true);
  const game = FAMOUS_GAMES[index];
  const frames = useMemo(() => replay(game), [game]);
  const last = frames.length - 1;

  const nextGame = useCallback(() => {
    setIndex((i) => (i + 1) % FAMOUS_GAMES.length);
    setPly(0);
  }, []);
  const step = useCallback(() => {
    if (ply >= last) nextGame();
    else setPly(ply + 1);
  }, [ply, last, nextGame]);

  useEffect(() => {
    if (reduced || !playing) return;
    const delay = ply === 0 ? START_HOLD_MS : ply >= last ? END_HOLD_MS : MOVE_MS;
    const id = window.setTimeout(step, delay);
    return () => window.clearTimeout(id);
  }, [reduced, playing, ply, last, step]);

  return {
    index,
    game,
    ply,
    frame: frames[ply],
    frames,
    playing: playing && !reduced,
    togglePlay: () => setPlaying((p) => !p),
    step,
    nextGame,
    skip: () => game.keyPly !== undefined && setPly(game.keyPly),
    canSkip: game.keyPly !== undefined && ply < game.keyPly,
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
  return `${site}: ${p.label} - ${p.games.toLocaleString('en-US')} games`;
}

const SITE_CLASS: Record<Platform, string> = { chesscom: 'cw-ld-pill--cc', lichess: 'cw-ld-pill--li' };

export default function Loader({ year, accounts, phase, progress, rateLimitWait, note, tone, onReady, onCancel }: LoaderProps) {
  const layout = useLayout();
  const reduced = useReducedMotion();
  const watch = useWatch(reduced);
  const captionTone = tone ?? storedTone();
  const { game, ply, frame } = watch;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const fraction = overallFraction(phase, progress, accounts);
  const waits = accounts.filter(({ platform }) => (rateLimitWait[platform] ?? 0) > 0);
  const total = Math.ceil(game.moves.length / 2);
  const boardLabel = `${game.title}, ${game.players}, ${ply === 0 ? 'starting position' : `after ${moveLabel(ply, frame.san)}`}`;
  const desktop = layout === 'desktop';
  const upNext = (desktop ? [1, 2, 3] : [1, 2]).map((k) => FAMOUS_GAMES[(watch.index + k) % FAMOUS_GAMES.length]);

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
      {phase === 'ready' && (
        <button type="button" className="cw-cta cw-ld-ready" onClick={onReady} autoFocus>
          Your Wrapped is ready
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      )}
    </div>
  );

  const board = (
    <div className={`cw-ld-boardwrap${reduced ? ' is-tappable' : ''}`} onClick={reduced ? watch.step : undefined}>
      <Board fen={frame.fen} lastMove={frame.lastMove} check={frame.check} label={boardLabel} />
    </div>
  );

  const caption = (
    <Meme
      key={game.id}
      line={captionTone === 'mild' ? game.caption.mild : game.caption.spicy}
      tone={captionTone}
      className="cw-ld-caption"
    />
  );

  const controls = (
    <div className="cw-ld-controls">
      {reduced ? (
        <button type="button" className="cw-ghost" onClick={watch.step}>Next move</button>
      ) : (
        <button type="button" className="cw-ghost" onClick={watch.togglePlay} aria-pressed={!watch.playing}>
          {watch.playing ? 'Pause' : 'Play'}
        </button>
      )}
      <button type="button" className="cw-ghost" onClick={watch.nextGame}>Next game</button>
      {watch.canSkip && <button type="button" className="cw-ghost" onClick={watch.skip}>Skip to the good part</button>}
    </div>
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

  const header = (
    <header className="cw-header">
      <Wordmark year={year} />
      <div className="cw-header__actions">
        <button className="cw-iconbtn" type="button" aria-label="Cancel and go back" onClick={onCancel}><CloseIcon /></button>
      </div>
    </header>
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
          {/* The progress card grows with a note, a wait or the ready button; the list gives way. */}
          {!(phase === 'ready' || waits.length > 0 || note) && nextList}
        </main>
      </Frame>
    );
  }

  // Desktop: left column = progress and up next, right = board with move list and caption.
  const row = Math.ceil(ply / 2);
  const rows = [row - 2, row - 1, row].filter((n) => n >= 1);
  const rowsToShow = ply === 0 ? [] : rows;
  return (
    <Frame layout="desktop" gradient="night" tone="dark" className="cw-ld">
      {header}
      <main className="cw-stage">
        <div className="cw-ld-left">
          <span className="cw-eyebrow cw-tag">Hang tight</span>
          <h1 className="cw-h1">Unpacking your year.</h1>
          <p className="cw-body cw-ld-lede">Big accounts take a little longer. Meanwhile, some famous games.</p>
          {status}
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
          <span className="cw-kbd">Esc</span> to cancel
        </span>
      </div>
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
