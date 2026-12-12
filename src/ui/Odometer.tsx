import type { CSSProperties } from 'react';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Count-up for hero numbers: every digit is a column that scrolls to its value (see .cw-odo in chrome.css).
 * `value` is the already formatted text, e.g. "2,879" or "47%". The visual is hidden from
 * screen readers and a plain-text copy follows it.
 */
export function Odometer({ value }: { value: string }) {
  let digit = 0;
  return (
    <>
      <span className="cw-odo" aria-hidden="true">
        {Array.from(value).map((ch, k) => {
          if (ch < '0' || ch > '9') return <span key={k}>{ch}</span>;
          const style = { '--d': Number(ch), '--i': digit++ } as CSSProperties;
          return (
            <span key={k} className="cw-odo__d" style={style}>
              <span className="cw-odo__sizer">{ch}</span>
              <span>
                {DIGITS.map((n) => <span key={n}>{n}</span>)}
              </span>
            </span>
          );
        })}
      </span>
      <span className="cw-sr">{value}</span>
    </>
  );
}
