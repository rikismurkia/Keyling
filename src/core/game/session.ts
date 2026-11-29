import { generateBlocks, statKey, type Block } from "../exercise/generator";
import { createRng } from "../exercise/rng";
import { computeWeights } from "../exercise/weights";
import { findStroke } from "../layouts/layouts";
import { handOf, type Layout } from "../layouts/types";
import { LEARNING_CONFIG as C } from "../learning/config";
import { emptyKeyStat, recentAccuracy, recordResolution, type KeyStat } from "../learning/keyStats";
import { activeKeys, finishSegment, rankKeys, typicalCpm, type LayoutProgress } from "../learning/progress";
import { planSentences } from "../exercise/sentences";
import type { TypingRun } from "./typingRun";

/** Seconds a segment should take at the player's typical pace. */
export const SEGMENT_SECONDS = 45;
/** Default session length in active seconds (the player can choose 3, 5 or 10 minutes). */
export const SESSION_SECONDS = 5 * 60;

/** What a session practises: the adaptive key lessons or whole sentences. */
export type SessionContent = "keys" | "sentences";

export interface SegmentPlan {
  blocks: Block[];
  focus: string | null;
  /** Sentence mode: the sentences of this segment. */
  sentences?: string[];
  /** Keys introduced at the end of the previous segment (extra time for the monster). */
  newKeys: string[];
}

export function segmentLength(p: LayoutProgress): number {
  const cpm = typicalCpm(p) ?? 40;
  return Math.max(20, Math.min(70, Math.round((cpm / 60) * SEGMENT_SECONDS)));
}

export function planSegment(
  p: LayoutProgress,
  order: readonly (readonly string[])[],
  layout: Layout,
  words: readonly string[],
  targetMs: number,
  seed: number,
  newKeys: string[] = [],
): SegmentPlan {
  const weights = computeWeights(p, order, targetMs);
  const blocks = generateBlocks({
    weights,
    handOf: (c) => {
      const s = findStroke(layout, c);
      return s ? handOf(s.key.finger) : null;
    },
    length: segmentLength(p),
    words,
    rng: createRng(seed),
  });
  return { blocks, focus: weights.focus, newKeys };
}

/** A sentence-mode segment: whole sentences that fit the unlocked keys, weak keys first. */
export function planSentenceSegment(
  p: LayoutProgress,
  order: readonly (readonly string[])[],
  sentences: readonly string[],
  targetMs: number,
  seed: number,
  avoid?: ReadonlySet<string>,
): SegmentPlan {
  const weights = computeWeights(p, order, targetMs);
  const plan = planSentences({
    sentences,
    have: new Set(activeKeys(p, order)),
    weights,
    length: Math.max(60, Math.round(segmentLength(p) * 1.5)),
    rng: createRng(seed),
    avoid,
  });
  return { blocks: plan.blocks, focus: null, newKeys: [], sentences: plan.sentences };
}

/**
 * Sentence mode keeps every key statistic and the pace, but new keys are only
 * introduced in the key lessons, where they can be practised on their own.
 */
export function completePracticeSegment(p: LayoutProgress, run: TypingRun, now: number): SegmentResult {
  const withRun = applyRun(p, run, now);
  const cpm = run.cpm();
  const recentCpm = cpm !== null && run.resolutions.length >= 10 ? [...withRun.recentCpm, Math.round(cpm)].slice(-10) : withRun.recentCpm;
  return { progress: { ...withRun, recentCpm }, unlockedNow: [], blockingKey: null, accuracy: run.accuracy(), cpm };
}

/** Fold a finished (or abandoned) run into the progress. */
export function applyRun(p: LayoutProgress, run: TypingRun, now: number): LayoutProgress {
  const keys: Record<string, KeyStat> = { ...p.keys };
  for (const r of run.resolutions) {
    // Capitals train Shift; their letters' own stats stay about the bare key.
    const k = statKey(r.char);
    const stat = keys[k] ?? emptyKeyStat(p.segmentCount);
    keys[k] = recordResolution(stat, { ...r, now });
  }
  return { ...p, keys };
}

export interface SegmentResult {
  progress: LayoutProgress;
  unlockedNow: string[];
  blockingKey: string | null;
  accuracy: number | null;
  cpm: number | null;
}

export function completeSegment(
  p: LayoutProgress,
  run: TypingRun,
  order: readonly (readonly string[])[],
  targetMs: number,
  now: number,
): SegmentResult {
  const withRun = applyRun(p, run, now);
  const practiced = new Set(run.resolutions.map((r) => statKey(r.char)));
  // Only count a segment towards stability when enough was typed.
  const counts = run.resolutions.length >= 10;
  const out = counts
    ? finishSegment(withRun, order, targetMs, practiced, run.cpm())
    : { progress: withRun, unlockedNow: [], blockingKey: null };
  return { ...out, accuracy: run.accuracy(), cpm: run.cpm() };
}

export interface SessionSummary {
  at: number;
  layoutId: string;
  exerciseLanguage: string;
  mode: string;
  activeMs: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
  cpm: number | null;
  activeKeyCount: number;
  unlocked: string[];
  /** Missing in older saves, which were all key lessons. */
  content?: SessionContent;
}

export interface SessionReport {
  summary: SessionSummary;
  /** Change vs. the median of similar earlier sessions; null without a baseline. */
  cpmDelta: number | null;
  accuracyDelta: number | null;
  /** Up to three keys that still need practice. */
  practiceKeys: string[];
  /** One concrete improvement backed by data, if any. */
  improvement: { char: string; kind: "accuracy" | "speed"; before: number; after: number } | null;
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function buildReport(
  summary: SessionSummary,
  history: readonly SessionSummary[],
  before: LayoutProgress,
  after: LayoutProgress,
  order: readonly (readonly string[])[],
  targetMs: number,
): SessionReport {
  const similar = history
    .filter(
      (s) =>
        s.layoutId === summary.layoutId &&
        s.exerciseLanguage === summary.exerciseLanguage &&
        (s.content ?? "keys") === (summary.content ?? "keys") &&
        Math.abs(s.activeKeyCount - summary.activeKeyCount) <= 2,
    )
    .slice(-5);
  const baseCpm = median(similar.map((s) => s.cpm).filter((x): x is number => x !== null));
  const baseAcc = median(similar.map((s) => s.accuracy).filter((x): x is number => x !== null));

  const practiceKeys = rankKeys(after, order, targetMs)
    .filter((r) => r.assessment.level === "weak" || r.assessment.level === "learning")
    .slice(0, 3)
    .map((r) => r.char);

  let improvement: SessionReport["improvement"] = null;
  let bestGain = 0;
  for (const [char, stat] of Object.entries(after.keys)) {
    const prev = before.keys[char];
    if (!prev || prev.attempts < C.minAttemptsForJudgement) continue; // no baseline: invent nothing
    if (stat.attempts - prev.attempts < 5) continue;
    const a0 = recentAccuracy(prev);
    const a1 = recentAccuracy(stat);
    if (a0 !== null && a1 !== null && a1 - a0 >= 0.1 && a1 - a0 > bestGain) {
      bestGain = a1 - a0;
      improvement = { char, kind: "accuracy", before: a0, after: a1 };
    }
    if (prev.smoothedMs && stat.smoothedMs && prev.timedSamples >= 5) {
      const gain = (prev.smoothedMs - stat.smoothedMs) / prev.smoothedMs;
      if (gain >= 0.1 && gain > bestGain) {
        bestGain = gain;
        improvement = { char, kind: "speed", before: 60000 / prev.smoothedMs, after: 60000 / stat.smoothedMs };
      }
    }
  }

  return {
    summary,
    cpmDelta: baseCpm !== null && summary.cpm !== null ? summary.cpm - baseCpm : null,
    accuracyDelta: baseAcc !== null && summary.accuracy !== null ? summary.accuracy - baseAcc : null,
    practiceKeys,
    improvement,
  };
}
