import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en } from "../languages/languages";
import { ltNumeric, usQwerty } from "../layouts/layouts";
import { newLayoutProgress } from "../learning/progress";
import { emptyRewards } from "../rewards/rewards";
import { defaultSettings, emptySave, type Profile, type SaveData } from "./model";
import { exportSave, importSave, loadSave, parseSave, STORAGE_KEY, writeSave, type KeyValueStore } from "./storage";

function memory(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

function profile(id: string): Profile {
  const p = newLayoutProgress("us-qwerty", teachingOrder(usQwerty, en));
  p.keys.f = { ...p.keys.f!, attempts: 30, firstTryCorrect: 29, smoothedMs: 400, timedSamples: 25 };
  return {
    id,
    name: "Ona",
    avatar: "owl",
    createdAt: 1,
    introDone: true,
    placementPending: false,
    settings: defaultSettings("lt"),
    progress: { "us-qwerty": p },
    sessions: [],
    rewards: { ...emptyRewards(), earned: ["firstSegment"], equipped: { hat: "leaf", palette: null, monster: null } },
    speedTests: [{ at: 5, language: "lt", layoutId: "us-qwerty", durationMs: 60000, wpm: 40, cpm: 200, accuracy: 0.97, keysCorrect: 200, keysWrong: 6, wordsCorrect: 38, wordsWrong: 2 }],
  };
}

describe("storage", () => {
  it("restores a saved session exactly", () => {
    const store = memory();
    const data: SaveData = { ...emptySave("lt"), activeProfileId: "a", profiles: [profile("a")] };
    expect(writeSave(store, data)).toBe(true);
    expect(loadSave(store)).toEqual(data);
  });

  it("keeps progress separate per layout", () => {
    const pr = profile("a");
    pr.progress["lt-numeric"] = newLayoutProgress("lt-numeric", ltNumeric.learningOrder);
    const store = memory();
    writeSave(store, { ...emptySave(), activeProfileId: "a", profiles: [pr] });
    const loaded = loadSave(store).profiles[0]!;
    expect(loaded.progress["us-qwerty"]!.keys.f!.attempts).toBe(30);
    expect(loaded.progress["lt-numeric"]!.keys.f!.attempts).toBe(0);
  });

  it("survives corrupted JSON and keeps a backup", () => {
    const store = memory();
    store.setItem(STORAGE_KEY, "{not json");
    const data = loadSave(store, 42);
    expect(data.profiles).toEqual([]);
    expect(store.map.get("keyling:backup:42")).toBe("{not json");
  });

  it("drops broken entries but keeps good ones", () => {
    const good = profile("a");
    const text = JSON.stringify({
      version: 1,
      deviceUiLanguage: "en",
      activeProfileId: "zzz",
      profiles: [good, { nope: true }, { ...profile("b"), progress: { "us-qwerty": { unlocked: "bad" } }, settings: { pace: "warp" } }],
    });
    const { data, repaired } = parseSave(text);
    expect(repaired).toBe(true);
    expect(data.profiles.map((p) => p.id)).toEqual(["a", "b"]);
    expect(data.activeProfileId).toBe("a");
    expect(data.profiles[1]!.progress).toEqual({});
    expect(data.profiles[1]!.settings.pace).toBe("calm");
  });

  it("refuses saves from a newer version without crashing", () => {
    expect(parseSave(JSON.stringify({ version: 99, profiles: [profile("a")] })).data.profiles).toEqual([]);
  });

  it("exports and imports JSON", () => {
    const data: SaveData = { ...emptySave("lt"), activeProfileId: "a", profiles: [profile("a")] };
    const back = importSave(exportSave(data));
    expect(back).toEqual(data);
    expect(importSave("[]")).toBeNull();
    expect(importSave(JSON.stringify({ app: "other" }))).toBeNull();
  });

  it("still works when storage throws", () => {
    const broken: KeyValueStore = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("full"); },
    };
    expect(loadSave(broken).profiles).toEqual([]);
    expect(writeSave(broken, emptySave())).toBe(false);
  });
});
