import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { ChampionPick } from '../stats/types';
import { Meme } from '../story/chrome';
import { cap, delay } from '../ui/format';
import './kit.css';
import './Champion.css';

const title = (p: ChampionPick) => (p.list === 'women' ? "Women's World Champion" : 'World Champion');
/** "2018-" reads "since 2018"; ranges such as "1927-35, 1937-46" stay as they are. */
const reign = (p: ChampionPick) => p.reign.replace(/^(\d{4})-$/, 'since $1');
const meta = (p: ChampionPick) => `${title(p)}${p.reign ? ` ${reign(p)}` : ''}`;

/** Card 17: champion match. */
export default function ChampionCard({ stats, layout, line, tone }: CardProps) {
  const c = stats.champion;
  if (!c) return null;
  const desktop = layout === 'desktop';
  const { best, runnerUp } = c;

  const tcard = (
    <article className={`cw-c-champ-card${best.name.length > 18 || best.traits.length > 3 ? ' is-tight' : ''}`} aria-label={`Champion match: ${best.name}, ${best.match}%`}>
      <div className="cw-c-champ-portrait">
        <span className="cw-c-champ-glyph cw-piece" aria-hidden="true">&#9822;&#xFE0E;</span>
        <span className="cw-c-champ-label">{best.list === 'women' ? "Women's champion" : 'World champion'}</span>
      </div>
      <div className="cw-c-champ-badge" aria-hidden="true"><div><b>{best.match}%</b><span>match</span></div></div>
      <div className="cwb-col" style={{ gap: 4 }}>
        <p className="cw-c-champ-name cwb-wrap">{best.name}</p>
        <p className="cw-c-champ-meta">{meta(best)}</p>
      </div>
      {best.traits.length > 0 && (
        <ul className="cw-c-champ-pills" aria-label="Shared traits">
          {best.traits.map((t) => <li key={t} className="cw-c-champ-pill">{cap(t)}</li>)}
        </ul>
      )}
    </article>
  );

  const eyebrow = <p className="cw-eyebrow cw-tag cw-anim-rise">Champion match</p>;

  if (desktop) {
    const rows = [best, ...(runnerUp ? [runnerUp] : [])];
    return (
      <main className="cw-stage cw-c-champ">
        <div className="cwb-col cw-c-champ-l">
          {eyebrow}
          <h1 className="cw-c-champ-head cw-anim-rise" style={delay(80)} tabIndex={-1}>You play like {best.name}.</h1>
          <p className="cw-c-champ-hero cw-anim-pop" style={delay(200)}>{best.match}%</p>
          {best.traits.length > 0 && (
            <p className="cw-c-champ-glass cw-anim-rise" style={delay(300)}>Style match. Shared: {best.traits.join(', ')}.</p>
          )}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cw-c-champ-r">
          <div className="cw-c-champ-wrap">{tcard}</div>
          <section className="cw-c-champ-cmp cw-anim-rise" style={delay(700)} aria-label="Your closest champions">
            <span className="cw-c-champ-k">Your closest matches</span>
            {rows.map((p, i) => (
              <div key={p.id} className="cw-c-champ-row">
                <span className="cw-c-champ-rname cwb-wrap">{p.name}</span>
                <span className="cw-c-champ-rpct">{p.match}%</span>
                <div className={`cw-c-champ-meter cw-c-champ-meter--${i === 0 ? 'lime' : 'violet'}`} role="img" aria-label={`${p.name}, ${p.match}%`}>
                  <span style={{ '--v': `${p.match}%` } as CSSProperties} />
                </div>
              </div>
            ))}
            <p className="cw-c-champ-cap">
              Compared with every world champion and women&rsquo;s world champion in the data.
              {runnerUp ? ` Runner-up: ${runnerUp.name}${runnerUp.reign ? `, ${reign(runnerUp)}` : ''}.` : ''}
            </p>
            <p className="cw-c-champ-cap cw-c-champ-credit">{c.credit}</p>
          </section>
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-champ">
      {eyebrow}
      <h1 className="cw-c-champ-head cw-anim-rise" style={delay(80)} tabIndex={-1}>You play like...</h1>
      <div className="cw-c-champ-wrap">{tcard}</div>
      {runnerUp && (
        <div className="cw-c-champ-runner cw-anim-rise" style={delay(900)}>
          <span className="cw-c-champ-rbody cwb-wrap"><b>Runner-up:</b> {runnerUp.name}</span>
          <span className="cwb-mono">{runnerUp.match}%</span>
        </div>
      )}
      <Meme line={line} tone={tone} />
      <p className="cw-c-champ-cap cw-c-champ-credit">{c.credit}</p>
    </main>
  );
}
