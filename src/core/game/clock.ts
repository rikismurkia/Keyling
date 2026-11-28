/**
 * Active-time clock. Time only advances while running, so pauses, hidden tabs
 * and lost focus never count towards speed statistics or monster movement.
 */
export class ActiveClock {
  private accumulated = 0;
  private startedAt: number | null = null;

  constructor(private readonly source: () => number = () => performance.now()) {}

  get running(): boolean {
    return this.startedAt !== null;
  }

  start(): void {
    if (this.startedAt === null) this.startedAt = this.source();
  }

  stop(): void {
    if (this.startedAt !== null) {
      this.accumulated += this.source() - this.startedAt;
      this.startedAt = null;
    }
  }

  /** Active milliseconds so far. */
  now(): number {
    return this.accumulated + (this.startedAt === null ? 0 : this.source() - this.startedAt);
  }
}
