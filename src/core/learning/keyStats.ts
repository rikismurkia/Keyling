import { LEARNING_CONFIG as C } from "./config";

/** Per-character learning statistics. Plain JSON so it can be stored as-is. */
export interface KeyStat {
  /** Number of times the key was the target and got resolved. */
  attempts: number;
  /** Targets typed correctly on the first press. */
  firstTryCorrect: number;
  /** Wrong presses while this key was the target. */
  misses: number;
  /** Last N first-attempt outcomes, 1 = correct, oldest first. */
  recent: number[];
  /** Smoothed time from the previous correct press, ms. null = no timing yet. */
  smoothedMs: number | null;
  /** Number of timing samples that went into smoothedMs. */
  timedSamples: number;
  /** Smoothed reaction time for the first char of a run, ms (kept separate). */
  reactionMs: number | null;
  /** Epoch ms of last practice. */
  lastPracticed: number;
  /** Consecutive segments in which this key met the unlock criteria. */
  stableSegments: number;
  /** Segment index (per profile × layout) when introduced, for the "recent" group. */
  introducedAt: number;
}

export function emptyKeyStat(introducedAt = 0): KeyStat {
  return {
    attempts: 0,
    firstTryCorrect: 0,
    misses: 0,
    recent: [],
    smoothedMs: null,
    timedSamples: 0,
    reactionMs: null,
    lastPracticed: 0,
    stableSegments: 0,
    introducedAt,
  };
}

function smooth(prev: number | null, sample: number, n: number): number {
  if (prev === null) return sample;
  // Behave like a running mean for the first samples, then like an EMA.
  const alpha = Math.max(C.smoothingAlpha, 1 / n);
  return prev + alpha * (sample - prev);
}

export interface Resolution {
  /** Was the target typed correctly on the first press? */
  firstTry: boolean;
  /** Wrong presses before the correct one. */
  misses: number;
  /**
   * Active time (pauses excluded) since the previous correct press, ms, or
   * null if this was the first char of a run or timing is invalid.
   */
  intervalMs: number | null;
  /** Reaction time for the first char of a run, if measured. */
  reactionMs?: number | null;
  now: number;
}

/** Fold one resolved target into the stat. Pure: returns a new object. */
export function recordResolution(stat: KeyStat, r: Resolution): KeyStat {
  const recent = [...stat.recent, r.firstTry ? 1 : 0].slice(-C.recentWindow);
  let { smoothedMs, timedSamples, reactionMs } = stat;
  if (r.intervalMs !== null && validInterval(r.intervalMs)) {
    timedSamples += 1;
    smoothedMs = smooth(smoothedMs, r.intervalMs, timedSamples);
  }
  if (r.reactionMs != null && r.reactionMs <= C.timing.maxIntervalMs) {
    reactionMs = smooth(reactionMs, r.reactionMs, 2);
  }
  return {
    ...stat,
    attempts: stat.attempts + 1,
    firstTryCorrect: stat.firstTryCorrect + (r.firstTry ? 1 : 0),
    misses: stat.misses + r.misses,
    recent,
    smoothedMs,
    timedSamples,
    reactionMs,
    lastPracticed: r.now,
  };
}

export function validInterval(ms: number): boolean {
  return ms >= C.timing.minIntervalMs && ms <= C.timing.maxIntervalMs;
}

/** Accuracy of recent first attempts, or null when there is no data. */
export function recentAccuracy(stat: KeyStat): number | null {
  if (stat.recent.length === 0) return null;
  return stat.recent.reduce((a, b) => a + b, 0) / stat.recent.length;
}

/** Accuracy over every press: correct presses / all presses. */
export function totalAccuracy(stat: KeyStat): number | null {
  const presses = stat.attempts + stat.misses;
  return presses === 0 ? null : stat.attempts / presses;
}

/** keybr idea: target time / actual smoothed time. ≥ 1 means at target pace. */
export function confidence(stat: KeyStat, targetMs: number): number | null {
  if (stat.smoothedMs === null || stat.timedSamples < 3) return null;
  return targetMs / stat.smoothedMs;
}

export type KeyLevelName = "unknown" | "weak" | "learning" | "mastered";

export interface KeyAssessment {
  level: KeyLevelName;
  /** 0..1, combined speed and accuracy. null = not enough data. */
  score: number | null;
  /** 0..1, how much we trust the score (grows with attempts). */
  reliability: number;
  meetsUnlock: boolean;
}

export function assessKey(stat: KeyStat, targetMs: number): KeyAssessment {
  const reliability = Math.min(1, stat.attempts / C.unlock.minAttempts);
  const acc = recentAccuracy(stat);
  const conf = confidence(stat, targetMs);
  const meetsUnlock =
    stat.attempts >= C.unlock.minAttempts &&
    acc !== null &&
    acc >= C.unlock.minRecentAccuracy &&
    conf !== null &&
    conf >= C.unlock.minConfidence;

  if (stat.attempts < C.minAttemptsForJudgement || acc === null) {
    return { level: "unknown", score: null, reliability, meetsUnlock: false };
  }
  // Accuracy matters more than speed: speed counts only up to the target.
  const speedPart = conf === null ? 0.5 : Math.min(1, conf);
  const accPart = Math.max(0, (acc - 0.7) / 0.3); // 70 % → 0, 100 % → 1
  const score = 0.6 * accPart + 0.4 * speedPart;
  const level: KeyLevelName = meetsUnlock && stat.stableSegments >= C.unlock.stableSegments
    ? "mastered"
    : score < 0.6
      ? "weak"
      : "learning";
  return { level, score, reliability, meetsUnlock };
}
