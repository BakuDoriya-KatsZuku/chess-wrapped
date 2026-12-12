import { createContext, useContext, type CSSProperties } from 'react';
import type { Tone } from '../stats/types';

/** Where a meme line comes from. Every line in the pool has one (owner: meme work package). */
export interface MemeSource {
  /** Meme bank id, e.g. "A1" or "ST3". */
  ref: string;
  /** Short name of the moment, e.g. "Jeansgate, 2024". */
  title: string;
  kind: 'youtube' | 'reddit' | 'image' | 'article' | 'game';
  url: string;
}

/** The current card's picked line and its source. Provided by Story, read by Meme. */
export const CurrentLineContext = createContext<{ text: string | null; source: MemeSource | null }>({ text: null, source: null });

const FLAME = 'M12.5 1.5c.6 3.6 4.9 5.6 4.9 11a5.4 5.4 0 01-10.8 0c0-2.7 1.4-4.3 2.6-5.4.1 1.9.9 3 2 3.3.6-2.7-.5-5.4 1.3-8.9z';

/**
 * The tilted meme sticker. Shows nothing when there is no line.
 * Placeholder for the meme work package: it adds the subtle "flip to see the source" interaction.
 */
export function Meme({ line, className, style }: {
  line: string | null;
  /** Kept for call-site compatibility; the app always plays one tone. */
  tone?: Tone;
  className?: string;
  style?: CSSProperties;
}) {
  const { source } = useContext(CurrentLineContext);
  if (!line) return null;
  return (
    <figure className={`cw-meme ${className ?? ''}`} style={style} data-meme-ref={source?.ref}>
      <span className="cw-meme__tag cw-meme__tag--unhinged">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={FLAME} /></svg>
        Unhinged
      </span>
      <p className="cw-meme__line">{line}</p>
    </figure>
  );
}
