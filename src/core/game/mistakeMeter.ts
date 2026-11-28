/**
 * Mistake bar. Every wrong key fills it a step; a run of correct keys drains
 * it a little, so a steady, careful player keeps it low. When it is full the
 * monster catches up (a playful bump, not a game over) and the bar empties.
 */
export const MISTAKE_METER = {
  /** Mistakes that fill the bar. */
  capacity: 10,
  /** Correct keys in a row that take one mistake back. */
  drainEvery: 6,
} as const;

export class MistakeMeter {
  level = 0;
  private streak = 0;
  constructor(readonly capacity: number = MISTAKE_METER.capacity, readonly drainEvery: number = MISTAKE_METER.drainEvery) {}

  get fraction(): number {
    return this.level / this.capacity;
  }

  onCorrect(): void {
    this.streak++;
    if (this.streak >= this.drainEvery) {
      this.streak = 0;
      this.level = Math.max(0, this.level - 1);
    }
  }

  /** Returns true when this mistake filled the bar (the bar then resets). */
  onWrong(): boolean {
    this.streak = 0;
    this.level++;
    if (this.level >= this.capacity) {
      this.level = 0;
      return true;
    }
    return false;
  }

  reset(): void {
    this.level = 0;
    this.streak = 0;
  }
}
