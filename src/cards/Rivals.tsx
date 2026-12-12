import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { OpponentRecord } from '../stats/types';
import { PLATFORM_NAME } from '../app/run';
import { Meme } from '../story/chrome';
import { delay, fmtN, keepKeys } from '../ui/format';
import './kit.css';
import './Rivals.css';

const MAX_DOTS = 36;
const css = (v: Record<string, string | number>) => v as CSSProperties;

type Result = 'W' | 'D' | 'L';

/** One dot per game, grouped by result (the stats keep totals, not game order). Scaled down above MAX_DOTS. */
function dotsFor(r: OpponentRecord): Result[] {
  const total = r.wins + r.draws + r.losses;
  const k = total > MAX_DOTS ? MAX_DOTS / total : 1;
  const n = (x: number) => (x === 0 ? 0 : Math.max(1, Math.round(x * k)));
  return [
    ...Array<Result>(n(r.wins)).fill('W'),
    ...Array<Result>(n(r.draws)).fill('D'),
    ...Array<Result>(n(r.losses)).fill('L'),
  ];
}

function Dots({ record, letters, cols = 12, label }: { record: OpponentRecord; letters: boolean; cols?: number; label: string }) {
  return (
    <div className="cw-c-rivals-rdots" style={css({ '--cols': cols })} role="img" aria-label={label}>
      {dotsFor(record).map((d, i) => (
        <span key={i} className={`cw-c-rivals-rdot cw-c-rivals-rdot--${d}`} style={css({ '--i': i })}>
          {letters ? d : null}
        </span>
      ))}
    </div>
  );
}

const profileUrl = (r: OpponentRecord) =>
  r.platform === 'chesscom'
    ? `https://www.chess.com/member/${encodeURIComponent(r.name)}`
    : `https://lichess.org/@/${encodeURIComponent(r.name)}`;

const score = (r: OpponentRecord) => `${r.wins}–${r.losses}`;
/** Font size that keeps a score like "112–134" inside its box. */
const fit = (text: string, max: number, room: number) => Math.min(max, Math.floor(room / (0.78 * text.length)));

const Swords = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 19l6-6" /><path d="M16 16l4 4" /><path d="M19 21l2-2" /><path d="M9.5 6.5L14 2h3v3l-4.5 4.5" /><path d="M5 14l-2 2" />
  </svg>
);

export default function RivalsCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { nemesis, victim, uniqueOpponents } = stats.rivals;
  const focus = nemesis ?? victim;
  const wlabel = (r: OpponentRecord, what: string) =>
    `${r.games} games against @${r.name}: ${r.wins} wins, ${r.losses} losses, ${r.draws} draws${what}`;

  const head = uniqueOpponents > 1
    ? `${fmtN(uniqueOpponents)} opponents. ${nemesis ? 'One had your number.' : 'One kept losing to you.'}`
    : nemesis ? 'One had your number.' : 'One kept losing to you.';

  const eyebrow = <p className="cw-eyebrow cw-tag cw-anim-rise">Rivals</p>;

  const nemesisPanel = nemesis && (
    <section className="cw-c-rivals-panel cw-c-rivals-panel--paper cw-c-rivals-nem" aria-label="Your nemesis">
      <div className="cw-c-rivals-top">
        <span className="cw-c-rivals-redpill">Nemesis</span>
        <span className="cw-c-rivals-cap cw-c-rivals-mono">{desktop ? `Jan – Dec` : `${fmtN(nemesis.games)} games`}</span>
      </div>
      <p className="cw-c-rivals-user">@{nemesis.name}</p>
      {!desktop && (
        <div className="cw-c-rivals-score">
          <span className="cw-c-rivals-big" style={css({ fontSize: fit(score(nemesis), 56, 215) })}>{score(nemesis)}</span>
          <span className="cw-c-rivals-cap" style={{ paddingBottom: 6 }}>wins&ndash;losses{nemesis.draws > 0 && <><br />+ {nemesis.draws} draws</>}</span>
        </div>
      )}
      <Dots record={nemesis} letters label={wlabel(nemesis, '')} />
      {desktop && (
        <div className="cw-c-rivals-legend" aria-hidden="true">
          <span><i style={{ background: 'var(--cw-win)' }} />Win {nemesis.wins}</span>
          {nemesis.draws > 0 && <span><i style={{ background: 'var(--cw-draw)' }} />Draw {nemesis.draws}</span>}
          <span><i style={{ background: 'var(--cw-loss)' }} />Loss {nemesis.losses}</span>
        </div>
      )}
      <a
        className="cwb-btn cwb-btn--primary cwb-live cw-c-rivals-rematch"
        href={profileUrl(nemesis)}
        target="_blank"
        rel="noopener noreferrer"
        onKeyDown={keepKeys}
        aria-label={`Rematch @${nemesis.name} in 2027: open their ${PLATFORM_NAME[nemesis.platform]} profile in a new tab`}
      >
        <Swords />
        <span>Rematch in 2027?</span>
      </a>
    </section>
  );

  const victimPanel = victim && (
    <section className="cw-c-rivals-panel cw-c-rivals-panel--lime cw-c-rivals-vic" aria-label="Favourite victim">
      <div className="cwb-col" style={{ gap: desktop ? 6 : 4 }}>
        <span className="cw-c-rivals-k">Favourite victim</span>
        <p className="cw-c-rivals-user">@{victim.name}</p>
        {!desktop && <span className="cw-c-rivals-cap">{victim.games} games, {victim.wins} {victim.wins === 1 ? 'win' : 'wins'}</span>}
      </div>
      <span className="cw-c-rivals-big" style={css({ fontSize: fit(score(victim), desktop ? 72 : 36, desktop ? 215 : 120) })}>{score(victim)}</span>
      {desktop && (
        <>
          <Dots record={victim} letters={false} cols={Math.min(victim.games, MAX_DOTS, 12)} label={wlabel(victim, '')} />
          <span className="cw-c-rivals-cap">{victim.games} games, {victim.wins} {victim.wins === 1 ? 'win' : 'wins'}. Thanks for the games.</span>
        </>
      )}
    </section>
  );

  const deco = (
    <span className="cw-deco cw-c-rivals-cropdeco cw-piece" style={desktop ? { right: -90, top: 90, fontSize: 380 } : { right: -70, top: 150 }} aria-hidden="true">
      &#9820;&#xFE0E;
    </span>
  );

  if (desktop) {
    return (
      <>
        {deco}
        <main className="cw-stage">
          <div className="cwb-col cw-c-rivals-l">
            {eyebrow}
            <h1 className="cw-c-rivals-head cwb-hero cw-anim-rise" tabIndex={-1} style={delay(80)}>
              {focus ? `You vs @${focus.name}.` : head}
            </h1>
            {focus && (
              <p className="cw-c-rivals-hero cw-anim-pop" style={css({ '--delay': '200ms', fontSize: fit(score(focus), 160, 512) })}>
                {score(focus)}
              </p>
            )}
            {focus && (
              <p className="cw-c-rivals-body cw-anim-rise" style={delay(300)}>
                Wins&ndash;losses in {focus.games} games{focus.draws > 0 ? `, plus ${focus.draws} ${focus.draws === 1 ? 'draw' : 'draws'}` : ''}.
                {nemesis ? ' They had your number all year.' : ' Easy points.'}
              </p>
            )}
            <Meme line={line} tone={tone} />
          </div>
          <div className="cwb-col cw-c-rivals-r">
            {(nemesisPanel || victimPanel) && (
              <div className={`cw-c-rivals-duo${nemesisPanel && victimPanel ? '' : ' is-one'}`}>
                {nemesisPanel}
                {victimPanel}
              </div>
            )}
            {uniqueOpponents > 0 && (
              <section className="cw-c-rivals-panel cw-c-rivals-panel--ink cw-c-rivals-opp cw-anim-rise" style={delay(700)} aria-label="Opponents this year">
                <span className="cw-c-rivals-oppnum">{fmtN(uniqueOpponents)}</span>
                <div className="cwb-col" style={{ gap: 4 }}>
                  <span className="cw-c-rivals-k cw-c-rivals-k--lime">Different opponents</span>
                  {nemesis && <span className="cw-c-rivals-body">One you met {fmtN(nemesis.games)} times.</span>}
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
      {deco}
      <main className="cw-stage cw-c-rivals-stage">
        {eyebrow}
        <h1 className="cw-c-rivals-head cwb-hero cw-anim-rise" tabIndex={-1} style={delay(80)}>{head}</h1>
        {nemesisPanel}
        {victimPanel}
        <Meme line={line} tone={tone} />
      </main>
    </>
  );
}
