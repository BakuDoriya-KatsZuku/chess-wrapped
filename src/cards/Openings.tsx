import { useMemo, type CSSProperties } from 'react';
import { Chess } from 'chess.js';
import type { CardProps } from '../story/types';
import type { OpeningStat } from '../stats/types';
import { Meme } from '../story/chrome';
import data from '../data/openings.json';
import { familyFromName } from '../data/openings';
import { Odo } from './kit';
import { delay, fmtN } from './format';
import './kit.css';
import './Openings.css';

const LINES = data.lines as [string, string][];
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' } as const;
const BAR_COLORS = ['var(--cw-pink)', 'var(--cw-cyan)', 'var(--cw-yellow)'];

/** The line most other lines of the family extend: a stable "signature" position, e.g. 1.e4 e5 2.Nf3 Nc6 3.Bc4. */
function signatureLine(family: string): string[] | null {
  const lines = LINES.filter(([, name]) => familyFromName(name) === family).map(([l]) => l);
  if (lines.length === 0) return null;
  let best = lines[0];
  let bestCount = -1;
  for (const l of lines) {
    const count = lines.reduce((n, o) => (o === l || o.startsWith(`${l} `) ? n + 1 : n), 0);
    if (count > bestCount || (count === bestCount && l.length < best.length)) {
      best = l;
      bestCount = count;
    }
  }
  return best.split(' ');
}

const numbered = (moves: string[]) => moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m}` : m)).join(' ');

function Board({ moves, label, size }: { moves: string[]; label: string; size: number }) {
  const game = useMemo(() => {
    const chess = new Chess();
    try {
      for (const m of moves) chess.move(m);
    } catch {
      return null;
    }
    return { board: chess.board(), last: chess.history({ verbose: true }).at(-1) ?? null };
  }, [moves]);
  if (!game) return null;
  const sq = size / 8;
  const hot = new Set<string>(game.last ? [game.last.from, game.last.to] : []);
  return (
    <svg className="cw-c-openings-board" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      {game.board.flatMap((row, r) =>
        row.map((_, c) => {
          const name = `${'abcdefgh'[c]}${8 - r}`;
          return (
            <g key={name}>
              <rect x={c * sq} y={r * sq} width={sq} height={sq} fill={(r + c) % 2 === 0 ? 'var(--cw-violet)' : 'var(--cw-paper)'} />
              {hot.has(name) && <rect x={c * sq} y={r * sq} width={sq} height={sq} fill="var(--cw-yellow)" opacity={0.9} />}
            </g>
          );
        }),
      )}
      {game.board.flatMap((row, r) =>
        row.map((p, c) =>
          p ? (
            <text
              key={`${r}-${c}`}
              className="cw-c-openings-piece"
              x={c * sq + sq / 2}
              y={r * sq + sq / 2 + sq * 0.06}
              fontSize={sq * 0.82}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={p.color === 'w' ? 'var(--cw-paper)' : 'var(--cw-ink)'}
              stroke={p.color === 'w' ? 'var(--cw-ink)' : undefined}
              strokeWidth={p.color === 'w' ? sq * 0.107 : undefined}
              paintOrder="stroke"
              strokeLinejoin="round"
            >
              {GLYPH[p.type]}&#xFE0E;
            </text>
          ) : null,
        ),
      )}
    </svg>
  );
}

function Score({ stat }: { stat: OpeningStat }) {
  return (
    <p className="cw-c-openings-score">
      {fmtN(stat.games)} games &middot; <b>{Math.round(stat.winPct)}%</b>
      <span className="cw-sr"> win rate</span>
    </p>
  );
}

export default function OpeningsCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { firstMoves, topWhite, topBlack, facedWhite, facedBlack, whiteGames } = stats.openings;
  const topMove = firstMoves[0] ?? null;

  const moves = useMemo(() => (topWhite ? signatureLine(topWhite.family) : null), [topWhite]);

  const facedWhiteShare = facedWhite && topMove && topMove.games > 0 ? Math.round((facedWhite.games / topMove.games) * 100) : null;

  // Hero: the favourite first move; a Black-only player gets the top Black opening count instead.
  let heroText: string;
  let heroSide: string;
  if (topMove) {
    heroText = `1.${topMove.move}`;
    heroSide = `in ${topMove.share}% of your White games.`;
  } else if (topBlack) {
    heroText = fmtN(topBlack.games);
    heroSide = `games as Black with the ${topBlack.family}.`;
  } else {
    heroText = fmtN(whiteGames);
    heroSide = 'games as White.';
  }
  const heroScale = heroText.length <= 4 ? 1 : heroText.length === 5 ? 0.8 : 0.66;

  const tiles: Array<{ key: string; ink: boolean; kicker: string; stat: OpeningStat}> = [];
  if (topBlack) tiles.push({ key: 'tb', ink: true, kicker: 'Top as Black', stat: topBlack });
  if (desktop && facedWhite && facedWhiteShare != null && topMove) {
    tiles.push({ key: 'fw', ink: false, kicker: 'Faced most as White', stat: facedWhite });
  }
  if (facedBlack) tiles.push({ key: 'fb', ink: false, kicker: 'Faced most as Black', stat: facedBlack });
  if (!desktop && tiles.length < 2 && facedWhite && facedWhiteShare != null && topMove) {
    tiles.push({ key: 'fw', ink: false, kicker: 'Faced most as White', stat: facedWhite });
  }

  const eyebrow = <span className="cw-eyebrow cw-tag">Your openings</span>;
  const hero = (
    <div className="cw-c-openings-heroRow">
      <p className="cw-hero cwb-hero cw-c-openings-hero" tabIndex={-1} style={{ '--k': heroScale } as CSSProperties}>
        <Odo text={heroText} />
        <span className="cw-sr">{heroText}</span>
      </p>
      <p className="cw-c-openings-heroSide">{heroSide}</p>
    </div>
  );

  const topWhitePanel = topWhite && (
    <section className="cw-c-openings-panel cw-c-openings-italian cw-anim-rise" style={delay(300)} aria-label="Top opening as White">
      {moves && (
        <div className="cw-c-openings-boardwrap">
          <Board moves={moves} size={desktop ? 232 : 120} label={`${topWhite.family} after ${numbered(moves)}`} />
        </div>
      )}
      <div className="cwb-wrap">
        <p className="cw-c-openings-kicker">Top as White</p>
        <p className="cw-c-openings-name cwb-wrap">{topWhite.family}</p>
        <p className="cw-c-openings-stat">{fmtN(topWhite.games)} games &middot; {Math.round(topWhite.winPct)}% wins</p>
        {moves && <p className="cw-c-openings-line">{numbered(moves)}</p>}
      </div>
    </section>
  );

  const firstPanel = firstMoves.length > 0 && (
    <section className="cw-c-openings-panel cw-c-openings-first cw-anim-rise" style={delay(450)} aria-label="First move as White">
      <p className="cw-c-openings-kicker">First move as White</p>
      <div className="cw-c-openings-rows">
        {firstMoves.map((m, i) => (
          <div key={m.move} className="cw-c-openings-row">
            <span className="cw-c-openings-mv">1.{m.move}</span>
            <span className="cw-c-openings-bar"><i style={{ '--w': `${m.share}%`, '--c': BAR_COLORS[i], '--delay': `${500 + i * 150}ms` } as CSSProperties} /></span>
            <span className="cw-c-openings-pct">{m.share}%</span>
            <span className="cw-c-openings-win">{Math.round(m.winPct)}% wins</span>
          </div>
        ))}
      </div>
    </section>
  );

  const tileEls = tiles.length > 0 && (
    <div className={desktop ? 'cw-c-openings-stack cw-anim-rise' : 'cw-c-openings-tiles cw-anim-rise'} style={delay(600)}>
      {tiles.map((t) => (
        <div key={t.key} className={`cw-c-openings-tile cw-c-openings-tile--${t.ink ? 'ink' : 'paper'}`}>
          <p className="cw-c-openings-kicker">{t.kicker}</p>
          <h3 className="cwb-wrap">{t.stat.family}</h3>
          {t.key === 'fw' && facedWhiteShare != null && topMove ? (
            <p className="cw-c-openings-score">in <b>{facedWhiteShare}%</b> of your 1.{topMove.move} games</p>
          ) : (
            <Score stat={t.stat} />
          )}
        </div>
      ))}
    </div>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-openings-stage">
        <div className="cwb-col cw-c-openings-l">
          {eyebrow}
          {hero}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwb-col cw-c-openings-r">
          {topWhitePanel}
          {(firstPanel || tileEls) && (
            <div className="cw-c-openings-row2">
              {firstPanel}
              {tileEls}
            </div>
          )}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-openings-stage">
      {eyebrow}
      {hero}
      {topWhitePanel}
      {firstPanel}
      {tileEls}
      <Meme line={line} tone={tone} />
    </main>
  );
}
