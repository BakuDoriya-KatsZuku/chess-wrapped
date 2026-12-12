import type { CardDef } from '../story/types';
import type { BackgroundState, CardId, Stats } from '../stats/types';
import IntroCard from './Intro';
import VolumeCard from './Volume';
import VersusCard from './Versus';
import SpeedsCard from './Speeds';
import ClockCard from './Clock';
import ResultsCard from './Results';
import StreaksCard from './Streaks';
import RatingCard from './Rating';
import GiantCard from './Giant';
import OpeningsCard from './Openings';
import PiecesCard from './Pieces';
import VariantsCard from './Variants';
import TrophiesCard from './Trophies';
import { shameLineCount } from '../analysis/shame';
import ShameCard from './Shame';
import BestGameCard from './BestGame';
import LearnCard from './Learn';
import RivalsCard from './Rivals';
import TwinCard from './Twin';
import ChampionCard from './Champion';
import PersonalityCard from './Personality';
import PuzzlesCard from './Puzzles';
import FutureCard from './Future';
import SummaryCard from './Summary';

const always = () => true;
const games = (s: Stats) => s.volume.games;
/** Background work that may still fill a section: keep the card in the story until it is done. */
const waiting = (st: BackgroundState) => st === 'pending' || st === 'running';

/**
 * All cards in story order (spec v2: 1, 2, C1, 3-9, 10, C2, 11-14, 15-18, C3, 19, 20).
 * Gradients and frame tones follow the approved v2 mockups.
 */
export const ALL_CARDS: CardDef[] = [
  { id: 'intro', label: 'Intro', gradient: 'sunset', frameTone: 'light', qualifies: always, Component: IntroCard },
  { id: 'volume', label: 'Volume', gradient: 'lime', frameTone: 'light', qualifies: (s) => games(s) > 0, Component: VolumeCard },
  { id: 'versus', label: 'Versus', gradient: 'night', frameTone: 'dark', bonus: true, qualifies: (s) => s.versus != null && games(s) >= 10, Component: VersusCard },
  { id: 'speeds', label: 'Speeds', gradient: 'sun', frameTone: 'light', qualifies: (s) => games(s) >= 10, Component: SpeedsCard },
  { id: 'clock', label: 'Clock habits', gradient: 'night', frameTone: 'dark', qualifies: (s) => games(s) >= 20, Component: ClockCard },
  { id: 'results', label: 'Results', gradient: 'ocean', frameTone: 'light', qualifies: (s) => games(s) > 0, Component: ResultsCard },
  { id: 'streaks', label: 'Streaks', gradient: 'sunset', frameTone: 'light', qualifies: (s) => games(s) >= 20 && ((s.streaks.longestWin?.length ?? 0) >= 3 || (s.streaks.longestLoss?.length ?? 0) >= 3), Component: StreaksCard },
  { id: 'rating', label: 'Rating journey', gradient: 'violet', frameTone: 'light', qualifies: (s) => s.rating.lines.length > 0, Component: RatingCard },
  { id: 'giant', label: 'Giant-slayer', gradient: 'lime', frameTone: 'light', qualifies: (s) => s.giant.biggestUpset != null || s.giant.clutchWins > 0, Component: GiantCard },
  { id: 'openings', label: 'Openings', gradient: 'ocean', frameTone: 'light', qualifies: (s) => s.openings.topWhite != null || s.openings.topBlack != null, Component: OpeningsCard },
  { id: 'pieces', label: 'Pieces', gradient: 'lime', frameTone: 'light', qualifies: (s) => s.pieces != null, Component: PiecesCard },
  { id: 'variants', label: 'Variants', gradient: 'sun', frameTone: 'light', bonus: true, qualifies: (s) => s.variants != null && s.variants.total > 0, Component: VariantsCard },
  { id: 'trophies', label: 'Trophy cabinet', gradient: 'violet', frameTone: 'light', qualifies: (s) => s.trophies != null && s.trophies.unlocked > 0, Component: TrophiesCard },
  { id: 'shame', label: 'Hall of shame', gradient: 'ember', frameTone: 'dark', qualifies: (s) => s.shame != null && shameLineCount(s.shame) >= 2, Component: ShameCard },
  { id: 'best', label: 'Best game', gradient: 'night', frameTone: 'dark', qualifies: (s) => s.bestGame != null, Component: BestGameCard },
  { id: 'learn', label: 'Game to learn from', gradient: 'sunset', frameTone: 'light', qualifies: (s) => s.learn != null || (games(s) >= 10 && waiting(s.background.engine)), Component: LearnCard },
  { id: 'rivals', label: 'Rivals', gradient: 'ember', frameTone: 'dark', qualifies: (s) => s.rivals.nemesis != null || s.rivals.victim != null, Component: RivalsCard },
  { id: 'twin', label: 'Twin and kryptonite', gradient: 'ocean', frameTone: 'light', qualifies: (s) => s.twin != null || s.kryptonite != null || (games(s) >= 50 && waiting(s.background.opponents)), Component: TwinCard },
  { id: 'champion', label: 'Champion match', gradient: 'sun', frameTone: 'light', qualifies: (s) => s.champion != null, Component: ChampionCard },
  { id: 'personality', label: 'Personality', gradient: 'sunset', frameTone: 'light', qualifies: (s) => s.personality != null, Component: PersonalityCard },
  { id: 'puzzles', label: 'While you waited', gradient: 'lime', frameTone: 'light', bonus: true, qualifies: (s) => s.puzzles != null && s.puzzles.solved >= 3, Component: PuzzlesCard },
  { id: 'future', label: 'Your 2027', gradient: 'night', frameTone: 'dark', qualifies: (s) => s.future != null && s.future.tips.length > 0, Component: FutureCard },
  { id: 'summary', label: 'Summary', gradient: 'violet', frameTone: 'light', qualifies: always, Component: SummaryCard },
];

const SHORT: CardId[] = ['intro', 'volume', 'results', 'variants', 'puzzles', 'summary'];
const VARIANTS_ONLY: CardId[] = ['intro', 'variants', 'puzzles', 'summary'];

/**
 * Cards that play for these stats. 0 standard games with variants: 1, C2, 20.
 * Fewer than 10 standard games: the short story (1, 2, 5, 20 plus bonus cards that qualify).
 */
export function cardsFor(stats: Stats): CardDef[] {
  const n = stats.volume.games;
  const allow = n === 0 ? VARIANTS_ONLY : n < 10 ? SHORT : null;
  return ALL_CARDS.filter((c) => (!allow || allow.includes(c.id)) && c.qualifies(stats));
}
