import { assessKey, type KeyStat } from "./keyStats";

/**
 * How much guidance to show for the current key. Help fades as the key is
 * learned and comes back immediately after mistakes:
 *
 *   3 = full: keyboard highlight + hand guide
 *   2 = key and finger highlighted on the keyboard
 *   1 = highlight only after a short hesitation
 *   0 = no highlight unless the player is clearly stuck
 */
export type AssistLevel = 0 | 1 | 2 | 3;

export interface Assist {
  level: AssistLevel;
  /** Show the key highlight after this many ms on the same block (0 = at once). */
  delayMs: number;
  showHands: boolean;
}

export const ASSIST_DELAYS: Record<AssistLevel, number> = { 3: 0, 2: 0, 1: 1200, 0: 3000 };

/** Segments a mastered key must stay stable before help disappears entirely. */
export const NO_HELP_AFTER_STABLE = 6;

export function assistFor(stat: KeyStat | undefined, targetMs: number, wrongStreak: number): Assist {
  let level: AssistLevel = 3;
  if (stat) {
    const a = assessKey(stat, targetMs);
    if (a.level === "learning") level = 2;
    if (a.level === "mastered") level = stat.stableSegments >= NO_HELP_AFTER_STABLE ? 0 : 1;
  }
  if (wrongStreak >= 3) level = 3;
  else if (wrongStreak >= 1) level = Math.max(level, 2) as AssistLevel;
  return { level, delayMs: ASSIST_DELAYS[level], showHands: level === 3 };
}
