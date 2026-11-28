import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en, lt } from "../languages/languages";
import { findStroke, ltNumeric, usQwerty } from "../layouts/layouts";
import { handOf } from "../layouts/types";
import { targetMsPerChar } from "../learning/config";
import { emptyKeyStat, type KeyStat } from "../learning/keyStats";
import { newLayoutProgress, type LayoutProgress } from "../learning/progress";
import { generateBlocks } from "./generator";
import { createRng } from "./rng";
import { computeWeights } from "./weights";

const target = targetMsPerChar("steady");

function strong(): KeyStat {
  return { ...emptyKeyStat(0), attempts: 60, firstTryCorrect: 60, recent: Array(20).fill(1), smoothedMs: 250, timedSamples: 50, stableSegments: 3 };
}
function weak(): KeyStat {
  return { ...emptyKeyStat(0), attempts: 40, firstTryCorrect: 28, recent: [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0], smoothedMs: 900, timedSamples: 30 };
}

function progressWith(chars: string[], stats: Record<string, KeyStat>, segmentCount = 20): LayoutProgress {
  return { layoutId: "us-qwerty", unlocked: chars, keys: stats, segmentCount, recentCpm: [] };
}

const hand = (layout = usQwerty) => (c: string) => {
  const s = findStroke(layout, c);
  return s ? handOf(s.key.finger) : null;
};

describe("generateBlocks", () => {
  it("never uses characters that are not unlocked", () => {
    const order = teachingOrder(usQwerty, en);
    for (let seed = 1; seed <= 30; seed++) {
      const p = progressWith(["f", "j", "d", "k"], {});
      const w = computeWeights(p, order, target);
      const blocks = generateBlocks({ weights: w, handOf: hand(), length: 60, words: en.words, rng: createRng(seed) });
      expect(blocks.length).toBeGreaterThanOrEqual(60);
      for (const b of blocks) expect(["f", "j", "d", "k"]).toContain(b.char);
    }
  });

  it("starts a new player on F, J and the space bar, in short groups", () => {
    const order = teachingOrder(usQwerty, en);
    const p = newLayoutProgress("us-qwerty", order);
    const w = computeWeights(p, order, target);
    const blocks = generateBlocks({ weights: w, handOf: hand(), length: 30, rng: createRng(7) });
    expect(new Set(blocks.map((b) => b.char))).toEqual(new Set(["f", "j", " "]));
    // Groups are separated by a typed space, never two spaces in a row.
    const text = blocks.map((b) => b.char).join("");
    expect(text).not.toMatch(/  /);
    expect(text.split(" ").every((g) => g.length >= 1 && g.length <= 2)).toBe(true);
  });

  it("does not repeat one character three times in a row", () => {
    const order = teachingOrder(usQwerty, en);
    const p = progressWith(["f", "j", "d", "k"], { f: weak(), j: strong(), d: strong(), k: strong() });
    const w = computeWeights(p, order, target);
    const chars = generateBlocks({ weights: w, handOf: hand(), length: 400, rng: createRng(3) }).map((b) => b.char).join("");
    expect(chars).not.toMatch(/(.)\1\1/);
  });

  it("only uses real words whose letters are all unlocked", () => {
    const order = teachingOrder(ltNumeric, lt);
    const unlocked = ["f", "j", "d", "k", "s", "l", "a", " ", "g", "h", "e", "i", "r", "u", "t", "o"];
    const stats = Object.fromEntries(unlocked.map((c) => [c, strong()]));
    const p = progressWith(unlocked, stats);
    const w = computeWeights(p, order, target);
    const blocks = generateBlocks({ weights: w, handOf: hand(ltNumeric), length: 300, words: lt.words, rng: createRng(11) });
    expect(blocks.some((b) => b.fromWord)).toBe(true);
    for (const b of blocks) expect(unlocked).toContain(b.char);
  });

  it("types spaces between chunks once space is unlocked", () => {
    const order = teachingOrder(usQwerty, en);
    const unlocked = ["f", "j", "d", "k", "s", "l", "a", ";", " "];
    const p = progressWith(unlocked, {});
    const w = computeWeights(p, order, target);
    const blocks = generateBlocks({ weights: w, handOf: hand(), length: 50, rng: createRng(5) });
    expect(blocks.some((b) => b.char === " ")).toBe(true);
    expect(blocks[0]!.char).not.toBe(" ");
    expect(blocks.map((b) => b.char).join("")).not.toContain("  ");
  });
});

describe("computeWeights", () => {
  it("gives weak keys more practice without crowding out the others", () => {
    const order = teachingOrder(usQwerty, en);
    const chars = ["f", "j", "d", "k", "s", "l", "a", ";"];
    const stats: Record<string, KeyStat> = Object.fromEntries(chars.map((c) => [c, strong()]));
    stats.k = weak();
    const w = computeWeights(progressWith(chars, stats), order, target);
    const share = (c: string) => w.weights[w.chars.indexOf(c)]!;
    expect(w.focus).toBe("k");
    for (const c of chars.filter((c) => c !== "k")) {
      expect(share("k")).toBeGreaterThan(share(c));
      expect(share(c)).toBeGreaterThanOrEqual(0.04 - 1e-9);
    }
    expect(share("k")).toBeLessThanOrEqual(0.4 + 1e-9);
    expect(w.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);

    // And in generated text, k is most frequent but well under half.
    const blocks = generateBlocks({ weights: w, handOf: hand(), length: 2000, rng: createRng(1) });
    const count = (c: string) => blocks.filter((b) => b.char === c).length;
    const kShare = count("k") / blocks.length;
    expect(kShare).toBeGreaterThan(count("f") / blocks.length);
    expect(kShare).toBeLessThan(0.5);
  });

  it("normalises when groups are empty (all keys unknown)", () => {
    const order = teachingOrder(usQwerty, en);
    const w = computeWeights(progressWith(["f", "j"], {}, 0), order, target);
    expect(w.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(w.weights[0]).toBeCloseTo(0.5, 6);
  });

  it("boosts recently introduced keys", () => {
    const order = teachingOrder(usQwerty, en);
    const chars = ["f", "j", "d", "k"];
    const stats: Record<string, KeyStat> = Object.fromEntries(chars.map((c) => [c, strong()]));
    stats.d = { ...emptyKeyStat(19) };
    stats.k = { ...emptyKeyStat(19) };
    const w = computeWeights(progressWith(chars, stats, 20), order, target);
    const share = (c: string) => w.weights[w.chars.indexOf(c)]!;
    expect(share("d")).toBeGreaterThan(share("f"));
    expect(share("k")).toBeGreaterThan(share("j"));
  });
});
