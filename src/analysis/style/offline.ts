/**
 * Entry point for the offline build scripts (scripts/build-*.mjs). They bundle this file with
 * rolldown so the norms, the champion profiles and the app all use the same feature code.
 * Not imported by the app.
 */
export { buildProfile, featureNorms, FEATURES, FEATURE_COUNT, clockUsedByMove20 } from './features';
export { replayGame } from '../replay';
export { parsePgn, pgnUtcToMs } from '../../data/pgn';
export { detectSystem } from './systems';
