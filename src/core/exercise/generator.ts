import type { Hand } from "../layouts/types";
import { pickWeighted, type Rng } from "./rng";
import type { KeyWeights } from "./weights";

export interface Block {
  /** Character to type. */
  char: string;
  /** Visual gap before this block (start of a new chunk when space is not typed). */
  gapBefore: boolean;
  /** Part of a real word from the language word list. */
  fromWord?: boolean;
  /** Sentence mode: index of the sentence this block belongs to. */
  sentence?: number;
}

export interface GenerateOptions {
  weights: KeyWeights;
  /** Hand used for each active char (for alternation). */
  handOf: (char: string) => Hand | null;
  /** Number of typed blocks to produce (approximate, chunks are not split). */
  length: number;
  /** Real words that may be used (already lowercase). */
  words?: readonly string[];
  rng: Rng;
}

export const SPACE = " ";
/**
 * Teaching-order token for capital letters. It is "unlocked" like a key, but
 * never typed itself: once active, some words start with a capital (Shift).
 */
export const SHIFT_TOKEN = "⇧";
/** Characters that read as punctuation: placed at the end of a word, not inside it. */
export const PUNCTUATION = new Set([",", ".", ";", ":", "!", "?", "/"]);

export const isDigit = (c: string) => c.length === 1 && c >= "0" && c <= "9";

/** Letters before pseudowords replace plain chunks. */
const PSEUDO_FROM = 6;
/** Letters before real words join in. */
const WORDS_FROM = 8;

/** The key whose statistics a typed character feeds: capitals count towards Shift. */
export function statKey(char: string): string {
  const lower = char.toLowerCase();
  return char !== lower && lower.toUpperCase() === char ? SHIFT_TOKEN : char;
}

type Bigrams = Map<string, Map<string, number>>;

/** Letter-pair counts from the word list, limited to the active letters. "^" starts a word, "$" ends it. */
function bigrams(words: readonly string[], active: ReadonlySet<string>): Bigrams {
  const out: Bigrams = new Map();
  const add = (a: string, b: string) => {
    let m = out.get(a);
    if (!m) out.set(a, (m = new Map()));
    m.set(b, (m.get(b) ?? 0) + 1);
  };
  for (const w of words) {
    const cs = [...w];
    if (!cs.every((c) => active.has(c))) {
      // Still learn from the pairs that only use active letters.
      for (let i = 0; i + 1 < cs.length; i++) if (active.has(cs[i]!) && active.has(cs[i + 1]!)) add(cs[i]!, cs[i + 1]!);
      continue;
    }
    add("^", cs[0]!);
    for (let i = 0; i + 1 < cs.length; i++) add(cs[i]!, cs[i + 1]!);
    add(cs[cs.length - 1]!, "$");
  }
  return out;
}

/**
 * Builds a segment of blocks using ONLY the active characters.
 *
 * Progression: very small sets → single chars and pairs ("f j ff fj"), then
 * short chunks with hand alternation, then pseudowords that follow the
 * language's letter pairs, then a growing share of real words that fit the
 * unlocked set. In the word stage punctuation sits at the end of a word,
 * once Shift is unlocked some words start with a capital, and once digits are
 * unlocked some chunks are numbers.
 */
export function generateBlocks(opts: GenerateOptions): Block[] {
  const { weights, rng } = opts;
  const spaceActive = weights.chars.includes(SPACE);
  const capitals = weights.chars.includes(SHIFT_TOKEN);
  const weightOf = new Map(weights.chars.map((c, i) => [c, weights.weights[i]!]));
  const typable = weights.chars.filter((c) => c !== SPACE && c !== SHIFT_TOKEN);
  if (typable.length === 0) return [];
  const letterCount = typable.filter((c) => !PUNCTUATION.has(c) && !isDigit(c)).length;
  const wordStage = spaceActive && letterCount >= PSEUDO_FROM;
  // Early on punctuation keys (like ";" on the home row) are ordinary chunk keys.
  // Digits never go inside words: in the word stage they form numbers of their own.
  const chunkKeys = wordStage ? typable.filter((c) => !PUNCTUATION.has(c) && !isDigit(c)) : typable;
  const digits = wordStage ? typable.filter(isDigit) : [];
  const punct = wordStage ? typable.filter((c) => PUNCTUATION.has(c)) : [];
  const keyWeights = chunkKeys.map((c) => [c, weightOf.get(c) ?? 0] as const);
  const active = new Set(chunkKeys);

  const words = spaceActive && letterCount >= WORDS_FROM
    ? [...new Set(opts.words ?? [])].filter((w) => w.length >= 2 && [...w].every((c) => active.has(c)))
    : [];
  const pairs = wordStage ? bigrams(opts.words ?? [], active) : new Map();
  // Real words get a bigger share the more of them fit.
  const wordShare = words.length ? Math.min(0.6, 0.25 + words.length / 200) : 0;

  const blocks: Block[] = [];
  let typed = 0;
  let previous: string[] = [];

  const pick = (): string => {
    const prevHand = previous.length ? opts.handOf(previous[previous.length - 1]!) : null;
    for (let tries = 0; tries < 6; tries++) {
      let pool = keyWeights;
      // Encourage alternating hands about half the time.
      if (prevHand && rng() < 0.45) {
        const other = keyWeights.filter(([c]) => opts.handOf(c) !== prevHand);
        if (other.length) pool = other;
      }
      const c = pickWeighted(rng, pool.map(([ch]) => ch), pool.map(([, w]) => w));
      const n = previous.length;
      const triple = n >= 2 && previous[n - 1] === c && previous[n - 2] === c;
      if (!triple) return c;
    }
    return chunkKeys[Math.floor(rng() * chunkKeys.length)]!;
  };

  const chunkLength = (): number => {
    if (chunkKeys.length <= 2) return 1 + Math.floor(rng() * 2); // 1–2
    if (chunkKeys.length <= 4) return 2 + Math.floor(rng() * 2); // 2–3
    if (chunkKeys.length <= 8) return 2 + Math.floor(rng() * 3); // 2–4
    return 3 + Math.floor(rng() * 3); // 3–5
  };

  /** A word-like chunk: each next letter follows the language's letter pairs, weighted towards weak keys. */
  const pseudoword = (): string[] => {
    const len = 3 + Math.floor(rng() * 4); // 3–6
    const out: string[] = [];
    let prev = "^";
    for (let i = 0; i < len; i++) {
      const next = pairs.get(prev);
      const options = next ? [...next.entries()].filter(([c]) => c !== "$" && active.has(c)) : [];
      const tripled = (c: string) => out.length >= 2 && out[out.length - 1] === c && out[out.length - 2] === c;
      const usable = options.filter(([c]) => !tripled(c));
      let c: string;
      if (usable.length && rng() < 0.95) {
        // Pair frequency (softened) times the key's practice share.
        c = pickWeighted(rng, usable.map(([ch]) => ch), usable.map(([ch, n]) => Math.sqrt(n) * (weightOf.get(ch) ?? 0.01)));
      } else {
        c = pick();
        if (tripled(c)) c = chunkKeys.find((k) => !tripled(k)) ?? c;
      }
      out.push(c);
      prev = c;
      previous = out.slice(-2);
      // Stop early where words of the language tend to end.
      if (i >= 2 && (pairs.get(c)?.get("$") ?? 0) > 0 && rng() < 0.3) break;
    }
    return out;
  };

  const focusWords = weights.focus ? words.filter((w) => w.includes(weights.focus!)) : [];
  const punctTotal = punct.reduce((a, c) => a + (weightOf.get(c) ?? 0), 0);
  const shiftWeight = weightOf.get(SHIFT_TOKEN) ?? 0;
  const digitTotal = digits.reduce((a, c) => a + (weightOf.get(c) ?? 0), 0);
  // Numbers take a share that grows while the digits still need practice.
  const numberShare = digits.length ? Math.min(0.45, 0.12 + digitTotal * 1.2) : 0;
  /** A number of 1–4 digits, e.g. "7", "40", "2025", weighted towards weak digits. */
  const number = (): string[] => {
    const len = 1 + Math.floor(rng() * 4);
    const out: string[] = [];
    for (let i = 0; i < len; i++) {
      let d = pickWeighted(rng, digits, digits.map((c) => weightOf.get(c) ?? 0.01));
      // No three identical digits in a row.
      if (out.length >= 2 && out[out.length - 1] === d && out[out.length - 2] === d) d = digits.find((x) => x !== d) ?? d;
      out.push(d);
    }
    return out;
  };

  let chunkNo = 0;
  let numbers = 0;
  while (typed < opts.length) {
    let chunk: string[];
    let fromWord = false;
    // Chance alone could leave a short segment without a single number: the second chunk is one if none came first.
    const dueNumber = numberShare > 0 && chunkNo === 1 && numbers === 0;
    chunkNo++;
    if (numberShare > 0 && (dueNumber || rng() < numberShare)) {
      chunk = number();
      numbers++;
    } else if (words.length && rng() < wordShare) {
      const pool = focusWords.length && rng() < 0.6 ? focusWords : words;
      chunk = [...pool[Math.floor(rng() * pool.length)]!];
      fromWord = true;
    } else if (wordStage) {
      chunk = pseudoword();
    } else {
      chunk = [];
      const len = chunkLength();
      for (let i = 0; i < len; i++) {
        const c = pick();
        chunk.push(c);
        previous = [...previous, c].slice(-2);
      }
    }
    if (wordStage && capitals) {
      // About a quarter of words, more while Shift itself needs practice.
      const p = Math.min(0.5, 0.2 + shiftWeight);
      const first = chunk[0]!;
      if (rng() < p && first.toUpperCase() !== first && [...first.toUpperCase()].length === 1) chunk[0] = first.toUpperCase();
    }
    const mark = punct.length && rng() < Math.min(0.45, 0.15 + punctTotal * 1.5)
      ? pickWeighted(rng, punct, punct.map((c) => weightOf.get(c) ?? 0.01))
      : null;
    if (blocks.length > 0 && spaceActive) {
      blocks.push({ char: SPACE, gapBefore: false });
      typed++;
    }
    chunk.forEach((c, i) => {
      blocks.push({ char: c, gapBefore: i === 0 && blocks.length > 0 && !spaceActive, fromWord: fromWord || undefined });
    });
    if (mark) {
      blocks.push({ char: mark, gapBefore: false });
      typed++;
    }
    typed += chunk.length;
    previous = chunk.slice(-2);
  }
  return blocks;
}
