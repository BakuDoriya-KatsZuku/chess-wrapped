import { useEffect, useId, useRef, useState } from 'react';
import { isCurrentYear } from '../data/year';
import type { Platform } from '../data/types';
import { ScreenEgg } from '../eggs/CardEgg';
import { Frame, useLayout } from '../story/Frame';
import { BonusTag, Wordmark } from '../story/chrome';
import { cleanUsername as cleanName, PLATFORM_NAME, validateUsername } from '../app/run';
import { clearSavedData } from '../share/clearData';
import { challengeView, type ChallengePayload } from '../share/challenge';
import { delay, fmtN } from '../ui/format';
import './shared.css';
import './Landing.css';

export interface LandingValues {
  chesscom: string;
  lichess: string;
  year: number;
}

export interface LandingProps {
  initial: LandingValues;
  /** Server-side errors per account field (404, closed, 5xx). */
  errors: Partial<Record<Platform, string>>;
  /** Page-level message, e.g. "No games for @name in 2026." */
  notice: string | null;
  onSubmit: (v: LandingValues) => void;
  /** Opens the credits page (a subtle link on the landing). */
  onCredits?: () => void;
  /** A valid challenge link the visitor arrived with: shows the 00b banner and "Unwrap and compare". */
  challenge?: ChallengePayload | null;
}

const FIRST_YEAR = 2008;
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

export default function Landing({ initial, errors, notice, onSubmit, onCredits, challenge = null }: LandingProps) {
  const layout = useLayout();
  const uid = useId();
  const [v, setV] = useState(initial);
  /** Fields the user left once; an invalid name only shows its error after that. */
  const [touched, setTouched] = useState<Partial<Record<Platform, boolean>>>({});
  /** Fields edited since the server error arrived; the old server error no longer applies. */
  const [edited, setEdited] = useState<Partial<Record<Platform, boolean>>>({});
  const [cleared, setCleared] = useState<string | null>(null);
  const fieldRefs = useRef<Partial<Record<Platform, HTMLInputElement | null>>>({});

  const invalid = validateUsername('chesscom', v.chesscom) || validateUsername('lichess', v.lichess);
  const empty = !v.chesscom.trim() && !v.lichess.trim();
  const current = isCurrentYear(v.year);

  // After a failed run, put the keyboard on the first field that needs fixing.
  useEffect(() => {
    const first = FIELDS.find(({ platform }) => errors[platform]);
    if (first) fieldRefs.current[first.platform]?.focus();
  }, [errors]);

  const view = challenge ? challengeView(challenge) : null;
  const clearData = () => {
    void clearSavedData().then(({ keys, databases }) => {
      setCleared(keys + databases > 0 ? 'Saved data cleared.' : 'Nothing was saved on this device.');
    });
  };

  const fieldError = (platform: Platform): string | null => {
    if (errors[platform] && !edited[platform]) return errors[platform] ?? null;
    return touched[platform] ? validateUsername(platform, v[platform]) : null;
  };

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
      </div>
      <button className="cw-cta cw-lp-submit" type="submit" disabled={Boolean(invalid) || empty}>
        {view ? 'Unwrap and compare' : 'Unwrap my year'}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
      <p className="cw-caption cw-lp-fine">
        {view
          ? `After your story you get a side-by-side card with @${view.name}. Public games only; your browser talks to Chess.com and Lichess directly.`
          : 'Public games only. Everything runs in your browser. Nothing gets posted anywhere.'}
      </p>
    </form>
  );

  const footer = (
    <footer className={`cw-lp-foot${view ? ' cw-lp-foot--challenge' : ''}`}>
      <p className="cw-caption cw-lp-privacy">
        Your browser talks to Chess.com and Lichess directly. We have no server and keep no copy of your games. Jokes are unhinged. You were warned.
      </p>
      <div className="cw-lp-links">
        <button type="button" className="cw-lp-link" onClick={clearData}>Clear saved data</button>
        {onCredits && (
          <button type="button" className="cw-lp-link cw-lp-link--made" onClick={onCredits}>
            made with <span aria-hidden="true">&#9829;</span><span className="cw-sr">love</span>
          </button>
        )}
      </div>
      {cleared && <p className="cw-caption cw-lp-cleared" role="status">{cleared}</p>}
    </footer>
  );

  const dare = view && (
    <section className="cw-lp-dare" aria-label={`Challenge from @${view.name}`}>
      <span className="cw-lp-ribbon">Challenge</span>
      <p className="cw-lp-dare__who"><span className="cw-lp-avatar" aria-hidden="true">{view.name.charAt(0).toUpperCase()}</span>@{view.name}</p>
      <h1 className="cw-lp-dare__h">challenged you.</h1>
      <div className="cw-lp-dare__stat">
        <p className="cw-lp-dare__big">{Math.round(view.winPct)}%</p>
        <p className="cw-lp-dare__cap">their {view.year} win rate.<b>Beat it?</b></p>
      </div>
      <div className="cw-lp-dare__chips">
        <span>{fmtN(view.games)} games</span>
        {view.peak != null && <span>Peak {fmtN(view.peak)}</span>}
        {view.champion && <span>Plays like {view.champion}</span>}
      </div>
    </section>
  );

  const youName = cleanName(v.chesscom) || cleanName(v.lichess);
  const duel = view && (
    <div className="cw-lp-duel">
      <section className="cw-lp-pcard cw-lp-pcard--them" aria-label={`@${view.name}'s ${view.year}`}>
        <p className="cw-lp-pcard__who"><span className="cw-lp-avatar" aria-hidden="true">{view.name.charAt(0).toUpperCase()}</span>@{view.name}</p>
        <p className="cw-lp-pcard__big">{Math.round(view.winPct)}%</p>
        <p className="cw-lp-pcard__cap">win rate in {view.year}</p>
        <dl>
          <dt>Games</dt><dd>{fmtN(view.games)}</dd>
          {view.peak != null && <><dt>Peak rating</dt><dd>{fmtN(view.peak)}</dd></>}
          <dt>Site</dt><dd>{PLATFORM_NAME[view.platform]}</dd>
          {view.champion && <><dt>Plays like</dt><dd>{view.champion}</dd></>}
        </dl>
      </section>
      <div className="cw-lp-vs" aria-hidden="true">VS</div>
      <section className="cw-lp-pcard cw-lp-pcard--you" aria-label={`Your ${view.year}, not unwrapped yet`}>
        <p className="cw-lp-pcard__who"><span className="cw-lp-avatar" aria-hidden="true">{(youName || 'You').charAt(0).toUpperCase()}</span>{youName ? `@${youName}` : 'You'}</p>
        <p className="cw-lp-pcard__big">??%</p>
        <p className="cw-lp-pcard__cap">Unwrap to find out</p>
        <dl><dt>Games</dt><dd>?</dd><dt>Peak rating</dt><dd>?</dd><dt>Site</dt><dd>?</dd></dl>
      </section>
      <p className="cw-lp-duel__note">After your story: a side-by-side card you can send back to @{view.name}. Their numbers come from the link; we do not fetch their games.</p>
    </div>
  );

  const intro = view ? (
    <div className="cw-lp-intro cw-anim-rise">
      <span className="cw-eyebrow cw-tag">You&apos;ve been challenged</span>
      <h1 className="cw-h1 cw-lp-h1c"><span className="cw-lp-hl-pink">@{view.name}</span> challenged you.</h1>
      <p className="cw-body cw-lp-lede">Their {view.year} win rate: {Math.round(view.winPct)}%. Beat it? Unwrap your year and we put you side by side.</p>
    </div>
  ) : (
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
      <Frame layout="mobile" gradient="night" tone="dark" className={`cw-lp${view ? ' cw-lp--challenge' : ''}`}>
        <header className="cw-header">
          <Wordmark year={v.year} />
        </header>
        <div className="cw-deco cw-checker cw-lp-checks" aria-hidden="true" />
        <main className="cw-stage">
          {dare ?? intro}
          <div className="cw-anim-rise" style={delay(150)}>{form}</div>
          {footer}
        </main>
        <ScreenEgg screen="landing" layout={layout} onCredits={onCredits} />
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
          <div className="cw-anim-rise" style={delay(150)}>{form}</div>
          {footer}
        </div>
        {duel ?? <div className="cw-lp-fan">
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
        </div>}
      </main>
      <ScreenEgg screen="landing" layout={layout} onCredits={onCredits} />
    </Frame>
  );
}
