import { describe, expect, it } from "vitest";
import { applyRun } from "../game/session";
import { TypingRun } from "../game/typingRun";
import { teachingOrder } from "../languages/compat";
import { en, lt } from "../languages/languages";
import { findStroke, ltNumeric, usQwerty } from "../layouts/layouts";
import { handOf } from "../layouts/types";
import { targetMsPerChar } from "../learning/config";
import type { LayoutProgress } from "../learning/progress";
import { generateBlocks, PUNCTUATION, SHIFT_TOKEN, statKey } from "./generator";
import { createRng } from "./rng";
import { computeWeights } from "./weights";

const target = targetMsPerChar("steady");
const hand = (layout = usQwerty) => (c: string) => {
  const s = findStroke(layout, c.toLowerCase());
  return s ? handOf(s.key.finger) : null;
};
const progress = (unlocked: string[]): LayoutProgress => ({ layoutId: "x", unlocked, keys: {}, segmentCount: 20, recentCpm: [] });
const text = (unlocked: string[], seed: number, words: readonly string[] = en.words, layout = usQwerty) => {
  const order = teachingOrder(layout, words === en.words ? en : lt);
  const w = computeWeights(progress(unlocked), order, target);
  return generateBlocks({ weights: w, handOf: hand(layout), length: 300, words, rng: createRng(seed) }).map((b) => b.char).join("");
};

const HOME = ["f", "j", " ", "d", "k", "s", "l", "a", ";", "g", "h"];

describe("word stage", () => {
  it("turns into pseudowords that use only unlocked keys, punctuation at word ends", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = text(HOME, seed);
      expect([...t].every((c) => HOME.includes(c))).toBe(true);
      expect(t).not.toMatch(/  /);
      // ";" is punctuation now: only right before a space or at the very end.
      expect(t).not.toMatch(/;[^ ]/);
      expect(t).not.toMatch(/(.)\1\1/);
      const chunks = t.split(" ");
      expect(Math.max(...chunks.map((c) => c.length))).toBeLessThanOrEqual(8);
    }
  });

  it("mixes in real words once enough letters are unlocked", () => {
    const keys = [...HOME, "e", "i", "r", "u", "t", "o"];
    const t = text(keys, 4);
    const real = new Set(en.words);
    expect(t.split(" ").filter((w) => real.has(w.replace(/[;,.]$/, ""))).length).toBeGreaterThan(5);
  });

  it("starts some words with a capital only after Shift is unlocked", () => {
    const keys = [...HOME, "e", "i", "r", "u", "t", "o", "n", "v", "m", "c", "w", "y", "b", "p"];
    expect(text(keys, 9)).not.toMatch(/[A-Z]/);
    const withShift = text([...keys, SHIFT_TOKEN], 9);
    expect(withShift).toMatch(/(^| )[A-Z]/);
    expect(withShift).not.toMatch(/[a-z][A-Z]/); // capitals only start a word
    expect(withShift).not.toContain(SHIFT_TOKEN);
  });

  it("places commas and full stops after words, never inside them", () => {
    const keys = [...HOME, "e", "i", "r", "u", "t", "o", ",", "."];
    for (let seed = 1; seed <= 10; seed++) {
      const t = text(keys, seed);
      for (let i = 0; i < t.length; i++) {
        if (PUNCTUATION.has(t[i]!)) expect(t[i + 1] === " " || i === t.length - 1).toBe(true);
      }
    }
  });

  it("builds Lithuanian pseudowords from Lithuanian letter pairs", () => {
    const keys = [...HOME, "e", "i", "r", "u", "t", "o", "ė", "š"];
    const t = text(keys, 2, lt.words, ltNumeric);
    expect([...t].every((c) => keys.includes(c))).toBe(true);
  });
});

describe("capital letters", () => {
  it("count towards Shift, not towards the letter", () => {
    expect(statKey("F")).toBe(SHIFT_TOKEN);
    expect(statKey("Ž")).toBe(SHIFT_TOKEN);
    expect(statKey("f")).toBe("f");
    expect(statKey(";")).toBe(";");
    const run = new TypingRun([{ char: "F", gapBefore: false }, { char: "j", gapBefore: false }], 0);
    run.press("F", 300);
    run.press("j", 600);
    const p = applyRun(progress(["f", "j", SHIFT_TOKEN]), run, 1);
    expect(p.keys[SHIFT_TOKEN]!.attempts).toBe(1);
    expect(p.keys.F).toBeUndefined();
  });

  it("are taught after the letters, before punctuation, on both layouts", () => {
    for (const [layout, lang] of [[usQwerty, en], [ltNumeric, lt]] as const) {
      const order = teachingOrder(layout, lang);
      const iShift = order.findIndex((g) => g.includes(SHIFT_TOKEN));
      const iComma = order.findIndex((g) => g.includes(","));
      expect(iShift).toBeGreaterThan(5);
      expect(iShift).toBeLessThan(iComma);
    }
  });
});
