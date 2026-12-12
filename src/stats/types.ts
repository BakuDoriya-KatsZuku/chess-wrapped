import type { Color, Platform, Speed } from '../data/types';
import type {
  BackgroundStats, BestGameStats, ChampionStats, FutureStats, KryptoniteStats, LearnStats, PercentileStats,
  PersonalityStats, PiecesStats, PuzzleSessionStats, ShameStats, TrophiesStats, TwinStats, VariantsStats,
} from './sections';
export type * from './sections';

export interface AccountSummary {
  platform: Platform;
  username: string;
  games: number;
  joinedMs: number | null;
}

export interface DatedValue {
  rating: number;
  ms: number;
}

export interface Streak {
  length: number;
  startMs: number;
  endMs: number;
}

export interface OpeningStat {
  family: string;
  games: number;
  /** 0-100, one decimal. */
  winPct: number;
}

export interface RatingLine {
  platform: Platform;
  speed: Speed;
  start: number;
  end: number;
  low: DatedValue;
  peak: DatedValue;
  net: number;
  /** Last rating of each local day, in time order. */
  points: DatedValue[];
  games: number;
  /** The account's second speed (10+ rated games), shown as a short note: "Blitz: +84 over 150 games". */
  secondary: null | { speed: Speed; net: number; games: number; peak: number };
}

export interface OpponentRecord {
  name: string;
  platform: Platform;
  wins: number;
  losses: number;
  draws: number;
  games: number;
}

export interface Stats {
  year: number;
  /** True while the selected year is not over ("2026 so far"). */
  inProgress: boolean;
  accounts: AccountSummary[];
  /** Account with the most games; ties go to Chess.com. */
  mainPlatform: Platform;
  /** Rated speed with the most rated games (ties go to the faster speed). Null with no rated games. */
  mainSpeed: Speed | null;

  intro: {
    memberSinceYear: number | null;
  };

  volume: {
    games: number;
    hours: number;
    /** Local day with the most games. */
    busiestDay: { ms: number; games: number } | null;
    /** Games per local month, index 0 = January. */
    byMonth: number[];
  };

  /** Only when two accounts both have games. */
  versus: null | {
    sides: Array<{
      platform: Platform;
      username: string;
      games: number;
      /** Share of all games, 0-100 whole number. */
      share: number;
      winPct: number;
      peak: { speed: Speed; rating: number } | null;
      topSpeed: Speed;
      topOpening: string | null;
    }>;
  };

  speeds: {
    counts: Record<Speed, number>;
    total: number;
    top: Speed;
  };

  clock: {
    /** Games started per local hour (0-23). */
    byHour: number[];
    /** Games per local weekday, 0 = Sunday. */
    byWeekday: number[];
    /** Start hour of the busiest 3-hour window (wraps midnight). */
    peakWindowStart: number;
    peakWeekday: number;
    tag: 'Night Owl' | 'Early Bird' | 'Daylight Player' | 'Prime-Time Player';
    /** Games started 00:00-04:59 local. */
    afterMidnight: number;
    /** Six 4-hour blocks (0,4,...,20): rated games in the main speed on the main account, and mean rating change per game (null below 30 games). */
    blocks: Array<{ start: number; games: number; perGame: number | null }>;
  };

  results: {
    wins: number;
    losses: number;
    draws: number;
    winPct: number;
    lossPct: number;
    drawPct: number;
    winPctWhite: number;
    winPctBlack: number;
    /** Share of wins by method, whole percent. */
    winsBy: { checkmate: number; resign: number; timeout: number; other: number };
    lossesOnTime: number;
  };

  streaks: {
    longestWin: Streak | null;
    longestLoss: Streak | null;
    /** Win % in the game right after a loss / after a win. Null below 20 such games. */
    winPctAfterLoss: number | null;
    winPctAfterWin: number | null;
    /** Times a new game started within 30 s after a loss ended. */
    quickRequeues: number;
  };

  rating: {
    lines: RatingLine[];
    bestMonth: null | { month: number; games: number; winPct: number; net: number | null };
  };

  giant: {
    biggestUpset: null | {
      gap: number;
      userRating: number;
      opponent: string;
      opponentRating: number;
      ms: number;
      platform: Platform;
      speed: Speed;
    };
    /** Wins with under 2.13 s left on the user's clock (timed games). */
    clutchWins: number;
    /** Average opponent rating in the main speed on the main account. */
    avgOpp: { won: number | null; lost: number | null; drew: number | null };
  };

  openings: {
    /** Standard games as White / as Black. */
    whiteGames: number;
    blackGames: number;
    /** Top 3 first moves as White. share and winPct are 0-100. */
    firstMoves: Array<{ move: string; games: number; share: number; winPct: number }>;
    topWhite: OpeningStat | null;
    topBlack: OpeningStat | null;
    /** As White: the defence you met most. As Black: the system you met most. */
    facedWhite: OpeningStat | null;
    facedBlack: OpeningStat | null;
  };

  rivals: {
    nemesis: OpponentRecord | null;
    victim: OpponentRecord | null;
    uniqueOpponents: number;
  };

  // Sections added after milestone 1 (see ./sections.ts). Null = card does not play (yet).
  pieces: PiecesStats | null;
  variants: VariantsStats | null;
  trophies: TrophiesStats | null;
  shame: ShameStats | null;
  bestGame: BestGameStats | null;
  learn: LearnStats | null;
  twin: TwinStats | null;
  kryptonite: KryptoniteStats | null;
  champion: ChampionStats | null;
  personality: PersonalityStats | null;
  puzzles: PuzzleSessionStats | null;
  future: FutureStats | null;
  percentiles: PercentileStats | null;
  background: BackgroundStats;
}

export type CardId =
  | 'intro'
  | 'volume'
  | 'versus'
  | 'speeds'
  | 'clock'
  | 'results'
  | 'streaks'
  | 'rating'
  | 'giant'
  | 'openings'
  | 'rivals'
  | 'summary'
  | 'pieces'
  | 'variants'
  | 'trophies'
  | 'shame'
  | 'best'
  | 'learn'
  | 'twin'
  | 'champion'
  | 'personality'
  | 'puzzles'
  | 'future';

export type Tone = 'mild' | 'spicy' | 'unhinged';

export type { Color };
