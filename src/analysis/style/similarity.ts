import type { StyleProfile } from '../types';
import { FEATURES, featureWeights } from './features';

/** Feature means and standard deviations of a population (online players, or the champion pool). */
export interface Norms {
  mean: number[];
  sd: number[];
}

const CLIP = 3;
/** A shared trait needs both players clearly away from average. */
const MIN_TRAIT_Z = 0.25;

/** z = (x - mean) / sd, clipped to +/-3. A missing value (NaN) or a flat feature counts as average. */
export function standardize(f: number[], norms: Norms): number[] {
  return f.map((x, i) => {
    const sd = norms.sd[i];
    if (!Number.isFinite(x) || !(sd > 0)) return 0;
    return Math.max(-CLIP, Math.min(CLIP, (x - norms.mean[i]) / sd));
  });
}

/** Weighted cosine of two z vectors. 0 when either vector is flat. */
export function weightedCosine(a: number[], b: number[], w: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += w[i] * a[i] * b[i];
    na += w[i] * a[i] * a[i];
    nb += w[i] * b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

/** Match % = round(50 + 50 x cos), so a profile matches itself at 100. */
export function matchPercent(cos: number): number {
  return Math.max(0, Math.min(100, Math.round(50 + 50 * cos)));
}

/**
 * The features with the largest positive z_a x z_b, as plain labels. Both players must be clearly
 * above (or clearly below) average. Features that share a label (the two hour features) count once.
 */
export function sharedTraits(za: number[], zb: number[], w: number[], count = 3): string[] {
  const best = new Map<string, number>();
  for (let i = 0; i < FEATURES.length; i++) {
    if (!(w[i] > 0)) continue;
    const a = za[i];
    const b = zb[i];
    if (Math.abs(a) < MIN_TRAIT_Z || Math.abs(b) < MIN_TRAIT_Z || a * b <= 0) continue;
    const label = a > 0 ? FEATURES[i].pos : FEATURES[i].neg;
    if (!label) continue;
    const score = a * b;
    if (score > (best.get(label) ?? 0)) best.set(label, score);
  }
  return [...best.entries()].sort((x, y) => y[1] - x[1]).slice(0, count).map(([label]) => label);
}

export interface Comparison {
  /** Match %, 0-100. */
  match: number;
  cos: number;
  traits: string[];
}

/**
 * Compares two profiles. Each side is standardized against its own population (twin: both against
 * the online norms; champion: the user against online norms, the champion against the pool).
 * `tempo` is false for the champion match.
 */
export function compareProfiles(
  a: StyleProfile,
  normsA: Norms,
  b: StyleProfile,
  normsB: Norms,
  tempo: boolean,
): Comparison {
  const w = featureWeights(tempo);
  const za = standardize(a.f, normsA);
  const zb = standardize(b.f, normsB);
  const cos = weightedCosine(za, zb, w);
  return { match: matchPercent(cos), cos, traits: sharedTraits(za, zb, w) };
}
