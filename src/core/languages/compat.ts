import { layoutChars } from "../layouts/layouts";
import type { Layout } from "../layouts/types";
import { LAYOUTS } from "../layouts/layouts";
import type { ExerciseLanguage } from "./languages";

/** Characters the language needs that the layout cannot type directly. */
export function missingChars(layout: Layout, language: ExerciseLanguage): string[] {
  const chars = layoutChars(layout);
  return language.letters.filter((c) => !chars.has(c));
}

export interface Compatibility {
  ok: boolean;
  missing: string[];
  /** Layouts that support everything the language needs. */
  suggestions: string[];
}

export function checkCompatibility(layout: Layout, language: ExerciseLanguage): Compatibility {
  const missing = missingChars(layout, language);
  return {
    ok: missing.length === 0,
    missing,
    suggestions: missing.length
      ? LAYOUTS.filter((l) => l.status === "verified" && missingChars(l, language).length === 0).map((l) => l.id)
      : [],
  };
}

/**
 * Teaching order for a layout × language pair: the layout's order, keeping only
 * characters the language uses (plus space and the punctuation in the order).
 * Letters the language needs but the order forgot are appended at the end.
 */
export function teachingOrder(layout: Layout, language: ExerciseLanguage): string[][] {
  const letters = new Set(language.letters);
  const isLetter = (c: string) => c.toLowerCase() !== c.toUpperCase();
  const groups = layout.learningOrder
    .map((g) => g.filter((c) => !isLetter(c) || letters.has(c)))
    .filter((g) => g.length > 0);
  const seen = new Set(groups.flat());
  const typable = layoutChars(layout);
  const rest = language.letters.filter((c) => !seen.has(c) && typable.has(c));
  for (const c of rest) groups.push([c]);
  return groups;
}
