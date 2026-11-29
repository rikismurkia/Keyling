/**
 * All learning thresholds in one place.
 *
 * These are Keyling's starting product hypotheses, NOT keybr's exact values.
 * From keybr we borrow the ideas (per-key smoothed speed, confidence =
 * target time / smoothed time, adding keys only when current ones are good,
 * focusing practice on weak keys). The numbers below are ours to tune.
 */
export const LEARNING_CONFIG = {
  /** Smoothing factor for the per-key time estimate (exponential moving average). */
  smoothingAlpha: 0.15,
  /** How many recent first attempts make up "recent accuracy". */
  recentWindow: 20,
  /** Below this many attempts we say "not enough data", not "weak". */
  minAttemptsForJudgement: 8,

  unlock: {
    /** Attempts each active key needs before a new key may be added. */
    minAttempts: 20,
    /** Recent first-attempt accuracy required on every active key. */
    minRecentAccuracy: 0.95,
    /** Smoothed speed must reach the target pace (confidence ≥ this). */
    minConfidence: 1,
    /** Consecutive segments in which the above held. */
    stableSegments: 2,
  },

  timing: {
    /** Intervals longer than this are treated as a break, not slow typing. */
    maxIntervalMs: 3000,
    /** Intervals shorter than this are physically implausible (chords, glitches). */
    minIntervalMs: 30,
  },

  /** Share of practice for each group; renormalised when groups are empty or overlap. */
  mix: { weak: 0.5, recent: 0.3, mastered: 0.2 },
  /** Every active key keeps at least this share so none is forgotten. */
  minShare: 0.04,
  /** No single key may take more than this share of a segment. */
  maxShare: 0.4,
  /** A key counts as "recent" for this many segments after it was introduced. */
  recentSegments: 4,

  /** Target paces players can choose, in correct characters per minute. */
  paces: { gentle: 50, calm: 80, steady: 120, swift: 175 },
} as const;

export type Pace = keyof typeof LEARNING_CONFIG.paces;
export type LearningConfig = typeof LEARNING_CONFIG;

export function targetMsPerChar(pace: Pace): number {
  return 60000 / LEARNING_CONFIG.paces[pace];
}
