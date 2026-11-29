/**
 * Achievements and the cosmetic items they unlock. Pure data and functions:
 * the game feeds in what happened, gets back what was newly earned.
 *
 * Rewards are only cosmetic (accessories, colours); they never change the
 * learning. Players can hide them entirely in the settings.
 */

export type ItemKind = "hat" | "palette" | "monster";

export interface RewardItem {
  id: string;
  kind: ItemKind;
}

export interface Achievement {
  id: string;
  /** Item unlocked by this achievement. */
  item: string;
}

export const ITEMS: readonly RewardItem[] = [
  { id: "leaf", kind: "hat" },
  { id: "bow", kind: "hat" },
  { id: "scarf", kind: "hat" },
  { id: "glasses", kind: "hat" },
  { id: "flower", kind: "hat" },
  { id: "crown", kind: "hat" },
  { id: "sunset", kind: "palette" },
  { id: "mint", kind: "palette" },
  { id: "night", kind: "palette" },
  { id: "teal", kind: "monster" },
  { id: "peach", kind: "monster" },
];

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "firstSegment", item: "leaf" },
  { id: "firstNewKey", item: "bow" },
  { id: "keys100", item: "sunset" },
  { id: "homeRow", item: "scarf" },
  { id: "accurate", item: "glasses" },
  { id: "flawless", item: "flower" },
  { id: "threeSessions", item: "teal" },
  { id: "brave", item: "peach" },
  { id: "keys1000", item: "crown" },
  { id: "capitals", item: "mint" },
  { id: "keys5000", item: "night" },
];

/** Thresholds, all in one place. */
export const REWARD_RULES = {
  /** Characters a segment needs before accuracy achievements count. */
  minChars: 30,
  accurate: 0.95,
  homeRow: ["f", "j", " ", "d", "k", "s", "l", "a", ";", "g", "h"],
} as const;

export interface RewardStats {
  /** Correct keys typed, lifetime. */
  correct: number;
  segments: number;
  sessions: number;
}

export interface RewardState {
  earned: string[];
  equipped: { hat: string | null; palette: string | null; monster: string | null };
  stats: RewardStats;
}

export function emptyRewards(): RewardState {
  return { earned: [], equipped: { hat: null, palette: null, monster: null }, stats: { correct: 0, segments: 0, sessions: 0 } };
}

export interface SegmentEvent {
  kind: "segment";
  correct: number;
  wrong: number;
  accuracy: number | null;
  unlockedNow: string[];
  /** Every key unlocked so far on this layout, after the segment. */
  unlocked: string[];
  mode: "learning" | "calm" | "challenge";
  caught: boolean;
}

export interface SessionEvent {
  kind: "session";
}

export type RewardEvent = SegmentEvent | SessionEvent;

function earnedNow(s: RewardState, e: RewardEvent): string[] {
  const got: string[] = [];
  const st = s.stats;
  if (e.kind === "segment") {
    const enough = e.correct >= REWARD_RULES.minChars;
    if (st.segments >= 1) got.push("firstSegment");
    if (e.unlockedNow.length > 0) got.push("firstNewKey");
    if (st.correct >= 100) got.push("keys100");
    if (st.correct >= 1000) got.push("keys1000");
    if (st.correct >= 5000) got.push("keys5000");
    if (REWARD_RULES.homeRow.every((c) => e.unlocked.includes(c))) got.push("homeRow");
    if (e.unlocked.includes("⇧")) got.push("capitals");
    if (enough && e.accuracy !== null && e.accuracy >= REWARD_RULES.accurate) got.push("accurate");
    if (enough && e.wrong === 0) got.push("flawless");
    if (enough && e.mode === "challenge" && !e.caught) got.push("brave");
  } else if (st.sessions >= 3) {
    got.push("threeSessions");
  }
  return got.filter((id) => !s.earned.includes(id));
}

/** Apply an event: update the counters and return the state plus newly earned achievement ids. */
export function applyRewardEvent(s: RewardState, e: RewardEvent): { state: RewardState; earned: string[] } {
  const stats: RewardStats =
    e.kind === "segment"
      ? { ...s.stats, correct: s.stats.correct + e.correct, segments: s.stats.segments + 1 }
      : { ...s.stats, sessions: s.stats.sessions + 1 };
  const next = { ...s, stats };
  const earned = earnedNow(next, e);
  return { state: { ...next, earned: [...s.earned, ...earned] }, earned };
}

export function itemOf(achievementId: string): RewardItem | undefined {
  const a = ACHIEVEMENTS.find((x) => x.id === achievementId);
  return a ? ITEMS.find((i) => i.id === a.item) : undefined;
}

export function ownedItems(s: RewardState): Set<string> {
  return new Set(s.earned.map((id) => itemOf(id)?.id).filter((x): x is string => !!x));
}

/** Equip an item the player owns (or null to take it off). Unknown or locked items are ignored. */
export function equip(s: RewardState, kind: ItemKind, itemId: string | null): RewardState {
  if (itemId !== null) {
    const item = ITEMS.find((i) => i.id === itemId);
    if (!item || item.kind !== kind || !ownedItems(s).has(itemId)) return s;
  }
  return { ...s, equipped: { ...s.equipped, [kind]: itemId } };
}

/** Repair a stored value: unknown ids are dropped, equipped items must be owned. */
export function readRewards(v: unknown): RewardState {
  const d = emptyRewards();
  if (typeof v !== "object" || v === null) return d;
  const o = v as Record<string, unknown>;
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  const earned = Array.isArray(o.earned) ? [...new Set(o.earned.filter((x): x is string => typeof x === "string" && ids.has(x)))] : [];
  const st = (typeof o.stats === "object" && o.stats !== null ? o.stats : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
  let state: RewardState = { earned, equipped: d.equipped, stats: { correct: n(st.correct), segments: n(st.segments), sessions: n(st.sessions) } };
  const eq = (typeof o.equipped === "object" && o.equipped !== null ? o.equipped : {}) as Record<string, unknown>;
  for (const kind of ["hat", "palette", "monster"] as const) {
    if (typeof eq[kind] === "string") state = equip(state, kind, eq[kind] as string);
  }
  return state;
}
