import { describe, expect, it } from "vitest";
import { applyRewardEvent, emptyRewards, equip, ownedItems, readRewards, type SegmentEvent } from "./rewards";

const seg = (o: Partial<SegmentEvent> = {}): SegmentEvent => ({
  kind: "segment", correct: 40, wrong: 3, accuracy: 0.93, unlockedNow: [], unlocked: ["f", "j", " "], mode: "learning", caught: false, ...o,
});

describe("rewards", () => {
  it("earns the first-segment achievement once, and its item", () => {
    let r = applyRewardEvent(emptyRewards(), seg());
    expect(r.earned).toEqual(["firstSegment"]);
    expect(ownedItems(r.state).has("leaf")).toBe(true);
    r = applyRewardEvent(r.state, seg());
    expect(r.earned).toEqual([]);
  });

  it("counts correct keys across segments", () => {
    let s = emptyRewards();
    let all: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = applyRewardEvent(s, seg({ correct: 40 }));
      s = r.state;
      all = [...all, ...r.earned];
    }
    expect(s.stats.correct).toBe(120);
    expect(all).toContain("keys100");
  });

  it("needs enough typing for accuracy achievements", () => {
    expect(applyRewardEvent(emptyRewards(), seg({ correct: 10, wrong: 0, accuracy: 1 })).earned).not.toContain("flawless");
    const r = applyRewardEvent(emptyRewards(), seg({ correct: 35, wrong: 0, accuracy: 1 }));
    expect(r.earned).toEqual(expect.arrayContaining(["flawless", "accurate"]));
  });

  it("rewards a challenge segment survived, not a caught one", () => {
    expect(applyRewardEvent(emptyRewards(), seg({ mode: "challenge", caught: true })).earned).not.toContain("brave");
    expect(applyRewardEvent(emptyRewards(), seg({ mode: "challenge" })).earned).toContain("brave");
  });

  it("counts sessions", () => {
    let s = emptyRewards();
    const got: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = applyRewardEvent(s, { kind: "session" });
      s = r.state;
      got.push(...r.earned);
    }
    expect(got).toEqual(["threeSessions"]);
  });

  it("equips only owned items of the right kind", () => {
    const s = applyRewardEvent(emptyRewards(), seg()).state;
    expect(equip(s, "hat", "leaf").equipped.hat).toBe("leaf");
    expect(equip(s, "hat", "crown").equipped.hat).toBeNull();
    expect(equip(s, "palette", "leaf").equipped.palette).toBeNull();
    expect(equip(equip(s, "hat", "leaf"), "hat", null).equipped.hat).toBeNull();
  });

  it("repairs stored data", () => {
    const r = readRewards({ earned: ["firstSegment", "bogus", "firstSegment"], equipped: { hat: "crown", palette: 3 }, stats: { correct: -5, segments: 2.7 } });
    expect(r.earned).toEqual(["firstSegment"]);
    expect(r.equipped).toEqual({ hat: null, palette: null, monster: null });
    expect(r.stats).toEqual({ correct: 0, segments: 2, sessions: 0 });
    expect(readRewards(null)).toEqual(emptyRewards());
  });
});
