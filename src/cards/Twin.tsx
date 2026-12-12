import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { KryptoniteStats, TwinStats } from '../stats/types';
import { Meme } from '../story/chrome';
import { delay, fmtN } from '../ui/format';
import { FallbackState, WaitState } from './Wait';
import { useWaiting } from './useWaiting';
import './kit.css';
import './Twin.css';

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const BoltIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2L4 13.5h6.5L9 22l11-12.5h-6.8L13.5 2z" /></svg>
);
/** A faceted gem for the kryptonite panel. */
const Gem = () => (
  <svg className="cw-c-twin-gem" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 4l22 14-6 34-16 8-16-8-6-34z" fill="var(--cw-green)" stroke="var(--cw-paper)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M32 4l-8 22 8 34 8-34zM10 18l14 8M54 18L40 26" fill="none" stroke="var(--cw-paper)" strokeWidth="2.5" strokeLinejoin="round" opacity="0.8" />
  </svg>
);

const trimStyle = (s: string) => s.replace(/^the /i, '');

/** Card 16: style twin and kryptonite. Waits for the opponent fetch, then shows what it has. */
export default function TwinCard(props: CardProps) {
  const { stats, line, tone } = props;
  const { twin, kryptonite } = stats;
  const busy = stats.background.opponents === 'pending' || stats.background.opponents === 'running';
  const waiting = useWaiting(!twin && !kryptonite && busy);
  if (!twin && !kryptonite) {
    return (
      <main className="cw-stage cw-c-twin cw-c-twin--empty">
        {waiting ? (
          <WaitState eyebrow="Twin & kryptonite" title="Comparing your style with your opponents..." progress={stats.background.opponentsProgress} />
        ) : (
          <FallbackState
            eyebrow="Twin & kryptonite"
            title="No style twin this year."
            text="No opponent played enough like you. Your style is one of a kind."
            line={line}
            tone={tone}
          />
        )}
      </main>
    );
  }
  return <Content {...props} twin={twin} kryptonite={kryptonite} />;
}

function Content({ stats, layout, line, tone, twin, kryptonite }: CardProps & { twin: TwinStats | null; kryptonite: KryptoniteStats | null }) {
  const desktop = layout === 'desktop';
  const mine = stats.accounts.find((a) => a.platform === twin?.platform) ?? stats.accounts[0];

  const twinPanel = twin && (
    <section className="cw-c-twin-panel cw-c-twin-panel--paper cw-c-twin-twin" aria-label="Your chess twin">
      <span className="cw-c-twin-k">Your chess twin</span>
      <div className="cw-c-twin-pair">
        <div className="cw-c-twin-who">
          <span className="cw-c-twin-knight cw-c-twin-knight--you" aria-hidden="true"><span className="cw-piece">&#9822;&#xFE0E;</span></span>
          <span className="cw-c-twin-cap cwb-wrap">@{mine?.username ?? 'you'}</span>
        </div>
        <div className="cw-c-twin-match">
          <span className="cw-c-twin-big">{twin.match}%</span>
          <span className="cw-c-twin-link" aria-hidden="true" />
          <span className="cw-c-twin-cap">style match</span>
        </div>
        <div className="cw-c-twin-who">
          <span className="cw-c-twin-knight cw-c-twin-knight--twin" aria-hidden="true"><span className="cw-piece">&#9822;&#xFE0E;</span></span>
          <span className="cw-c-twin-cap cwb-wrap">@{twin.name}</span>
        </div>
      </div>
      {twin.traits.length > 0 && (
        <ul className="cw-c-twin-shared" aria-label="What you share">
          {twin.traits.map((t) => <li key={t}><CheckIcon /><span>Both {t}</span></li>)}
        </ul>
      )}
      {twin.vsGames > 0 && <p className="cw-c-twin-cap cw-c-twin-vs">You played them {fmtN(twin.vsGames)} {twin.vsGames === 1 ? 'time' : 'times'} this year.</p>}
    </section>
  );

  const krypPanel = kryptonite && (
    <section className="cw-c-twin-panel cw-c-twin-panel--ink cw-c-twin-kryp" aria-label="Your kryptonite">
      <Gem />
      <div className="cwb-col cw-c-twin-krypbody">
        <div className="cw-c-twin-kryptop">
          <span className="cw-c-twin-k cw-c-twin-k--lime">Your kryptonite</span>
          {kryptonite.person && <span className="cw-c-twin-red">{kryptonite.person.danger}% danger</span>}
        </div>
        <p className="cw-c-twin-user cwb-wrap">{kryptonite.person ? `@${kryptonite.person.name}` : cap1(kryptonite.style)}</p>
        {kryptonite.person && (
          <div className="cw-c-twin-meter" role="img" aria-label={`Danger ${kryptonite.person.danger}%`}>
            <span style={{ '--v': `${kryptonite.person.danger}%` } as CSSProperties} />
          </div>
        )}
        <p className="cw-c-twin-body">
          {kryptonite.person ? `Their weapon: ${kryptonite.style}. ` : ''}You score <b>{kryptonite.belowExpectedPct}% below expected</b> against {kryptonite.person ? 'it' : kryptonite.style}{kryptonite.games > 0 ? ` (${fmtN(kryptonite.games)} games)` : ''}.
        </p>
        <p className="cw-c-twin-tip"><BoltIcon /><span>Tip: prepare one line vs {kryptonite.style}.</span></p>
      </div>
    </section>
  );

  const heroText = twin ? `${twin.match}%` : `${kryptonite?.belowExpectedPct ?? 0}%`;
  const heading = twin ? 'Same chess brain, different username.' : 'Your kryptonite.';
  const glass = twin
    ? <>Style match with <b className="cwb-wrap">@{twin.name}</b>, found among your own opponents.</>
    : <>Below your expected score against <b>{trimStyle(kryptonite?.style ?? '')}</b>.</>;
  const eyebrow = <p className="cw-eyebrow cw-tag cw-anim-rise">Twin &amp; kryptonite</p>;

  if (desktop) {
    return (
      <main className="cw-stage cw-c-twin">
        <div className="cwb-col cw-c-twin-l">
          {eyebrow}
          <h1 className="cw-c-twin-head cw-anim-rise" style={delay(80)} tabIndex={-1}>{heading}</h1>
          <p className="cw-c-twin-hero cw-anim-pop" style={delay(200)}>{heroText}</p>
          <p className="cw-c-twin-glass cw-anim-rise" style={delay(300)}>{glass}</p>
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwb-col cw-c-twin-r">
          {twinPanel}
          {krypPanel}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-twin">
      {eyebrow}
      <h1 className="cw-sr" tabIndex={-1}>{heading}</h1>
      {twinPanel}
      {krypPanel}
      <Meme line={line} tone={tone} />
    </main>
  );
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
