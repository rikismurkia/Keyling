import { buildAnsiKeys, QWERTY_LETTER_ORDER, US_CHARS } from "./ansi";
import type { KeyDef, KeyLevel, KeyStroke, Layout } from "./types";

export const usQwerty: Layout = {
  id: "us-qwerty",
  name: "US QWERTY",
  variant: "English (US), ANSI",
  geometry: "ansi",
  language: "en",
  status: "verified",
  source: "xkb symbols/us \"basic\"; Windows \"US\" (KBDUS)",
  keys: buildAnsiKeys(US_CHARS),
  learningOrder: QWERTY_LETTER_ORDER,
};

/**
 * Lithuanian "numeric" layout: Lithuanian letters on the number row, digits on
 * AltGr. This is Windows "Lithuanian" and Linux xkb `lt` (variant "basic").
 * Checked key by key against /usr/share/X11/xkb/symbols/lt, xkb_symbols "basic".
 * Not to be confused with LST 1582 ("Lithuanian Standard", xkb `lt(std)`) or
 * "Lithuanian (US)" (xkb `lt(us)`), which are not supported yet.
 */
export const ltNumeric: Layout = {
  id: "lt-numeric",
  name: "Lietuvių (numerinė)",
  variant: "Lithuanian numeric: Windows \"Lithuanian\", Linux xkb lt (basic), ANSI",
  geometry: "ansi",
  language: "lt",
  status: "verified",
  source: "xkb symbols/lt \"basic\" (Rimas Kudelis, 2010 revision)",
  keys: buildAnsiKeys({
    ...US_CHARS,
    Backquote: { base: "`", shift: "~" },
    Digit1: { base: "ą", shift: "Ą", altgr: "1", altgrShift: "!" },
    Digit2: { base: "č", shift: "Č", altgr: "2", altgrShift: "@" },
    Digit3: { base: "ę", shift: "Ę", altgr: "3", altgrShift: "#" },
    Digit4: { base: "ė", shift: "Ė", altgr: "4", altgrShift: "$" },
    Digit5: { base: "į", shift: "Į", altgr: "5", altgrShift: "%" },
    Digit6: { base: "š", shift: "Š", altgr: "6", altgrShift: "^" },
    Digit7: { base: "ų", shift: "Ų", altgr: "7", altgrShift: "&" },
    Digit8: { base: "ū", shift: "Ū", altgr: "8", altgrShift: "*" },
    Digit9: { base: "„", shift: "(", altgr: "9", altgrShift: "(" },
    Digit0: { base: "“", shift: ")", altgr: "0", altgrShift: ")" },
    Minus: { base: "-", shift: "_", altgr: "–" },
    Equal: { base: "ž", shift: "Ž", altgr: "=", altgrShift: "+" },
    KeyE: { base: "e", shift: "E", altgr: "€" },
  }),
  learningOrder: [
    ...QWERTY_LETTER_ORDER.slice(0, 12),
    ["ė", "š"],
    ["ų", "ū"],
    ["į", "ą"],
    ["ž", "č"],
    ["ę"],
    ...QWERTY_LETTER_ORDER.slice(12),
  ],
};

export const LAYOUTS: readonly Layout[] = [usQwerty, ltNumeric];

/** Layouts that may be shown to players. Drafts stay hidden until verified. */
export function availableLayouts(): Layout[] {
  return LAYOUTS.filter((l) => l.status === "verified");
}

/** Verified layouts for an exercise language, the default one first. */
export function layoutsFor(language: "lt" | "en"): Layout[] {
  return availableLayouts().filter((l) => l.language === language);
}

/**
 * The layout to use with an exercise language: the current one when it belongs
 * to that language, otherwise the language's default layout.
 */
export function layoutForLanguage(language: "lt" | "en", currentId?: string): string {
  const options = layoutsFor(language);
  return options.find((l) => l.id === currentId)?.id ?? options[0]!.id;
}

export function getLayout(id: string): Layout {
  const layout = LAYOUTS.find((l) => l.id === id);
  if (!layout) throw new Error(`Unknown layout: ${id}`);
  return layout;
}

const LEVELS: readonly KeyLevel[] = ["base", "shift", "altgr", "altgrShift"];

/** Find how to type a character: which key and which modifier level. */
export function findStroke(layout: Layout, char: string): KeyStroke | null {
  for (const level of LEVELS) {
    for (const key of layout.keys) {
      if (key[level] === char) return { key, level };
    }
  }
  return null;
}

export function keyByCode(layout: Layout, code: string): KeyDef | undefined {
  return layout.keys.find((k) => k.code === code);
}

/** What the layout should produce for a physical key with the given modifiers. */
export function expectedChar(layout: Layout, code: string, shift: boolean, altgr: boolean): string | undefined {
  const key = keyByCode(layout, code);
  if (!key) return undefined;
  if (altgr) return shift ? key.altgrShift : key.altgr;
  return shift ? key.shift : key.base;
}

/** Every character the layout can produce. */
export function layoutChars(layout: Layout): Set<string> {
  const out = new Set<string>();
  for (const key of layout.keys) for (const level of LEVELS) if (key[level]) out.add(key[level]!);
  return out;
}

/** Modifier keys a stroke needs, choosing the shift on the opposite hand. */
export function modifierCodes(stroke: KeyStroke): string[] {
  const out: string[] = [];
  if (stroke.level === "shift" || stroke.level === "altgrShift") {
    out.push(stroke.key.finger.startsWith("L") ? "ShiftRight" : "ShiftLeft");
  }
  if (stroke.level === "altgr" || stroke.level === "altgrShift") out.push("AltRight");
  return out;
}
