import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en, lt } from "../languages/languages";
import { findStroke, ltNumeric, modifierCodes, usQwerty } from "../layouts/layouts";
import { handOf } from "../layouts/types";
import { generateBlocks, isDigit } from "./generator";
import { createRng } from "./rng";
import { adaptSentence } from "./sentences";

const DIGITS = [..."0123456789"];

function blocksFor(chars: string[], weightOf: (c: string) => number, seed: number) {
  const total = chars.reduce((a, c) => a + weightOf(c), 0);
  return generateBlocks({
    weights: { chars, weights: chars.map((c) => weightOf(c) / total), focus: null },
    handOf: (c) => {
      const s = findStroke(usQwerty, c);
      return s ? handOf(s.key.finger) : null;
    },
    length: 400,
    words: en.words,
    rng: createRng(seed),
  });
}

describe("numbers", () => {
  it("every layout teaches all ten digits last, index fingers first", () => {
    for (const [layout, lang] of [[usQwerty, en], [ltNumeric, lt]] as const) {
      const order = teachingOrder(layout, lang);
      const tail = order.slice(-5);
      expect(tail).toEqual([["4", "7"], ["5", "6"], ["3", "8"], ["2", "9"], ["1", "0"]]);
      expect(order.flat().filter(isDigit).sort()).toEqual(DIGITS);
      expect(order.slice(0, -5).flat().some(isDigit)).toBe(false);
    }
  });

  it("US digits are plain keys; Lithuanian numeric digits need AltGr with the right thumb key", () => {
    for (const d of DIGITS) {
      const us = findStroke(usQwerty, d)!;
      expect(us.level).toBe("base");
      expect(us.key.code).toBe(`Digit${d}`);
      const l = findStroke(ltNumeric, d)!;
      expect(l.level).toBe("altgr");
      expect(l.key.code).toBe(`Digit${d}`);
      expect(modifierCodes(l)).toEqual(["AltRight"]);
    }
  });

  it("digits appear as separate numbers, never inside words", () => {
    const chars = [..."abcdefghijklmnopqrstuvwxyz", " ", ...DIGITS];
    const text = blocksFor(chars, () => 1, 11).map((b) => b.char).join("");
    const chunks = text.split(" ");
    const numbers = chunks.filter((c) => /\d/.test(c));
    expect(numbers.length).toBeGreaterThan(5);
    for (const n of numbers) expect(/^\d{1,4}$/.test(n), n).toBe(true);
    for (const n of numbers) expect(/(\d)\1\1/.test(n), n).toBe(false);
    // Still mostly words.
    expect(numbers.length / chunks.length).toBeLessThan(0.5);
  });

  it("every segment with digits unlocked shows a number among the first two chunks", () => {
    const chars = [..."abcdefghijklmnopqrstuvwxyz", " ", "4", "7"];
    for (let seed = 1; seed <= 300; seed++) {
      const text = blocksFor(chars, () => 1, seed).map((b) => b.char).join("");
      expect(text.split(" ").slice(0, 2).some((c) => /^\d+$/.test(c)), `seed ${seed}: ${text.slice(0, 30)}`).toBe(true);
    }
  });

  it("weak digits get more practice and locked digits never appear", () => {
    const chars = [..."abcdefghijklmnopqrstuvwxyz", " ", "4", "7", "5", "6"];
    const text = blocksFor(chars, (c) => (c === "7" ? 12 : 1), 4).map((b) => b.char).join("");
    const count = (c: string) => [...text].filter((x) => x === c).length;
    expect(count("7")).toBeGreaterThan(count("4") * 2);
    for (const d of ["0", "1", "2", "3", "8", "9"]) expect(text.includes(d)).toBe(false);
  });

  it("without digits unlocked the exercise is unchanged (no numbers)", () => {
    const chars = [..."abcdefghijklmnopqrstuvwxyz", " "];
    expect(/\d/.test(blocksFor(chars, () => 1, 2).map((b) => b.char).join(""))).toBe(false);
  });

  it("number sentences wait for their digits", () => {
    const letters = new Set([..."aweekhsdy", " "]);
    expect(adaptSentence("A week has 7 days.", letters)).toBeNull();
    expect(adaptSentence("A week has 7 days.", new Set([...letters, "7"]))).toBe("a week has 7 days");
  });
});
