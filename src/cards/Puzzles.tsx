import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';

/** Placeholder: replaced by the ported mockup layout. */
export default function PuzzlesCard({ line, tone }: CardProps) {
  return (
    <main className="cw-stage">
      <span className="cw-eyebrow cw-tag">Puzzles</span>
      <Meme line={line} tone={tone} />
    </main>
  );
}
