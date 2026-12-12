import type { CSSProperties } from 'react';
import './kit.css';

/** Hero number pieces shared by the Streaks, Rating, Giant, Openings, Rivals and Summary cards. */

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Odometer count-up for the hero number. Digits roll; other characters (+, comma) stay put. */
export function Odo({ text }: { text: string }) {
  let di = 0;
  return (
    <span className="cw-odo" aria-hidden="true">
      {Array.from(text).map((ch, i) => {
        if (ch < '0' || ch > '9') return <span key={i}>{ch}</span>;
        const style = { '--d': Number(ch), '--i': di++ } as CSSProperties;
        return (
          <span key={i} className="cw-odo__d" style={style}>
            <span className="cw-odo__sizer">{ch}</span>
            <span>{DIGITS.map((n) => <span key={n}>{n}</span>)}</span>
          </span>
        );
      })}
    </span>
  );
}

/** The single giant stat. Focusable (tabIndex -1) so the story shell can move focus to it on each card. */
export function Hero({ text }: { text: string }) {
  return (
    <p className="cw-hero cwb-hero" tabIndex={-1}>
      <Odo text={text} />
      <span className="cw-sr">{text}</span>
    </p>
  );
}
