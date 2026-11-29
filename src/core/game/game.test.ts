import { describe, expect, it } from "vitest";
import type { Block } from "../exercise/generator";
import { ActiveClock } from "./clock";
import { baseRateFor, MonsterPacer } from "./monster";
import { TypingRun } from "./typingRun";

const blocks = (s: string): Block[] => [...s].map((char) => ({ char, gapBefore: false }));

describe("TypingRun", () => {
  it("destroys only the current block and never loses fast input", () => {
    const run = new TypingRun(blocks("fjfj"));
    // Four presses 40 ms apart, faster than any animation.
    const results = ["f", "j", "f", "j"].map((c, i) => run.press(c, 1000 + i * 40));
    expect(results.map((r) => r.kind)).toEqual(["correct", "correct", "correct", "correct"]);
    expect(run.done).toBe(true);
    expect(run.press("f", 2000).kind).toBe("done");
  });

  it("keeps the block on a mistake and counts it in accuracy", () => {
    const run = new TypingRun(blocks("fj"));
    expect(run.press("j", 100)).toMatchObject({ kind: "wrong", expected: "f", streak: 1 });
    expect(run.press("d", 200)).toMatchObject({ kind: "wrong", streak: 2 });
    expect(run.index).toBe(0);
    expect(run.press("f", 300).kind).toBe("correct");
    expect(run.press("j", 600).kind).toBe("correct");
    expect(run.accuracy()).toBeCloseTo(2 / 4);
    expect(run.resolutions[0]).toMatchObject({ char: "f", firstTry: false, misses: 2 });
    expect(run.resolutions[1]).toMatchObject({ char: "j", firstTry: true, misses: 0, intervalMs: 300 });
  });

  it("times the first char of a run separately", () => {
    const run = new TypingRun(blocks("fjf"), 0);
    run.press("f", 800);
    run.press("j", 1100);
    expect(run.resolutions[0]).toMatchObject({ intervalMs: null, reactionMs: 800 });
    expect(run.resolutions[1]).toMatchObject({ intervalMs: 300, reactionMs: null });
  });

  it("does not let a pause spoil speed statistics", () => {
    const clock = { t: 0 };
    const active = new ActiveClock(() => clock.t);
    active.start();
    const run = new TypingRun(blocks("fjfjfj"), active.now());
    clock.t = 300; run.press("f", active.now());
    clock.t = 600; run.press("j", active.now());
    // Pause for a minute.
    active.stop(); clock.t = 60600; active.start();
    run.markBreak(active.now());
    clock.t = 61000; run.press("f", active.now());
    clock.t = 61300; run.press("j", active.now());
    clock.t = 61600; run.press("f", active.now());
    clock.t = 61900; run.press("j", active.now());
    expect(run.intervals.every((ms) => ms === 300)).toBe(true);
    expect(run.resolutions[2]!.intervalMs).toBeNull();
    expect(run.cpm()).toBeCloseTo(200);
  });

  it("ignores long idle gaps even without an explicit pause", () => {
    const run = new TypingRun(blocks("fjf"));
    run.press("f", 0);
    run.press("j", 10000); // went to make tea
    run.press("f", 10300);
    expect(run.intervals).toEqual([300]);
  });

  it("hints at caps lock", () => {
    const run = new TypingRun(blocks("f"));
    expect(run.press("F", 0, true)).toMatchObject({ kind: "wrong", capsLockHint: true });
  });

  it("measures rhythm evenness", () => {
    const even = new TypingRun(blocks("f".repeat(12)));
    for (let i = 0; i < 12; i++) even.press("f", i * 300);
    expect(even.rhythm()).toBeCloseTo(1);
    const uneven = new TypingRun(blocks("f".repeat(12)));
    let t = 0;
    for (let i = 0; i < 12; i++) { t += i % 2 ? 150 : 900; uneven.press("f", t); }
    expect(uneven.rhythm()!).toBeLessThan(0.6);
  });
});

describe("ActiveClock", () => {
  it("does not advance while stopped", () => {
    const src = { t: 0 };
    const c = new ActiveClock(() => src.t);
    c.start(); src.t = 1000; c.stop(); src.t = 5000;
    expect(c.now()).toBe(1000);
    c.start(); src.t = 5500;
    expect(c.now()).toBe(1500);
  });
});

describe("MonsterPacer", () => {
  it("learning mode: a catch is a bump with a breather, not game over", () => {
    const m = new MonsterPacer({ mode: "learning", baseRate: 2, startGap: 1 });
    let caught = false;
    for (let i = 0; i < 200 && !caught; i++) caught = m.update(16) === "catch";
    expect(caught).toBe(true);
    expect(m.breather).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) m.update(16);
    expect(m.gap).toBeGreaterThan(2); // stepped back
  });

  it("slows down after a series of mistakes", () => {
    const a = new MonsterPacer({ mode: "learning", baseRate: 1, startGap: 6 });
    const b = new MonsterPacer({ mode: "learning", baseRate: 1, startGap: 6 });
    b.onWrong(1); b.onWrong(2); b.onWrong(3);
    for (let i = 0; i < 30; i++) { a.update(16); b.update(16); }
    expect(b.gap).toBeGreaterThan(a.gap);
  });

  it("lets a faster typist pull ahead (speed is bounded within a segment)", () => {
    const m = new MonsterPacer({ mode: "learning", baseRate: 1, startGap: 6 });
    // Player types 5 chars/s, five times the base rate.
    for (let i = 0; i < 100; i++) { m.onCorrect(5); m.update(200); }
    expect(m.speed).toBeLessThanOrEqual(1.15 + 1e-9);
    expect(m.gap).toBeGreaterThan(50);
  });

  it("does not move during a pause because it only advances on active time", () => {
    const m = new MonsterPacer({ mode: "learning", baseRate: 1, startGap: 6 });
    const before = m.gap;
    // The game loop does not call update while paused; zero dt changes nothing.
    m.update(0);
    expect(m.gap).toBe(before);
  });

  it("calm mode never catches", () => {
    const m = new MonsterPacer({ mode: "calm", baseRate: 3, startGap: 6 });
    for (let i = 0; i < 1000; i++) expect(m.update(16)).toBeNull();
  });

  it("challenge mode keeps a constant pace however fast or slowly the player types", () => {
    for (const rate of [0.5, 2, 9]) {
      const m = new MonsterPacer({ mode: "challenge", baseRate: 2, startGap: 50 });
      for (let i = 0; i < 40; i++) m.onCorrect(rate);
      expect(m.speed).toBe(2);
      const before = m.position;
      for (let i = 0; i < 10; i++) m.update(100);
      expect(m.position - before).toBeCloseTo(2, 5);
      expect(m.player).toBe(40);
    }
  });

  it("learning mode still drifts towards the player, within 15 %", () => {
    const fast = new MonsterPacer({ mode: "learning", baseRate: 2 });
    const slow = new MonsterPacer({ mode: "learning", baseRate: 2 });
    for (let i = 0; i < 80; i++) { fast.onCorrect(9); slow.onCorrect(0.5); }
    expect(fast.speed).toBeGreaterThan(2.2);
    expect(fast.speed).toBeLessThanOrEqual(2.3);
    expect(slow.speed).toBeLessThan(1.8);
    expect(slow.speed).toBeGreaterThanOrEqual(1.7);
  });

  it("challenge mode ends on catch", () => {
    const m = new MonsterPacer({ mode: "challenge", baseRate: 3, startGap: 1 });
    let ev = null;
    for (let i = 0; i < 200 && !ev; i++) ev = m.update(16);
    expect(ev).toBe("catch");
    expect(m.breather).toBe(0);
  });

  it("starts new players slowly", () => {
    expect(baseRateFor("learning", null)).toBeLessThan(0.6);
  });
});
