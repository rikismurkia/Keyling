/**
 * Keyboard layout model.
 *
 * A layout maps *physical* key positions (KeyboardEvent.code) to the characters
 * they produce on each modifier level, and records which finger should press
 * each key. Geometry is in key units (1u = one letter key).
 */

export type Hand = "left" | "right";

/** L5 = left pinky … L2 = left index, LT/RT = thumbs, R2 = right index … R5 = right pinky. */
export type Finger = "L5" | "L4" | "L3" | "L2" | "LT" | "RT" | "R2" | "R3" | "R4" | "R5";

export const FINGERS: readonly Finger[] = ["L5", "L4", "L3", "L2", "LT", "RT", "R2", "R3", "R4", "R5"];

export function handOf(finger: Finger): Hand {
  return finger.startsWith("L") ? "left" : "right";
}

export type KeyLevel = "base" | "shift" | "altgr" | "altgrShift";

export interface KeyDef {
  /** KeyboardEvent.code of the physical key. */
  code: string;
  /** Row index, 0 = number row, 4 = space row. */
  row: number;
  /** Left edge in key units. */
  x: number;
  /** Width in key units. */
  width: number;
  finger: Finger;
  /** Characters per level. Missing = the level produces nothing. */
  base?: string;
  shift?: string;
  altgr?: string;
  altgrShift?: string;
  /** Printed label for non-character keys (Shift, Tab…). */
  label?: string;
  /** Tactile homing bump (F and J on most keyboards). */
  homing?: boolean;
}

export interface LayoutStatus {
  /** Only "verified" layouts are offered to players. */
  status: "verified" | "draft";
  /** Where the character positions were checked. */
  source: string;
}

export interface Layout extends LayoutStatus {
  id: string;
  /** Short display name, language-neutral (localised names live in i18n). */
  name: string;
  /** Exact variant naming so nobody confuses it with a similar layout. */
  variant: string;
  geometry: "ansi";
  /**
   * The exercise language this layout is for. Lithuanian exercises are only
   * typed on a Lithuanian layout and English ones only on an English layout.
   */
  language: "lt" | "en";
  keys: readonly KeyDef[];
  /**
   * Teaching order: groups of characters introduced together, in order.
   * Only characters needed by the exercise language are actually used.
   */
  learningOrder: readonly (readonly string[])[];
}

export interface KeyStroke {
  key: KeyDef;
  level: KeyLevel;
}
