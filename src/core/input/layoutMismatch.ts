import { expectedChar } from "../layouts/layouts";
import type { Layout } from "../layouts/types";

/**
 * Spots when the operating system layout differs from the one chosen in the
 * game, by comparing what a physical key typed with what the chosen layout says
 * it should type. Browsers cannot reliably report the active OS layout, so this
 * is a heuristic: it only fires after repeated, consistent evidence, and at most
 * once per detector lifetime.
 */
export class LayoutMismatchDetector {
  private window: boolean[] = [];
  private fired = false;

  constructor(
    private layout: Layout,
    private readonly size = 8,
    private readonly threshold = 5,
  ) {}

  /** Returns true when a suggestion should be shown now. */
  observe(code: string, typed: string, shift: boolean, altgr: boolean, capsLock = false): boolean {
    if (this.fired || !code) return false;
    let expected = expectedChar(this.layout, code, shift, altgr);
    if (expected === undefined || expected === " ") return false;
    if (capsLock && expected.length === 1) {
      // Caps Lock flips letters only.
      const flipped = expected === expected.toLowerCase() ? expected.toUpperCase() : expected.toLowerCase();
      if (flipped !== expected) expected = flipped;
    }
    this.window.push(typed !== expected);
    if (this.window.length > this.size) this.window.shift();
    const mismatches = this.window.filter(Boolean).length;
    if (mismatches >= this.threshold) {
      this.fired = true;
      return true;
    }
    return false;
  }
}
