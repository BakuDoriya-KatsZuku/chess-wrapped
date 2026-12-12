import { Odometer } from '../ui/Odometer';
import './kit.css';

/** The single giant stat. Focusable (tabIndex -1) so the story shell can move focus to it on each card. */
export function Hero({ text }: { text: string }) {
  return (
    <p className="cw-hero cwb-hero" tabIndex={-1}>
      <Odometer value={text} />
    </p>
  );
}
