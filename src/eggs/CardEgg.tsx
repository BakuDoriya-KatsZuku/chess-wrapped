import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import type { CardId, Stats } from '../stats/types';
import type { Layout } from '../story/types';
import { useStoryActions } from '../story/actions';
import { Board } from '../ui/Board';
import { useReducedMotion } from '../ui/useReducedMotion';
import { eggForPlace, type EggDef, type EggPlace } from './data';
import { viewAt, type BoardGame } from './games';
import { createTapCounter, DIYA_SEQUENCE, SEQUENCE_STEP_MS, visibleFrames } from './logic';
import { fetchViramRatings, FALLBACK_RATINGS, formatRating, SNAPSHOT_DATE, type SiteRatings, type ViramRatings } from './ratings';
import { discoverEgg } from './state';
import { holdStory } from './storyPause';
import './eggs.css';

const LONG_PRESS_MS = 600;
const TRIPLE_TAPS = 3;
const TRIPLE_WINDOW_MS = 1200;

/* ---------- Reveal bodies ---------- */

function BoardBody({ game, caption, sanLine, layout }: { game: BoardGame; caption: string; sanLine?: string; layout: Layout }) {
  const [plies, setPlies] = useState(game.start);
  const view = viewAt(game, plies);
  const finished = plies >= game.end;
  const sq = layout === 'mobile' ? 26 : 40;
  const label = `Chess position after ${view.label ?? 'the start of this moment'}${view.mate ? ', checkmate' : ''}`;
  return (
    <div className="cwe-board">
      <div style={{ '--sq': `${sq}px` } as CSSProperties}>
        <Board fen={view.fen} lastMove={view.lastMove} check={view.check} label={label} />
      </div>
      <div className="cwe-board__side">
        <p className="cw-caption cwe-text">{caption}</p>
        {sanLine && <p className="cw-mono cw-caption cwe-san">{sanLine}</p>}
        {game.end > game.start && (
          <button
            type="button"
            className="cwe-btn cwe-btn--small"
            onClick={() => setPlies(finished ? game.start : plies + 1)}
          >
            {finished ? 'Replay' : plies === game.start ? 'Play it' : 'Next move'}
          </button>
        )}
        <p className="cwe-move" aria-live="polite">{view.label ? `${view.label}${view.mate ? '' : ''}` : ' '}</p>
      </div>
    </div>
  );
}

function SiteRow({ name, user, r, state }: { name: string; user: string; r: SiteRatings | null; state: string }) {
  return (
    <div className="cwe-rating">
      <p className="cwe-rating__site">
        <b>{name}</b> <span className="cw-caption">@{user}</span>
      </p>
      {r ? (
        <p className="cwe-rating__nums cw-mono">
          <span>Bullet {formatRating(r, 'bullet')}</span>
          <span>Blitz {formatRating(r, 'blitz')}</span>
          <span>Rapid {formatRating(r, 'rapid')}</span>
        </p>
      ) : (
        <p className="cw-caption cwe-text">{state}</p>
      )}
    </div>
  );
}

function RatingsBody() {
  const [data, setData] = useState<ViramRatings>(FALLBACK_RATINGS);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const ctl = new AbortController();
    void fetchViramRatings(fetch, ctl.signal).then((r) => {
      if (ctl.signal.aborted) return;
      setData(r);
      setLoading(false);
    });
    return () => ctl.abort();
  }, []);
  const note = loading
    ? 'Checking the live numbers...'
    : data.live.lichess || data.live.chesscom
      ? `Live from ${[data.live.lichess && 'Lichess', data.live.chesscom && 'Chess.com'].filter(Boolean).join(' and ')}.`
      : `Offline snapshot, ${SNAPSHOT_DATE}.`;
  return (
    <div className="cwe-ratings">
      <SiteRow name="Lichess" user="UzuHa_SasuTo" r={data.lichess} state="" />
      <SiteRow
        name="Chess.com"
        user="UzuHa_SasuTo"
        r={data.chesscom}
        state={loading ? 'Loading...' : 'Could not load right now. Chess.com may be blocking this browser.'}
      />
      <p className="cw-caption cwe-note" aria-live="polite">{note}{data.lichess.provisional.length > 0 && ' ? means provisional.'}</p>
    </div>
  );
}

/** Simple SVG art for the three frames (same look on every device, no emoji font needed). */
function SeqIcon({ label }: { label: string }) {
  const common = { viewBox: '0 0 48 48', width: '1em', height: '1em', fill: 'none', stroke: 'var(--cw-ink)', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  if (label === 'Diya') {
    return (
      <svg {...common}>
        <path d="M24 5c5 6 6 10 0 15-6-5-5-9 0-15z" fill="var(--cw-orange)" />
        <path d="M6 24h36c0 9-8 17-18 17S6 33 6 24z" fill="var(--cw-yellow)" />
      </svg>
    );
  }
  if (label === 'Progress chart') {
    return (
      <svg {...common}>
        <path d="M6 6v36h36" />
        <path d="M12 34l10-10 7 6 12-18" stroke="var(--cw-green)" />
        <path d="M33 12h8v8" stroke="var(--cw-green)" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="24" cy="24" r="18" fill="var(--cw-yellow)" />
      <circle cx="17" cy="20" r="1.5" fill="var(--cw-ink)" />
      <circle cx="31" cy="20" r="1.5" fill="var(--cw-ink)" />
      <path d="M15 29c5 6 13 6 18 0" />
    </svg>
  );
}

function SequenceBody() {
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = Date.now();
    const id = window.setInterval(() => setElapsed(Date.now() - start), 150);
    return () => window.clearInterval(id);
  }, [reduced]);
  const n = reduced ? DIYA_SEQUENCE.length : visibleFrames(DIYA_SEQUENCE.length, elapsed, SEQUENCE_STEP_MS);
  return (
    <ol className="cwe-seq" aria-label="Diya, then progress chart, then smiley face">
      {DIYA_SEQUENCE.map((f, i) => (
        <li key={f.label} className={`cwe-seq__item${i < n ? ' is-on' : ''}`}>
          <span className="cwe-seq__glyph" aria-hidden="true"><SeqIcon label={f.label} /></span>
          <span className="cw-caption">{f.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Body({ egg, layout }: { egg: EggDef; layout: Layout }) {
  const b = egg.body;
  if (b.kind === 'board') return <BoardBody game={b.game} caption={b.caption} sanLine={b.sanLine} layout={layout} />;
  if (b.kind === 'ratings') return <RatingsBody />;
  if (b.kind === 'sequence') return <SequenceBody />;
  return (
    <div className="cwe-lines">
      {b.lines.map((l, i) => (
        <p key={l} className={i === 0 ? 'cwe-lead' : 'cw-caption cwe-text'}>{l}</p>
      ))}
    </div>
  );
}

/* ---------- The reveal ---------- */

interface RevealProps {
  egg: EggDef;
  layout: Layout;
  onClose: () => void;
  onCredits: () => void;
}

/** A tiny sticker that pops up over the card when an egg is found. Esc closes it (and does not close the story). */
export function EggReveal({ egg, layout, onClose, onCredits }: RevealProps) {
  const uid = useId();
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    doneRef.current?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    // Capture on window, so the story's own Esc handler (which closes the story) never sees it.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const stop = (e: PointerEvent | MouseEvent) => e.stopPropagation();
  return (
    <section
      className="cwe-reveal cw-sticker"
      role="dialog"
      aria-labelledby={`${uid}-t`}
      aria-describedby={`${uid}-b`}
      onPointerDown={stop}
      onPointerUp={stop}
      onClick={stop}
    >
      <p className="cw-caption cwe-eyebrow">Hidden detail found</p>
      <h2 className="cw-h3 cwe-title" id={`${uid}-t`}>
        <span aria-hidden="true">{egg.badge} </span>{egg.title}
      </h2>
      <div id={`${uid}-b`}><Body egg={egg} layout={layout} /></div>
      <div className="cwe-actions">
        <button type="button" className="cwe-btn" onClick={onCredits}>Who built this?</button>
        <button type="button" className="cwe-btn cwe-btn--ghost" ref={doneRef} onClick={onClose}>Close</button>
        {egg.link && (
          <a className="cwe-link" href={egg.link.url} target="_blank" rel="noopener noreferrer">
            {egg.link.label}<span className="cw-sr"> (opens in a new tab)</span>
          </a>
        )}
      </div>
    </section>
  );
}

/* ---------- The hidden spot ---------- */

interface SpotProps {
  egg: EggDef;
  layout: Layout;
  onCredits?: () => void;
}

function EggSpot({ egg, layout, onCredits }: SpotProps) {
  const actions = useStoryActions();
  const [open, setOpen] = useState(false);
  const releaseRef = useRef<(() => void) | null>(null);
  const spotRef = useRef<HTMLButtonElement>(null);
  const pressTimer = useRef<number | null>(null);
  const longFired = useRef(false);
  const counter = useRef(createTapCounter(TRIPLE_TAPS, TRIPLE_WINDOW_MS));

  const reveal = useCallback(() => {
    discoverEgg(egg.id);
    if (!releaseRef.current) releaseRef.current = holdStory();
    setOpen(true);
  }, [egg.id]);

  const close = useCallback(() => {
    releaseRef.current?.();
    releaseRef.current = null;
    setOpen(false);
    spotRef.current?.focus({ preventScroll: true });
  }, []);

  // A card change unmounts this spot: never leave the story paused.
  useEffect(() => () => {
    releaseRef.current?.();
    releaseRef.current = null;
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
  }, []);

  const goCredits = () => {
    releaseRef.current?.();
    releaseRef.current = null;
    setOpen(false);
    (onCredits ?? actions.openCredits)();
  };

  const clearPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    longFired.current = false;
    if (egg.trigger === 'long') {
      clearPress();
      pressTimer.current = window.setTimeout(() => {
        longFired.current = true;
        reveal();
      }, LONG_PRESS_MS);
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearPress();
  };
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    // detail 0 is a keyboard activation (Enter or Space): every egg opens that way, whatever its trigger.
    if (e.detail === 0) return reveal();
    if (egg.trigger === 'tap') return reveal();
    if (egg.trigger === 'triple' && counter.current(Date.now())) return reveal();
  };
  const isText = egg.glyph.length > 2;
  return (
    <>
      <button
        ref={spotRef}
        type="button"
        className={`cwe-spot${isText ? ' cwe-spot--text' : ''}`}
        style={egg.pos[layout]}
        aria-label={egg.hint}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={clearPress}
        onPointerLeave={clearPress}
        onClick={onClick}
        onContextMenu={(e) => { if (egg.trigger === 'long') e.preventDefault(); }}
      >
        <span className="cwe-spot__glyph" aria-hidden="true">{egg.glyph}</span>
      </button>
      {open && <EggReveal egg={egg} layout={layout} onClose={close} onCredits={goCredits} />}
    </>
  );
}

/**
 * The hidden easter egg of one story card. Rendered by the story shell inside the frame, above the card body.
 * Each card has exactly one egg, always the same one (see data.ts).
 */
export function CardEgg({ cardId, layout }: { cardId: CardId; layout: Layout; stats: Stats }) {
  const egg = eggForPlace(cardId);
  return egg ? <EggSpot key={egg.id} egg={egg} layout={layout} /> : null;
}

/**
 * The egg of a screen that is not a story card (landing or loader). Render it inside the screen's Frame.
 * On the landing pass `onCredits` (the story's actions are not available there).
 */
export function ScreenEgg({ screen, layout, onCredits }: { screen: Extract<EggPlace, 'landing' | 'loader'>; layout: Layout; onCredits?: () => void }) {
  const egg = eggForPlace(screen);
  return egg ? <EggSpot key={egg.id} egg={egg} layout={layout} onCredits={onCredits} /> : null;
}
