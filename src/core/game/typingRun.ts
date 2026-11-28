import type { Block } from "../exercise/generator";
import { validInterval } from "../learning/keyStats";

export interface CharResolution {
  char: string;
  firstTry: boolean;
  misses: number;
  /** Active ms since the previous correct press; null for the first char of a run or after a break. */
  intervalMs: number | null;
  /** For the first char of a run: active ms since the run (re)started. */
  reactionMs: number | null;
}

export type PressResult =
  | { kind: "correct"; index: number; char: string; done: boolean }
  | { kind: "wrong"; index: number; expected: string; got: string; streak: number; capsLockHint: boolean }
  | { kind: "done" };

/**
 * The typing state machine for one segment. Independent from rendering: each
 * call to `press` resolves immediately, so fast typing never loses input while
 * animations are still running. Only the current block can be destroyed.
 */
export class TypingRun {
  index = 0;
  correct = 0;
  wrong = 0;
  /** Consecutive wrong presses. */
  wrongStreak = 0;
  readonly resolutions: CharResolution[] = [];
  /** Valid intervals between correct presses, for speed and rhythm. */
  readonly intervals: number[] = [];

  private missesOnCurrent = 0;
  private lastCorrectAt: number | null = null;
  private runStartedAt: number;

  constructor(
    readonly blocks: readonly Block[],
    startAt = 0,
  ) {
    this.runStartedAt = startAt;
  }

  get done(): boolean {
    return this.index >= this.blocks.length;
  }

  get current(): Block | undefined {
    return this.blocks[this.index];
  }

  /**
   * A break (pause, hidden tab, long idle) happened: the next correct press
   * starts a new run and is not timed as an interval.
   */
  markBreak(resumeAt: number): void {
    this.lastCorrectAt = null;
    this.runStartedAt = resumeAt;
  }

  press(char: string, at: number, capsLock = false): PressResult {
    const block = this.current;
    if (!block) return { kind: "done" };

    if (char !== block.char) {
      this.wrong++;
      this.wrongStreak++;
      this.missesOnCurrent++;
      const capsLockHint = capsLock && char.toLowerCase() === block.char && char !== block.char;
      return { kind: "wrong", index: this.index, expected: block.char, got: char, streak: this.wrongStreak, capsLockHint };
    }

    let intervalMs: number | null = null;
    let reactionMs: number | null = null;
    if (this.lastCorrectAt === null) {
      reactionMs = at - this.runStartedAt;
    } else {
      const dt = at - this.lastCorrectAt;
      if (validInterval(dt)) {
        intervalMs = dt;
        this.intervals.push(dt);
      }
    }
    this.resolutions.push({ char, firstTry: this.missesOnCurrent === 0, misses: this.missesOnCurrent, intervalMs, reactionMs });
    this.lastCorrectAt = at;
    this.missesOnCurrent = 0;
    this.wrongStreak = 0;
    this.correct++;
    const index = this.index++;
    return { kind: "correct", index, char, done: this.done };
  }

  /** Correct presses / all presses. null before any press. */
  accuracy(): number | null {
    const total = this.correct + this.wrong;
    return total === 0 ? null : this.correct / total;
  }

  /** Correct characters per minute over valid typing intervals only. */
  cpm(): number | null {
    if (this.intervals.length < 3) return null;
    const ms = this.intervals.reduce((a, b) => a + b, 0);
    return (this.intervals.length / ms) * 60000;
  }

  /** Recent rate (chars/s) over the last few intervals, for monster pacing. */
  recentRate(n = 8): number | null {
    const last = this.intervals.slice(-n);
    if (last.length < 3) return null;
    return last.length / (last.reduce((a, b) => a + b, 0) / 1000);
  }

  /** Rhythm evenness 0..1 (1 = perfectly even), from the coefficient of variation. */
  rhythm(): number | null {
    if (this.intervals.length < 8) return null;
    const mean = this.intervals.reduce((a, b) => a + b, 0) / this.intervals.length;
    const variance = this.intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / this.intervals.length;
    const cv = Math.sqrt(variance) / mean;
    return Math.max(0, Math.min(1, 1 - cv));
  }
}
