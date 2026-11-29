import { describe, expect, it } from "vitest";
import { createRng } from "../exercise/rng";
import { makeTestWords, readTests, scoreTest, SpeedTest } from "./speedTest";

const type = (t: SpeedTest, s: string, at: number) => { for (const c of s) t.input(c, at); };

describe("speed test", () => {
  it("draws from the most frequent words without immediate repeats", () => {
    const words = makeTestWords(["a", "b", "c", "rare"], createRng(1), 50, 3);
    expect(words).toHaveLength(50);
    expect(words).not.toContain("rare");
    for (let i = 1; i < words.length; i++) expect(words[i]).not.toBe(words[i - 1]);
  });

  it("starts on the first letter and scores correct words as five-keystroke words", () => {
    const t = new SpeedTest(["labas", "rytas", "namas"]);
    t.input(" ", 0);
    expect(t.startedAt).toBeNull();
    type(t, "labas ", 1000);
    type(t, "rytaz ", 2000);
    expect(t.results.map((r) => r.correct)).toEqual([true, false]);
    t.tick(61_000);
    expect(t.done).toBe(true);
    const r = t.record({ language: "lt", layoutId: "lt-numeric" });
    expect(r.wordsCorrect).toBe(1);
    expect(r.wordsWrong).toBe(1);
    expect(r.wpm).toBe(Math.round(6 / 5)); // "labas" + space in one minute
    expect(r.keysCorrect).toBe(6 + 4);
    expect(r.keysWrong).toBe(2);
  });

  it("backspace fixes the current word before it is submitted", () => {
    const t = new SpeedTest(["kai"]);
    type(t, "kao", 0);
    expect(t.onTrack).toBe(false);
    t.backspace();
    type(t, "i ", 10);
    expect(t.results[0]).toMatchObject({ correct: true });
    expect(t.done).toBe(true); // ran out of words
    expect(t.liveAccuracy()).toBeCloseTo(3 / 4);
  });

  it("ignores input after the time is up", () => {
    const t = new SpeedTest(["a", "b"], 1000);
    t.input("a", 0);
    t.input(" ", 2000);
    expect(t.done).toBe(true);
    expect(t.results).toHaveLength(0);
  });

  it("scores zero WPM with no correct words", () => {
    const r = scoreTest([{ word: "ab", typed: "x", correct: false }], 60000, { language: "en", layoutId: "us", at: 1 });
    expect(r.wpm).toBe(0);
    expect(r.accuracy).toBe(0);
  });

  it("repairs stored records", () => {
    expect(readTests("x")).toEqual([]);
    expect(readTests([{ at: 1, wpm: "fast", accuracy: 3 }, { nope: 1 }])).toEqual([
      expect.objectContaining({ at: 1, wpm: 0, accuracy: 1, durationMs: 60000 }),
    ]);
  });
});

describe("record time", () => {
  it("uses the wall clock, not the test's own clock", () => {
    const t = new SpeedTest(["ab"]);
    t.input("a", 100);
    t.input("b", 200);
    t.input(" ", 300);
    const before = Date.now();
    expect(t.record({ language: "lt", layoutId: "lt-numeric" }).at).toBeGreaterThanOrEqual(before);
  });
});
