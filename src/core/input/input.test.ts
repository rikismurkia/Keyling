import { describe, expect, it } from "vitest";
import { ltNumeric, usQwerty } from "../layouts/layouts";
import { LayoutMismatchDetector } from "./layoutMismatch";
import { compositionChars, KeyInputNormalizer, type RawKeyEvent } from "./normalize";

function ev(key: string, code: string, extra: Partial<RawKeyEvent> & { altgr?: boolean; caps?: boolean } = {}): RawKeyEvent {
  const { altgr = false, caps = false, ...rest } = extra;
  return {
    key,
    code,
    repeat: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    getModifierState: (m) => (m === "AltGraph" ? altgr : m === "CapsLock" ? caps : false),
    ...rest,
  };
}

describe("KeyInputNormalizer", () => {
  it("reports one char per physical press", () => {
    const n = new KeyInputNormalizer();
    expect(n.keydown(ev("f", "KeyF"))).toMatchObject({ type: "char", char: "f", code: "KeyF" });
    // A second keydown without keyup (some systems omit `repeat`) is ignored.
    expect(n.keydown(ev("f", "KeyF"))).toEqual({ type: "ignore", reason: "held" });
    n.keyup({ code: "KeyF", key: "f" });
    expect(n.keydown(ev("f", "KeyF"))).toMatchObject({ type: "char", char: "f" });
  });

  it("ignores auto-repeat", () => {
    const n = new KeyInputNormalizer();
    n.keydown(ev("j", "KeyJ"));
    for (let i = 0; i < 10; i++) expect(n.keydown(ev("j", "KeyJ", { repeat: true })).type).toBe("ignore");
  });

  it("uses the produced character, not the US meaning of the key", () => {
    const n = new KeyInputNormalizer();
    expect(n.keydown(ev("ą", "Digit1"))).toMatchObject({ type: "char", char: "ą", code: "Digit1" });
    expect(n.keydown(ev("Š", "Digit6", { shiftKey: true }))).toMatchObject({ char: "Š", shift: true });
  });

  it("treats Windows AltGr (Ctrl+Alt) as a character, not a shortcut", () => {
    const n = new KeyInputNormalizer();
    const a = n.keydown(ev("1", "Digit1", { ctrlKey: true, altKey: true, altgr: true }));
    expect(a).toMatchObject({ type: "char", char: "1", altgr: true });
  });

  it("leaves system shortcuts alone", () => {
    const n = new KeyInputNormalizer();
    expect(n.keydown(ev("r", "KeyR", { ctrlKey: true }))).toEqual({ type: "ignore", reason: "shortcut" });
    expect(n.keydown(ev("c", "KeyC", { metaKey: true }))).toEqual({ type: "ignore", reason: "shortcut" });
  });

  it("ignores modifiers and control keys, pauses on Escape, composes dead keys", () => {
    const n = new KeyInputNormalizer();
    expect(n.keydown(ev("Shift", "ShiftLeft")).type).toBe("ignore");
    expect(n.keydown(ev("CapsLock", "CapsLock")).type).toBe("ignore");
    expect(n.keydown(ev("Backspace", "Backspace")).type).toBe("ignore");
    expect(n.keydown(ev("Tab", "Tab")).type).toBe("ignore");
    expect(n.keydown(ev("Escape", "Escape"))).toEqual({ type: "pause" });
    expect(n.keydown(ev("Dead", "Quote"))).toEqual({ type: "compose" });
    expect(n.keydown(ev("a", "KeyA", { isComposing: true }))).toEqual({ type: "compose" });
  });

  it("handles space and caps lock state", () => {
    const n = new KeyInputNormalizer();
    expect(n.keydown(ev(" ", "Space"))).toMatchObject({ type: "char", char: " " });
    expect(n.keydown(ev("F", "KeyF", { caps: true }))).toMatchObject({ char: "F", capsLock: true });
  });

  it("normalises decomposed input to NFC", () => {
    const n = new KeyInputNormalizer();
    const decomposed = "ė"; // e + combining dot above = ė
    expect(n.keydown(ev(decomposed, "Digit4"))).toMatchObject({ char: "ė" });
    expect(compositionChars("ąb")).toEqual(["ą", "b"]);
  });

  it("forgets held keys on reset (blur)", () => {
    const n = new KeyInputNormalizer();
    n.keydown(ev("f", "KeyF"));
    n.reset();
    expect(n.keydown(ev("f", "KeyF")).type).toBe("char");
  });
});

describe("LayoutMismatchDetector", () => {
  it("suggests checking settings when keys consistently type other characters", () => {
    const d = new LayoutMismatchDetector(ltNumeric);
    // System is actually US: number row gives digits.
    const results = ["1", "2", "3", "4", "5"].map((c, i) => d.observe(`Digit${i + 1}`, c, false, false));
    expect(results).toEqual([false, false, false, false, true]);
    expect(d.observe("Digit6", "6", false, false)).toBe(false); // only once
  });

  it("stays quiet when the layout matches, including caps lock", () => {
    const d = new LayoutMismatchDetector(usQwerty);
    for (let i = 0; i < 20; i++) {
      expect(d.observe("KeyF", "f", false, false)).toBe(false);
      expect(d.observe("KeyJ", "J", false, false, true)).toBe(false);
    }
  });
});
