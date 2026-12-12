import type { Stats } from '../stats/types';
import type { CardDef } from '../story/types';
import { imageContent } from './content';
import {
  IMAGE_H, IMAGE_W, SIDE, layoutImage, type ChipBox, type FontSpec, type ImageLayout, type MemeBox, type Measure, type PillBox, type TextBlock,
} from './layout';

/** Design tokens resolved from the page's CSS variables (the app has no second copy of any value). */
export interface ImageTokens {
  ink: string;
  paper: string;
  pink: string;
  chesscom: string;
  lichess: string;
  fonts: Record<'display' | 'body' | 'mono', string>;
  tracking: string;
  gradient: string;
}

// ---------- color math (also used by the contrast tests) ----------

/** "#rrggbb" -> [r, g, b] (0-255). */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/** WCAG 2.x contrast ratio between two "#rrggbb" colors. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The hex stops of a token like "linear-gradient(160deg, #7b5cff 0%, #ff4fa3 100%)". */
export function gradientStops(value: string): Array<{ color: string; at: number }> {
  const out: Array<{ color: string; at: number }> = [];
  for (const m of value.matchAll(/(#[0-9a-fA-F]{6})\s+(\d+)%/g)) out.push({ color: m[1], at: Number(m[2]) / 100 });
  return out;
}
export const gradientAngle = (value: string): number => Number(/(-?\d+)deg/.exec(value)?.[1] ?? 180);

// ---------- tokens ----------

export function readTokens(gradient: CardDef['gradient']): ImageTokens {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => {
    const value = css.getPropertyValue(name).trim();
    if (!value) throw new Error(`Design token ${name} is not defined`);
    return value;
  };
  return {
    ink: v('--cw-ink'),
    paper: v('--cw-paper'),
    pink: v('--cw-pink'),
    chesscom: v('--cw-chesscom'),
    lichess: v('--cw-lichess'),
    fonts: { display: v('--cw-font-display'), body: v('--cw-font-body'), mono: v('--cw-font-mono') },
    tracking: v('--cw-tracking-tight'),
    gradient: v(`--cw-grad-${gradient}`),
  };
}

const FLAME = 'M12.5 1.5c.6 3.6 4.9 5.6 4.9 11a5.4 5.4 0 01-10.8 0c0-2.7 1.4-4.3 2.6-5.4.1 1.9.9 3 2 3.3.6-2.7-.5-5.4 1.3-8.9z';

// ---------- drawing ----------

type Ctx = CanvasRenderingContext2D;

function applyFont(ctx: Ctx, t: ImageTokens, f: FontSpec) {
  ctx.font = `${f.weight} ${f.size}px ${t.fonts[f.kind]}`;
  // Same tight tracking as the app's display type. Browsers without letterSpacing keep the default.
  if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = f.kind === 'display' ? t.tracking : '0px';
}

export const canvasFont = (t: ImageTokens, f: FontSpec) => `${f.weight} ${f.size}px ${t.fonts[f.kind]}`;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawBackground(ctx: Ctx, t: ImageTokens, fg: string) {
  const angle = (gradientAngle(t.gradient) * Math.PI) / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const len = Math.abs(IMAGE_W * dx) + Math.abs(IMAGE_H * dy);
  const cx = IMAGE_W / 2;
  const cy = IMAGE_H / 2;
  const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  for (const s of gradientStops(t.gradient)) g.addColorStop(s.at, s.color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, IMAGE_W, IMAGE_H);
  // Corner checker, kept clear of all text.
  ctx.save();
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.1;
  const sq = 100;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if ((r + c) % 2 === 0) ctx.fillRect(IMAGE_W - 3 * sq + c * sq, r * sq, sq, sq);
    }
  }
  ctx.restore();
}

function drawText(ctx: Ctx, t: ImageTokens, b: TextBlock, color: string) {
  applyFont(ctx, t, b.font);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  b.lines.forEach((line, i) => ctx.fillText(line, b.x, b.y + i * b.lineHeight + b.lineHeight / 2));
}

function drawPill(ctx: Ctx, t: ImageTokens, p: PillBox, bg: string, fg: string, border?: string) {
  roundRect(ctx, p.x, p.y, p.w, p.h, p.h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
  applyFont(ctx, t, p.font);
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(p.text, p.x + (p.w - ctx.measureText(p.text).width) / 2, p.y + p.h / 2 + 1);
}

function drawMeme(ctx: Ctx, t: ImageTokens, m: MemeBox) {
  ctx.save();
  ctx.translate(m.x + m.w / 2, m.y + m.h / 2);
  ctx.rotate((-1.5 * Math.PI) / 180);
  ctx.translate(-(m.x + m.w / 2), -(m.y + m.h / 2));
  // offset sticker shadow, then the paper sticker with its ink outline
  roundRect(ctx, m.x + 14, m.y + 14, m.w, m.h, 20);
  ctx.fillStyle = t.ink;
  ctx.fill();
  roundRect(ctx, m.x, m.y, m.w, m.h, 20);
  ctx.fillStyle = t.paper;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = t.ink;
  ctx.stroke();
  // tone tag with the flame
  const tag = m.tag;
  roundRect(ctx, tag.x, tag.y, tag.w, tag.h, tag.h / 2);
  ctx.fillStyle = t.ink;
  ctx.fill();
  ctx.save();
  ctx.translate(tag.x + 22, tag.y + (tag.h - 30) / 2);
  ctx.scale(30 / 24, 30 / 24);
  ctx.fillStyle = t.paper;
  ctx.fill(new Path2D(FLAME));
  ctx.restore();
  applyFont(ctx, t, tag.font);
  ctx.fillStyle = t.paper;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(tag.text, tag.x + 22 + 30 + 10, tag.y + tag.h / 2 + 1);
  drawText(ctx, t, m.text, t.ink);
  ctx.restore();
}

function drawChip(ctx: Ctx, t: ImageTokens, c: ChipBox) {
  roundRect(ctx, c.x, c.y, c.w, c.h, c.h / 2);
  ctx.fillStyle = t.ink;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.paper;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x + 28 + 12, c.y + c.h / 2, 12, 0, Math.PI * 2);
  ctx.fillStyle = c.platform === 'chesscom' ? t.chesscom : t.lichess;
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  applyFont(ctx, t, c.nameFont);
  ctx.fillStyle = t.paper;
  const nx = c.x + 28 + 40;
  ctx.fillText(c.nameText, nx, c.y + c.h / 2 + 1);
  const nameW = ctx.measureText(c.nameText).width;
  applyFont(ctx, t, c.siteFont);
  ctx.fillText(`  ${c.site}`, nx + nameW, c.y + c.h / 2 + 1);
}

/** Draws a layout onto a 1080 x 1920 canvas context. */
export function drawImage(ctx: Ctx, t: ImageTokens, layout: ImageLayout, dark: boolean) {
  const fg = dark ? t.paper : t.ink;
  const inverse = dark ? t.ink : t.paper;
  drawBackground(ctx, t, fg);
  // wordmark
  const w = layout.wordmark;
  ctx.fillStyle = t.pink;
  roundRect(ctx, SIDE, w.y, w.markSize, w.markSize, 8);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = fg;
  ctx.stroke();
  applyFont(ctx, t, w.font);
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(w.text, w.x, w.y + w.markSize / 2 + 1);

  drawPill(ctx, t, layout.tag, fg, inverse);
  drawText(ctx, t, layout.hero, fg);
  drawText(ctx, t, layout.caption, fg);
  for (const f of layout.facts) drawPill(ctx, t, f, fg, inverse);
  if (layout.meme) drawMeme(ctx, t, layout.meme);
  for (const c of layout.chips) drawChip(ctx, t, c);
}

// ---------- public API ----------

export interface RenderInput {
  card: Pick<CardDef, 'id' | 'gradient' | 'frameTone'>;
  stats: Stats;
  /** The card's picked line. Dropped from the image when it names an opponent. */
  line: string | null;
}

/** Waits for every font the image uses, so the canvas never falls back to a system font. */
export async function loadImageFonts(t: ImageTokens, sample: string) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const specs: FontSpec[] = [
    { kind: 'display', weight: 900, size: 64 }, { kind: 'display', weight: 700, size: 34 },
    { kind: 'body', weight: 800, size: 32 }, { kind: 'body', weight: 700, size: 32 }, { kind: 'body', weight: 600, size: 28 },
  ];
  const text = `${sample}ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@.,%+-−/'`;
  await Promise.all(specs.map((s) => document.fonts.load(canvasFont(t, s), text).catch(() => [])));
  await document.fonts.ready;
}

export async function renderCardCanvas({ card, stats, line }: RenderInput): Promise<HTMLCanvasElement> {
  const tokens = readTokens(card.gradient);
  const content = imageContent(card.id, stats, line);
  const accounts = stats.accounts.map((a) => ({ platform: a.platform, username: a.username }));
  const sample = [content.tag, content.hero, content.caption, content.line ?? '', ...content.facts, ...accounts.map((a) => a.username)].join(' ');
  await loadImageFonts(tokens, sample);

  const canvas = document.createElement('canvas');
  canvas.width = IMAGE_W;
  canvas.height = IMAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const measure: Measure = (font, text) => {
    applyFont(ctx, tokens, font);
    return ctx.measureText(text).width;
  };
  const layout = layoutImage(content, stats.year, accounts, measure);
  drawImage(ctx, tokens, layout, card.frameTone === 'dark');
  return canvas;
}

/** The 1080 x 1920 PNG of one card. */
export async function renderCardImage(input: RenderInput): Promise<Blob> {
  const canvas = await renderCardCanvas(input);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image'))), 'image/png');
  });
}
