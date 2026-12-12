import type { AccountSummary, Tone } from '../stats/types';
import type { Layout } from './types';
import { PLATFORM_NAME } from '../app/run';

/** Story progress bar. n is 1-based; bonusPositions get the thin outline. */
export function Progress({ n, total, bonusPositions, paused }: {
  n: number;
  total: number;
  bonusPositions: number[];
  paused: boolean;
}) {
  return (
    <div
      className={`cw-progress${paused ? ' is-paused' : ''}`}
      role="progressbar"
      aria-label="Story progress"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={n}
      aria-valuetext={`Card ${n} of ${total}`}
    >
      {Array.from({ length: total }, (_, i) => {
        const pos = i + 1;
        const state = pos < n ? ' is-done' : pos === n ? ' is-current' : '';
        const bonus = bonusPositions.includes(pos) ? ' cw-seg--bonus' : '';
        // key on n so the current segment's fill animation restarts on every card.
        return <span key={pos === n ? `cur-${n}` : pos} className={`cw-seg${state}${bonus}`} />;
      })}
    </div>
  );
}

export function Wordmark({ year }: { year: number }) {
  return (
    <span className="cw-wordmark">
      <span className="cw-wordmark__mark" aria-hidden="true" />
      CHESS WRAPPED {year}
    </span>
  );
}

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 14V3M7 8l5-5 5 5" />
    <path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);
const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l13-7.5z" />
  </svg>
);
export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export function Header({ year, paused, onShare, onPause, onClose }: {
  year: number;
  paused: boolean;
  onShare?: () => void;
  onPause: () => void;
  onClose: () => void;
}) {
  return (
    <header className="cw-header">
      <Wordmark year={year} />
      <div className="cw-header__actions">
        {onShare && (
          <button className="cw-iconbtn cw-iconbtn--share" type="button" aria-label="Share this card" onClick={onShare}>
            <span className="cw-share__dot"><ShareIcon /></span>
          </button>
        )}
        <button className="cw-iconbtn" type="button" aria-label={paused ? 'Resume story' : 'Pause story'} onClick={onPause}>
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
        <button className="cw-iconbtn" type="button" aria-label="Close story" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}

export function Accounts({ accounts }: { accounts: AccountSummary[] }) {
  return (
    <div className="cw-accts" role="group" aria-label="Accounts in this story">
      {accounts.map((a) => (
        <span key={a.platform} className={`cw-acct cw-acct--${a.platform}`}>
          <span className="cw-acct__site">
            <span className="cw-chip__dot" aria-hidden="true" />
            {PLATFORM_NAME[a.platform]}
          </span>
          <span className="cw-acct__user" title={`@${a.username}`}>@{a.username}</span>
        </span>
      ))}
    </div>
  );
}

const FLAME = 'M12.5 1.5c.6 3.6 4.9 5.6 4.9 11a5.4 5.4 0 01-10.8 0c0-2.7 1.4-4.3 2.6-5.4.1 1.9.9 3 2 3.3.6-2.7-.5-5.4 1.3-8.9z';
const TONE_LABEL: Record<Tone, string> = { mild: 'Mild', spicy: 'Spicy', unhinged: 'Unhinged' };

/** The tilted meme sticker. Shows nothing when there is no line. */
export function Meme({ line, tone, className, style }: {
  line: string | null;
  tone: Tone;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!line) return null;
  return (
    <figure className={`cw-meme ${className ?? ''}`} style={style}>
      <span className={`cw-meme__tag cw-meme__tag--${tone}`}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={FLAME} /></svg>
        {TONE_LABEL[tone]}
      </span>
      <p className="cw-meme__line">{line}</p>
    </figure>
  );
}

export function BonusTag() {
  return (
    <span className="cw-bonus">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 1.8l3 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3l-6.4 3.7 1.6-7.1L1.8 9.1 9 8.4z" />
      </svg>
      Bonus
    </span>
  );
}

export const ArrowIcon = ({ dir }: { dir: 'prev' | 'next' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

export function FooterHint() {
  return (
    <span className="cw-footer__hint">
      <span className="cw-kbd">&larr;</span>
      <span className="cw-kbd">&rarr;</span> to navigate
      <span className="cw-footer__sep">&middot;</span>
      <span className="cw-kbd">Space</span> to pause
      <span className="cw-footer__sep">&middot;</span>
      <span className="cw-kbd">Esc</span> to close
    </span>
  );
}

export type { Layout };
