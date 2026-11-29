import type { Rng } from "../exercise/rng";

/**
 * One-minute word test (the classic typing-test format): a line of common
 * words, each word is submitted with the space bar, Backspace may fix the
 * current word. Scoring follows the usual convention: a "word" is five
 * keystrokes, and only correctly submitted words (plus their spaces) count.
 */

export const TEST_SECONDS = 60;
/** How many of the most frequent words the test draws from. */
export const TEST_TOP_WORDS = 200;

export interface SpeedTestRecord {
  at: number;
  language: string;
  layoutId: string;
  durationMs: number;
  /** Correct keystrokes / 5 per minute. */
  wpm: number;
  /** Correct keystrokes per minute. */
  cpm: number;
  /** Correct keystrokes / all keystrokes, 0..1. */
  accuracy: number;
  keysCorrect: number;
  keysWrong: number;
  wordsCorrect: number;
  wordsWrong: number;
}

export interface WordResult {
  word: string;
  typed: string;
  correct: boolean;
}

/** Random words from the most frequent ones, avoiding the same word twice in a row. */
export function makeTestWords(words: readonly string[], rng: Rng, count = 250, top = TEST_TOP_WORDS): string[] {
  const pool = words.slice(0, top).filter((w) => w.length > 0);
  if (pool.length === 0) return [];
  const out: string[] = [];
  while (out.length < count) {
    const w = pool[Math.floor(rng() * pool.length)]!;
    if (pool.length > 1 && w === out[out.length - 1]) continue;
    out.push(w);
  }
  return out;
}

export class SpeedTest {
  readonly words: string[];
  readonly results: WordResult[] = [];
  typed = "";
  startedAt: number | null = null;
  finishedAt: number | null = null;
  /** Every keystroke that added a char, judged at the moment it was typed (for the live accuracy). */
  private rawCorrect = 0;
  private rawWrong = 0;

  constructor(words: string[], readonly durationMs = TEST_SECONDS * 1000) {
    this.words = words;
  }

  get index(): number {
    return this.results.length;
  }

  get current(): string {
    return this.words[this.index] ?? "";
  }

  /** The current input still matches the start of the current word. */
  get onTrack(): boolean {
    return this.current.startsWith(this.typed);
  }

  get done(): boolean {
    return this.finishedAt !== null;
  }

  remainingMs(now: number): number {
    if (this.startedAt === null) return this.durationMs;
    return Math.max(0, this.durationMs - (now - this.startedAt));
  }

  /** Ends the test when time is up. Returns true when it just ended. */
  tick(now: number): boolean {
    if (this.done || this.startedAt === null) return false;
    if (now - this.startedAt >= this.durationMs) {
      this.finishedAt = this.startedAt + this.durationMs;
      return true;
    }
    return false;
  }

  input(char: string, now: number): void {
    if (this.done) return;
    this.tick(now);
    if (this.done) return;
    if (this.startedAt === null) {
      if (char === " ") return; // a space before the first letter means nothing
      this.startedAt = now;
    }
    if (char === " ") {
      if (this.typed === "") return;
      this.results.push({ word: this.current, typed: this.typed, correct: this.typed === this.current });
      this.typed = "";
      if (this.index >= this.words.length) this.finishedAt = now;
      return;
    }
    this.typed += char;
    if (this.onTrack) this.rawCorrect++;
    else this.rawWrong++;
  }

  backspace(): void {
    if (this.done) return;
    this.typed = [...this.typed].slice(0, -1).join("");
  }

  /** Live accuracy of the keystrokes so far, 0..1, or null before the first key. */
  liveAccuracy(): number | null {
    const n = this.rawCorrect + this.rawWrong;
    return n ? this.rawCorrect / n : null;
  }

  /** `at` is wall-clock time (epoch ms); the test's own clock may be any monotonic source. */
  record(meta: { language: string; layoutId: string; at?: number }): SpeedTestRecord {
    return scoreTest(this.results, this.durationMs, { ...meta, at: meta.at ?? Date.now() });
  }
}

/** Scores submitted words: correct words count all their letters plus the space; wrong words count as wrong keystrokes. */
export function scoreTest(results: readonly WordResult[], durationMs: number, meta: { language: string; layoutId: string; at: number }): SpeedTestRecord {
  let keysCorrect = 0;
  let keysWrong = 0;
  let wordsCorrect = 0;
  for (const r of results) {
    const len = [...r.word].length;
    if (r.correct) {
      keysCorrect += len + 1;
      wordsCorrect++;
    } else {
      // Letters that matched the target in place still count as correct.
      const t = [...r.typed];
      const w = [...r.word];
      let same = 0;
      for (let i = 0; i < Math.min(t.length, w.length); i++) if (t[i] === w[i]) same++;
      keysCorrect += same;
      keysWrong += Math.max(t.length, w.length) - same + 1;
    }
  }
  const minutes = durationMs / 60000;
  const total = keysCorrect + keysWrong;
  return {
    at: meta.at,
    language: meta.language,
    layoutId: meta.layoutId,
    durationMs,
    wpm: Math.round(wordsCorrect === 0 ? 0 : keysCorrectInWords(results) / 5 / minutes),
    cpm: Math.round(keysCorrect / minutes),
    accuracy: total ? keysCorrect / total : 0,
    keysCorrect,
    keysWrong,
    wordsCorrect,
    wordsWrong: results.length - wordsCorrect,
  };
}

/** Keystrokes of fully correct words (with their spaces): the basis of WPM. */
function keysCorrectInWords(results: readonly WordResult[]): number {
  return results.reduce((a, r) => a + (r.correct ? [...r.word].length + 1 : 0), 0);
}

/** Repairs stored test records. */
export function readTests(v: unknown): SpeedTestRecord[] {
  if (!Array.isArray(v)) return [];
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  return v
    .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null && typeof (r as { at?: unknown }).at === "number")
    .map((r) => ({
      at: n(r.at),
      language: typeof r.language === "string" ? r.language : "lt",
      layoutId: typeof r.layoutId === "string" ? r.layoutId : "",
      durationMs: n(r.durationMs) || TEST_SECONDS * 1000,
      wpm: n(r.wpm),
      cpm: n(r.cpm),
      accuracy: Math.min(1, Math.max(0, n(r.accuracy))),
      keysCorrect: n(r.keysCorrect),
      keysWrong: n(r.keysWrong),
      wordsCorrect: n(r.wordsCorrect),
      wordsWrong: n(r.wordsWrong),
    }))
    .slice(-300);
}
