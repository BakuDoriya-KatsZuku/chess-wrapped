import type { CardDef } from '../story/types';
import type { Stats } from '../stats/types';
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
import RivalsCard from './Rivals';
import SummaryCard from './Summary';

const always = () => true;
const games = (s: Stats) => s.volume.games;

/**
 * Milestone 1 cards in story order. Gradients follow the approved v2 mockups.
 * Cards 10-14, C2, 16-19 and C3 arrive in milestone 2.
 */
export const ALL_CARDS: CardDef[] = [
  { id: 'intro', label: 'Intro', gradient: 'sunset', frameTone: 'light', qualifies: always, Component: IntroCard },
  { id: 'volume', label: 'Volume', gradient: 'lime', frameTone: 'light', qualifies: always, Component: VolumeCard },
  { id: 'versus', label: 'Versus', gradient: 'night', frameTone: 'dark', bonus: true, qualifies: (s) => s.versus != null && games(s) >= 10, Component: VersusCard },
  { id: 'speeds', label: 'Speeds', gradient: 'sun', frameTone: 'light', qualifies: (s) => games(s) >= 10, Component: SpeedsCard },
  { id: 'clock', label: 'Clock habits', gradient: 'night', frameTone: 'dark', qualifies: (s) => games(s) >= 20, Component: ClockCard },
  { id: 'results', label: 'Results', gradient: 'ocean', frameTone: 'light', qualifies: always, Component: ResultsCard },
  { id: 'streaks', label: 'Streaks', gradient: 'sunset', frameTone: 'light', qualifies: (s) => games(s) >= 20 && ((s.streaks.longestWin?.length ?? 0) >= 3 || (s.streaks.longestLoss?.length ?? 0) >= 3), Component: StreaksCard },
  { id: 'rating', label: 'Rating journey', gradient: 'violet', frameTone: 'light', qualifies: (s) => s.rating.lines.length > 0, Component: RatingCard },
  { id: 'giant', label: 'Giant-slayer', gradient: 'lime', frameTone: 'light', qualifies: (s) => s.giant.biggestUpset != null || s.giant.clutchWins > 0, Component: GiantCard },
  { id: 'openings', label: 'Openings', gradient: 'ocean', frameTone: 'light', qualifies: (s) => s.openings.topWhite != null || s.openings.topBlack != null, Component: OpeningsCard },
  { id: 'rivals', label: 'Rivals', gradient: 'ember', frameTone: 'dark', qualifies: (s) => s.rivals.nemesis != null || s.rivals.victim != null, Component: RivalsCard },
  { id: 'summary', label: 'Summary', gradient: 'violet', frameTone: 'light', qualifies: always, Component: SummaryCard },
];

/** Cards that play for these stats. Fewer than 10 games gives the short story (intro, volume, results, summary). */
export function cardsFor(stats: Stats): CardDef[] {
  if (stats.volume.games < 10) {
    return ALL_CARDS.filter((c) => ['intro', 'volume', 'results', 'summary'].includes(c.id));
  }
  return ALL_CARDS.filter((c) => c.qualifies(stats));
}
