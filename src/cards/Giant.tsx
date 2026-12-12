import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { Stats } from '../stats/types';
import { Meme } from '../story/chrome';
import { Hero } from './kit';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtDay, fmtN, fmtSigned } from '../ui/format';
import './kit.css';
import './Giant.css';

type Upset = NonNullable<Stats['giant']['biggestUpset']>;
const css = (v: Record<string, string | number>) => v as CSSProperties;
const pct = (n: number) => `${Math.min(100, Math.max(0, n)).toFixed(1)}%`;

/** Rating axis for the upset bars: whole hundreds, with the "you" bar well above the floor. */
function upsetDomain(u: Upset) {
  const lo = Math.max(0, Math.floor((Math.min(u.userRating, u.opponentRating) - 300) / 100) * 100);
  let hi = Math.ceil(Math.max(u.userRating, u.opponentRating) / 100) * 100;
  if (hi - Math.max(u.userRating, u.opponentRating) < 50) hi += 100;
  return { lo, hi };
}

function UpsetMeta({ u }: { u: Upset }) {
  return (
    <div className="cw-c-giant-meta">
      <span className="cw-c-giant-pill cw-c-giant-pill--win">You won</span>
      <span className="cw-c-giant-pill">{PLATFORM_NAME[u.platform]} {u.speed}</span>
      <span className="cw-c-giant-pill">{fmtDay(u.ms)}</span>
    </div>
  );
}

const upsetAlt = (u: Upset) =>
  `You, rated ${u.userRating}, beat ${u.opponent}, rated ${u.opponentRating}. Gap ${u.gap} points.`;

/** Mobile: two horizontal bars with the gap hatched between them. */
function HBars({ u }: { u: Upset }) {
  const { lo, hi } = upsetDomain(u);
  const at = (r: number) => ((r - lo) / (hi - lo)) * 100;
  const mid = Math.round((lo + hi) / 2);
  return (
    <div className="cw-c-giant-hbars" role="img" aria-label={upsetAlt(u)}>
      <div className="cw-c-giant-hbar">
        <div className="cw-c-giant-lab"><span>You</span><b>{u.userRating}</b></div>
        <div className="cw-c-giant-track">
          <span className="cw-c-giant-fill cw-c-giant-fill--you" style={css({ '--w': pct(at(u.userRating)) })} />
          <span className="cw-c-giant-gap" style={css({ '--from': pct(at(u.userRating)), '--to': pct(at(u.opponentRating)) })}>
            <b>{fmtSigned(u.gap)}</b>
          </span>
        </div>
      </div>
      <div className="cw-c-giant-hbar">
        <div className="cw-c-giant-lab"><span className="cwb-wrap">@{u.opponent}</span><b>{u.opponentRating}</b></div>
        <div className="cw-c-giant-track">
          <span className="cw-c-giant-fill cw-c-giant-fill--opp" style={css({ '--w': pct(at(u.opponentRating)), '--delay': '550ms' })} />
        </div>
      </div>
      <div className="cw-c-giant-axis" aria-hidden="true"><span>{lo}</span><span>{mid}</span><span>{hi}</span></div>
    </div>
  );
}

/** Desktop: two vertical bars and a dashed gap bracket. */
const V_SCALE = 190; // px for the full axis
const V_BASE = 34; // px below the axis floor for the labels
function VBars({ u }: { u: Upset }) {
  const { lo, hi } = upsetDomain(u);
  const h = (r: number) => ((r - lo) / (hi - lo)) * V_SCALE;
  const hu = h(u.userRating);
  const ho = h(u.opponentRating);
  const ticks = [0, 1, 2, 3].map((k) => Math.round(lo + ((hi - lo) * k) / 3));
  return (
    <div className="cw-c-giant-vs" role="img" aria-label={upsetAlt(u)}>
      <div className="cw-c-giant-vaxis" aria-hidden="true">
        {ticks.map((t, k) => <span key={k} style={{ bottom: V_BASE + (V_SCALE * k) / 3 - 7 }}>{t}</span>)}
      </div>
      <div className="cw-c-giant-vcol">
        <span className="cw-c-giant-vbar cw-c-giant-vbar--you" style={css({ '--h': `${hu}px` })} />
        <span className="cw-c-giant-vgap" style={css({ '--h': `${hu + V_BASE}px`, '--g': `${ho - hu}px` })}><b>{fmtSigned(u.gap)}</b></span>
        <span className="cw-c-giant-vcap" style={css({ '--h': `${hu + V_BASE}px` })}>
          <span className="cw-piece" aria-hidden="true">&#9817;&#xFE0E;</span><b>{u.userRating}</b>
        </span>
        <span className="cw-c-giant-vlab">You</span>
      </div>
      <div className="cw-c-giant-vcol">
        <span className="cw-c-giant-vbar cw-c-giant-vbar--opp" style={css({ '--h': `${ho}px`, '--delay': '550ms' })} />
        <span className="cw-c-giant-vcap" style={css({ '--h': `${ho + V_BASE}px` })}>
          <span className="cw-piece" aria-hidden="true">&#9818;&#xFE0E;</span><b>{u.opponentRating}</b>
        </span>
        <span className="cw-c-giant-vlab cwb-wrap">@{u.opponent}</span>
      </div>
    </div>
  );
}

export default function GiantCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { biggestUpset: upset, clutchWins, avgOpp } = stats.giant;
  const rows = ([
    { key: 'won', label: 'You won', long: 'When you won', value: avgOpp.won, cls: 'win' },
    { key: 'drew', label: 'You drew', long: 'When you drew', value: avgOpp.drew, cls: 'draw' },
    { key: 'lost', label: 'You lost', long: 'When you lost', value: avgOpp.lost, cls: 'loss' },
  ] as const).filter((r) => r.value != null) as Array<{ key: string; label: string; long: string; value: number; cls: string }>;

  const scope = `${PLATFORM_NAME[stats.mainPlatform]}${stats.mainSpeed ? ` ${stats.mainSpeed}` : ''}`;
  const avgTitle = `Avg opponent rating${desktop ? '' : `, ${scope}`}`;
  const lo = rows.length ? Math.floor(Math.min(...rows.map((r) => r.value)) / 100) * 100 : 0;
  let hi = rows.length ? Math.ceil(Math.max(...rows.map((r) => r.value)) / 100) * 100 : 0;
  if (hi <= lo) hi = lo + 100;

  // Hero: the biggest upset; with no upset the clutch count takes over.
  const showClutch = clutchWins > 0 && upset != null;
  const heroText = upset ? fmtSigned(upset.gap) : fmtN(clutchWins);

  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Giant-slayer</span>;
  const hero = (
    <>
      <Hero text={heroText} />
      <p className="cw-h2 cw-anim-rise" style={delay(200)}>
        {upset ? 'rating points above you. You won anyway.' : 'wins with under 2.13 s on your clock. Ice in your veins.'}
      </p>
    </>
  );

  const upsetPanel = upset && (
    <section className="cw-sticker cwb-panel cw-anim-rise" style={delay(desktop ? 200 : 300)} aria-label="Biggest upset">
      <div className="cwb-panel-head">
        <h2 className="cwb-panel-title">Biggest upset</h2>
        {desktop && <UpsetMeta u={upset} />}
      </div>
      {!desktop && <UpsetMeta u={upset} />}
      {desktop ? <VBars u={upset} /> : <HBars u={upset} />}
    </section>
  );

  const clutch = showClutch && (
    <section className="cw-sticker cw-sticker--ink cw-c-giant-clutch" aria-label="Clutch wins">
      <span className="cw-c-giant-timer">0:02.13</span>
      <b>{fmtN(clutchWins)}</b>
      <span>{clutchWins === 1 ? 'win' : 'wins'} with under 2.13&nbsp;s on your clock</span>
    </section>
  );

  const avg = rows.length > 0 && (
    <section className="cw-sticker cw-c-giant-avg" aria-label={`Average opponent rating, ${scope}`}>
      <h2 className="cw-c-giant-avg-title">{avgTitle}</h2>
      {desktop ? (
        <>
          <div className="cw-c-giant-avgbars">
            {rows.map((r, i) => (
              <div key={r.key} className="cw-c-giant-avgrow">
                <span>{r.long}</span>
                <i className={`cw-c-giant-c-${r.cls}`} style={css({ '--w': pct(Math.max(8, ((r.value - lo) / (hi - lo)) * 100)), '--delay': `${700 + i * 100}ms` })} />
                <b>{r.value}</b>
              </div>
            ))}
          </div>
          <p className="cwb-panel-note cw-c-giant-note">{scope}, all {stats.year} games{stats.inProgress ? ' so far' : ''}</p>
        </>
      ) : (
        <dl>
          {rows.map((r) => (
            <div key={r.key} className="cw-c-giant-dlrow">
              <dt><i className={`cw-c-giant-c-${r.cls}`} />{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );

  const slingshot = <div className="cw-deco cw-piece cw-c-giant-slingshot" aria-hidden="true">&#9817;&#xFE0E;</div>;

  if (desktop) {
    return (
      <>
        {slingshot}
        <main className="cw-stage">
          <div className="cwb-col cwb-col--left">
            {eyebrow}
            {hero}
            <Meme line={line} tone={tone} />
          </div>
          <div className="cwb-col cwb-col--right cw-c-giant-right">
            {upsetPanel}
            {(clutch || avg) && (
              <div className={`cw-c-giant-detail${clutch && avg ? '' : ' is-one'} cw-anim-rise`} style={delay(400)}>
                {clutch}
                {avg}
              </div>
            )}
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      {slingshot}
      <main className="cw-stage cwb-stage">
        {eyebrow}
        {hero}
        {upsetPanel}
        {(clutch || avg) && (
          <div className={`cw-c-giant-duo${clutch && avg ? '' : ' is-one'} cw-anim-rise`} style={delay(450)}>
            {clutch}
            {avg}
          </div>
        )}
        <Meme line={line} tone={tone} />
      </main>
    </>
  );
}
