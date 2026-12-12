import type { CardId } from '../stats/types';
import type { Layout } from '../story/types';
import { BONGCLOUD, BRILLIANCY_GAME, CENTURY_GAME, IMMORTAL_GAME, LASKER_TRAP, OPERA_GAME, type BoardGame } from './games';

/**
 * The easter eggs. One per story card (the same egg on the same card every visit: nothing here is random),
 * one on the landing, one on the loader, and a few typed in the browser console.
 * Facts come from the meme bank (/code/.plans/meme-bank.md and memes/*.md); nothing is invented.
 */

/** How a hidden spot is activated. Keyboard users always activate with Enter or Space. */
export type EggTrigger = 'tap' | 'long' | 'triple';

/** Position of a spot inside the 390x844 / 1440x900 frame, in frame pixels. */
export interface SpotPos {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}

export type EggBody =
  | { kind: 'text'; lines: string[] }
  | { kind: 'board'; game: BoardGame; caption: string; sanLine?: string }
  | { kind: 'ratings' }
  | { kind: 'sequence' };

export interface EggLink {
  label: string;
  url: string;
}

export type EggPlace = CardId | 'landing' | 'loader' | 'console';

export interface EggDef {
  id: string;
  place: EggPlace;
  /** Short name, shown once found. */
  title: string;
  /** Emoji or letter for the credits list. */
  badge: string;
  /** The decorative detail that hides the spot (a few pixels of glyph). */
  glyph: string;
  /** Accessible name of the spot (describes the detail, does not spoil the egg). */
  hint: string;
  trigger: EggTrigger;
  pos: Record<Layout, SpotPos>;
  body: EggBody;
  link?: EggLink;
}

const L = (top: number): SpotPos => ({ left: 0, top });
const R = (top: number): SpotPos => ({ right: 0, top });

// Desktop gutters sit between the side arrows (right edge at x=88 / left edge at x=1352) and the stage (x=128 / x=1312).
const DL = (top: number): SpotPos => ({ left: 96, top });
const DR = (top: number): SpotPos => ({ right: 96, top });

const wiki = (title: string, path: string): EggLink => ({ label: `${title} on Wikipedia`, url: `https://en.wikipedia.org/wiki/${path}` });

export const EGGS: EggDef[] = [
  {
    id: 'opera',
    place: 'intro',
    title: 'The Opera Game',
    badge: '♟',
    glyph: '♟',
    hint: 'Tiny pawn',
    trigger: 'tap',
    pos: { mobile: R(480), desktop: DR(180) },
    body: {
      kind: 'board',
      game: OPERA_GAME,
      caption: 'Morphy, Paris, 1858. Mate in 17, played in a box at the opera against two allies.',
    },
    link: wiki('Opera Game', 'Opera_Game'),
  },
  {
    id: 'jee',
    place: 'volume',
    title: 'JEE 23%ile',
    badge: '✎',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'long',
    pos: { mobile: L(600), desktop: DL(700) },
    body: {
      kind: 'text',
      lines: ['Viram’s JEE result: 23 percentile.', 'His chess rating went a little better.'],
    },
  },
  {
    id: 'ratings',
    place: 'versus',
    title: 'Viram’s ratings',
    badge: '♞',
    glyph: '♙',
    hint: 'Tiny white pawn',
    trigger: 'tap',
    pos: { mobile: L(300), desktop: DR(700) },
    body: { kind: 'ratings' },
  },
  {
    id: 'bongcloud',
    place: 'speeds',
    title: 'The Bongcloud',
    badge: '☁',
    glyph: '☁',
    hint: 'Tiny cloud',
    trigger: 'tap',
    pos: { mobile: R(420), desktop: DL(180) },
    body: {
      kind: 'board',
      game: BONGCLOUD,
      caption: '1.e4 e5 2.Ke2 Ke7. Magnus vs Hikaru, 2021: the Double Bongcloud. Disrespect works.',
    },
    link: wiki('Bongcloud Attack', 'Bongcloud_Attack'),
  },
  {
    id: 'ding',
    place: 'clock',
    title: 'Ding Chilling',
    badge: '❄',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: L(520), desktop: DR(180) },
    body: {
      kind: 'text',
      lines: [
        'Ding Chilling: Ding Liren alone in the lounge, 2023, glued to the “Bing Chilling” meme.',
        'Longest think on one move? Take your time. The ice cream can wait.',
      ],
    },
  },
  {
    id: 'immortal',
    place: 'results',
    title: 'The Immortal Game',
    badge: '♛',
    glyph: '♛',
    hint: 'Tiny queen',
    trigger: 'tap',
    pos: { mobile: R(330), desktop: DR(720) },
    body: {
      kind: 'board',
      game: IMMORTAL_GAME,
      caption: 'Anderssen, London, 1851: a bishop, both rooks and the queen given up, then mate with minor pieces.',
    },
    link: wiki('Immortal Game', 'Immortal_Game'),
  },
  {
    id: 'century',
    place: 'streaks',
    title: 'Game of the Century',
    badge: '♚',
    glyph: '♚',
    hint: 'Tiny king',
    trigger: 'triple',
    pos: { mobile: R(680), desktop: DR(190) },
    body: {
      kind: 'board',
      game: CENTURY_GAME,
      caption: 'Byrne vs Fischer, New York, 1956. Fischer was 13. Your best game was still pretty good.',
    },
    link: wiki('Game of the Century', 'The_Game_of_the_Century_(chess)'),
  },
  {
    id: 'diya',
    place: 'rating',
    title: 'Diya, chart, smile',
    badge: '✦',
    glyph: '·',
    hint: 'Faint spark',
    trigger: 'tap',
    pos: { mobile: L(180), desktop: DL(760) },
    body: { kind: 'sequence' },
  },
  {
    id: 'pragg',
    place: 'giant',
    title: 'Pragg beats Magnus',
    badge: '♘',
    glyph: '♞',
    hint: 'Tiny knight',
    trigger: 'tap',
    pos: { mobile: R(600), desktop: DR(740) },
    body: {
      kind: 'text',
      lines: [
        'Praggnanandhaa beat Magnus Carlsen with Black in 39 moves at the 2022 Airthings Masters.',
        'Giant-slaying is allowed.',
      ],
    },
    link: { label: 'The Hindu', url: 'https://www.thehindu.com/sport/airthings-masters-chess/article65071623.ece' },
  },
  {
    id: 'lasker',
    place: 'openings',
    title: 'The Lasker Trap',
    badge: '♝',
    glyph: '♝',
    hint: 'Tiny bishop',
    trigger: 'tap',
    pos: { mobile: R(250), desktop: DR(200) },
    body: {
      kind: 'board',
      game: LASKER_TRAP,
      caption: 'Albin Countergambit: 7...fxg1=N+! A pawn promotes to a knight on purpose.',
    },
    link: wiki('Albin Countergambit', 'Albin_Countergambit'),
  },
  {
    id: 'knights',
    place: 'pieces',
    title: 'Dance of the Knights',
    badge: '♞',
    glyph: '♘',
    hint: 'Tiny white knight',
    trigger: 'long',
    pos: { mobile: R(480), desktop: DR(730) },
    body: {
      kind: 'text',
      lines: [
        'Dubov vs Nepomniachtchi, World Blitz 2023, Samarkand: knight moves only, then a draw after 13 moves.',
        'The chief arbiter scored it 0-0.',
      ],
    },
  },
  {
    id: 'freestyle',
    place: 'variants',
    title: 'Fischer Random',
    badge: '♜',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: L(400), desktop: DR(190) },
    body: {
      kind: 'text',
      lines: [
        '1996: Bobby Fischer unveiled Fischer Random chess in Buenos Aires.',
        '960 starting positions, zero homework. Preparation seldom matters.',
      ],
    },
    link: wiki('Chess960', 'Chess960'),
  },
  {
    id: 'codestars',
    place: 'trophies',
    title: 'CodeStars',
    badge: '★',
    glyph: 'CodeStars',
    hint: 'Tiny caption',
    trigger: 'tap',
    pos: { mobile: R(700), desktop: DR(190) },
    body: { kind: 'text', lines: ['CodeStars', 'A small shout-out from the builder.'] },
  },
  {
    id: 'kramnik',
    place: 'shame',
    title: 'Mate in one',
    badge: '☠',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'long',
    pos: { mobile: R(320), desktop: DR(720) },
    body: {
      kind: 'text',
      lines: [
        'Kramnik vs Deep Fritz, 2006: Kramnik walked into a mate in one.',
        'If it happened to a world champion, it can happen to a Tuesday.',
      ],
    },
  },
  {
    id: 'brilliancy',
    place: 'best',
    title: 'A beauty from Viram',
    badge: '!!',
    glyph: '!!',
    hint: 'Tiny exclamation marks',
    trigger: 'tap',
    pos: { mobile: R(300), desktop: DL(730) },
    body: {
      kind: 'board',
      game: BRILLIANCY_GAME,
      caption: 'Viram, Black, Lichess bullet (1+0), 1 Dec 2026. A queen sacrifice that mates in two.',
      sanLine: BRILLIANCY_GAME.sanLine,
    },
    link: { label: 'Play it on Lichess', url: BRILLIANCY_GAME.url },
  },
  {
    id: 'rf2',
    place: 'learn',
    title: '55.Rf2',
    badge: '♖',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: R(640), desktop: DR(200) },
    body: {
      kind: 'text',
      lines: ['Ding’s 55.Rf2, 2024: a drawn endgame, one move, and the world title changed hands.', 'Learn from it. Gently.'],
    },
  },
  {
    id: 'cold-war',
    place: 'rivals',
    title: 'Longest rivalry',
    badge: '♜',
    glyph: '♜',
    hint: 'Tiny rook',
    trigger: 'tap',
    pos: { mobile: L(620), desktop: DL(710) },
    body: {
      kind: 'text',
      lines: ['Karpov vs Kasparov, 1984: the match was stopped after 48 games with no winner.', 'Your rival is a mere warm-up.'],
    },
  },
  {
    id: 'turk',
    place: 'twin',
    title: 'The Turk',
    badge: '♔',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'triple',
    pos: { mobile: R(110), desktop: DL(190) },
    body: {
      kind: 'text',
      lines: ['1770: Wolfgang von Kempelen built the Mechanical Turk, a chess “automaton”.', 'A human was hidden inside the box.'],
    },
    link: wiki('Mechanical Turk', 'Mechanical_Turk'),
  },
  {
    id: 'peak',
    place: 'champion',
    title: '2882',
    badge: '♕',
    glyph: '♔',
    hint: 'Tiny white king',
    trigger: 'tap',
    pos: { mobile: L(660), desktop: DR(190) },
    body: { kind: 'text', lines: ['Magnus Carlsen’s peak rating: 2882.', 'Still the number to beat.'] },
  },
  {
    id: 'samay',
    place: 'personality',
    title: 'Samay Raina',
    badge: '♪',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: R(420), desktop: DR(730) },
    body: {
      kind: 'text',
      lines: [
        'Samay Raina won Comedians on Board All Stars in 2021, beating Biswa Kalyan Rath in the final.',
        'Life is unfair, but this was funny.',
      ],
    },
    link: { label: 'Chess.com blog', url: 'https://www.chess.com/blog/NiranjanNavalgund/samay-raina-wins-comedians-on-board-all-stars' },
  },
  {
    id: 'chessbase',
    place: 'puzzles',
    title: 'ChessBase India',
    badge: '✉',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: L(250), desktop: DL(730) },
    body: {
      kind: 'text',
      lines: [
        'ChessBase India, the site built by Sagar Shah, ran a fake “Vidit Gujrathi retires” story on 1 April 2022.',
        'A prank, revealed the next day.',
      ],
    },
    link: { label: 'ChessBase India', url: 'https://chessbase.in/news/Vidit-Gujrathi-announcement-was-an-april-fool-s-day-prank' },
  },
  {
    id: 'gukesh',
    place: 'future',
    title: 'Champion at 18',
    badge: '♙',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: R(630), desktop: DL(710) },
    body: {
      kind: 'text',
      lines: ['12 December 2024: Gukesh became the youngest world champion, at 18.', 'Same chapter. Different book.'],
    },
  },
  {
    id: 'holyhell',
    place: 'summary',
    title: 'Holy hell',
    badge: '♟',
    glyph: '♟',
    hint: 'Tiny pawn',
    trigger: 'tap',
    pos: { mobile: L(680), desktop: DR(200) },
    body: {
      kind: 'text',
      lines: ['En passant. Holy hell.', 'New response just dropped. Actual zombie.'],
    },
  },
  {
    id: 'mittens',
    place: 'landing',
    title: 'Mittens',
    badge: '☺',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: R(640), desktop: DR(700) },
    body: {
      kind: 'text',
      lines: ['Mittens, the Chess.com bot (January 2023): a rating of 1 on the label, strong as an engine at the board.', 'Ratings are just suggestions.'],
    },
  },
  {
    id: 'sofia',
    place: 'loader',
    title: 'The long drive',
    badge: '➤',
    glyph: '·',
    hint: 'Small dot',
    trigger: 'tap',
    pos: { mobile: L(640), desktop: DL(700) },
    body: {
      kind: 'text',
      lines: ['2010: volcanic ash grounded flights, so Viswanathan Anand drove about 40 hours to Sofia for his title match.', 'Your wait is shorter.'],
    },
  },
  // Console eggs: typed on the browser console (see console.ts). They never render a spot.
  {
    id: 'console-bongcloud',
    place: 'console',
    title: 'window.bongcloud()',
    badge: '☁',
    glyph: '',
    hint: '',
    trigger: 'tap',
    pos: { mobile: {}, desktop: {} },
    body: { kind: 'text', lines: ['Typed in the console.'] },
  },
  {
    id: 'console-enpassant',
    place: 'console',
    title: 'window.enPassant()',
    badge: '♟',
    glyph: '',
    hint: '',
    trigger: 'tap',
    pos: { mobile: {}, desktop: {} },
    body: { kind: 'text', lines: ['Typed in the console.'] },
  },
  {
    id: 'console-brick',
    place: 'console',
    title: 'window.brick()',
    badge: '▦',
    glyph: '',
    hint: '',
    trigger: 'tap',
    pos: { mobile: {}, desktop: {} },
    body: { kind: 'text', lines: ['Typed in the console.'] },
  },
  {
    id: 'console-knook',
    place: 'console',
    title: 'window.knook()',
    badge: '♞',
    glyph: '',
    hint: '',
    trigger: 'tap',
    pos: { mobile: {}, desktop: {} },
    body: { kind: 'text', lines: ['Typed in the console.'] },
  },
];

export const EGG_IDS: ReadonlySet<string> = new Set(EGGS.map((e) => e.id));

export const eggForPlace = (place: EggPlace): EggDef | undefined => EGGS.find((e) => e.place === place);
export const eggById = (id: string): EggDef | undefined => EGGS.find((e) => e.id === id);

/** Where each egg hides, in words (shown on the credits page once the egg is found). */
export const PLACE_LABEL: Record<EggPlace, string> = {
  intro: 'The intro card',
  volume: 'The games card',
  versus: 'The versus card',
  speeds: 'The speeds card',
  clock: 'The clock card',
  results: 'The results card',
  streaks: 'The streaks card',
  rating: 'The rating card',
  giant: 'The giant-slayer card',
  openings: 'The openings card',
  pieces: 'The pieces card',
  variants: 'The variants card',
  trophies: 'The trophy cabinet',
  shame: 'The hall of shame',
  best: 'The best-game card',
  learn: 'The learn-from card',
  rivals: 'The rivals card',
  twin: 'The twin card',
  champion: 'The champion card',
  personality: 'The personality card',
  puzzles: 'The puzzles card',
  future: 'The future card',
  summary: 'The summary card',
  landing: 'The start screen',
  loader: 'The loading screen',
  console: 'The browser console',
};

/** One line that sums an egg up (credits page). */
export function eggSummary(egg: EggDef): string {
  switch (egg.body.kind) {
    case 'text': return egg.body.lines[0];
    case 'board': return egg.body.caption;
    case 'ratings': return 'Viram’s Lichess and Chess.com ratings, UzuHa_SasuTo on both.';
    case 'sequence': return 'A diya, a progress chart, a smiley face. In that order.';
  }
}
