import type { Color, Platform, Speed } from '../data/types';
import type { PieceLetter } from '../analysis/types';

/**
 * Stats sections for the cards added after milestone 1. Each section is null when its card
 * does not qualify (or its background work has not finished). Section owners may extend their
 * own interface; keep field names stable once the line pool (src/lines/pool.ts) uses them.
 */

/** A pointer to one game, for links and boards. */
export interface GameRef {
  id: string;
  url: string;
  platform: Platform;
  speed: Speed;
  color: Color;
  ms: number;
  opponent: string;
  opponentRating: number | null;
}

// Card 10 Pieces (owner: replay work package)
export interface PiecesStats {
  /** Share of user moves by piece, 0-100. "castle" counted apart from the king. */
  shares: Record<PieceLetter | 'castle', number>;
  mostMoved: { piece: PieceLetter; share: number };
  /** Least moved of K, Q, R, B, N. */
  leastMoved: { piece: Exclude<PieceLetter, 'P'>; share: number } | null;
  topCapturer: { piece: PieceLetter; captures: number } | null;
  mostHunted: { piece: Exclude<PieceLetter, 'K'>; captured: number } | null;
  matingPiece: { piece: PieceLetter; mates: number } | null;
  castling: Record<'kingside' | 'queenside' | 'never', { share: number; winPct: number; games: number }>;
  oppositeSideGames: number;
  knightsHome: number;
  /** Total user captures, for lines like "3,412 pawns captured". */
  pawnsCaptured: number;
  enPassant: number;
}

// Card C2 Variants (owner: replay work package)
export interface VariantsStats {
  total: number;
  list: Array<{
    variant: string;
    label: string;
    platforms: Platform[];
    games: number;
    wins: number;
    losses: number;
    draws: number;
    /** Score % as White / as Black (win 1, draw 0.5); null with no games in that colour. */
    scoreWhite: number | null;
    scoreBlack: number | null;
  }>;
}

// Card 11 Trophy cabinet (owner: replay work package)
export interface Badge {
  id: number;
  key: string;
  name: string;
  /** One-line rule shown on the card. */
  rule: string;
  unlocked: boolean;
  count: number;
  legendary?: boolean;
  /** First game that earned it, for a link. */
  game?: GameRef;
}
export interface TrophiesStats {
  unlocked: number;
  total: number;
  badges: Badge[];
  fastestMate: (GameRef & { moves: number }) | null;
  longestGame: (GameRef & { moves: number }) | null;
}

// Card 12 Hall of shame (owner: replay work package; resignedWinning: engine work package)
export interface ShameStats {
  shortestLoss: (GameRef & { moves: number }) | null;
  queensHung: number;
  stalematedWon: number;
  /** Null when the player has no Lichess account. */
  lostToSf1: number | null;
  /** Null until the engine checked the resign short list, or when the engine is unavailable. */
  resignedWinning: null | { count: number; checked: number; bestMateIn: number | null; game: GameRef | null };
}

// Card 13 Best game (owner: engine work package)
export interface BestGameStats extends GameRef {
  opening: string | null;
  keyPly: number;
  keyMoveSan: string;
  /** FEN before the key move. */
  fenBefore: string;
  accuracy: number | null;
  brilliant: boolean;
  byMate: boolean;
  /** False when this is the no-engine fallback. */
  engine: boolean;
  moves: number;
}

// Card 14 Game to learn from (owner: engine work package)
export interface LearnStats extends GameRef {
  opening: string | null;
  ply: number;
  /** FEN before the missed move (user to move). */
  fen: string;
  playedSan: string;
  bestSan: string;
  bestUci: string;
  /** UCI moves accepted as correct (best and any within 30 cp). */
  acceptUci: string[];
  winPctBefore: number;
  winPctAfter: number;
}

// Card 16 Twin and kryptonite (owner: style work package)
export interface TwinStats {
  name: string;
  platform: Platform;
  match: number;
  traits: string[];
  games: number;
  /** Games the user played against the twin this year. */
  vsGames: number;
}
export interface KryptoniteStats {
  /** Style label, e.g. "the London System" or "early queen sorties". */
  style: string;
  /** Score below expected, in percentage points (positive number). */
  belowExpectedPct: number;
  games: number;
  person: null | { name: string; platform: Platform; games: number; danger: number };
}

// Card 17 Champion match (owner: style work package)
export interface ChampionPick {
  id: string;
  name: string;
  list: 'open' | 'women';
  match: number;
  traits: string[];
  /** Years as world champion, e.g. "1927-35, 1937-46". */
  reign: string;
}
export interface ChampionStats {
  best: ChampionPick;
  runnerUp: ChampionPick | null;
  /** Attribution text for the data sources. */
  credit: string;
}

// Card 18 Personality (owner: replay work package)
export interface PersonalityStats {
  title: string;
  /** Short slug for challenge links, e.g. "caffeinated-tactician". */
  slug: string;
  blurb: string;
  traits: Array<{ key: string; name: string; blurb: string; score: number }>;
}

// Card C3 While you waited (owner: puzzles work package)
export interface PuzzleSessionStats {
  solved: number;
  tried: number;
  rating: number;
  bestRating: number | null;
  /** One entry per finished puzzle, in order: the result tiles on the card. Optional for old data. */
  log?: Array<{ id: string; solved: boolean; piece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' }>;
}

// Card 19 Your 2027 (owner: replay work package)
export interface FutureStats {
  tips: Array<{ key: string; title: string; detail: string; games: number }>;
  study: Array<{ name: string; why: string }>;
  prediction: null | { platform: Platform; speed: Speed; from: number; to: number };
  whatIf: null | { blockStart: number; rating: number; gain: number };
}

// Percentile lines on cards 2 and 3 (owner: style work package, static benchmark file)
export interface PercentileStats {
  /** "You played more games than N% of players." */
  games: number | null;
  hours: number | null;
  topSpeedShare: number | null;
  longestWinStreak: number | null;
  busiestDay: number | null;
  source: string;
}

/** Progress of background work, for the wait state on cards 12, 13, 14, 16, 17. */
export type BackgroundState = 'pending' | 'running' | 'done' | 'unavailable';
export interface BackgroundStats {
  engine: BackgroundState;
  /** e.g. { done: 6, total: 12 } for "Checking your best games... 6 of 12". */
  engineProgress: { done: number; total: number } | null;
  opponents: BackgroundState;
  opponentsProgress: { done: number; total: number } | null;
}
