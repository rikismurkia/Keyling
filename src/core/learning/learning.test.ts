import { describe, expect, it } from "vitest";
import type { Block } from "../exercise/generator";
import { completeSegment } from "../game/session";
import { TypingRun } from "../game/typingRun";
import { teachingOrder } from "../languages/compat";
import { en } from "../languages/languages";
import { usQwerty } from "../layouts/layouts";
import { targetMsPerChar } from "./config";
import { assessKey, emptyKeyStat, recordResolution, totalAccuracy } from "./keyStats";
import { newLayoutProgress, type LayoutProgress } from "./progress";

const order = teachingOrder(usQwerty, en);
const target = targetMsPerChar("steady"); // 500 ms

/** Type a segment cycling through the unlocked keys (f, j, space…) at a given speed with optional mistakes. */
function playSegment(p: LayoutProgress, n: number, ms: number, mistakeEvery = 0): ReturnType<typeof completeSegment> {
  const chars = p.unlocked;
  const blocks: Block[] = Array.from({ length: n }, (_, i) => ({ char: chars[i % chars.length]!, gapBefore: false }));
  const run = new TypingRun(blocks, 0);
  let t = 0;
  blocks.forEach((b, i) => {
    t += ms;
    if (mistakeEvery && i % mistakeEvery === mistakeEvery - 1) run.press("x", t - ms / 2);
    run.press(b.char, t);
  });
  return completeSegment(p, run, order, target, 1);
}

describe("key statistics", () => {
  it("separates 'no data yet' from 'weak'", () => {
    expect(assessKey(emptyKeyStat(), target).level).toBe("unknown");
    let s = emptyKeyStat();
    for (let i = 0; i < 12; i++) s = recordResolution(s, { firstTry: i % 2 === 0, misses: i % 2, intervalMs: 900, now: 0 });
    expect(assessKey(s, target).level).toBe("weak");
  });

  it("counts mistakes in accuracy", () => {
    let s = emptyKeyStat();
    s = recordResolution(s, { firstTry: false, misses: 3, intervalMs: null, now: 0 });
    s = recordResolution(s, { firstTry: true, misses: 0, intervalMs: 400, now: 0 });
    expect(s.misses).toBe(3);
    expect(totalAccuracy(s)).toBeCloseTo(2 / 5);
    expect(s.recent).toEqual([0, 1]);
  });

  it("ignores invalid intervals for speed", () => {
    let s = emptyKeyStat();
    s = recordResolution(s, { firstTry: true, misses: 0, intervalMs: 10000, now: 0 });
    s = recordResolution(s, { firstTry: true, misses: 0, intervalMs: 5, now: 0 });
    expect(s.smoothedMs).toBeNull();
    expect(s.timedSamples).toBe(0);
  });
});

describe("unlocking new keys", () => {
  it("needs enough attempts: one fast, perfect short segment is not enough", () => {
    const p = newLayoutProgress("us-qwerty", order);
    const r = playSegment(p, 16, 250);
    expect(r.unlockedNow).toEqual([]);
  });

  it("needs a stable result over more than one segment", () => {
    let p = newLayoutProgress("us-qwerty", order);
    const r1 = playSegment(p, 66, 250);
    expect(r1.unlockedNow).toEqual([]);
    p = r1.progress;
    const r2 = playSegment(p, 66, 250);
    expect(r2.unlockedNow).toEqual(["d", "k"]);
    expect(r2.progress.unlocked).toEqual(["f", "j", " ", "d", "k"]);
  });

  it("does not unlock while accuracy is below the threshold", () => {
    let p = newLayoutProgress("us-qwerty", order);
    for (let i = 0; i < 5; i++) {
      const r = playSegment(p, 50, 250, 8); // ~88 % first-try accuracy
      expect(r.unlockedNow).toEqual([]);
      p = r.progress;
    }
    expect(p.unlocked).toEqual(["f", "j", " "]);
  });

  it("does not unlock while speed is below the target pace", () => {
    let p = newLayoutProgress("us-qwerty", order);
    for (let i = 0; i < 4; i++) p = playSegment(p, 50, 900).progress;
    expect(p.unlocked).toEqual(["f", "j", " "]);
  });

  it("never re-locks a learned key after a bad segment", () => {
    let p = newLayoutProgress("us-qwerty", order);
    p = playSegment(p, 66, 250).progress;
    p = playSegment(p, 66, 250).progress;
    expect(p.unlocked).toContain("d");
    p = playSegment(p, 40, 1500, 2).progress;
    expect(p.unlocked).toEqual(["f", "j", " ", "d", "k"]);
  });

  it("short abandoned segments do not count towards stability", () => {
    const p = newLayoutProgress("us-qwerty", order);
    const r = playSegment(p, 5, 250);
    expect(r.progress.segmentCount).toBe(0);
    expect(r.progress.keys.f!.attempts).toBe(2); // f j ␣ f j
  });
});
