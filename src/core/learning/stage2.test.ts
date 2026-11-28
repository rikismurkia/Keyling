import { describe, expect, it } from "vitest";
import { createRng } from "../exercise/rng";
import { TypingRun } from "../game/typingRun";
import { teachingOrder } from "../languages/compat";
import { en } from "../languages/languages";
import { usQwerty } from "../layouts/layouts";
import { assistFor } from "./assist";
import { targetMsPerChar } from "./config";
import { emptyKeyStat, type KeyStat } from "./keyStats";
import { applyPlacement, buildPlacementSteps, judgeStep, PLACEMENT } from "./placement";
import { newLayoutProgress } from "./progress";
import { unlockProgress } from "./unlockProgress";

const order = teachingOrder(usQwerty, en);
const target = targetMsPerChar("steady"); // 500 ms

const mastered = (stable: number): KeyStat => ({
  ...emptyKeyStat(), attempts: 60, firstTryCorrect: 60, recent: Array(20).fill(1), smoothedMs: 300, timedSamples: 40, stableSegments: stable,
});
const learning = (): KeyStat => ({
  ...emptyKeyStat(), attempts: 25, firstTryCorrect: 23, recent: [...Array(18).fill(1), 0, 1], smoothedMs: 480, timedSamples: 20,
});

describe("assist fading", () => {
  it("goes from full help to none as a key is mastered", () => {
    expect(assistFor(undefined, target, 0).level).toBe(3);
    expect(assistFor(emptyKeyStat(), target, 0)).toMatchObject({ level: 3, showHands: true, delayMs: 0 });
    expect(assistFor(learning(), target, 0)).toMatchObject({ level: 2, showHands: false, delayMs: 0 });
    expect(assistFor(mastered(2), target, 0)).toMatchObject({ level: 1, delayMs: 1200 });
    expect(assistFor(mastered(8), target, 0)).toMatchObject({ level: 0, delayMs: 3000 });
  });

  it("comes back after mistakes", () => {
    expect(assistFor(mastered(8), target, 1).level).toBe(2);
    expect(assistFor(mastered(8), target, 3)).toMatchObject({ level: 3, showHands: true });
  });
});

describe("unlock progress", () => {
  it("names what is missing for each key", () => {
    const p = newLayoutProgress("us-qwerty", order);
    p.keys.f = { ...learning(), attempts: 12 };
    p.keys.j = { ...learning(), recent: [...Array(15).fill(1), 0, 0, 1, 0, 1] };
    const u = unlockProgress(p, order, target);
    expect(u.next).toEqual(["d", "k"]);
    const f = u.keys.find((k) => k.char === "f")!;
    const j = u.keys.find((k) => k.char === "j")!;
    expect(f.missing).toBe("attempts");
    expect(j.missing).toBe("accuracy");
    // Accuracy problems are shown first.
    expect(u.blocking[0]!.char).toBe("j");
  });

  it("asks for stability once numbers are good, then is ready", () => {
    const p = newLayoutProgress("us-qwerty", order);
    p.keys.f = mastered(1);
    p.keys.j = mastered(2);
    const u = unlockProgress(p, order, target);
    expect(u.keys.find((k) => k.char === "f")!.missing).toBe("stability");
    expect(u.keys.find((k) => k.char === "j")!.ready).toBe(true);
  });
});

describe("placement check", () => {
  it("only uses keys of the current and earlier groups", () => {
    const steps = buildPlacementSteps(order, createRng(1));
    expect(steps.length).toBe(Math.min(order.length, PLACEMENT.maxSteps));
    const seen = new Set<string>();
    steps.forEach((s, i) => {
      for (const c of s.group) seen.add(c);
      expect(s.group).toEqual(order[i]);
      expect(s.blocks).toHaveLength(PLACEMENT.perStep);
      for (const b of s.blocks) expect(seen.has(b.char)).toBe(true);
      expect(s.blocks.filter((b) => s.group.includes(b.char)).length).toBeGreaterThanOrEqual(7);
    });
  });

  function play(blocks: { char: string }[], ms: number, mistakes = 0) {
    const run = new TypingRun(blocks.map((b) => ({ char: b.char, gapBefore: false })));
    let t = 0;
    blocks.forEach((b, i) => {
      t += ms;
      if (i < mistakes) run.press("§", t - 1);
      run.press(b.char, t);
    });
    return run.resolutions;
  }

  it("passes accurate, fluent typing and fails slow or sloppy typing", () => {
    const [step] = buildPlacementSteps(order, createRng(2));
    expect(judgeStep(step!.group, play(step!.blocks, 300), target).passed).toBe(true);
    expect(judgeStep(step!.group, play(step!.blocks, 1200), target).passed).toBe(false);
    expect(judgeStep(step!.group, play(step!.blocks, 300, 4), target).passed).toBe(false);
  });

  it("unlocks passed groups, keeps the stats, grants no stability", () => {
    const steps = buildPlacementSteps(order, createRng(3));
    const res = [...play(steps[0]!.blocks, 300), ...play(steps[1]!.blocks, 300), ...play(steps[2]!.blocks, 300)];
    const p = applyPlacement(newLayoutProgress("us-qwerty", order), order, 3, res, 1);
    expect(p.unlocked).toEqual(["f", "j", " ", "d", "k", "s", "l"]);
    expect(p.keys.d!.attempts).toBeGreaterThan(0);
    expect(Object.values(p.keys).every((k) => k.stableSegments === 0)).toBe(true);
    // Zero passed still leaves the first group.
    expect(applyPlacement(newLayoutProgress("us-qwerty", order), order, 0, [], 1).unlocked).toEqual(["f", "j", " "]);
  });
});
