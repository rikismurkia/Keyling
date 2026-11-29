/**
 * Monster pacing. Positions are in blocks: the player stands at `player`
 * (number of blocks destroyed), the monster at `position` behind it.
 *
 * Design rules:
 * - Base speed is set once per segment from the player's typical pace. In
 *   learning mode it drifts slowly inside a segment, within ±15 %, so a faster
 *   typist truly pulls ahead (no constant rubber banding).
 * - Learning mode: mistakes and introducing new keys slow the monster; when it
 *   gets close it brakes softly; a catch is a playful bump plus a short breather,
 *   never lost progress.
 * - Challenge mode: the speed never changes inside a segment; a catch ends the attempt.
 * - Calm mode: the monster strolls along at a fixed distance and never chases.
 */
export type GameMode = "learning" | "calm" | "challenge";

export interface MonsterOptions {
  mode: GameMode;
  /** Base speed in blocks per second for this segment. */
  baseRate: number;
  startGap?: number;
  /** First segment with a freshly introduced key: extra time. */
  newKeys?: boolean;
}

export type MonsterEvent = "catch" | null;

export class MonsterPacer {
  position: number;
  player = 0;
  speed: number;
  /** 0..0.5, extra slowdown after mistakes. */
  assist = 0;
  /** Remaining breather after a catch, ms. */
  breather = 0;
  catches = 0;
  readonly baseRate: number;

  constructor(readonly opts: MonsterOptions) {
    this.baseRate = opts.baseRate * (opts.newKeys ? 0.75 : 1);
    this.speed = this.baseRate;
    this.position = -(opts.startGap ?? 6);
  }

  get gap(): number {
    return this.player - this.position;
  }

  onCorrect(playerRecentRate: number | null): void {
    this.player += 1;
    this.assist *= 0.85;
    // Only learning mode follows the player. In challenge the pace is fixed for the whole segment.
    if (playerRecentRate !== null && this.opts.mode === "learning") {
      const want = playerRecentRate * 0.8;
      const lo = this.baseRate * 0.85;
      const hi = this.baseRate * 1.15;
      const target = Math.min(hi, Math.max(lo, want));
      this.speed += (target - this.speed) * 0.1; // glide, never jump
    }
  }

  onWrong(streak: number): void {
    if (this.opts.mode === "learning") this.assist = Math.min(0.5, this.assist + (streak >= 3 ? 0.15 : 0.08));
  }

  /** The mistake bar filled up: the monster jumps right behind the player. */
  forceCatch(): void {
    this.catches++;
    this.position = this.player - 0.3;
    if (this.opts.mode !== "challenge") {
      this.breather = 1500;
      if (this.opts.mode === "learning") this.assist = Math.min(0.5, this.assist + 0.1);
    }
  }

  /** Advance by dt of ACTIVE time. Returns "catch" when the monster reaches the player. */
  update(dtMs: number): MonsterEvent {
    const dt = Math.min(dtMs, 100) / 1000; // clamp big frame gaps
    if (this.opts.mode === "calm") {
      // Stroll behind at a comfortable distance.
      const want = this.player - 4;
      this.position += (want - this.position) * Math.min(1, dt * 2);
      return null;
    }
    if (this.breather > 0) {
      this.breather = Math.max(0, this.breather - dtMs);
      const want = this.player - 4;
      this.position += (want - this.position) * Math.min(1, dt * 3);
      return null;
    }
    let v = this.speed * (1 - this.assist);
    if (this.opts.mode === "learning" && this.gap < 2) {
      v *= Math.max(0.35, this.gap / 2); // soft brake when close
    }
    this.position += v * dt;
    if (this.gap <= 0.25) {
      this.catches++;
      if (this.opts.mode === "learning") {
        this.breather = 1500;
        this.assist = Math.min(0.5, this.assist + 0.1);
      }
      return "catch";
    }
    return null;
  }
}

/** Base speed for a segment from the player's typical pace (chars per minute). */
export function baseRateFor(mode: GameMode, typicalCpm: number | null): number {
  const cpm = typicalCpm ?? 40;
  const factor = mode === "challenge" ? 0.95 : 0.75;
  return Math.max(0.35, Math.min(6, (cpm / 60) * factor));
}
