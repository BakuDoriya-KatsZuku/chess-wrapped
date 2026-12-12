import { Meme } from '../story/chrome';
import type { Tone } from '../stats/types';
import './Wait.css';

/** The wait state: a headline, a progress bar and "6 of 12". */
export function WaitState({ eyebrow, title, progress }: {
  eyebrow: string;
  title: string;
  progress: { done: number; total: number } | null;
}) {
  const pct = progress && progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : null;
  return (
    <div className="cw-c-wait" role="status" aria-live="polite">
      <p className="cw-eyebrow cw-tag cw-anim-rise">{eyebrow}</p>
      <h1 className="cw-c-wait__title cw-anim-rise" tabIndex={-1}>
        {title}{progress ? ` ${progress.done} of ${progress.total}` : ''}
      </h1>
      <div className="cw-c-wait__track" aria-hidden="true">
        <span className={pct == null ? 'is-indeterminate' : ''} style={pct == null ? undefined : { width: `${Math.max(6, pct)}%` }} />
      </div>
    </div>
  );
}

/** The short fallback shown after the wait (or when the work finished with nothing to show). */
export function FallbackState({ eyebrow, title, text, line, tone }: {
  eyebrow: string;
  title: string;
  text: string;
  line: string | null;
  tone: Tone;
}) {
  return (
    <div className="cw-c-wait">
      <p className="cw-eyebrow cw-tag cw-anim-rise">{eyebrow}</p>
      <h1 className="cw-c-wait__title cw-anim-rise" tabIndex={-1}>{title}</h1>
      <p className="cw-c-wait__text cw-anim-rise">{text}</p>
      <Meme line={line} tone={tone} />
    </div>
  );
}
