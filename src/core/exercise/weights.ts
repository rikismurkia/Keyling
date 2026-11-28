import { LEARNING_CONFIG as C } from "../learning/config";
import { type LayoutProgress, rankKeys } from "../learning/progress";

export interface KeyWeights {
  chars: string[];
  weights: number[];
  /** The single key getting the most attention, for the "why this exercise" hint. */
  focus: string | null;
}

/**
 * Practice share per active key.
 *
 * Groups: weak (not mastered, lower half by score), recent (introduced in the
 * last few segments), mastered. Each group's budget (50/30/20 by default) is
 * split evenly inside the group; a key in several groups collects from each.
 * Empty groups hand their budget to the others. Finally every key gets a floor
 * and a cap so weak keys get more practice without crowding out the rest.
 */
export function computeWeights(
  p: LayoutProgress,
  order: readonly (readonly string[])[],
  targetMs: number,
): KeyWeights {
  const ranked = rankKeys(p, order, targetMs);
  const chars = ranked.map((r) => r.char);
  if (chars.length === 0) return { chars, weights: [], focus: null };

  const notMastered = ranked.filter((r) => r.assessment.level !== "mastered");
  // Lower half by score; ties at the cut are included (e.g. all keys still unknown).
  const scoreOf = (r: (typeof ranked)[number]) => r.assessment.score ?? 0.3;
  const cut = notMastered.length ? scoreOf(notMastered[Math.ceil(notMastered.length / 2) - 1]!) : 0;
  const weak = notMastered.filter((r) => scoreOf(r) <= cut + 1e-9).map((r) => r.char);
  const recent = ranked
    .filter((r) => p.segmentCount - (p.keys[r.char]?.introducedAt ?? 0) < C.recentSegments)
    .map((r) => r.char);
  const mastered = ranked.filter((r) => r.assessment.level === "mastered").map((r) => r.char);

  const groups: [string[], number][] = [
    [notMastered.length ? weak : [], C.mix.weak],
    [recent, C.mix.recent],
    [mastered, C.mix.mastered],
  ];
  const live = groups.filter(([g]) => g.length > 0);
  const budget = live.reduce((a, [, w]) => a + w, 0);

  const raw = new Map<string, number>(chars.map((c) => [c, 0]));
  if (live.length === 0) {
    for (const c of chars) raw.set(c, 1);
  } else {
    for (const [g, w] of live) for (const c of g) raw.set(c, raw.get(c)! + w / budget / g.length);
  }

  const n = chars.length;
  const weights = clampShares(
    chars.map((c) => raw.get(c)!),
    Math.min(C.minShare, 1 / n),
    Math.max(C.maxShare, 1 / n),
  );

  let focus: string | null = null;
  let best = -1;
  chars.forEach((c, i) => {
    if (weights[i]! > best + 1e-9 && notMastered.some((r) => r.char === c)) {
      best = weights[i]!;
      focus = c;
    }
  });
  return { chars, weights, focus };
}

/**
 * Normalise to sum 1 while keeping every share within [floor, cap]. Keys that
 * hit a bound are fixed there and the rest is redistributed proportionally.
 */
export function clampShares(raw: readonly number[], floor: number, cap: number): number[] {
  const n = raw.length;
  const fixed: (number | null)[] = Array(n).fill(null);
  for (let iter = 0; iter < n + 1; iter++) {
    const fixedSum = fixed.reduce<number>((a, f) => a + (f ?? 0), 0);
    const freeIdx = raw.map((_, i) => i).filter((i) => fixed[i] === null);
    const freeRaw = freeIdx.reduce((a, i) => a + raw[i]!, 0);
    const remaining = 1 - fixedSum;
    let changed = false;
    for (const i of freeIdx) {
      const share = freeRaw > 0 ? (raw[i]! / freeRaw) * remaining : remaining / freeIdx.length;
      if (share > cap + 1e-12) { fixed[i] = cap; changed = true; }
      else if (share < floor - 1e-12) { fixed[i] = floor; changed = true; }
    }
    if (!changed) {
      return raw.map((r, i) => fixed[i] ?? (freeRaw > 0 ? (r / freeRaw) * remaining : remaining / freeIdx.length));
    }
  }
  return raw.map(() => 1 / n);
}
