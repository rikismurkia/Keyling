import type { Finger, KeyDef } from "./types";

/**
 * ANSI 104-key main block geometry with conventional touch-typing finger
 * assignment. Layout files only fill in the characters.
 */
interface GeoKey {
  code: string;
  width?: number;
  finger: Finger;
  label?: string;
  homing?: boolean;
}

const ROWS: GeoKey[][] = [
  [
    { code: "Backquote", finger: "L5" },
    { code: "Digit1", finger: "L5" },
    { code: "Digit2", finger: "L4" },
    { code: "Digit3", finger: "L3" },
    { code: "Digit4", finger: "L2" },
    { code: "Digit5", finger: "L2" },
    { code: "Digit6", finger: "R2" },
    { code: "Digit7", finger: "R2" },
    { code: "Digit8", finger: "R3" },
    { code: "Digit9", finger: "R4" },
    { code: "Digit0", finger: "R5" },
    { code: "Minus", finger: "R5" },
    { code: "Equal", finger: "R5" },
    { code: "Backspace", finger: "R5", width: 2, label: "⌫" },
  ],
  [
    { code: "Tab", finger: "L5", width: 1.5, label: "Tab" },
    { code: "KeyQ", finger: "L5" },
    { code: "KeyW", finger: "L4" },
    { code: "KeyE", finger: "L3" },
    { code: "KeyR", finger: "L2" },
    { code: "KeyT", finger: "L2" },
    { code: "KeyY", finger: "R2" },
    { code: "KeyU", finger: "R2" },
    { code: "KeyI", finger: "R3" },
    { code: "KeyO", finger: "R4" },
    { code: "KeyP", finger: "R5" },
    { code: "BracketLeft", finger: "R5" },
    { code: "BracketRight", finger: "R5" },
    { code: "Backslash", finger: "R5", width: 1.5 },
  ],
  [
    { code: "CapsLock", finger: "L5", width: 1.75, label: "Caps" },
    { code: "KeyA", finger: "L5" },
    { code: "KeyS", finger: "L4" },
    { code: "KeyD", finger: "L3" },
    { code: "KeyF", finger: "L2", homing: true },
    { code: "KeyG", finger: "L2" },
    { code: "KeyH", finger: "R2" },
    { code: "KeyJ", finger: "R2", homing: true },
    { code: "KeyK", finger: "R3" },
    { code: "KeyL", finger: "R4" },
    { code: "Semicolon", finger: "R5" },
    { code: "Quote", finger: "R5" },
    { code: "Enter", finger: "R5", width: 2.25, label: "Enter" },
  ],
  [
    { code: "ShiftLeft", finger: "L5", width: 2.25, label: "Shift" },
    { code: "KeyZ", finger: "L5" },
    { code: "KeyX", finger: "L4" },
    { code: "KeyC", finger: "L3" },
    { code: "KeyV", finger: "L2" },
    { code: "KeyB", finger: "L2" },
    { code: "KeyN", finger: "R2" },
    { code: "KeyM", finger: "R2" },
    { code: "Comma", finger: "R3" },
    { code: "Period", finger: "R4" },
    { code: "Slash", finger: "R5" },
    { code: "ShiftRight", finger: "R5", width: 2.75, label: "Shift" },
  ],
];

export type CharMap = Record<string, { base?: string; shift?: string; altgr?: string; altgrShift?: string }>;

/** Build the full key list from a code → characters map. */
export function buildAnsiKeys(chars: CharMap): KeyDef[] {
  const keys: KeyDef[] = [];
  ROWS.forEach((row, rowIndex) => {
    let x = 0;
    for (const g of row) {
      const width = g.width ?? 1;
      keys.push({
        code: g.code,
        row: rowIndex,
        x,
        width,
        finger: g.finger,
        label: g.label,
        homing: g.homing,
        ...chars[g.code],
      });
      x += width;
    }
  });
  // Space row: Space under the letter block, AltRight (AltGr) next to it.
  keys.push({ code: "Space", row: 4, x: 3.75, width: 6.25, finger: "RT", base: " ", shift: " ", label: "" });
  keys.push({ code: "AltRight", row: 4, x: 10, width: 1.25, finger: "RT", label: "AltGr" });
  return keys;
}

/** US letters and punctuation, shared by several Latin layouts. */
export const US_CHARS: CharMap = {
  Backquote: { base: "`", shift: "~" },
  Digit1: { base: "1", shift: "!" },
  Digit2: { base: "2", shift: "@" },
  Digit3: { base: "3", shift: "#" },
  Digit4: { base: "4", shift: "$" },
  Digit5: { base: "5", shift: "%" },
  Digit6: { base: "6", shift: "^" },
  Digit7: { base: "7", shift: "&" },
  Digit8: { base: "8", shift: "*" },
  Digit9: { base: "9", shift: "(" },
  Digit0: { base: "0", shift: ")" },
  Minus: { base: "-", shift: "_" },
  Equal: { base: "=", shift: "+" },
  BracketLeft: { base: "[", shift: "{" },
  BracketRight: { base: "]", shift: "}" },
  Backslash: { base: "\\", shift: "|" },
  Semicolon: { base: ";", shift: ":" },
  Quote: { base: "'", shift: '"' },
  Comma: { base: ",", shift: "<" },
  Period: { base: ".", shift: ">" },
  Slash: { base: "/", shift: "?" },
  ...Object.fromEntries(
    "QWERTYUIOPASDFGHJKLZXCVBNM".split("").map((c) => [`Key${c}`, { base: c.toLowerCase(), shift: c }]),
  ),
};

/**
 * Digits come last, index fingers first and outwards (4 7, 5 6, 3 8, 2 9, 1 0),
 * the same way the home row is taught. On layouts where digits sit on AltGr
 * (Lithuanian numeric) the first number lesson also explains AltGr.
 */
export const NUMBER_ORDER: string[][] = [
  ["4", "7"],
  ["5", "6"],
  ["3", "8"],
  ["2", "9"],
  ["1", "0"],
];

/**
 * Letter teaching order on QWERTY-position layouts: F, J and the space bar
 * together from the very first lesson (so chunks are separated by a real
 * space, as in BabyType), then the home row outwards and the reaches row by row.
 */
export const QWERTY_LETTER_ORDER: string[][] = [
  ["f", "j", " "],
  ["d", "k"],
  ["s", "l"],
  ["a", ";"],
  ["g", "h"],
  ["e", "i"],
  ["r", "u"],
  ["t", "o"],
  ["n", "v"],
  ["m", "c"],
  ["w", "y"],
  ["b", "p"],
  // Capital letters (Shift with the other hand's little finger), see SHIFT_TOKEN.
  ["⇧"],
  [",", "."],
  ["x", "q"],
  ["z", "/"],
  ...NUMBER_ORDER,
];
