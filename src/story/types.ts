import type { ComponentType } from 'react';
import type { CardId, Stats, Tone } from '../stats/types';

export type Layout = 'mobile' | 'desktop';
export type Gradient = 'violet' | 'lime' | 'sunset' | 'ocean' | 'sun' | 'night' | 'ember';
export type FrameTone = 'light' | 'dark';

export interface CardProps {
  stats: Stats;
  layout: Layout;
  /** The picked meme line for this card, already filled in. Null when no line fits. */
  line: string | null;
  tone: Tone;
}

export interface CardDef {
  id: CardId;
  /** Short label used in aria text and the share file name. */
  label: string;
  gradient: Gradient;
  frameTone: FrameTone;
  bonus?: boolean;
  /** Returns false when the card's minimum data is not met; the card is skipped. */
  qualifies: (s: Stats) => boolean;
  Component: ComponentType<CardProps>;
}
