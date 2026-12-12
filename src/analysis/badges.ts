/**
 * The 30 trophy badges of card 11 (spec v2 section 4). Badges 1-10, 12-23 are decided per game
 * (replay.ts sets bit `id - 1` in `Replay.badges`); 11 and 24-30 need totals over the whole year
 * (trophies.ts).
 */
export interface BadgeDef {
  id: number;
  key: string;
  name: string;
  /** One-line rule shown on the card. */
  rule: string;
}

export const BADGES: BadgeDef[] = [
  { id: 1, key: 'en-passant', name: 'En Passant Enjoyer', rule: 'Capture en passant at least once.' },
  { id: 2, key: 'knook', name: 'Knook', rule: 'Promote a pawn to a knight.' },
  { id: 3, key: 'odd-promotion', name: 'Odd Promotion', rule: 'Promote a pawn to a rook or a bishop.' },
  { id: 4, key: 'bongcloud', name: 'Bongcloud Certified', rule: 'Play Ke2 or ...Ke7 on move 2.' },
  { id: 5, key: 'double-bongcloud', name: 'Double Bongcloud', rule: 'Both kings step out on move 2.' },
  { id: 6, key: 'pawn-mate', name: 'Pawn Mate', rule: 'Checkmate with a pawn.' },
  { id: 7, key: 'smothered-mate', name: 'Smothered Mate', rule: 'Mate with a knight while the king is boxed in by its own pieces.' },
  { id: 8, key: 'back-rank-bandit', name: 'Back-Rank Bandit', rule: 'Mate on the back rank with a rook or queen.' },
  { id: 9, key: 'scholar', name: 'Scholar', rule: 'Qxf7# (or Qxf2#) within 4 moves.' },
  { id: 10, key: 'opera-speed', name: 'Opera Speed', rule: 'Mate in 17 moves or fewer against an equal or higher rating.' },
  { id: 11, key: 'fork-lord', name: 'Fork Lord', rule: '50 knight forks of the king, queen or rooks.' },
  { id: 12, key: 'takes-takes-takes', name: 'Takes Takes Takes', rule: 'A capture chain of 8 plies in a row.' },
  { id: 13, key: 'oh-no-my-queen', name: 'Oh No My Queen', rule: 'Lose your queen before move 15 and still win.' },
  { id: 14, key: 'rook-sacrificer', name: 'Rook Sacrificer', rule: 'Sacrifice a rook and win the game.' },
  { id: 15, key: 'comeback-kid', name: 'Comeback Kid', rule: 'Win after being 5 points of material down.' },
  { id: 16, key: 'swindler', name: 'Swindler', rule: 'Stalemate a game when 5 points of material down.' },
  { id: 17, key: 'royal-road-trip', name: 'Royal Road Trip', rule: 'Walk your king to rank 5 or beyond with queens on, and win.' },
  { id: 18, key: 'castle-never', name: 'Castle Never', rule: 'Win a 40+ move game without castling.' },
  { id: 19, key: 'il-vaticano', name: 'Il Vaticano', rule: 'Two bishops on one rank with two enemy pawns between them.' },
  { id: 20, key: 'dance-of-the-knights', name: 'Dance of the Knights', rule: 'The first 4 moves of both sides are knight moves.' },
  { id: 21, key: 'one-second-wonder', name: 'One-Second Wonder', rule: 'Win with 1.0 second or less on your clock.' },
  { id: 22, key: 'iron-will', name: 'Iron Will', rule: 'Play a game of 100+ moves.' },
  { id: 23, key: 'giant-slayer', name: 'Giant-Slayer', rule: 'Beat a player rated 300+ above you.' },
  { id: 24, key: 'streaker', name: 'Streaker', rule: 'Win 10 games in a row.' },
  { id: 25, key: 'night-owl', name: 'Night Owl', rule: 'Your busiest hours fall after dark.' },
  { id: 26, key: 'lightning-kid', name: 'Lightning Kid', rule: 'Win 100 bullet games.' },
  { id: 27, key: 'marathoner', name: 'Marathoner', rule: 'Play 2,000 games in a year.' },
  { id: 28, key: 'daily-habit', name: 'Daily Habit', rule: 'Play on 30 days in a row.' },
  { id: 29, key: 'peacemaker', name: 'Peacemaker', rule: 'Draw 15%+ of 100+ games.' },
  { id: 30, key: 'correspondent', name: 'Correspondent', rule: 'Win a daily or correspondence game.' },
];

/** Bit for a badge id in `Replay.badges`. */
export const badgeBit = (id: number): number => 1 << (id - 1);
/** Extra bit set next to badge 20 when the game is exactly Dubov-Nepomniachtchi (legendary tier). */
export const LEGENDARY_DANCE_BIT = 1 << 30;
export const hasBadge = (mask: number, id: number): boolean => (mask & badgeBit(id)) !== 0;

/** The legendary Dance of the Knights: Dubov vs Nepomniachtchi, World Blitz 2023, 13 moves. */
export const DANCE_MOVES = ['Nf3', 'Nf6', 'Nd4', 'Nd5', 'Nb3', 'Nb6', 'Nc3', 'Nc6', 'Ne4', 'Ne5', 'Ng5', 'Ng4', 'Nf3', 'Nf6',
  'Ng1', 'Ng8', 'Nc5', 'Nc4', 'Na4', 'Na5', 'Nc3', 'Nc6', 'Nb1', 'Nb8', 'Nf3'];
