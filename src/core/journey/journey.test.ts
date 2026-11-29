import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en, lt } from "../languages/languages";
import { ltNumeric, usQwerty } from "../layouts/layouts";
import { targetMsPerChar } from "../learning/config";
import { emptyKeyStat } from "../learning/keyStats";
import { newLayoutProgress } from "../learning/progress";
import { buildJourney, regionsFor } from "./journey";

const target = targetMsPerChar("calm");

describe("journey map", () => {
  it("a new player stands on the first stop and walks to the second", () => {
    const order = teachingOrder(ltNumeric, lt);
    const j = buildJourney(ltNumeric, order, newLayoutProgress("lt-numeric", order), target);
    expect(j.stops).toHaveLength(order.length);
    expect(j.currentIndex).toBe(0);
    expect(j.nextIndex).toBe(1);
    expect(j.stops[0]!.state).toBe("current");
    expect(j.stops[1]!.state).toBe("next");
    expect(j.stops.slice(2).every((s) => s.state === "locked")).toBe(true);
    expect(j.readiness).toBe(0);
  });

  it("unlocked stops are done, the last one is current", () => {
    const order = teachingOrder(usQwerty, en);
    const p = newLayoutProgress("us-qwerty", order);
    const unlocked = order.slice(0, 4).flat();
    const j = buildJourney(usQwerty, order, { ...p, unlocked }, target);
    expect(j.stops.slice(0, 3).map((s) => s.state)).toEqual(["done", "done", "done"]);
    expect(j.stops[3]!.state).toBe("current");
    expect(j.stops[4]!.state).toBe("next");
  });

  it("the finished road has no next stop", () => {
    const order = teachingOrder(usQwerty, en);
    const p = { ...newLayoutProgress("us-qwerty", order), unlocked: order.flat() };
    const j = buildJourney(usQwerty, order, p, target);
    expect(j.nextIndex).toBeNull();
    expect(j.currentIndex).toBe(order.length - 1);
    expect(j.readiness).toBe(1);
  });

  it("a stop gets a star only when every key is mastered", () => {
    const order = teachingOrder(usQwerty, en);
    const good = { ...emptyKeyStat(0), attempts: 40, firstTryCorrect: 40, recent: Array(20).fill(1), smoothedMs: 300, timedSamples: 30, stableSegments: 3 };
    const p = newLayoutProgress("us-qwerty", order);
    const keys = Object.fromEntries(order[0]!.map((c) => [c, good]));
    expect(buildJourney(usQwerty, order, { ...p, keys }, target).stops[0]!.mastered).toBe(true);
    const partly = { ...keys, f: emptyKeyStat(0) };
    expect(buildJourney(usQwerty, order, { ...p, keys: partly }, target).stops[0]!.mastered).toBe(false);
  });

  it("regions come in chapters: home row, reaches, Lithuanian letters, capitals, numbers", () => {
    const r = regionsFor(ltNumeric, teachingOrder(ltNumeric, lt));
    expect(r[0]).toBe("home");
    expect(r.slice(0, 5).every((x) => x === "home")).toBe(true);
    expect(r[5]).toBe("reach");
    expect(r).toContain("local");
    expect(r).toContain("capitals");
    expect(r[r.length - 1]).toBe("numbers");
    expect(r.filter((x) => x === "numbers")).toHaveLength(5);
    // Chapters never come back once left (except the tail after capitals stays "capitals").
    const firstSeen = [...new Set(r)];
    const compact = r.filter((x, i) => i === 0 || x !== r[i - 1]);
    expect(compact).toEqual(firstSeen);
    expect(regionsFor(usQwerty, teachingOrder(usQwerty, en))).not.toContain("local");
  });
});
