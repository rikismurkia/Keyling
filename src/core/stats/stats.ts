import type { SessionSummary } from "../game/session";
import type { KeyStat } from "../learning/keyStats";
import type { SpeedTestRecord } from "../speedtest/speedTest";

/** Local calendar day, "YYYY-MM-DD". */
export function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export interface Totals {
  /** Active practice time in games and tests, ms. */
  practiceMs: number;
  correctChars: number;
  sessions: number;
  tests: number;
  daysPracticed: number;
  /** Consecutive days with practice, ending today (or yesterday, so it is not lost before today's practice). */
  streak: number;
  bestStreak: number;
  bestWpm: SpeedTestRecord | null;
  bestCpm: number | null;
  bestAccuracy: number | null;
}

export function totals(sessions: readonly SessionSummary[], tests: readonly SpeedTestRecord[], now = Date.now()): Totals {
  const days = new Set<string>([...sessions.map((s) => dayKey(s.at)), ...tests.map((t) => dayKey(t.at))]);
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev !== null && nextDay(prev) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let streak = 0;
  let cursor = days.has(dayKey(now)) ? dayKey(now) : dayKey(now - 86400000);
  while (days.has(cursor)) {
    streak++;
    cursor = prevDay(cursor);
  }
  const counted = sessions.filter((s) => s.correct >= 20);
  return {
    practiceMs: sessions.reduce((a, s) => a + s.activeMs, 0) + tests.reduce((a, t) => a + t.durationMs, 0),
    correctChars: sessions.reduce((a, s) => a + s.correct, 0) + tests.reduce((a, t) => a + t.keysCorrect, 0),
    sessions: sessions.length,
    tests: tests.length,
    daysPracticed: days.size,
    streak,
    bestStreak: best,
    bestWpm: tests.reduce<SpeedTestRecord | null>((b, t) => (!b || t.wpm > b.wpm ? t : b), null),
    bestCpm: maxOf(counted.map((s) => s.cpm)),
    bestAccuracy: maxOf(counted.map((s) => s.accuracy)),
  };
}

function maxOf(xs: (number | null)[]): number | null {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? Math.max(...v) : null;
}

function shiftDay(key: string, by: number): string {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + by, 12).getTime());
}
const nextDay = (k: string) => shiftDay(k, 1);
const prevDay = (k: string) => shiftDay(k, -1);

export interface DayPoint {
  day: string;
  /** Mean correct chars per minute over the day's sessions (weighted by time). */
  cpm: number | null;
  accuracy: number | null;
  minutes: number;
}

/** One point per day with practice, oldest first, at most `limit` days. */
export function dailySeries(sessions: readonly SessionSummary[], limit = 30): DayPoint[] {
  const byDay = new Map<string, SessionSummary[]>();
  for (const s of sessions) {
    const k = dayKey(s.at);
    byDay.set(k, [...(byDay.get(k) ?? []), s]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-limit)
    .map(([day, list]) => {
      const ms = list.reduce((a, s) => a + s.activeMs, 0);
      const correct = list.reduce((a, s) => a + s.correct, 0);
      const wrong = list.reduce((a, s) => a + s.wrong, 0);
      return {
        day,
        cpm: ms > 0 && correct > 0 ? Math.round(correct / (ms / 60000)) : null,
        accuracy: correct + wrong > 0 ? correct / (correct + wrong) : null,
        minutes: ms / 60000,
      };
    });
}

export interface KeyHeat {
  char: string;
  attempts: number;
  /** First-try accuracy, 0..1. */
  accuracy: number;
  /** Smoothed ms per keystroke, if known. */
  ms: number | null;
}

/** Per-key accuracy and speed for keys with enough attempts. */
export function keyHeat(keys: Record<string, KeyStat>, minAttempts = 5): KeyHeat[] {
  return Object.entries(keys)
    .filter(([, k]) => k.attempts >= minAttempts)
    .map(([char, k]) => ({ char, attempts: k.attempts, accuracy: k.firstTryCorrect / k.attempts, ms: k.smoothedMs }));
}

/** The slowest / least accurate keys first. */
export function weakestKeys(heat: readonly KeyHeat[], n = 5): KeyHeat[] {
  const score = (h: KeyHeat) => (1 - h.accuracy) * 4 + (h.ms ?? 0) / 1000;
  return [...heat].sort((a, b) => score(b) - score(a)).slice(0, n);
}

export interface LeaderRow {
  profileId: string;
  name: string;
  avatar: string;
  test: SpeedTestRecord;
}

/** Best one-minute test of each profile in a language, fastest first; ties go to the more accurate, then the earlier. */
export function leaderboard(
  profiles: readonly { id: string; name: string; avatar: string; speedTests: readonly SpeedTestRecord[] }[],
  language: string,
  limit = 10,
): LeaderRow[] {
  const rows: LeaderRow[] = [];
  for (const p of profiles) {
    const best = p.speedTests
      .filter((t) => t.language === language)
      .reduce<SpeedTestRecord | null>((b, t) => (!b || better(t, b) ? t : b), null);
    if (best) rows.push({ profileId: p.id, name: p.name, avatar: p.avatar, test: best });
  }
  return rows.sort((a, b) => (better(a.test, b.test) ? -1 : better(b.test, a.test) ? 1 : 0)).slice(0, limit);
}

function better(a: SpeedTestRecord, b: SpeedTestRecord): boolean {
  if (a.wpm !== b.wpm) return a.wpm > b.wpm;
  if (a.accuracy !== b.accuracy) return a.accuracy > b.accuracy;
  return a.at < b.at;
}

/** Percentile among the profile's own tests in that language: share of earlier tests this one beats. */
export function personalRank(tests: readonly SpeedTestRecord[], test: SpeedTestRecord): { rank: number; of: number } {
  const same = tests.filter((t) => t.language === test.language);
  const rank = same.filter((t) => t !== test && better(t, test)).length + 1;
  return { rank, of: Math.max(same.length, 1) };
}
