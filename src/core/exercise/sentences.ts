import { isDigit, PUNCTUATION, SHIFT_TOKEN, SPACE, statKey, type Block } from "./generator";
import { pickWeighted, type Rng } from "./rng";
import type { KeyWeights } from "./weights";

/**
 * Sentence mode: real sentences, typed with the keys the player already
 * knows. A sentence is adapted to the unlocked keys instead of waiting for
 * all of them: without Shift it is typed in lower case, marks that are still
 * locked are left out. Sentences with weak keys are picked more often.
 */

/** Fewer fitting sentences than this and the mode stays closed. */
export const MIN_SENTENCES = 6;

const isLetter = (c: string) => c.toLowerCase() !== c.toUpperCase();

/** The sentence as the player can type it now, or null if a letter is still locked. */
export function adaptSentence(sentence: string, have: ReadonlySet<string>): string | null {
  if (!have.has(SPACE)) return null;
  const capitals = have.has(SHIFT_TOKEN);
  let out = "";
  for (const c of sentence.normalize("NFC")) {
    if (c === SPACE) out += c;
    else if (isLetter(c)) {
      const lower = c.toLowerCase();
      if (!have.has(lower)) return null;
      out += capitals ? c : lower;
    } else if (isDigit(c)) {
      if (!have.has(c)) return null;
      out += c;
    } else if (c === "?") {
      // "?" is Shift + "/" on both supported layouts.
      if (capitals && have.has("/")) out += c;
      else if (have.has(".")) out += ".";
    } else if (PUNCTUATION.has(c)) {
      if (have.has(c)) out += c;
    } else return null; // a character this mode does not teach
  }
  out = out.replace(/ +/g, " ").trim();
  return out.length >= 8 ? out : null;
}

/** Every sentence of the list that fits the unlocked keys, adapted. */
export function fittingSentences(sentences: readonly string[], have: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const s of sentences) {
    const a = adaptSentence(s, have);
    if (a) out.push(a);
  }
  return out;
}

export function sentencesAvailable(sentences: readonly string[], have: ReadonlySet<string>): boolean {
  return fittingSentences(sentences, have).length >= MIN_SENTENCES;
}

export interface SentenceOptions {
  sentences: readonly string[];
  /** Unlocked characters (including the space and the Shift token). */
  have: ReadonlySet<string>;
  weights: KeyWeights;
  /** Typed characters to aim for; whole sentences are never cut. */
  length: number;
  rng: Rng;
  /** Sentences used recently in this session (adapted form), avoided while others remain. */
  avoid?: ReadonlySet<string>;
}

export interface SentencePlan {
  blocks: Block[];
  sentences: string[];
}

export function planSentences(opts: SentenceOptions): SentencePlan {
  const pool = fittingSentences(opts.sentences, opts.have);
  if (pool.length === 0) return { blocks: [], sentences: [] };
  const weightOf = new Map(opts.weights.chars.map((c, i) => [c, opts.weights.weights[i]!]));
  // Mean practice share of a sentence's characters plus a bonus for its weakest
  // key: a sentence that contains the key needing work is clearly preferred.
  const score = (s: string) => {
    const ws = [...s].filter((c) => c !== SPACE).map((c) => weightOf.get(statKey(c)) ?? 0);
    if (ws.length === 0) return 0.02;
    return 0.02 + ws.reduce((a, b) => a + b, 0) / ws.length + 0.5 * Math.max(...ws);
  };
  const chosen: string[] = [];
  let typed = 0;
  while (typed < opts.length && chosen.length < 6) {
    let candidates = pool.filter((s) => !chosen.includes(s) && !opts.avoid?.has(s));
    if (candidates.length === 0) candidates = pool.filter((s) => !chosen.includes(s));
    if (candidates.length === 0) break;
    const s = pickWeighted(opts.rng, candidates, candidates.map(score));
    chosen.push(s);
    typed += [...s].length + 1;
  }
  const blocks: Block[] = [];
  chosen.forEach((s, sentence) => {
    if (sentence > 0) blocks.push({ char: SPACE, gapBefore: false, sentence: sentence - 1 });
    for (const c of s) blocks.push({ char: c, gapBefore: false, fromWord: true, sentence });
  });
  return { blocks, sentences: chosen };
}
