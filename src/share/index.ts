import type { Stats } from '../stats/types';
import type { CardDef } from '../story/types';
import { buildChallenge, challengeUrl } from './challenge';
import { imageFileName } from './layout';
import { renderCardImage } from './image';
import { toast } from './toast';

export { imageFileName } from './layout';
export { buildChallenge, challengeFromHash, challengeUrl, decodeChallenge, encodeChallenge } from './challenge';

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/**
 * Shares (Web Share API with the file) or downloads the 1080 x 1920 image of one card.
 * `line` is the card's picked meme line; it is dropped from the image when it names an opponent.
 */
export async function shareCard(card: CardDef, stats: Stats | null, line: string | null = null): Promise<void> {
  if (!stats) return;
  toast('Making your image...', 0);
  let blob: Blob;
  try {
    blob = await renderCardImage({ card, stats, line });
  } catch {
    toast('Could not make the image. Try again.');
    return;
  }
  const name = imageFileName(stats.year, stats.accounts[0]?.username, card.id);
  const file = new File([blob], name, { type: 'image/png' });
  const data: ShareData = { files: [file], title: `Chess Wrapped ${stats.year}`, text: `My Chess Wrapped ${stats.year}` };
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share(data);
      toast('Shared.');
      return;
    } catch (e) {
      if (isAbort(e)) {
        toast('', 1);
        return;
      }
      // Any other share failure falls through to the download.
    }
  }
  download(blob, name);
  toast('Image saved.');
}

/** Shares or copies the challenge link for the player's Wrapped. */
export async function shareChallenge(stats: Stats | null): Promise<void> {
  const payload = stats ? buildChallenge(stats) : null;
  if (!payload) {
    toast('Play a few more games to challenge a friend.');
    return;
  }
  const url = challengeUrl(payload, `${window.location.origin}${window.location.pathname}`);
  const text = `I played ${payload.g.toLocaleString('en-US')} games in ${payload.y}. Beat my win rate?`;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: `Chess Wrapped ${payload.y}`, text, url });
      return;
    } catch (e) {
      if (isAbort(e)) return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Challenge link copied.');
  } catch {
    window.prompt('Copy this challenge link:', url);
  }
}
