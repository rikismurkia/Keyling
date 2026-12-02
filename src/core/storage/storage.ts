import { LAYOUTS } from "../layouts/layouts";
import { LEARNING_CONFIG } from "../learning/config";
import type { KeyStat } from "../learning/keyStats";
import type { LayoutProgress } from "../learning/progress";
import { readRewards } from "../rewards/rewards";
import { readTests } from "../speedtest/speedTest";
import type { SessionSummary } from "../game/session";
import { AVATARS, defaultSettings, emptySave, LOOKS, SAVE_VERSION, SESSION_MINUTES, type Profile, type SaveData, type SessionMinutes, type Settings } from "./model";

export const STORAGE_KEY = "keyling:save";
const BACKUP_PREFIX = "keyling:backup:";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/* ---------- validation helpers: accept what is sane, repair or drop the rest ---------- */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);

function readKeyStat(v: unknown): KeyStat | null {
  if (!isObj(v)) return null;
  const attempts = Math.max(0, Math.floor(num(v.attempts, 0)));
  return {
    attempts,
    firstTryCorrect: Math.min(attempts, Math.max(0, Math.floor(num(v.firstTryCorrect, 0)))),
    misses: Math.max(0, Math.floor(num(v.misses, 0))),
    recent: Array.isArray(v.recent) ? v.recent.filter((x) => x === 0 || x === 1).slice(-LEARNING_CONFIG.recentWindow) : [],
    smoothedMs: numOrNull(v.smoothedMs),
    timedSamples: Math.max(0, Math.floor(num(v.timedSamples, 0))),
    reactionMs: numOrNull(v.reactionMs),
    lastPracticed: num(v.lastPracticed, 0),
    stableSegments: Math.max(0, Math.floor(num(v.stableSegments, 0))),
    introducedAt: Math.floor(num(v.introducedAt, 0)),
  };
}

function readProgress(layoutId: string, v: unknown): LayoutProgress | null {
  if (!isObj(v) || !Array.isArray(v.unlocked)) return null;
  const keys: Record<string, KeyStat> = {};
  if (isObj(v.keys)) {
    for (const [c, s] of Object.entries(v.keys)) {
      const k = readKeyStat(s);
      if (k) keys[c] = k;
    }
  }
  const unlocked = v.unlocked.filter((c): c is string => typeof c === "string" && c.length > 0);
  if (unlocked.length === 0) return null;
  return {
    layoutId,
    unlocked: [...new Set(unlocked)],
    keys,
    segmentCount: Math.max(0, Math.floor(num(v.segmentCount, 0))),
    recentCpm: Array.isArray(v.recentCpm) ? v.recentCpm.filter((x): x is number => typeof x === "number" && x > 0).slice(-10) : [],
  };
}

function readSettings(v: unknown, ui: "lt" | "en"): Settings {
  const d = defaultSettings(ui);
  if (!isObj(v)) return d;
  const layoutIds = LAYOUTS.map((l) => l.id);
  const layoutId = oneOf(v.layoutId, layoutIds, d.layoutId);
  return {
    uiLanguage: oneOf(v.uiLanguage, ["lt", "en"] as const, d.uiLanguage),
    // Exercises always match the layout: older saves could pair English exercises with a
    // Lithuanian layout (or the reverse). The layout keeps its progress, the language follows it.
    exerciseLanguage: LAYOUTS.find((l) => l.id === layoutId)!.language,
    layoutId,
    pace: oneOf(v.pace, ["gentle", "calm", "steady", "swift"] as const, d.pace),
    mode: oneOf(v.mode, ["learning", "calm", "challenge"] as const, d.mode),
    showKeyboard: bool(v.showKeyboard, d.showKeyboard),
    showHands: bool(v.showHands, d.showHands),
    sound: bool(v.sound, d.sound),
    reducedMotion: oneOf(v.reducedMotion, ["system", "on", "off"] as const, d.reducedMotion),
    showRewards: bool(v.showRewards, d.showRewards),
    sessionMinutes: SESSION_MINUTES.includes(v.sessionMinutes as SessionMinutes) ? (v.sessionMinutes as SessionMinutes) : d.sessionMinutes,
    largeText: bool(v.largeText, d.largeText),
    look: oneOf(v.look, LOOKS, d.look),
  };
}

/** Anything earlier is not a real date (2001-09-09). */
const MIN_EPOCH = 1e12;

function readSession(v: unknown): SessionSummary | null {
  if (!isObj(v) || typeof v.at !== "number" || !Number.isFinite(v.at) || typeof v.layoutId !== "string") return null;
  return {
    at: v.at,
    layoutId: v.layoutId,
    exerciseLanguage: str(v.exerciseLanguage, "lt"),
    mode: str(v.mode, "learning"),
    activeMs: Math.max(0, num(v.activeMs, 0)),
    correct: Math.max(0, Math.floor(num(v.correct, 0))),
    wrong: Math.max(0, Math.floor(num(v.wrong, 0))),
    accuracy: numOrNull(v.accuracy),
    cpm: numOrNull(v.cpm),
    activeKeyCount: Math.max(0, Math.floor(num(v.activeKeyCount, 0))),
    unlocked: Array.isArray(v.unlocked) ? v.unlocked.filter((c): c is string => typeof c === "string") : [],
    ...(v.content === "sentences" ? { content: "sentences" as const } : {}),
  };
}

function readProfile(v: unknown, ui: "lt" | "en"): Profile | null {
  if (!isObj(v) || typeof v.id !== "string" || !v.id) return null;
  const progress: Record<string, LayoutProgress> = {};
  if (isObj(v.progress)) {
    for (const [layoutId, p] of Object.entries(v.progress)) {
      const lp = readProgress(layoutId, p);
      if (lp) progress[layoutId] = lp;
    }
  }
  const sessions = Array.isArray(v.sessions)
    ? v.sessions.map(readSession).filter((s): s is SessionSummary => s !== null).slice(-200)
    : [];
  const createdAt = num(v.createdAt, Date.now());
  return {
    id: v.id,
    name: str(v.name, "").slice(0, 24) || "?",
    avatar: oneOf(v.avatar, AVATARS, "fox"),
    createdAt,
    introDone: bool(v.introDone, false),
    placementPending: bool(v.placementPending, false),
    settings: readSettings(v.settings, ui),
    progress,
    sessions,
    rewards: readRewards(v.rewards),
    // Early versions stored the test time as milliseconds since page load: place those just after the profile was made.
    speedTests: readTests(v.speedTests).map((t) => (t.at < MIN_EPOCH ? { ...t, at: createdAt + t.at } : t)),
  };
}

/** Migrate older save formats to the current one. */
function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = num(raw.version, 0);
  if (version > SAVE_VERSION) throw new Error(`Save is from a newer version (${version})`);
  // v1 is the first format; future migrations go here, one step at a time.
  return { ...raw, version: SAVE_VERSION };
}

/**
 * Parse and repair a save. Never throws for malformed data: bad profiles or
 * progress entries are dropped, the rest is kept.
 */
export function parseSave(text: string | null): { data: SaveData; repaired: boolean } {
  if (text === null) return { data: emptySave(), repaired: false };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { data: emptySave(), repaired: true };
  }
  if (!isObj(raw)) return { data: emptySave(), repaired: true };
  let m: Record<string, unknown>;
  try {
    m = migrate(raw);
  } catch {
    return { data: emptySave(), repaired: true };
  }
  const ui = oneOf(m.deviceUiLanguage, ["lt", "en"] as const, "lt");
  const rawProfiles = Array.isArray(m.profiles) ? m.profiles : [];
  const profiles = rawProfiles.map((p) => readProfile(p, ui)).filter((p): p is Profile => p !== null);
  const unique = profiles.filter((p, i) => profiles.findIndex((q) => q.id === p.id) === i);
  const active = typeof m.activeProfileId === "string" && unique.some((p) => p.id === m.activeProfileId) ? m.activeProfileId : (unique[0]?.id ?? null);
  const repaired = unique.length !== rawProfiles.length;
  return { data: { version: SAVE_VERSION, deviceUiLanguage: ui, activeProfileId: active, profiles: unique }, repaired };
}

export function loadSave(store: KeyValueStore, now = Date.now()): SaveData {
  let text: string | null = null;
  try {
    text = store.getItem(STORAGE_KEY);
  } catch {
    return emptySave();
  }
  const { data, repaired } = parseSave(text);
  if (repaired && text !== null) {
    // Keep the original so nothing is lost for good.
    try {
      store.setItem(BACKUP_PREFIX + now, text);
    } catch {
      /* storage full or blocked: still play */
    }
  }
  return data;
}

export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/* ---------- export / import ---------- */

export function exportSave(data: SaveData): string {
  return JSON.stringify({ app: "keyling", exportedAt: new Date().toISOString(), ...data }, null, 2);
}

export function importSave(text: string): SaveData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(raw) || raw.app !== "keyling") return null;
  const { data } = parseSave(JSON.stringify(raw));
  return data.profiles.length ? data : null;
}
