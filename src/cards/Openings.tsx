import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';

/** Placeholder: replaced by the ported mockup layout. */
export default function OpeningsCard({ line, tone }: CardProps) {
  return (
    <main className="cw-stage">
      <span className="cw-eyebrow cw-tag">Openings</span>
      <Meme line={line} tone={tone} />
    </main>
  );
}
