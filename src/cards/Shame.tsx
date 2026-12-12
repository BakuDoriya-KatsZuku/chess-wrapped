import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import type { GameRef } from '../stats/sections';
import { Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { Hero } from './kit';
import { delay, fmtDay, fmtN, keepKeys } from '../ui/format';
import './kit.css';
import './CardsA.css';
import './Shame.css';

/** Crosses drawn in the tally; the rest is a "+N". */
const MAX_QUEENS = 28;

const ArrowUpRight = () => (
  <svg className="cwa-link__go" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg>
);

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const gameWhen = (g: GameRef) => `${fmtDay(g.ms)}, ${g.speed}, on ${PLATFORM_NAME[g.platform]}`;

interface Line {
  key: string;
  kicker: string;
  value: number;
  unit: string;
  cap: string;
  /** What the hero says when this line leads the card. */
  hero: string;
  game: GameRef | null;
}

/** Only lines with something to show (spec: lines with 0, null or no data are hidden). */
export function shameLines(s: NonNullable<CardProps['stats']['shame']>): Line[] {
  const out: Line[] = [];
  if (s.queensHung > 0) {
    out.push({ key: 'queens', kicker: 'Queens hung', value: s.queensHung, unit: '', cap: 'one cross per queen', hero: plural(s.queensHung, 'queen hung. We counted. Sorry.', 'queens hung. We counted. Sorry.'), game: null });
  }
  if (s.shortestLoss && s.shortestLoss.moves > 0) {
    const g = s.shortestLoss;
    out.push({ key: 'short', kicker: 'Shortest loss', value: g.moves, unit: plural(g.moves, 'move', 'moves'), cap: `${fmtDay(g.ms)}, ${g.speed}.`, hero: `moves. Your shortest loss.`, game: g });
  }
  const r = s.resignedWinning;
  if (r && r.count > 0) {
    out.push({
      key: 'resigned',
      kicker: 'Resigned while winning',
      value: r.count,
      unit: plural(r.count, 'game', 'games'),
      cap: r.bestMateIn != null ? `One had mate in ${r.bestMateIn} on the board.` : `Out of ${fmtN(r.checked)} resignations the engine checked.`,
      hero: plural(r.count, 'game resigned while winning.', 'games resigned while winning.'),
      game: r.game,
    });
  }
  if (s.stalematedWon > 0) {
    out.push({ key: 'stalemate', kicker: 'Stalemated a win', value: s.stalematedWon, unit: plural(s.stalematedWon, 'game', 'games'), cap: 'So close. So stalemate.', hero: plural(s.stalematedWon, 'won position stalemated.', 'won positions stalemated.'), game: null });
  }
  if (s.lostToSf1 != null && s.lostToSf1 > 0) {
    out.push({ key: 'sf1', kicker: 'Lost to Stockfish level 1', value: s.lostToSf1, unit: plural(s.lostToSf1, 'game', 'games'), cap: 'On Lichess. Level 1.', hero: plural(s.lostToSf1, 'loss to Stockfish level 1.', 'losses to Stockfish level 1.'), game: null });
  }
  return out;
}

function Plaque({ l, rank, i }: { l: Line; rank: number; i: number }) {
  const body = (
    <>
      <span className="cw-c-shame-rank" aria-hidden="true">{rank}</span>
      <p className="cwa-kicker">{l.kicker}</p>
      <span className="cwa-num cw-c-shame-num">{fmtN(l.value)}{l.unit && <small> {l.unit}</small>}</span>
      <p className="cwa-cap">{l.cap}</p>
    </>
  );
  const cls = 'cwa-panel cw-c-shame-plaque cw-anim-rise';
  const style = delay(700 + i * 120);
  if (l.game) {
    return (
      <a
        className={`${cls} cwa-link cwb-live`}
        style={style}
        href={l.game.url}
        target="_blank"
        rel="noopener noreferrer"
        onKeyDown={keepKeys}
        aria-label={`${l.kicker}: ${l.value} ${l.unit}. ${l.cap} Game ${gameWhen(l.game)}. Opens the game in a new tab.`}
      >
        {body}
        <ArrowUpRight />
      </a>
    );
  }
  return <article className={cls} style={style} aria-label={`${l.kicker}: ${l.value} ${l.unit}. ${l.cap}`}>{body}</article>;
}

export default function ShameCard({ stats, layout, line, tone }: CardProps) {
  const s = stats.shame;
  if (!s) return null;
  const desktop = layout === 'desktop';
  const lines = shameLines(s);
  const lead = lines[0];
  const queens = lead?.key === 'queens';
  // The lead line owns the hero; every other line becomes a plaque.
  const rest = lines.slice(1);

  const crosses = Math.min(s.queensHung, MAX_QUEENS);
  const extra = s.queensHung - crosses;
  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Hall of shame</span>;
  const heroSide = lead ? (desktop && queens ? lead.hero.replace('hung.', 'hung this year.') : lead.hero) : '';

  const tally = queens && (
    <section className="cwa-panel cwa-panel--ink cw-anim-rise" style={delay(250)} aria-label={`${s.queensHung} queens hung`}>
      <div className="cw-c-shame-tallycap">
        <p className="cwa-kicker">Queens hung</p>
        <p className="cwa-cap cwa-mutedPaper">one cross per queen{extra > 0 ? `, +${extra} more` : ''}</p>
      </div>
      <div className="cw-c-shame-tally" aria-hidden="true">
        {Array.from({ length: crosses }, (_, i) => (
          <span key={i} className="cw-c-shame-q cwa-glyph" style={{ '--delay': `${400 + i * 70}ms` } as CSSProperties}>♛&#xFE0E;</span>
        ))}
      </div>
    </section>
  );

  const grid = rest.length > 0 && (
    <div className="cw-c-shame-grid">
      {rest.map((l, i) => <Plaque key={l.key} l={l} rank={i + 1} i={i} />)}
    </div>
  );

  /** A lead line that points at a game (no queens hung) keeps its link. */
  const leadLink: ReactNode = lead?.game && (
    <a
      className="cwb-btn cwb-btn--secondary cwb-live cw-c-shame-open"
      href={lead.game.url}
      target="_blank"
      rel="noopener noreferrer"
      onKeyDown={keepKeys}
      aria-label={`Open the ${lead.kicker.toLowerCase()} game, ${gameWhen(lead.game)}, in a new tab`}
    >
      <span>Open the game</span>
    </a>
  );
  const hero: ReactNode = lead && (
    <>
      <Hero text={fmtN(lead.value)} />
      <p className="cwa-heroSide">{heroSide}</p>
    </>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-shame-stage">
        <div className="cwa-col cwa-l">
          {eyebrow}
          {lead && <Hero text={fmtN(lead.value)} />}
          {lead && <p className="cwa-heroSide">{heroSide}</p>}
          {leadLink}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwa-col cwa-r">
          {tally}
          {grid}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cwa-stage cw-c-shame-stage">
      {eyebrow}
      {lead && <div className="cwa-heroRow">{hero}</div>}
      {leadLink}
      {tally}
      {grid}
      <Meme line={line} tone={tone} />
    </main>
  );
}
