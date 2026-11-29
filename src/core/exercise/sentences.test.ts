import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en, lt, LANGUAGES } from "../languages/languages";
import { layoutChars, ltNumeric, usQwerty } from "../layouts/layouts";
import { newLayoutProgress } from "../learning/progress";
import { targetMsPerChar } from "../learning/config";
import { completePracticeSegment, planSentenceSegment } from "../game/session";
import { TypingRun } from "../game/typingRun";
import { SHIFT_TOKEN } from "./generator";
import { createRng } from "./rng";
import { adaptSentence, fittingSentences, MIN_SENTENCES, planSentences, sentencesAvailable } from "./sentences";

const all = (layout: typeof usQwerty, lang: typeof en) => new Set(teachingOrder(layout, lang).flat());

describe("sentence mode", () => {
  it("every sentence is typable once all keys are unlocked, on its layouts", () => {
    for (const [layout, lang] of [[usQwerty, en], [ltNumeric, lt], [ltNumeric, en]] as const) {
      const have = all(layout, lang);
      const chars = layoutChars(layout);
      for (const s of lang.sentences) {
        const a = adaptSentence(s, have);
        expect(a, s).toBe(s);
        for (const c of s) expect(chars.has(c), `${layout.id}: "${c}" in "${s}"`).toBe(true);
      }
    }
  });

  it("sentences are short, start with a capital and end with a mark", () => {
    for (const lang of LANGUAGES) {
      expect(lang.sentences.length).toBeGreaterThanOrEqual(40);
      expect(new Set(lang.sentences).size).toBe(lang.sentences.length);
      for (const s of lang.sentences) {
        expect(s.length, s).toBeGreaterThanOrEqual(15);
        expect(s.length, s).toBeLessThanOrEqual(60);
        expect(s[0], s).toBe(s[0]!.toUpperCase());
        expect(/[.?]$/.test(s), s).toBe(true);
        expect(/^[\p{L}\d ,.?]+$/u.test(s), s).toBe(true);
      }
    }
  });

  it("adapts to locked keys: lower case without Shift, locked marks dropped", () => {
    const have = new Set([..."thedorisa", " "]);
    expect(adaptSentence("The door is red.", have)).toBe("the door is red");
    expect(adaptSentence("The door is red.", new Set([...have, "."]))).toBe("the door is red.");
    expect(adaptSentence("The door is red.", new Set([...have, ".", SHIFT_TOKEN]))).toBe("The door is red.");
    // A locked letter makes the sentence unavailable.
    expect(adaptSentence("The dog digs a hole.", have)).toBeNull();
    // "?" needs Shift and "/"; otherwise a full stop, or nothing.
    const q = new Set([..."canyoufidtheke", " ", "."]);
    expect(adaptSentence("Can you find the hidden key?", q)).toBe("can you find the hidden key.");
    expect(adaptSentence("Can you find the hidden key?", new Set([...q, SHIFT_TOKEN, "/"]))).toBe("Can you find the hidden key?");
  });

  it("is closed for a beginner and opens along the journey", () => {
    expect(sentencesAvailable(en.sentences, new Set(["f", "j", " "]))).toBe(false);
    const order = teachingOrder(usQwerty, en);
    const firstOpen = order.findIndex((_, i) => sentencesAvailable(en.sentences, new Set(order.slice(0, i + 1).flat())));
    expect(firstOpen).toBeGreaterThan(3);
    expect(firstOpen).toBeLessThanOrEqual(8);
    const ltOrder = teachingOrder(ltNumeric, lt);
    const ltOpen = ltOrder.findIndex((_, i) => sentencesAvailable(lt.sentences, new Set(ltOrder.slice(0, i + 1).flat())));
    expect(ltOpen).toBeGreaterThan(3);
    expect(ltOpen).toBeLessThanOrEqual(12);
  });

  it("plans whole sentences with spaces between them, only from unlocked keys", () => {
    const have = all(usQwerty, en);
    const weights = { chars: [...have], weights: [...have].map(() => 1 / have.size), focus: null };
    const plan = planSentences({ sentences: en.sentences, have, weights, length: 80, rng: createRng(3) });
    expect(plan.sentences.length).toBeGreaterThanOrEqual(2);
    expect(plan.blocks.map((b) => b.char).join("")).toBe(plan.sentences.join(" "));
    expect(new Set(plan.sentences).size).toBe(plan.sentences.length);
    const small = new Set([..."asdfghjkleirutonvmc", " "]);
    const fit = fittingSentences(en.sentences, small);
    expect(fit.length).toBeGreaterThanOrEqual(MIN_SENTENCES);
    const p2 = planSentences({ sentences: en.sentences, have: small, weights: { chars: [...small], weights: [...small].map(() => 0.05), focus: null }, length: 60, rng: createRng(9) });
    for (const b of p2.blocks) expect(small.has(b.char), b.char).toBe(true);
  });

  it("prefers sentences with the weak key and avoids recent ones", () => {
    const have = all(usQwerty, en);
    const chars = [...have];
    const weights = { chars, weights: chars.map((c) => (c === "z" ? 0.4 : 0.6 / (chars.length - 1))), focus: "z" };
    let withZ = 0;
    for (let seed = 0; seed < 200; seed++) {
      const s = planSentences({ sentences: en.sentences, have, weights, length: 20, rng: createRng(seed) }).sentences[0]!;
      if (s.toLowerCase().includes("z")) withZ++;
    }
    const share = en.sentences.filter((s) => s.toLowerCase().includes("z")).length / en.sentences.length;
    expect(withZ / 200).toBeGreaterThan(share * 2);
    const avoid = new Set(en.sentences.slice(1));
    expect(planSentences({ sentences: en.sentences, have, weights, length: 10, rng: createRng(1), avoid }).sentences).toEqual([en.sentences[0]]);
  });

  it("a sentence segment records statistics but never unlocks keys", () => {
    const order = teachingOrder(usQwerty, en);
    const p = { ...newLayoutProgress("us-qwerty", order), unlocked: order.slice(0, 10).flat() };
    const plan = planSentenceSegment(p, order, en.sentences, targetMsPerChar("calm"), 5);
    expect(plan.blocks.length).toBeGreaterThan(30);
    const run = new TypingRun(plan.blocks, 0);
    plan.blocks.forEach((b, i) => run.press(b.char, (i + 1) * 200));
    const out = completePracticeSegment(p, run, 1);
    expect(out.unlockedNow).toEqual([]);
    expect(out.progress.unlocked).toEqual(p.unlocked);
    expect(out.progress.recentCpm).toHaveLength(1);
    expect(Object.values(out.progress.keys).reduce((a, k) => a + k.attempts, 0)).toBe(plan.blocks.length);
  });
});
