/**
 * Shared analysis contracts (spec v2 section 3). Owners:
 * - Replay: src/analysis/replay.ts (board replay of one standard game with chess.js).
 * - EngineResult: src/analysis/engine/ (Stockfish worker).
 * - StyleProfile: src/analysis/style/ (twin, kryptonite, champion match).
 * Extend these interfaces when needed, but keep existing fields stable: several modules read them.
 */
export type PieceLetter = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

export interface Replay {
  plies: number;
  userMoves: number;
  checksByUser: number;
  /** Longest run of consecutive captures (both sides) in plies. */
  captureChainMax: number;
  /** En passant captures by the user. */
  enPassant: number;
  /** User knight moves that land on its home squares (b1/g1 as White, b8/g8 as Black). */
  knightHome: number;
  /** User knight moves that attack 2+ of the enemy K, Q, R. */
  knightForks: number;
  /** User moves by piece. King excludes castling. */
  pieceMoves: Record<PieceLetter | 'castle', number>;
  /** User captures by the capturing piece. */
  capturesBy: Record<PieceLetter, number>;
  /** Enemy pieces captured by the user, by type (en passant counts as a pawn). */
  capturedByUser: Record<Exclude<PieceLetter, 'K'>, number>;
  /** Piece that delivered the user's mate, when the user mated. */
  mateBy: PieceLetter | null;
  underpromo: { N: number; B: number; R: number };
  castle: 'K' | 'Q' | null;
  castlePly: number | null;
  oppCastle: 'K' | 'Q' | null;
  /** User minus opponent material after each ply (P1 N3 B3 R5 Q9). */
  materialTrack: Int8Array;
  /** User plies where material drops by 2+ and stays down 2+ plies. */
  sacrificePlies: number[];
  /** Ply where the user's queen was hung (card 12 rule), else null. */
  queenHungPly: number | null;
  /** Furthest rank of the user king, counted from the user's own side (1-8). */
  kingMaxRank: number;
  /** True when kingMaxRank >= 5 happened with both queens on. */
  kingWalkQueensOn: boolean;
  /** Queen moved within the first 6 user plies. */
  earlyQueen: boolean;
  stalemateByUser: boolean;
  /** FEN of the final position. */
  finalFen: string;
  /** True when the move list failed to replay (bad SAN); the other fields are then partial. */
  broken: boolean;

  // Additive fields (replay work package). Convention for ALL ply values in Replay:
  // a ply is a 0-based index into `game.moves` (ply 0 = White's first move); `materialTrack[i]` is the
  // material after `game.moves[i]`.
  /** Rook (or exchange) sacrifices: sacrifice plies where the opponent's reply captured a rook. */
  rookSacrifices: number;
  /** Worst material the user held for two plies in a row (user minus opponent); 0 when never behind. */
  sustainedMin: number;
  /** The game ended in stalemate after an opponent move (the user is the stalemated side). */
  stalemateAgainstUser: boolean;
  /** The user's mate was a knight mate with every king neighbour blocked by its own pieces. */
  smotheredMate: boolean;
  /** The user's mate was a rook or queen mate on the enemy back rank. */
  backRankMate: boolean;
  /** Il Vaticano position occurred (see badges.ts). */
  vaticano: boolean;
  /** Bitmask of the per-game badges this game earns, bit (id - 1). See badges.ts. Bit 30 = legendary Dance. */
  badges: number;
}

export interface EngineResult {
  mode: 'scan' | 'scan+deep' | 'server';
  /** Per ply, White view, mate as +/-(10000 - n). */
  evalCp: number[];
  userAccuracy: number | null;
  brilliantPlies: number[];
  turningPoint: null | {
    ply: number;
    winPctBefore: number;
    winPctAfter: number;
    bestUci: string;
    bestSan: string;
    pv: string[];
  };
  /** Cp or mate from the user's view at the final position (resign checks). */
  finalEvalUser: number | null;
}

export interface StyleProfile {
  version: 1;
  games: number;
  /** Feature vector, see src/analysis/style for the feature list. */
  f: number[];
}
