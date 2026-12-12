import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';
import { useStoryActions } from '../story/actions';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtN, keepKeys } from '../ui/format';
import { ALL_CARDS } from './index';
import { shortOpening, topPiece } from './summaryData';
import './kit.css';
import './Summary.css';

const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ShareIcon = () => <svg {...svgProps}><path d="M12 14V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" /></svg>;
const DownloadIcon = () => <svg {...svgProps}><path d="M12 3v11M7 10l5 5 5-5" /><path d="M5 19h14" /></svg>;
const ReplayIcon = () => <svg {...svgProps}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>;
const SwordsIcon = () => <svg {...svgProps}><path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 19l6-6" /><path d="M16 16l4 4" /><path d="M19 21l2-2" /><path d="M9.5 6.5L14 2h3v3l-4.5 4.5" /><path d="M5 14l-2 2" /></svg>;
const CompareIcon = () => <svg {...svgProps}><path d="M4 8h14M14 4l4 4-4 4" /><path d="M20 16H6M10 12l-4 4 4 4" /></svg>;
const HomeIcon = () => <svg {...svgProps}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;

interface Tile { key: string; label: string; value: string; unit?: string; color?: 'lime' | 'cyan' | 'yellow'; glyph?: string }

const X_URL = 'https://x.com/UzuHa_NaruSuke';
const VORFLUX_URL = 'https://vorflux.com/';

/** The credit line. Links open in a new tab and never reach the story's tap zones. */
function Credit() {
  return (
    <p className="cw-c-summary-credit">
      Built with love by{' '}
      <a className="cwb-live" href={X_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} onKeyDown={keepKeys}>Viram</a>
      {' '}using{' '}
      <a className="cwb-live" href={VORFLUX_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} onKeyDown={keepKeys}>Vorflux</a>
    </p>
  );
}

export default function SummaryCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { replay, startOver, shareCard, challenge, compare } = useStoryActions();
  const { accounts, volume, results, streaks, rating, openings, inProgress, year, trophies, champion, personality, pieces } = stats;

  const share = () => {
    const def = ALL_CARDS.find((c) => c.id === 'summary');
    if (def) shareCard(def);
  };

  const tiles: Tile[] = [{ key: 'win', label: 'Win rate', value: `${results.winPct}%`, color: 'lime' }];
  if (streaks.longestWin) tiles.push({ key: 'streak', label: 'Best streak', value: fmtN(streaks.longestWin.length), unit: streaks.longestWin.length === 1 ? 'win' : 'wins' });
  for (const l of rating.lines) {
    tiles.push({ key: `peak-${l.platform}`, label: `Peak ${PLATFORM_NAME[l.platform]}`, value: fmtN(l.peak.rating), color: l.platform === 'lichess' ? 'cyan' : undefined });
  }
  const topOpening = [openings.topWhite, openings.topBlack].filter((o) => o != null).sort((a, b) => b.games - a.games)[0];
  if (topOpening) tiles.push({ key: 'opening', label: 'Top opening', value: shortOpening(topOpening.family), color: 'yellow' });
  const piece = topPiece(pieces?.shares);
  if (piece) tiles.push({ key: 'piece', label: 'Top piece', value: piece.name, glyph: piece.glyph });
  if (trophies) tiles.push({ key: 'badges', label: 'Badges', value: fmtN(trophies.unlocked), unit: `/ ${trophies.total}` });
  if (champion) tiles.push({ key: 'champion', label: 'Plays like', value: champion.best.name, color: 'lime' });

  const siteWords = accounts.length === 2 ? 'two sites' : accounts[0] ? PLATFORM_NAME[accounts[0].platform] : 'chess';
  const yearLabel = inProgress ? `${year} so far` : String(year);
  const handles = accounts.map((a) => `@${a.username}`).join(' and ');
  const summaryLine = `${fmtN(volume.games)} games on ${siteWords}.${personality ? ` One ${personality.title.replace(/^The /, '')}.` : ''}`;

  const poster = (
    <article className="cw-c-summary-share" aria-label={`Chess Wrapped ${yearLabel} summary for ${handles}`}>
      <div className="cw-c-summary-head">
        <span className="cw-c-summary-mark">CHESS <br />WRAPPED <br /><b>{yearLabel}</b></span>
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
        <span className="cw-c-summary-unit">games<br />{fmtN(Math.round(volume.hours))} hours</span>
      </div>
      <div className="cw-c-summary-grid">
        {tiles.map((t, i) => (
          <div
            key={t.key}
            className={`cw-c-summary-cell${t.color ? ` cw-c-summary-cell--${t.color}` : ''}${tiles.length % 2 === 1 && i === tiles.length - 1 ? ' is-wide' : ''}`}
          >
            <span className="cw-c-summary-k">{t.label}</span>
            <span className={`cw-c-summary-v cwb-wrap${t.value.length > 14 ? ' is-long' : ''}`}>
              {t.value}{t.unit && <small> {t.unit}</small>}{t.glyph && <span className="cw-piece cw-c-summary-glyph" aria-hidden="true"> {t.glyph}&#xFE0E;</span>}
            </span>
          </div>
        ))}
      </div>
      {personality && (
        <div className="cw-c-summary-persona">
          <span className="cw-c-summary-k">Chess personality</span>
          <strong className="cwb-wrap">{personality.title}</strong>
        </div>
      )}
      <Meme line={line} tone={tone} className="cw-c-summary-meme" />
    </article>
  );

  const actions = (
    <div className={`cw-c-summary-actions${desktop ? '' : ' is-bar'} cw-anim-rise`} style={delay(desktop ? 350 : 500)}>
      <button className="cwb-btn cwb-btn--primary cwb-live" type="button" onClick={share} onKeyDown={keepKeys}>
        <ShareIcon /><span>Share</span>
      </button>
      <button className="cwb-btn cwb-btn--secondary cwb-live" type="button" onClick={share} onKeyDown={keepKeys}>
        <DownloadIcon /><span>{desktop ? 'Download image' : 'Download'}</span>
      </button>
      <button className="cwb-btn cwb-btn--secondary cwb-live" type="button" onClick={replay} onKeyDown={keepKeys}>
        <ReplayIcon /><span>Replay</span>
      </button>
      <button className="cwb-btn cwb-btn--secondary cwb-live" type="button" onClick={challenge} onKeyDown={keepKeys}>
        <SwordsIcon /><span>{desktop ? 'Challenge a friend' : 'Challenge'}</span>
      </button>
      <button className="cwb-btn cwb-btn--secondary cwb-live" type="button" onClick={compare} onKeyDown={keepKeys}>
        <CompareIcon /><span>{desktop ? 'Compare with a friend' : 'Compare'}</span>
      </button>
      <button className="cwb-btn cwb-btn--dark cwb-live" type="button" onClick={startOver} onKeyDown={keepKeys}>
        <HomeIcon /><span>Start over</span>
      </button>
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
            <p className="cw-c-summary-glass cw-anim-rise" style={delay(200)}>{summaryLine}</p>
            {actions}
            <Credit />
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
        <Credit />
      </main>
    </>
  );
}
