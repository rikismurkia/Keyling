import { LEARNING_CONFIG as C } from "./config";
import { confidence, recentAccuracy } from "./keyStats";
import { activeKeys, nextGroup, statOf, type LayoutProgress } from "./progress";

export type MissingCriterion = "attempts" | "accuracy" | "speed" | "stability";

export interface KeyUnlockStatus {
  char: string;
  attempts: number;
  /** Recent first-try accuracy, null without data. */
  accuracy: number | null;
  /** Speed as a share of the target pace (1 = at target), null without data. */
  speed: number | null;
  stableSegments: number;
  ready: boolean;
  /** The first criterion that is not met yet, in the order a player can fix them. */
  missing: MissingCriterion | null;
}

export interface UnlockProgress {
  next: string[] | null;
  keys: KeyUnlockStatus[];
  /** Keys still holding back the next unlock, most urgent first. */
  blocking: KeyUnlockStatus[];
}

export function keyUnlockStatus(p: LayoutProgress, char: string, targetMs: number): KeyUnlockStatus {
  const s = statOf(p, char);
  const accuracy = recentAccuracy(s);
  const speed = confidence(s, targetMs);
  let missing: MissingCriterion | null = null;
  if (s.attempts < C.unlock.minAttempts) missing = "attempts";
  else if (accuracy === null || accuracy < C.unlock.minRecentAccuracy) missing = "accuracy";
  else if (speed === null || speed < C.unlock.minConfidence) missing = "speed";
  else if (s.stableSegments < C.unlock.stableSegments) missing = "stability";
  return { char, attempts: s.attempts, accuracy, speed, stableSegments: s.stableSegments, ready: missing === null, missing };
}

const URGENCY: Record<MissingCriterion, number> = { accuracy: 0, speed: 1, attempts: 2, stability: 3 };

/** What stands between the player and the next key, per active key. */
export function unlockProgress(p: LayoutProgress, order: readonly (readonly string[])[], targetMs: number): UnlockProgress {
  const keys = activeKeys(p, order).map((c) => keyUnlockStatus(p, c, targetMs));
  const blocking = keys
    .filter((k) => !k.ready)
    .sort((a, b) => URGENCY[a.missing!] - URGENCY[b.missing!] || (a.accuracy ?? 0) - (b.accuracy ?? 0));
  return { next: nextGroup(p, order), keys, blocking };
}
