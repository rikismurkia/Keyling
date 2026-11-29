import { describe, expect, it } from "vitest";
import type { SessionSummary } from "../game/session";
import type { SpeedTestRecord } from "../speedtest/speedTest";
import { dailySeries, dayKey, keyHeat, leaderboard, totals, weakestKeys } from "./stats";

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const session = (at: number, over: Partial<SessionSummary> = {}): SessionSummary => ({
  at, layoutId: "lt-numeric", exerciseLanguage: "lt", mode: "learning", activeMs: 60000, correct: 100, wrong: 5,
  accuracy: 100 / 105, cpm: 100, activeKeyCount: 3, unlocked: [], ...over,
});
const test = (at: number, wpm: number, accuracy = 0.95, language = "lt"): SpeedTestRecord => ({
  at, language, layoutId: "lt-numeric", durationMs: 60000, wpm, cpm: wpm * 5, accuracy, keysCorrect: wpm * 5, keysWrong: 3, wordsCorrect: wpm, wordsWrong: 1,
});

describe("stats", () => {
  it("counts days, the current streak and the best streak", () => {
    const now = day(2026, 11, 29);
    const t = totals([session(day(2026, 11, 20)), session(day(2026, 11, 21)), session(day(2026, 11, 22)), session(day(2026, 11, 28))], [test(day(2026, 11, 29), 30)], now);
    expect(t.daysPracticed).toBe(5);
    expect(t.streak).toBe(2);
    expect(t.bestStreak).toBe(3);
    expect(t.practiceMs).toBe(5 * 60000);
    expect(t.bestWpm?.wpm).toBe(30);
  });

  it("keeps yesterday's streak until today's practice", () => {
    expect(totals([session(day(2026, 11, 28))], [], day(2026, 11, 29)).streak).toBe(1);
    expect(totals([session(day(2026, 11, 27))], [], day(2026, 11, 29)).streak).toBe(0);
  });

  it("groups sessions per day", () => {
    const s = dailySeries([session(day(2026, 11, 28, 9)), session(day(2026, 11, 28, 20), { correct: 300, activeMs: 120000 }), session(day(2026, 11, 29))]);
    expect(s.map((p) => p.day)).toEqual([dayKey(day(2026, 11, 28)), dayKey(day(2026, 11, 29))]);
    expect(s[0]!.cpm).toBe(Math.round(400 / 3));
    expect(s[0]!.minutes).toBe(3);
  });

  it("finds weak keys", () => {
    const k = (attempts: number, firstTryCorrect: number, smoothedMs: number) => ({ attempts, firstTryCorrect, misses: 0, recent: [], smoothedMs, timedSamples: 1, reactionMs: null, lastPracticed: 0, stableSegments: 0, introducedAt: 0 });
    const heat = keyHeat({ f: k(50, 49, 300), j: k(50, 35, 400), d: k(2, 0, 900) });
    expect(heat.map((h) => h.char)).toEqual(["f", "j"]);
    expect(weakestKeys(heat, 1)[0]!.char).toBe("j");
  });

  it("ranks the best test of each profile per language", () => {
    const rows = leaderboard([
      { id: "a", name: "Ona", avatar: "fox", speedTests: [test(1, 30), test(2, 42)] },
      { id: "b", name: "Jonas", avatar: "owl", speedTests: [test(3, 42, 0.99), test(4, 80, 1, "en")] },
      { id: "c", name: "Rūta", avatar: "cat", speedTests: [] },
    ], "lt");
    expect(rows.map((r) => [r.name, r.test.wpm])).toEqual([["Jonas", 42], ["Ona", 42]]);
  });
});
