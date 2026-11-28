import { LEARNING_CONFIG as C } from "./config";
import { assessKey, emptyKeyStat, type KeyAssessment, type KeyStat } from "./keyStats";

/** Learning progress of one profile on one keyboard layout. */
export interface LayoutProgress {
  layoutId: string;
  /** Characters unlocked so far, in unlock order. Never shrinks. */
  unlocked: string[];
  keys: Record<string, KeyStat>;
  /** Total finished segments, used as a clock for "recently introduced". */
  segmentCount: number;
  /** Correct chars per minute of recent segments, newest last. */
  recentCpm: number[];
}

export function newLayoutProgress(layoutId: string, order: readonly (readonly string[])[]): LayoutProgress {
  const first = order[0] ?? [];
  return {
    layoutId,
    unlocked: [...first],
    keys: Object.fromEntries(first.map((c) => [c, emptyKeyStat(0)])),
    segmentCount: 0,
    recentCpm: [],
  };
}

export function statOf(p: LayoutProgress, char: string): KeyStat {
  return p.keys[char] ?? emptyKeyStat(p.segmentCount);
}

/** Unlocked keys that the current teaching order (layout × language) uses. */
export function activeKeys(p: LayoutProgress, order: readonly (readonly string[])[]): string[] {
  const wanted = new Set(order.flat());
  const active = p.unlocked.filter((c) => wanted.has(c));
  if (active.length > 0) return active;
  return [...(order[0] ?? [])];
}

/** The next group in the teaching order that is not fully unlocked. */
export function nextGroup(p: LayoutProgress, order: readonly (readonly string[])[]): string[] | null {
  const have = new Set(p.unlocked);
  for (const g of order) {
    const missing = g.filter((c) => !have.has(c));
    if (missing.length) return missing;
  }
  return null;
}

export interface SegmentOutcome {
  progress: LayoutProgress;
  /** Keys added at the end of this segment, if any. */
  unlockedNow: string[];
  /** Why no key was unlocked: the active key that most needs work. */
  blockingKey: string | null;
}

/**
 * Called after each segment. Updates per-key stability and unlocks the next
 * group only when every active key has enough attempts, accuracy and speed,
 * held for several segments. A bad segment never re-locks a key.
 */
export function finishSegment(
  p: LayoutProgress,
  order: readonly (readonly string[])[],
  targetMs: number,
  practiced: ReadonlySet<string>,
  segmentCpm: number | null,
): SegmentOutcome {
  const keys: Record<string, KeyStat> = { ...p.keys };
  const active = activeKeys(p, order);
  for (const c of active) {
    const stat = keys[c] ?? emptyKeyStat(p.segmentCount);
    if (!practiced.has(c)) continue;
    const a = assessKey(stat, targetMs);
    keys[c] = { ...stat, stableSegments: a.meetsUnlock ? stat.stableSegments + 1 : 0 };
  }
  const segmentCount = p.segmentCount + 1;
  const recentCpm = segmentCpm !== null ? [...p.recentCpm, Math.round(segmentCpm)].slice(-10) : p.recentCpm;
  let progress: LayoutProgress = { ...p, keys, segmentCount, recentCpm };

  const ready = active.every((c) => {
    const s = keys[c];
    return s !== undefined && assessKey(s, targetMs).meetsUnlock && s.stableSegments >= C.unlock.stableSegments;
  });
  let unlockedNow: string[] = [];
  if (ready) {
    const next = nextGroup(progress, order);
    if (next) {
      unlockedNow = next;
      progress = {
        ...progress,
        unlocked: [...progress.unlocked, ...next],
        keys: { ...progress.keys, ...Object.fromEntries(next.map((c) => [c, keys[c] ?? emptyKeyStat(segmentCount)])) },
      };
      // Introduced keys count as "recent" from now.
      for (const c of next) progress.keys[c] = { ...progress.keys[c]!, introducedAt: segmentCount };
    }
  }
  return { progress, unlockedNow, blockingKey: ready ? null : weakestKey(progress, order, targetMs) };
}

/** The active key that most needs attention (lowest score; unknown keys first). */
export function weakestKey(p: LayoutProgress, order: readonly (readonly string[])[], targetMs: number): string | null {
  const ranked = rankKeys(p, order, targetMs).filter((r) => r.assessment.level !== "mastered");
  return ranked[0]?.char ?? null;
}

export interface RankedKey {
  char: string;
  assessment: KeyAssessment;
}

/** Active keys from weakest to strongest. Keys without data sort as "needs practice". */
export function rankKeys(p: LayoutProgress, order: readonly (readonly string[])[], targetMs: number): RankedKey[] {
  return activeKeys(p, order)
    .map((char) => ({ char, assessment: assessKey(statOf(p, char), targetMs) }))
    .sort((a, b) => (a.assessment.score ?? 0.3) - (b.assessment.score ?? 0.3));
}

/** Median of the recent segment speeds, or null for a new player. */
export function typicalCpm(p: LayoutProgress): number | null {
  if (p.recentCpm.length === 0) return null;
  const s = [...p.recentCpm].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}
