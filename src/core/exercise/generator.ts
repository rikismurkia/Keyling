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

const SPACE = " ";

/**
 * Builds a segment of blocks using ONLY the active characters.
 *
 * Progression: very small sets → single chars and pairs ("f j ff fj"),
 * then short chunks with hand alternation, then (once space and enough letters
 * are unlocked) a mix of chunks and real words that fit the unlocked set.
 */
export function generateBlocks(opts: GenerateOptions): Block[] {
  const { weights, rng } = opts;
  const spaceActive = weights.chars.includes(SPACE);
  const letters = weights.chars.filter((c) => c !== SPACE);
  const letterWeights = weights.chars.map((c, i) => [c, weights.weights[i]!] as const).filter(([c]) => c !== SPACE);
  if (letters.length === 0) return [];
  const active = new Set(weights.chars);

  const words = spaceActive && letters.length >= 8
    ? [...new Set(opts.words ?? [])].filter((w) => w.length >= 2 && [...w].every((c) => active.has(c)))
    : [];

  const blocks: Block[] = [];
  let typed = 0;
  let previous: string[] = [];

  const pick = (): string => {
    const prevHand = previous.length ? opts.handOf(previous[previous.length - 1]!) : null;
    for (let tries = 0; tries < 6; tries++) {
      let pool = letterWeights;
      // Encourage alternating hands about half the time.
      if (prevHand && rng() < 0.45) {
        const other = letterWeights.filter(([c]) => opts.handOf(c) !== prevHand);
        if (other.length) pool = other;
      }
      const c = pickWeighted(rng, pool.map(([ch]) => ch), pool.map(([, w]) => w));
      const n = previous.length;
      const triple = n >= 2 && previous[n - 1] === c && previous[n - 2] === c;
      if (!triple) return c;
    }
    return letters[Math.floor(rng() * letters.length)]!;
  };

  const chunkLength = (): number => {
    if (letters.length <= 2) return 1 + Math.floor(rng() * 2); // 1–2
    if (letters.length <= 4) return 2 + Math.floor(rng() * 2); // 2–3
    if (letters.length <= 8) return 2 + Math.floor(rng() * 3); // 2–4
    return 3 + Math.floor(rng() * 3); // 3–5
  };

  const focusWords = weights.focus ? words.filter((w) => w.includes(weights.focus!)) : [];

  while (typed < opts.length) {
    let chunk: string[];
    let fromWord = false;
    if (words.length && rng() < 0.4) {
      const pool = focusWords.length && rng() < 0.6 ? focusWords : words;
      chunk = [...pool[Math.floor(rng() * pool.length)]!];
      fromWord = true;
    } else {
      chunk = [];
      const len = chunkLength();
      for (let i = 0; i < len; i++) {
        const c = pick();
        chunk.push(c);
        previous = [...previous, c].slice(-2);
      }
    }
    if (blocks.length > 0) {
      if (spaceActive) {
        blocks.push({ char: SPACE, gapBefore: false });
        typed++;
      }
    }
    chunk.forEach((c, i) => {
      blocks.push({ char: c, gapBefore: i === 0 && blocks.length > 0 && !spaceActive, fromWord: fromWord || undefined });
    });
    typed += chunk.length;
    previous = chunk.slice(-2);
  }
  return blocks;
}
