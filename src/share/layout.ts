import type { Platform } from '../data/types';
import type { ImageContent } from './content';

/**
 * Layout math for the 1080 x 1920 share image. Pure functions: the text measurer is passed in, so
 * the same code runs in the browser (canvas measureText) and in unit tests (fake measurer).
 */
export const IMAGE_W = 1080;
export const IMAGE_H = 1920;
/** Text stays 120 px from the top and 240 px from the bottom (story UI overlays on social apps). */
export const SAFE_TOP = 120;
export const SAFE_BOTTOM = 240;
export const SIDE = 72;
export const CONTENT_W = IMAGE_W - SIDE * 2;
export const LAST_Y = IMAGE_H - SAFE_BOTTOM;

export type FontKind = 'display' | 'body' | 'mono';
/** A font request: the renderer turns it into a canvas font string with token font stacks. */
export interface FontSpec { kind: FontKind; weight: number; size: number }
export type Measure = (font: FontSpec, text: string) => number;

export interface TextBlock { lines: string[]; font: FontSpec; x: number; y: number; lineHeight: number }
export interface PillBox { x: number; y: number; w: number; h: number; text: string; font: FontSpec }
export interface ChipBox { x: number; y: number; w: number; h: number; platform: Platform; name: string; site: string; nameFont: FontSpec; siteFont: FontSpec; nameText: string }
export interface MemeBox { x: number; y: number; w: number; h: number; tag: PillBox; text: TextBlock }

export interface ImageLayout {
  wordmark: { x: number; y: number; text: string; font: FontSpec; markSize: number };
  tag: PillBox;
  hero: TextBlock;
  caption: TextBlock;
  facts: PillBox[];
  meme: MemeBox | null;
  chips: ChipBox[];
  /** Lowest y any text reaches. Always <= LAST_Y. */
  bottom: number;
  /** Highest y any text reaches. Always >= SAFE_TOP. */
  top: number;
}

export interface ChipInput { platform: Platform; username: string }

const SITE_LABEL: Record<Platform, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

/** Greedy word wrap. Words longer than the width stay on their own line (the caller shrinks the font). */
export function wrapWords(text: string, width: number, font: FontSpec, measure: Measure): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(font, next) > width) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Trims text with an ellipsis until it fits. */
export function fitText(text: string, width: number, font: FontSpec, measure: Measure): string {
  if (measure(font, text) <= width) return text;
  let s = text;
  while (s.length > 1 && measure(font, `${s}…`) > width) s = s.slice(0, -1);
  return `${s}…`;
}

const widest = (lines: string[], font: FontSpec, measure: Measure) => Math.max(0, ...lines.map((l) => measure(font, l)));

/** Largest font size (step 4) at which the text wraps within maxLines lines and fits width and height. */
function fitBlock(
  text: string, kind: FontKind, weight: number, maxSize: number, minSize: number,
  width: number, maxLines: number, maxHeight: number, lineRatio: number, measure: Measure,
): { lines: string[]; font: FontSpec; lineHeight: number } {
  let best: { lines: string[]; font: FontSpec; lineHeight: number } | null = null;
  for (let size = maxSize; size >= minSize; size -= 4) {
    const font: FontSpec = { kind, weight, size };
    const lines = wrapWords(text, width, font, measure);
    const lineHeight = Math.round(size * lineRatio);
    if (lines.length <= maxLines && widest(lines, font, measure) <= width && lines.length * lineHeight <= maxHeight) {
      return { lines, font, lineHeight };
    }
    // Remember the smallest attempt, in case nothing fits.
    best = { lines, font, lineHeight };
  }
  const font: FontSpec = { kind, weight, size: minSize };
  const lines = (best?.lines ?? [text]).slice(0, maxLines);
  // Last resort: cut the text so it still fits the width.
  return { lines: lines.map((l) => fitText(l, width, font, measure)), font, lineHeight: Math.round(minSize * lineRatio) };
}

const pill = (x: number, y: number, text: string, font: FontSpec, padX: number, h: number, measure: Measure, maxW: number): PillBox => {
  const t = fitText(text, maxW - padX * 2, font, measure);
  return { x, y, w: Math.round(measure(font, t)) + padX * 2, h, text: t, font };
};

/** Pill row(s) wrapped to the content width. Returns boxes and the bottom y. */
function pillRows(texts: string[], y: number, font: FontSpec, padX: number, h: number, gap: number, measure: Measure): { boxes: PillBox[]; bottom: number } {
  const boxes: PillBox[] = [];
  let x = SIDE;
  let rowY = y;
  for (const t of texts) {
    const p = pill(x, rowY, t, font, padX, h, measure, CONTENT_W);
    if (x > SIDE && x + p.w > SIDE + CONTENT_W) {
      x = SIDE;
      rowY += h + gap;
      p.x = x;
      p.y = rowY;
    }
    boxes.push(p);
    x += p.w + gap;
  }
  return { boxes, bottom: boxes.length ? rowY + h : y };
}

export function layoutImage(content: ImageContent, year: number, accounts: ChipInput[], measure: Measure): ImageLayout {
  // ---- top: wordmark and tag ----
  const wordFont: FontSpec = { kind: 'display', weight: 700, size: 34 };
  const markSize = 36;
  const wordmark = { x: SIDE + markSize + 20, y: SAFE_TOP, text: `CHESS WRAPPED ${year}`, font: wordFont, markSize };
  const tagFont: FontSpec = { kind: 'body', weight: 800, size: 30 };
  const tag = pill(SIDE, 250, content.tag.toUpperCase(), tagFont, 28, 64, measure, CONTENT_W);

  // ---- bottom: chips (stacked, last row ends at LAST_Y) ----
  const chipH = 76;
  const chipGap = 16;
  const nameFont: FontSpec = { kind: 'body', weight: 800, size: 34 };
  const siteFont: FontSpec = { kind: 'body', weight: 600, size: 28 };
  const chips: ChipBox[] = [];
  const shown = accounts.slice(0, 2);
  shown.forEach((a, i) => {
    const site = SITE_LABEL[a.platform];
    const padX = 28;
    const dot = 24 + 16;
    const siteW = measure(siteFont, `  ${site}`);
    const nameText = fitText(`@${a.username}`, CONTENT_W - padX * 2 - dot - siteW, nameFont, measure);
    const w = Math.round(padX * 2 + dot + measure(nameFont, nameText) + siteW);
    const y = LAST_Y - chipH - (shown.length - 1 - i) * (chipH + chipGap);
    chips.push({ x: SIDE, y, w, h: chipH, platform: a.platform, name: a.username, site, nameFont, siteFont, nameText });
  });
  const chipsTop = chips.length ? chips[0].y : LAST_Y;

  // ---- meme sticker, above the chips ----
  let meme: MemeBox | null = null;
  const gap = 56;
  let memeTop = chipsTop;
  if (content.line) {
    const innerW = CONTENT_W - 2 * 36 - 14;
    const text = fitBlock(content.line, 'body', 700, 52, 36, innerW, 5, 360, 1.28, measure);
    // The tag carries a 30 px flame and a 10 px gap before its text.
    const basePill = pill(0, 0, 'UNHINGED', { kind: 'body', weight: 800, size: 26 }, 22, 52, measure, 400);
    const tagPill = { ...basePill, w: basePill.w + 40 };
    const h = 36 + tagPill.h + 20 + text.lines.length * text.lineHeight + 36;
    const y = chipsTop - gap - h;
    memeTop = y;
    const x = SIDE;
    meme = {
      x, y, w: CONTENT_W - 14, h,
      tag: { ...tagPill, x: x + 36 + 0, y: y + 36 },
      text: { ...text, x: x + 36, y: y + 36 + tagPill.h + 20 },
    };
  }

  // ---- middle: hero, caption, facts fill the room between the tag and the meme/chips ----
  const midTop = tag.y + tag.h + 36;
  const midBottom = memeTop - (meme ? 48 : 40);
  const factFont: FontSpec = { kind: 'body', weight: 800, size: 32 };
  const factH = 60;
  const factGap = 14;

  const caption = fitBlock(content.caption, 'display', 900, 48, 30, CONTENT_W, 4, 300, 1.18, measure);
  const capH = caption.lines.length * caption.lineHeight;
  const facts = pillRows(content.facts, 0, factFont, 24, factH, factGap, measure);
  const factsH = content.facts.length ? facts.bottom : 0;
  const reserved = 36 + capH + (factsH ? 32 + factsH : 0);
  const heroMaxH = Math.max(120, midBottom - midTop - reserved);
  const hero = fitBlock(content.hero, 'display', 900, 300, 56, CONTENT_W, 3, heroMaxH, 0.98, measure);
  const heroH = hero.lines.length * hero.lineHeight;

  // Centre the stack vertically inside the room (never above midTop).
  const stackH = heroH + 36 + capH + (factsH ? 32 + factsH : 0);
  const startY = midTop + Math.max(0, Math.floor((midBottom - midTop - stackH) / 2));
  const heroBlock: TextBlock = { ...hero, x: SIDE, y: startY };
  const captionBlock: TextBlock = { ...caption, x: SIDE, y: startY + heroH + 36 };
  const factY = captionBlock.y + capH + 32;
  const factBoxes = facts.boxes.map((b) => ({ ...b, y: b.y + factY }));

  const bottoms = [
    heroBlock.y + heroH,
    captionBlock.y + capH,
    ...factBoxes.map((b) => b.y + b.h),
    meme ? meme.y + meme.h : 0,
    ...chips.map((c) => c.y + c.h),
  ];
  return {
    wordmark,
    tag,
    hero: heroBlock,
    caption: captionBlock,
    facts: factBoxes,
    meme,
    chips,
    bottom: Math.max(...bottoms),
    top: SAFE_TOP,
  };
}

/** File name: chess-wrapped-2026-knightrider42-volume.png (first account name, card id). */
export function imageFileName(year: number, username: string | undefined, cardId: string): string {
  const user = (username ?? 'player').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30) || 'player';
  const card = cardId.replace(/[^A-Za-z0-9_-]/g, '');
  return `chess-wrapped-${year}-${user}-${card}.png`;
}
