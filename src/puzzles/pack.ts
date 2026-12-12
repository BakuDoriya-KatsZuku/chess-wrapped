/**
 * The puzzle pack: ~1,900 puzzles from the Lichess open database (CC0), built offline by
 * scripts/build-puzzles.mjs and shipped as public/puzzles/pack.json (lazy loaded, ~100 KB gzip).
 */

export interface Puzzle {
  id: string;
  /** FEN before the opponent's first move. */
  fen: string;
  /** UCI moves. The first one is the opponent's; the player moves next. */
  moves: string[];
  rating: number;
  /** Themes worth showing after a solve, e.g. "mateIn2", "fork", "enPassant". */
  themes: string[];
}

export type PuzzleRow = [id: string, fen: string, moves: string, rating: number, themes: string];

export interface PuzzlePack {
  v: 1;
  source: string;
  url: string;
  puzzles: PuzzleRow[];
}

/** Lowest and highest band start in the pack. */
export const MIN_RATING = 400;
export const MAX_RATING = 2800;

/** Turns the file format into puzzles. Throws on a pack it does not understand. */
export function parsePack(json: unknown): Puzzle[] {
  const pack = json as Partial<PuzzlePack> | null;
  if (!pack || pack.v !== 1 || !Array.isArray(pack.puzzles)) throw new Error('Unknown puzzle pack format');
  return pack.puzzles.map(([id, fen, moves, rating, themes]) => ({
    id,
    fen,
    moves: moves.split(' '),
    rating,
    themes: themes ? themes.split(' ') : [],
  }));
}

export const THEME_LABEL: Record<string, string> = {
  enPassant: 'En passant',
  underPromotion: 'Underpromotion',
  smotheredMate: 'Smothered mate',
  mateIn1: 'Mate in 1',
  mateIn2: 'Mate in 2',
  mateIn3: 'Mate in 3',
  mateIn4: 'Mate in 4',
  mateIn5: 'Mate in 5',
  backRankMate: 'Back rank mate',
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  rookSacrifice: 'Rook sacrifice',
  sacrifice: 'Sacrifice',
  discoveredAttack: 'Discovered attack',
  hangingPiece: 'Hanging piece',
  trappedPiece: 'Trapped piece',
  deflection: 'Deflection',
  attraction: 'Attraction',
  doubleCheck: 'Double check',
  quietMove: 'Quiet move',
  endgame: 'Endgame',
};

let cached: Promise<Puzzle[]> | null = null;

/** Fetches the pack once per page load. A failed load is not cached, so a retry works. */
export function loadPack(): Promise<Puzzle[]> {
  if (!cached) {
    const url = `${import.meta.env.BASE_URL}puzzles/pack.json`;
    cached = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Puzzle pack: HTTP ${res.status}`);
        return res.json();
      })
      .then(parsePack)
      .catch((err) => {
        cached = null;
        throw err;
      });
  }
  return cached;
}
