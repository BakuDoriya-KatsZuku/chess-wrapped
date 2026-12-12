import type { FetchProgress, Platform } from '../data/types';
import { Frame, useLayout } from '../story/Frame';

export type LoaderPhase = 'fetching' | 'crunching' | 'ready';

export interface LoaderProps {
  year: number;
  inProgress: boolean;
  accounts: Array<{ platform: Platform; username: string }>;
  phase: LoaderPhase;
  progress: Partial<Record<Platform, FetchProgress>>;
  /** Seconds left in a rate-limit wait, per platform. 0 or missing = not waiting. */
  rateLimitWait: Partial<Record<Platform, number>>;
  /** E.g. "No 2026 games on Lichess. We used Chess.com." */
  note: string | null;
  onReady: () => void;
  onCancel: () => void;
}

/** Placeholder: replaced by the ported 01a loader (watch mode) mockup. */
export default function Loader({ phase, progress, note, onReady, onCancel }: LoaderProps) {
  const layout = useLayout();
  return (
    <Frame layout={layout} gradient="night" tone="dark">
      <main className="cw-stage">
        {Object.values(progress).map((p) => p && <p key={p.platform}>{p.platform}: {p.label} - {p.games} games</p>)}
        {note && <p>{note}</p>}
        {phase === 'ready' ? <button type="button" onClick={onReady}>Your Wrapped is ready</button> : <button type="button" onClick={onCancel}>Cancel</button>}
      </main>
    </Frame>
  );
}
