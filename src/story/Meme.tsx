import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import type { Tone } from '../stats/types';
import { useReducedMotion } from '../ui/useReducedMotion';
import './Meme.css';

/** Where a meme line comes from. Every line in the pool has one (owner: meme work package). */
export interface MemeSource {
  /** Meme bank id, e.g. "A1" or "ST3". */
  ref: string;
  /** Short name of the moment, e.g. "Jeansgate, World Rapid 2024". */
  title: string;
  kind: 'youtube' | 'reddit' | 'image' | 'article' | 'game';
  /** https URL. YouTube links carry the timestamp of the moment (?t= / &t=) when it was verified. */
  url: string;
}

/** The current card's picked line and its source. Provided by Story, read by Meme. */
export const CurrentLineContext = createContext<{ text: string | null; source: MemeSource | null }>({ text: null, source: null });

/** Link wording on the back of the sticker, by kind of source. */
const SOURCE_LINK_LABEL: Record<MemeSource['kind'], string> = {
  youtube: 'Watch the moment',
  reddit: 'See the thread',
  image: 'See the image',
  article: 'Read about it',
  game: 'Replay the game',
};

/** Half of the turn: the sticker squeezes to its edge, swaps faces, then opens again (CSS transition is 160 ms). */
const TURN_MS = 160;

const stop = (e: SyntheticEvent) => e.stopPropagation();

/**
 * The tilted meme sticker. Shows nothing when there is no line.
 * When the line has a source, the sticker is a quiet flip card: tap it (or press Enter or Space on it) and it turns over to
 * show the moment's title and a link to it; tap again to turn back. Opening the back pauses the story so there is time to read.
 * Taps on the sticker never reach the story's tap zones.
 */
export function Meme({ line, className, style }: {
  line: string | null;
  /** Kept for call-site compatibility; the app plays one tone and the sticker no longer shows a tag. */
  tone?: Tone;
  className?: string;
  style?: CSSProperties;
}) {
  const { source } = useContext(CurrentLineContext);
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [turning, setTurning] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current != null) window.clearTimeout(timer.current); }, []);

  if (!line) return null;
  const hasSource = source != null && /^https:\/\//.test(source.url);

  const toggle = () => {
    if (turning) return;
    const next = !flipped;
    // Reading the source should not cost the viewer their card: hold the story while the back is open.
    if (next) window.dispatchEvent(new Event('cw:hold-story'));
    if (reduced) { setFlipped(next); return; }
    setTurning(true);
    timer.current = window.setTimeout(() => {
      setFlipped(next);
      setTurning(false);
    }, TURN_MS);
  };

  const classes = ['cw-meme', hasSource ? 'cw-meme--src' : '', flipped ? 'is-flipped' : '', turning ? 'is-turning' : '', className ?? '']
    .filter(Boolean).join(' ');

  return (
    <figure className={classes} style={style} data-meme-ref={source?.ref}>
      <div className="cw-meme__stack">
        <div className="cw-meme__face cw-meme__front" aria-hidden={flipped && hasSource ? true : undefined}>
          <p className="cw-meme__line">{line}</p>
        </div>
        {hasSource && (
          <div className="cw-meme__face cw-meme__back" aria-hidden={!flipped}>
            <p className="cw-meme__from">The moment</p>
            <p className="cw-meme__title">{source.title}</p>
            <a
              className="cw-meme__link"
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${SOURCE_LINK_LABEL[source.kind]}: ${source.title} (opens in a new tab)`}
              onClick={stop}
              onPointerDown={stop}
              onPointerUp={stop}
            >
              {SOURCE_LINK_LABEL[source.kind]}
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </a>
          </div>
        )}
      </div>
      {hasSource && (
        <button
          type="button"
          className="cw-meme__flip"
          aria-label="Where is this joke from?"
          aria-pressed={flipped}
          onClick={(e) => { e.stopPropagation(); toggle(); }}
          onPointerDown={stop}
          onPointerUp={stop}
        />
      )}
    </figure>
  );
}
