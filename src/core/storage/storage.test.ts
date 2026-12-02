import { describe, expect, it } from "vitest";
import { teachingOrder } from "../languages/compat";
import { en } from "../languages/languages";
import { ltNumeric, usQwerty } from "../layouts/layouts";
import { newLayoutProgress } from "../learning/progress";
import { emptyRewards } from "../rewards/rewards";
import { audienceDefaults, defaultSettings, emptySave, type Profile, type SaveData } from "./model";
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
    speedTests: [{ at: 1764000000000, language: "lt", layoutId: "us-qwerty", durationMs: 60000, wpm: 40, cpm: 200, accuracy: 0.97, keysCorrect: 200, keysWrong: 6, wordsCorrect: 38, wordsWrong: 2 }],
  };
}

describe("storage", () => {
  it("repairs a save that paired exercises with the other language's layout", () => {
    const p = profile("a");
    // Older versions allowed Lithuanian exercises on the US layout: the layout (and its progress) wins.
    const bad = { ...p, settings: { ...p.settings, exerciseLanguage: "lt", layoutId: "us-qwerty" } };
    const { data } = parseSave(JSON.stringify({ ...emptySave("lt"), activeProfileId: "a", profiles: [bad] }));
    expect(data.profiles[0]!.settings.layoutId).toBe("us-qwerty");
    expect(data.profiles[0]!.settings.exerciseLanguage).toBe("en");
    expect(data.profiles[0]!.progress["us-qwerty"]).toBeDefined();
  });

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

describe("look", () => {
  it("old saves get the standard look, valid looks are kept, unknown ones fall back", () => {
    const mk = (settings: object) => JSON.stringify({ version: 1, deviceUiLanguage: "lt", activeProfileId: "a", profiles: [{ id: "a", name: "A", settings }] });
    expect(parseSave(mk({})).data.profiles[0]!.settings.look).toBe("bold");
    expect(parseSave(mk({ look: "playful" })).data.profiles[0]!.settings.look).toBe("playful");
    expect(parseSave(mk({ look: "scary" })).data.profiles[0]!.settings.look).toBe("bold");
  });

  it("each audience gets its own look", () => {
    expect(audienceDefaults("child").look).toBe("playful");
    expect(audienceDefaults("teen").look).toBe("bold");
    expect(audienceDefaults("adult").look).toBe("minimal");
  });
});

describe("audit fixes", () => {
  it("fills new settings with defaults and keeps valid ones", () => {
    const old = { version: 1, deviceUiLanguage: "lt", activeProfileId: "a", profiles: [{ id: "a", name: "A", settings: { pace: "gentle", sessionMinutes: 10, largeText: true } }] };
    const p = parseSave(JSON.stringify(old)).data.profiles[0]!;
    expect(p.settings.pace).toBe("gentle");
    expect(p.settings.sessionMinutes).toBe(10);
    expect(p.settings.largeText).toBe(true);
    const bad = { ...old, profiles: [{ id: "a", name: "A", settings: { sessionMinutes: 7, largeText: "yes" } }] };
    const q = parseSave(JSON.stringify(bad)).data.profiles[0]!;
    expect(q.settings.sessionMinutes).toBe(5);
    expect(q.settings.largeText).toBe(false);
  });

  it("repairs speed tests stored with a page-load clock instead of a date", () => {
    const createdAt = Date.UTC(2026, 10, 28);
    const save = { version: 1, deviceUiLanguage: "lt", activeProfileId: "a", profiles: [{ id: "a", name: "A", createdAt, speedTests: [{ at: 61234, wpm: 30 }, { at: createdAt + 5000, wpm: 31 }] }] };
    const tests = parseSave(JSON.stringify(save)).data.profiles[0]!.speedTests;
    expect(tests[0]!.at).toBe(createdAt + 61234);
    expect(tests[1]!.at).toBe(createdAt + 5000);
  });

  it("drops malformed sessions and repairs their numbers", () => {
    const save = { version: 1, deviceUiLanguage: "lt", activeProfileId: "a", profiles: [{ id: "a", name: "A", sessions: [{ at: 1, layoutId: "us-qwerty", correct: "many", cpm: "fast" }, { at: "x" }, null] }] };
    const s = parseSave(JSON.stringify(save)).data.profiles[0]!.sessions;
    expect(s).toHaveLength(1);
    expect(s[0]!.correct).toBe(0);
    expect(s[0]!.cpm).toBeNull();
    expect(s[0]!.unlocked).toEqual([]);
  });
});
