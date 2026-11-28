import { describe, expect, it } from "vitest";
import { MistakeMeter } from "./mistakeMeter";

describe("mistake meter", () => {
  it("fills with mistakes and reports when full, then empties", () => {
    const m = new MistakeMeter(3, 4);
    expect(m.onWrong()).toBe(false);
    expect(m.onWrong()).toBe(false);
    expect(m.fraction).toBeCloseTo(2 / 3);
    expect(m.onWrong()).toBe(true);
    expect(m.level).toBe(0);
  });

  it("drains one step per run of correct keys, never below zero", () => {
    const m = new MistakeMeter(10, 3);
    m.onWrong();
    m.onWrong();
    for (let i = 0; i < 3; i++) m.onCorrect();
    expect(m.level).toBe(1);
    m.onCorrect();
    m.onWrong(); // breaks the run
    expect(m.level).toBe(2);
    for (let i = 0; i < 30; i++) m.onCorrect();
    expect(m.level).toBe(0);
  });
});
