import { useState } from 'react';
import type { Platform } from '../data/types';
import type { Tone } from '../stats/types';
import { Frame, useLayout } from '../story/Frame';
import { validateUsername } from '../app/run';

export interface LandingValues {
  chesscom: string;
  lichess: string;
  year: number;
  tone: Tone;
}

export interface LandingProps {
  initial: LandingValues;
  /** Server-side errors per account field (404, closed, 5xx). */
  errors: Partial<Record<Platform, string>>;
  /** Page-level message, e.g. "No games for @name in 2026." */
  notice: string | null;
  onSubmit: (v: LandingValues) => void;
}

/** Placeholder: replaced by the ported 00 landing mockup. */
export default function Landing({ initial, errors, notice, onSubmit }: LandingProps) {
  const layout = useLayout();
  const [v, setV] = useState(initial);
  const invalid = validateUsername('chesscom', v.chesscom) || validateUsername('lichess', v.lichess);
  const empty = !v.chesscom.trim() && !v.lichess.trim();
  return (
    <Frame layout={layout} gradient="night" tone="dark">
      <main className="cw-stage">
        <form onSubmit={(e) => { e.preventDefault(); if (!invalid && !empty) onSubmit(v); }}>
          <input aria-label="Chess.com username" value={v.chesscom} onChange={(e) => setV({ ...v, chesscom: e.target.value })} />
          {errors.chesscom && <p role="alert">{errors.chesscom}</p>}
          <input aria-label="Lichess username" value={v.lichess} onChange={(e) => setV({ ...v, lichess: e.target.value })} />
          {errors.lichess && <p role="alert">{errors.lichess}</p>}
          {notice && <p role="status">{notice}</p>}
          <button type="submit" disabled={Boolean(invalid) || empty}>Wrap my year</button>
        </form>
      </main>
    </Frame>
  );
}
