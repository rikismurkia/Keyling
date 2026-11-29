import { SHIFT_TOKEN, type Block } from "../exercise/generator";
import type { Rng } from "../exercise/rng";
import type { CharResolution } from "../game/typingRun";
import { emptyKeyStat, recordResolution, type KeyStat } from "./keyStats";
import type { LayoutProgress } from "./progress";

/**
 * Short skill check for players who can already type a bit. It walks the
 * teaching order group by group; each step mixes the new group's keys with
 * keys already passed. The check stops at the first group the player does not
 * handle comfortably, and everything before it is unlocked.
 *
 * This is our own design (keybr has no placement test).
 */
export const PLACEMENT = {
  /** Characters per step. */
  perStep: 12,
  /** Share of a step taken by the new group. */
  newShare: 0.65,
  /** First-try accuracy needed on the new group's keys. */
  minAccuracy: 0.9,
  /** Median interval may be this much slower than the target pace. */
  speedSlack: 1.35,
  /** Never test more than this many steps (keeps the check under ~2 minutes). */
  maxSteps: 12,
} as const;

export interface PlacementStep {
  group: string[];
  blocks: Block[];
}

export function buildPlacementSteps(order: readonly (readonly string[])[], rng: Rng): PlacementStep[] {
  const steps: PlacementStep[] = [];
  const passed: string[] = [];
  for (const group of order.filter((g) => !g.includes(SHIFT_TOKEN)).slice(0, PLACEMENT.maxSteps)) {
    const blocks: Block[] = [];
    const nNew = Math.round(PLACEMENT.perStep * (passed.length ? PLACEMENT.newShare : 1));
    const pool: string[] = [];
    for (let i = 0; i < nNew; i++) pool.push(group[i % group.length]!);
    for (let i = nNew; i < PLACEMENT.perStep; i++) pool.push(passed[Math.floor(rng() * passed.length)]!);
    // Shuffle, avoiding three identical in a row where possible.
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    pool.forEach((char, i) => blocks.push({ char, gapBefore: i > 0 && i % 4 === 0 }));
    steps.push({ group: [...group], blocks });
    passed.push(...group);
  }
  return steps;
}

export interface StepVerdict {
  passed: boolean;
  accuracy: number | null;
  medianMs: number | null;
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function judgeStep(group: readonly string[], resolutions: readonly CharResolution[], targetMs: number): StepVerdict {
  const own = resolutions.filter((r) => group.includes(r.char));
  if (own.length === 0) return { passed: false, accuracy: null, medianMs: null };
  const accuracy = own.filter((r) => r.firstTry).length / own.length;
  const medianMs = median(own.map((r) => r.intervalMs).filter((x): x is number => x !== null));
  const fastEnough = medianMs !== null && medianMs <= targetMs * PLACEMENT.speedSlack;
  return { passed: accuracy >= PLACEMENT.minAccuracy && fastEnough, accuracy, medianMs };
}

/**
 * Progress after the check: groups passed are unlocked (at least the first),
 * and every typed character is kept as real statistics. Stability is NOT
 * granted: further keys still need ordinary practice.
 */
export function applyPlacement(
  base: LayoutProgress,
  order: readonly (readonly string[])[],
  passedSteps: number,
  resolutions: readonly CharResolution[],
  now: number,
): LayoutProgress {
  const unlockedGroups = order.slice(0, Math.max(1, passedSteps));
  const unlocked = [...new Set([...base.unlocked, ...unlockedGroups.flat()])];
  const keys: Record<string, KeyStat> = { ...base.keys };
  for (const c of unlocked) keys[c] ??= emptyKeyStat(base.segmentCount);
  for (const r of resolutions) {
    keys[r.char] = recordResolution(keys[r.char] ?? emptyKeyStat(base.segmentCount), { ...r, now });
  }
  // Treat everything unlocked by the check as introduced long ago, not "recent".
  for (const c of unlocked) keys[c] = { ...keys[c]!, introducedAt: -100 };
  return { ...base, unlocked, keys };
}
