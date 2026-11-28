/**
 * Turns raw keyboard events into game input.
 *
 * - The typed character comes from `KeyboardEvent.key` (what the OS layout
 *   actually produced). We never assume a physical key means a US character.
 * - The physical position comes from `KeyboardEvent.code` and is only used for
 *   finger guidance and for spotting a mismatched system layout.
 * - Each physical press counts once: auto-repeat and presses of a key that has
 *   not been released yet are ignored.
 * - Dead keys / IME composition are not errors.
 */

export interface RawKeyEvent {
  key: string;
  code: string;
  repeat: boolean;
  isComposing?: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  getModifierState?: (key: string) => boolean;
}

export type InputAction =
  | { type: "char"; char: string; code: string; shift: boolean; altgr: boolean; capsLock: boolean }
  | { type: "pause" }
  | { type: "compose" }
  | { type: "ignore"; reason: IgnoreReason };

export type IgnoreReason = "repeat" | "held" | "modifier" | "shortcut" | "control";

const MODIFIER_KEYS = new Set([
  "Shift", "Control", "Alt", "AltGraph", "Meta", "OS", "CapsLock", "NumLock", "ScrollLock", "Fn", "Hyper", "Super",
]);

/** Split a string into user-perceived characters (grapheme clusters). */
export function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Seg) return [...new Seg(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment);
  return [...text];
}

/** NFC-normalise and return the text if it is exactly one grapheme. */
export function singleChar(text: string): string | null {
  const nfc = text.normalize("NFC");
  return graphemes(nfc).length === 1 ? nfc : null;
}

export class KeyInputNormalizer {
  private down = new Set<string>();

  keydown(e: RawKeyEvent): InputAction {
    if (e.repeat) return { type: "ignore", reason: "repeat" };
    if (e.isComposing || e.key === "Dead" || e.key === "Process" || e.key === "Unidentified") {
      return { type: "compose" };
    }
    if (MODIFIER_KEYS.has(e.key)) return { type: "ignore", reason: "modifier" };
    if (e.key === "Escape") return { type: "pause" };

    const altgr = e.getModifierState?.("AltGraph") ?? false;
    // Ctrl/Meta combos belong to the browser and OS (Ctrl+R, Cmd+Tab…).
    // On Windows AltGr is reported as Ctrl+Alt, which is not a shortcut.
    if (e.metaKey || ((e.ctrlKey || e.altKey) && !altgr)) {
      // macOS Option produces characters (e.g. Option+…); allow Alt-only if it typed one.
      if (!(e.altKey && !e.ctrlKey && !e.metaKey && singleChar(e.key))) return { type: "ignore", reason: "shortcut" };
    }

    const char = singleChar(e.key);
    if (!char) return { type: "ignore", reason: "control" }; // Tab, Enter, arrows, Backspace…

    const id = e.code || `key:${e.key}`;
    if (this.down.has(id)) return { type: "ignore", reason: "held" };
    this.down.add(id);
    return {
      type: "char",
      char,
      code: e.code,
      shift: e.shiftKey,
      altgr,
      capsLock: e.getModifierState?.("CapsLock") ?? false,
    };
  }

  keyup(e: { code: string; key: string }): void {
    this.down.delete(e.code || `key:${e.key}`);
  }

  /** Forget held keys, e.g. on blur, when keyup events can be lost. */
  reset(): void {
    this.down.clear();
  }
}

/** Characters from a finished composition (dead key / IME), one per grapheme. */
export function compositionChars(data: string): string[] {
  return graphemes(data.normalize("NFC"));
}
