import { useRef, useState, type KeyboardEvent } from 'react';
import type { CardProps } from '../story/types';
import type { Tone } from '../stats/types';
import { Meme } from '../story/chrome';
import { useStoryActions } from '../story/actions';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtN, keepKeys } from '../ui/format';
import './kit.css';
import './Summary.css';

const TONES: Array<{ id: Tone; label: string }> = [
  { id: 'mild', label: 'Mild' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'unhinged', label: 'Unhinged' },
];

const FLAME = 'M12.5 1.5c.6 3.6 4.9 5.6 4.9 11a5.4 5.4 0 01-10.8 0c0-2.7 1.4-4.3 2.6-5.4.1 1.9.9 3 2 3.3.6-2.7-.5-5.4 1.3-8.9z';
const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ReplayIcon = () => <svg {...svgProps}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>;
const ToneIcon = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={FLAME} /></svg>;
const HomeIcon = () => <svg {...svgProps}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;

/** "Italian Game" -> "Italian", "Sicilian Defense" -> "Sicilian". Other names stay whole. */
const shortOpening = (family: string) => family.replace(/ (Game|Defen[sc]e|Opening)$/, '');

interface Tile { key: string; label: string; value: string; unit?: string; color?: 'lime' | 'cyan' | 'yellow' }

export default function SummaryCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { replay, startOver } = useStoryActions();
  // Tone panel is removed by the cards-B work package (the app plays one tone).
  const setTone = (_t: Tone) => {};
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const { accounts, volume, results, streaks, rating, openings, clock, inProgress, year } = stats;

  const tiles: Tile[] = [{ key: 'win', label: 'Win rate', value: `${results.winPct}%`, color: 'lime' }];
  if (streaks.longestWin) tiles.push({ key: 'streak', label: 'Best streak', value: fmtN(streaks.longestWin.length), unit: streaks.longestWin.length === 1 ? 'win' : 'wins' });
  for (const l of rating.lines) {
    tiles.push({ key: `peak-${l.platform}`, label: `Peak ${PLATFORM_NAME[l.platform]}`, value: fmtN(l.peak.rating), color: l.platform === 'lichess' ? 'cyan' : undefined });
  }
  const topOpening = [openings.topWhite, openings.topBlack].filter((o) => o != null).sort((a, b) => b.games - a.games)[0];
  if (topOpening) tiles.push({ key: 'opening', label: 'Top opening', value: shortOpening(topOpening.family), color: 'yellow' });
  if (volume.games >= 20) tiles.push({ key: 'persona', label: 'Clock persona', value: clock.tag, color: 'lime' });

  const siteWords = accounts.length === 2 ? 'two sites' : accounts[0] ? PLATFORM_NAME[accounts[0].platform] : 'chess';
  const yearLabel = inProgress ? `${year} so far` : String(year);
  const handles = accounts.map((a) => `@${a.username}`).join(' and ');

  const closePanel = () => {
    setOpen(false);
    setConfirming(false);
    toggleRef.current?.focus();
  };
  const pick = (t: Tone) => {
    if (t === tone) return closePanel();
    if (t === 'unhinged') return setConfirming(true);
    setTone(t);
    closePanel();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      closePanel();
      return;
    }
    keepKeys(e);
  };

  const poster = (
    <article className="cw-c-summary-share" aria-label={`Chess Wrapped ${yearLabel} summary for ${handles}`}>
      <div className="cw-c-summary-head">
        <span className="cw-c-summary-mark">CHESS<br />WRAPPED<br /><b>{yearLabel}</b></span>
        <span className="cw-piece cw-c-summary-king" aria-hidden="true">&#9818;&#xFE0E;</span>
      </div>
      <div className="cw-c-summary-accts">
        {accounts.map((a) => (
          <span key={a.platform} className={`cw-c-summary-acct cw-c-summary-acct--${a.platform}`}>
            <i aria-hidden="true" />
            <span className="cwb-wrap">{PLATFORM_NAME[a.platform]} @{a.username}</span>
          </span>
        ))}
      </div>
      <div className="cw-c-summary-hero">
        <span className="cw-c-summary-big">{fmtN(volume.games)}</span>
        <span className="cw-c-summary-unit">games<br />{fmtN(volume.hours)} hours</span>
      </div>
      <div className="cw-c-summary-grid">
        {tiles.map((t, i) => (
          <div
            key={t.key}
            className={`cw-c-summary-cell${t.color ? ` cw-c-summary-cell--${t.color}` : ''}${tiles.length % 2 === 1 && i === tiles.length - 1 ? ' is-wide' : ''}`}
          >
            <span className="cw-c-summary-k">{t.label}</span>
            <span className={`cw-c-summary-v cwb-wrap${t.value.length > 14 ? ' is-long' : ''}`}>{t.value}{t.unit && <small> {t.unit}</small>}</span>
          </div>
        ))}
      </div>
      <Meme line={line} tone={tone} className="cw-c-summary-meme" />
    </article>
  );

  const tonePanel = open && (
    <div className="cw-c-summary-tone cwb-live" role="group" aria-label="Joke tone">
      {confirming ? (
        <>
          <p className="cw-c-summary-confirm" role="alert">Unhinged has 18+ jokes. Turn it on?</p>
          <div className="cw-c-summary-opts">
            <button className="cwb-btn cwb-btn--dark" type="button" onClick={() => { setTone('unhinged'); closePanel(); }}>Turn it on</button>
            <button className="cwb-btn cwb-btn--secondary" type="button" autoFocus onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <div className="cw-c-summary-opts" role="radiogroup" aria-label="Joke tone">
          {TONES.map((t) => (
            <button
              key={t.id}
              className={`cwb-btn ${t.id === tone ? 'cwb-btn--primary' : 'cwb-btn--secondary'}`}
              type="button"
              role="radio"
              aria-checked={t.id === tone}
              onClick={() => pick(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const actions = (
    <div className="cw-c-summary-controls" onKeyDown={onKeyDown}>
      {tonePanel}
      <div className={`cw-c-summary-actions${desktop ? '' : ' is-bar'} cw-anim-rise`} style={delay(desktop ? 350 : 500)}>
        <button className={`cwb-btn cwb-live ${desktop ? 'cwb-btn--primary' : 'cwb-btn--secondary'}`} type="button" onClick={replay}>
          <ReplayIcon /><span>Replay</span>
        </button>
        <button
          ref={toggleRef}
          className="cwb-btn cwb-btn--secondary cwb-live"
          type="button"
          aria-expanded={open}
          onClick={() => { setOpen((o) => !o); setConfirming(false); }}
        >
          <ToneIcon /><span>Change tone</span>
        </button>
        <button className="cwb-btn cwb-btn--dark cwb-live" type="button" onClick={startOver}>
          <HomeIcon /><span>Start over</span>
        </button>
      </div>
    </div>
  );

  const confetti = <div className="cw-deco cw-c-summary-confetti" aria-hidden="true" />;

  if (desktop) {
    return (
      <>
        {confetti}
        <main className="cw-stage">
          <div className="cwb-col cw-c-summary-l">
            <p className="cw-eyebrow cw-tag cw-anim-rise">That&rsquo;s a wrap</p>
            <h1 className="cw-c-summary-h1 cwb-hero cw-anim-rise" tabIndex={-1} style={delay(80)}>Your {yearLabel}, in one picture.</h1>
            <p className="cw-c-summary-glass cw-anim-rise" style={delay(200)}>
              {fmtN(volume.games)} games on {siteWords}. One {clock.tag}.
            </p>
            {actions}
          </div>
          <div className="cwb-col cw-c-summary-r">
            <div className="cw-c-summary-preview">{poster}</div>
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      {confetti}
      <main className="cw-stage cw-c-summary-stage">
        <h1 className="cw-sr cwb-hero" tabIndex={-1}>Your {yearLabel}, in one picture</h1>
        {poster}
        {actions}
      </main>
    </>
  );
}

