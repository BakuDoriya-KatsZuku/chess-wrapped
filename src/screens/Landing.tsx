import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { isCurrentYear } from '../data/year';
import type { Platform } from '../data/types';
import type { Tone } from '../stats/types';
import { Frame, useLayout } from '../story/Frame';
import { BonusTag, Meme, Wordmark } from '../story/chrome';
import { validateUsername } from '../app/run';
import './shared.css';
import './Landing.css';

export interface LandingValues {
  chesscom: string;
  lichess: string;
  year: number;
  tone: Tone;
}

export interface LandingProps {
  initial: LandingValues;
  /** Server-side errors per account field (404, closed, 5xx). */
  errors: Partial<Record<Platform, string>>;
  /** Page-level message, e.g. "No games for @name in 2026." */
  notice: string | null;
  onSubmit: (v: LandingValues) => void;
}

const FIRST_YEAR = 2008;
const TONES: Array<{ id: Tone; label: string }> = [
  { id: 'mild', label: 'Mild' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'unhinged', label: 'Unhinged' },
];
/** One sample line per tone, from the meme bank. */
const PREVIEW: Record<Tone, string> = {
  mild: 'Somewhere, a mom is proud of your October.',
  spicy: 'Lost 8 in a row and queued again. Magnus at least slammed the table.',
  unhinged: 'Hung your queen 14 times. If you streamed, the simps would pay for this.',
};
const FIELDS: Array<{ platform: Platform; key: 'chesscom' | 'lichess'; label: string; dot: string }> = [
  { platform: 'chesscom', key: 'chesscom', label: 'Chess.com username', dot: 'cw-lp-dot--cc' },
  { platform: 'lichess', key: 'lichess', label: 'Lichess username', dot: 'cw-lp-dot--li' },
];

const AlertIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
  </svg>
);

function yearOptions(selected: number): number[] {
  const now = new Date().getFullYear();
  const years: number[] = [];
  for (let y = Math.max(now, selected); y >= FIRST_YEAR; y--) years.push(y);
  return years;
}

export default function Landing({ initial, errors, notice, onSubmit }: LandingProps) {
  const layout = useLayout();
  const uid = useId();
  const [v, setV] = useState(initial);
  /** Fields the user left once; an invalid name only shows its error after that. */
  const [touched, setTouched] = useState<Partial<Record<Platform, boolean>>>({});
  /** Fields edited since the server error arrived; the old server error no longer applies. */
  const [edited, setEdited] = useState<Partial<Record<Platform, boolean>>>({});
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const unhingedRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Partial<Record<Platform, HTMLInputElement | null>>>({});

  const invalid = validateUsername('chesscom', v.chesscom) || validateUsername('lichess', v.lichess);
  const empty = !v.chesscom.trim() && !v.lichess.trim();
  const current = isCurrentYear(v.year);

  // After a failed run, put the keyboard on the first field that needs fixing.
  useEffect(() => {
    const first = FIELDS.find(({ platform }) => errors[platform]);
    if (first) fieldRefs.current[first.platform]?.focus();
  }, [errors]);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  const setTone = (tone: Tone) => {
    if (tone === 'unhinged' && v.tone !== 'unhinged') setConfirming(true);
    else {
      setConfirming(false);
      setV((s) => ({ ...s, tone }));
    }
  };
  const closeConfirm = (turnOn: boolean) => {
    setConfirming(false);
    if (turnOn) setV((s) => ({ ...s, tone: 'unhinged' }));
    unhingedRef.current?.focus();
  };

  const fieldError = (platform: Platform): string | null => {
    if (errors[platform] && !edited[platform]) return errors[platform] ?? null;
    return touched[platform] ? validateUsername(platform, v[platform]) : null;
  };

  const preview = (
    <div className="cw-lp-preview" aria-live="polite">
      <Meme key={v.tone} line={PREVIEW[v.tone]} tone={v.tone} className="cw-lp-meme" style={{ '--meme-delay': '300ms' } as CSSProperties} />
    </div>
  );

  const form = (
    <form
      className="cw-lp-form"
      aria-label="Unwrap your chess year"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid && !empty) onSubmit(v);
      }}
    >
      {notice && (
        <p className="cw-lp-notice" role="status">
          <AlertIcon />
          <span>{notice}</span>
        </p>
      )}
      <div className="cw-lp-pair">
        {FIELDS.map(({ platform, key, label, dot }) => {
          const id = `${uid}-${platform}`;
          const error = fieldError(platform);
          return (
            <div key={platform}>
              <label className="cw-lp-label" htmlFor={id}>
                <span className={`cw-lp-dot ${dot}`} aria-hidden="true" />
                {label}
                <span className="cw-lp-opt">Optional</span>
              </label>
              <div className={`cw-lp-input${error ? ' is-error' : ''}`}>
                <span className="cw-lp-input__at" aria-hidden="true">@</span>
                <input
                  id={id}
                  ref={(el) => { fieldRefs.current[platform] = el; }}
                  value={v[key]}
                  onChange={(e) => {
                    setV((s) => ({ ...s, [key]: e.target.value }));
                    setEdited((s) => ({ ...s, [platform]: true }));
                  }}
                  onBlur={() => setTouched((s) => ({ ...s, [platform]: true }))}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-err` : `${uid}-help`}
                />
              </div>
              {error && (
                <p className="cw-lp-err" id={`${id}-err`} role="alert">
                  <AlertIcon />
                  <span>{error}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="cw-lp-helper" id={`${uid}-help`}>
        Add one or both. Both unlock a <BonusTag /> card.
      </p>
      <div className="cw-lp-row">
        <div>
          <label className="cw-lp-label" htmlFor={`${uid}-year`}>Year</label>
          <div className="cw-lp-input cw-lp-input--select">
            <select id={`${uid}-year`} value={v.year} onChange={(e) => setV((s) => ({ ...s, year: Number(e.target.value) }))}>
              {yearOptions(initial.year).map((y) => (
                <option key={y} value={y}>{isCurrentYear(y) ? `${y} so far` : y}</option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </div>
        </div>
        <div role="radiogroup" aria-labelledby={`${uid}-tone`}>
          <span className="cw-lp-label" id={`${uid}-tone`}>Joke level</span>
          <div className="cw-lp-tone">
            {TONES.map(({ id, label }) => (
              <div key={id} className={`cw-lp-tone__opt cw-lp-tone__opt--${id}`}>
                <input
                  ref={id === 'unhinged' ? unhingedRef : undefined}
                  type="radio"
                  name={`${uid}-tone`}
                  id={`${uid}-tone-${id}`}
                  checked={v.tone === id}
                  onChange={() => setTone(id)}
                />
                <label htmlFor={`${uid}-tone-${id}`}>{label}</label>
              </div>
            ))}
          </div>
        </div>
      </div>
      {confirming && (
        <div
          className="cw-lp-confirm"
          role="alertdialog"
          aria-labelledby={`${uid}-confirm`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeConfirm(false);
          }}
        >
          <p id={`${uid}-confirm`}>Unhinged has 18+ jokes. Turn it on?</p>
          <div className="cw-lp-confirm__btns">
            <button type="button" ref={confirmRef} className="cw-lp-chip" onClick={() => closeConfirm(true)}>Turn it on</button>
            <button type="button" className="cw-ghost" onClick={() => closeConfirm(false)}>Keep Spicy</button>
          </div>
        </div>
      )}
      {layout === 'mobile' && !confirming && (
        <div className="cw-lp-previewbox">
          <p className="cw-lp-preview__label">{TONES.find((t) => t.id === v.tone)?.label} sounds like</p>
          {preview}
        </div>
      )}
      <button className="cw-cta cw-lp-submit" type="submit" disabled={Boolean(invalid) || empty}>
        Unwrap my year
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
      <p className="cw-caption cw-lp-fine">
        Public games only. Everything runs in your browser. Nothing gets posted anywhere.
        {layout === 'desktop' && ' Watch famous games while it loads.'}
      </p>
    </form>
  );

  const intro = (
    <div className="cw-lp-intro cw-anim-rise">
      <span className="cw-eyebrow cw-tag">{current ? 'Your year so far' : 'Your year in chess'}</span>
      <h1 className="cw-h1">
        Unwrap your <span className="cw-lp-hl">{layout === 'desktop' ? `${v.year}` : `${v.year}.`}</span>
        {layout === 'desktop' && ' on the board.'}
      </h1>
      <p className="cw-body cw-lp-lede">
        Chess.com, Lichess, or both. We fetch your public games and replay {current ? 'your year so far' : 'the year'} as a story.
      </p>
    </div>
  );

  if (layout === 'mobile') {
    return (
      <Frame layout="mobile" gradient="night" tone="dark" className="cw-lp">
        <header className="cw-header">
          <Wordmark year={v.year} />
        </header>
        <div className="cw-deco cw-checker cw-lp-checks" aria-hidden="true" />
        <main className="cw-stage">
          {intro}
          <div className="cw-anim-rise" style={{ '--delay': '150ms' } as CSSProperties}>{form}</div>
        </main>
      </Frame>
    );
  }

  return (
    <Frame layout="desktop" gradient="night" tone="dark" className="cw-lp">
      <header className="cw-header">
        <Wordmark year={v.year} />
      </header>
      <main className="cw-stage">
        <div className="cw-lp-left">
          {intro}
          <div className="cw-anim-rise" style={{ '--delay': '150ms' } as CSSProperties}>{form}</div>
        </div>
        <div className="cw-lp-fan">
          <div className="cw-lp-minis" role="img" aria-label="Preview of story cards">
          <div className="cw-lp-mini cw-lp-mini--a cw-bg-lime">
            <div className="cw-lp-mini__seg"><span className="on" /><span className="on" /><span /><span /><span /><span /></div>
            <span className="cw-piece cw-lp-mini__piece" aria-hidden="true">&#9823;&#xFE0E;</span>
            <span className="cw-eyebrow cw-tag">Games played</span>
            <p className="cw-lp-mini__big">2,879</p>
            <p className="cw-lp-mini__txt">games. 331 hours.</p>
          </div>
          <div className="cw-lp-mini cw-lp-mini--b cw-bg-night cw-tone-dark">
            <div className="cw-lp-mini__seg"><span className="on" /><span className="on" /><span className="on" /><span /><span /><span /></div>
            <span className="cw-piece cw-lp-mini__piece" aria-hidden="true">&#9822;&#xFE0E;</span>
            <div className="cw-tagrow"><span className="cw-eyebrow cw-tag">Site vs site</span><BonusTag /></div>
            <p className="cw-lp-mini__big">64%</p>
            <p className="cw-lp-mini__txt">on Chess.com.</p>
          </div>
          <div className="cw-lp-mini cw-lp-mini--c cw-bg-sunset">
            <div className="cw-lp-mini__seg"><span className="on" /><span className="on" /><span className="on" /><span className="on" /><span /><span /></div>
            <span className="cw-piece cw-lp-mini__piece" aria-hidden="true">&#9818;&#xFE0E;</span>
            <span className="cw-eyebrow cw-tag">You play like</span>
            <p className="cw-lp-mini__big cw-lp-mini__big--sm">Alekhine</p>
            <p className="cw-lp-mini__txt">81% match.</p>
          </div>
          </div>
          <p className="cw-lp-fan__label"><span className="cw-eyebrow cw-tag">{TONES.find((t) => t.id === v.tone)?.label} sounds like</span></p>
          <div className="cw-lp-fan__meme">{preview}</div>
        </div>
      </main>
    </Frame>
  );
}
