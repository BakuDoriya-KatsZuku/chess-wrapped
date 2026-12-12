import type { CSSProperties } from 'react';
import type { CardProps, Layout } from '../story/types';
import type { Stats } from '../stats/types';
import { Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import './Clock.css';

const fmt = (n: number) => n.toLocaleString('en-US');
const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SITE = { chesscom: 'Chess.com', lichess: 'Lichess' } as const;

const TAIL: Record<Stats['clock']['tag'], string> = {
  'Night Owl': 'The board never slept.',
  'Early Bird': 'Early bird, not an all-nighter.',
  'Daylight Player': 'Daylight is your time.',
  'Prime-Time Player': 'Evenings are your prime time.',
};

const signed = (v: number) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(1)}`;
const spoken = (v: number) => `${v < 0 ? 'minus' : 'plus'} ${Math.abs(v).toFixed(1)}`;

interface Dims { base: number; up: number; down: number; label: number }
const DIMS: Record<Layout, Dims> = {
  mobile: { base: 22, up: 64, down: 84, label: 24 },
  desktop: { base: 36, up: 96, down: 120, label: 28 },
};

export default function ClockCard({ stats, layout, line, tone }: CardProps) {
  const { clock, mainPlatform, mainSpeed } = stats;
  const { afterMidnight, tag, peakWindowStart, peakWeekday, byHour, blocks } = clock;

  const totalGames = byHour.reduce((a, b) => a + b, 0);
  const inWindow = (h: number) => (h - peakWindowStart + 24) % 24 < 3;
  const windowGames = byHour.reduce((a, n, h) => a + (inWindow(h) ? n : 0), 0);
  const windowShare = totalGames > 0 ? Math.round((windowGames / totalGames) * 100) : 0;
  const windowLabel = `${pad(peakWindowStart)}:00-${pad((peakWindowStart + 3) % 24)}:00`;
  const dayName = WEEKDAYS[peakWeekday] ?? '';
  const hasHabits = totalGames > 0;

  // Rating-per-game panel needs a main speed and at least two blocks with enough games.
  const known = blocks.filter((b) => b.perGame != null);
  const showBlocks = mainSpeed != null && known.length >= 2;
  const best = Math.max(...known.map((b) => b.perGame as number));
  const worst = Math.min(...known.map((b) => b.perGame as number));
  const bestIdx = best > 0 ? blocks.findIndex((b) => b.perGame === best) : -1;
  const worstIdx = worst < 0 && worst !== best ? blocks.findIndex((b) => b.perGame === worst) : -1;
  const dims = DIMS[layout];
  const maxUp = Math.max(0, ...known.map((b) => b.perGame as number));
  const maxDown = Math.max(0, ...known.map((b) => -(b.perGame as number)));
  let unit = dims.base;
  if (maxUp > 0) unit = Math.min(unit, (dims.up - dims.label) / maxUp);
  if (maxDown > 0) unit = Math.min(unit, (dims.down - dims.label) / maxDown);
  const downH = maxDown > 0 ? dims.down : 12;
  const noteText = mainSpeed ? `${SITE[mainPlatform]} ${mainSpeed}` : '';
  const blocksLabel = `Rating points per game by time of day, ${noteText}: `
    + blocks
      .map((b, i) => {
        const range = `${pad(b.start)} to ${pad(b.start + 4)}`;
        if (b.perGame == null) return `${range}, too few games`;
        return `${range}, ${spoken(b.perGame)}${i === bestIdx ? ', best' : ''}`;
      })
      .join('; ')
    + '.';

  const rise = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;
  const tags = (
    <div className="cw-c-clock-tagrow">
      <span className="cw-eyebrow cw-tag cw-anim-rise">Clock habits</span>
      <span className="cw-c-clock-owl">{tag}</span>
    </div>
  );
  const hero = <h1 className="cw-hero cw-c-clock-hero" tabIndex={-1}><Odometer value={fmt(afterMidnight)} /></h1>;
  const headline = `${afterMidnight === 1 ? 'game' : 'games'} after midnight. ${TAIL[tag]}`;
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  const blocksPanel = showBlocks && (
    <section className="cw-sticker cw-c-clock-panel cw-anim-rise" style={rise(layout === 'desktop' ? 200 : 400)} aria-label="Rating per game by time of day">
      <div className="cw-c-clock-panel__head">
        <h2>{layout === 'desktop' ? 'Rating per game, by time of day' : 'Rating per game'}</h2>
        <p>{noteText}</p>
      </div>
      <div
        className="cw-c-clock-blocks"
        role="img"
        aria-label={blocksLabel}
        style={{ '--unit': `${unit}px`, '--up': `${dims.up}px`, '--down': `${downH}px` } as CSSProperties}
      >
        {blocks.map((b, i) => {
          const v = b.perGame;
          const cls = v == null ? ' is-na' : i === bestIdx ? ' is-best' : i === worstIdx ? ' is-worst' : '';
          return (
            <div key={b.start} className={`cw-c-clock-blk${cls}`} style={{ '--i': i } as CSSProperties}>
              <div className="cw-c-clock-up">
                {v == null && (
                  <>
                    <span className="cw-c-clock-na" />
                    <span className="cw-c-clock-na-label">too few<br />games</span>
                  </>
                )}
                {v != null && v >= 0 && (
                  <>
                    <span className="cw-c-clock-bar" style={{ '--v': v } as CSSProperties} />
                    <span className="cw-c-clock-val" style={{ '--v': v } as CSSProperties}>{signed(v)}</span>
                  </>
                )}
              </div>
              <div className="cw-c-clock-down">
                {v != null && v < 0 && (
                  <>
                    <span className="cw-c-clock-bar" style={{ '--v': -v } as CSSProperties} />
                    <span className="cw-c-clock-val" style={{ '--v': -v } as CSSProperties}>{signed(v)}</span>
                  </>
                )}
              </div>
              <span className="cw-c-clock-blk-lab">{pad(b.start)}-{pad(b.start + 4)}</span>
            </div>
          );
        })}
      </div>
      {layout === 'desktop' && (
        <p className="cw-c-clock-legend" aria-hidden="true">
          <span><i style={{ background: 'var(--cw-win)' }} />Gain</span>
          <span><i style={{ background: 'var(--cw-loss)' }} />Loss</span>
          <span><i style={{ background: 'var(--cw-lime)' }} />Best block</span>
        </p>
      )}
    </section>
  );

  if (layout === 'desktop') {
    return (
      <>
        <MoonDeco />
        <main className="cw-stage cw-c-clock">
          <div className="cw-c-clock-col cw-c-clock-col--left">
            {tags}
            {hero}
            <p className="cw-h2 cw-anim-rise" style={rise(200)}>{headline}</p>
            {meme}
          </div>
          <div className="cw-c-clock-col cw-c-clock-col--right">
            {blocksPanel}
            {hasHabits && (
              <section className="cw-sticker cw-c-clock-panel cw-anim-rise" style={rise(400)} aria-label="When you play">
                <div className="cw-c-clock-panel__head">
                  <h2>When you play</h2>
                  <p>{stats.accounts.length > 1 ? 'Both sites' : SITE[mainPlatform]}, local time</p>
                </div>
                <div className="cw-c-clock-day" role="img" aria-label={`Busiest window ${windowLabel.replace('-', ' to ')}`}>
                  {byHour.map((_, h) => <i key={h} className={inWindow(h) ? 'on' : ''} />)}
                </div>
                <div className="cw-c-clock-day-scale" aria-hidden="true">
                  {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => <span key={h}>{pad(h)}</span>)}
                </div>
                <div className="cw-c-clock-stats3">
                  <div className="cw-c-clock-stat cw-c-clock-stat--ink">
                    <small>Busiest window</small><b>{windowLabel}</b><span>{windowShare}% of your games</span>
                  </div>
                  <div className="cw-c-clock-stat cw-c-clock-stat--lime">
                    <small>Busiest day</small><b>{dayName}</b><span>most games of any weekday</span>
                  </div>
                  <div className="cw-c-clock-stat">
                    <small>After midnight</small><b>{fmt(afterMidnight)}</b><span>{afterMidnight === 1 ? 'game' : 'games'}</span>
                  </div>
                </div>
              </section>
            )}
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <MoonDeco />
      <main className="cw-stage cw-c-clock">
        {tags}
        {hero}
        <p className="cw-h2 cw-anim-rise" style={rise(200)}>{headline}</p>
        {hasHabits && (
          <div className="cw-c-clock-tiles cw-anim-rise" style={rise(300)}>
            <div className="cw-c-clock-tile"><small>Busiest window</small><b>{windowLabel}</b></div>
            <div className="cw-c-clock-tile"><small>Busiest day</small><b>{dayName}</b></div>
          </div>
        )}
        {blocksPanel}
        {meme}
      </main>
    </>
  );
}

function MoonDeco() {
  return (
    <div className="cw-deco cw-c-clock-moon" aria-hidden="true">
      <svg viewBox="0 0 100 100"><path fill="currentColor" d="M62 8a44 44 0 1 0 30 70A38 38 0 0 1 62 8z" /></svg>
    </div>
  );
}
