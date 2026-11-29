import { describe, expect, it } from "vitest";
import { expectedChar, findStroke, layoutChars, LAYOUTS, ltNumeric, modifierCodes, usQwerty } from "./layouts";

describe("layouts", () => {
  it("have unique key codes and every learning-order char is typable", () => {
    for (const layout of LAYOUTS) {
      const codes = layout.keys.map((k) => k.code);
      expect(new Set(codes).size).toBe(codes.length);
      const chars = layoutChars(layout);
      // "⇧" is the capitals token: it needs a Shift key and an upper case for every letter.
      for (const group of layout.learningOrder)
        for (const c of group) {
          if (c === "⇧") {
            expect(layout.keys.some((k) => k.code === "ShiftLeft")).toBe(true);
            continue;
          }
          expect(chars.has(c), `${layout.id}: ${c}`).toBe(true);
          if (c.toUpperCase() !== c) expect(chars.has(c.toUpperCase()), `${layout.id}: ${c.toUpperCase()}`).toBe(true);
        }
      const order = layout.learningOrder.flat();
      expect(new Set(order).size).toBe(order.length);
    }
  });

  it("starts with F, J and the space bar", () => {
    for (const layout of LAYOUTS) expect(layout.learningOrder[0]).toEqual(["f", "j", " "]);
  });

  it("LT numeric matches xkb lt(basic) on the number row", () => {
    const row = ["ą", "č", "ę", "ė", "į", "š", "ų", "ū", "„", "“"];
    row.forEach((c, i) => {
      const code = `Digit${(i + 1) % 10}`;
      expect(expectedChar(ltNumeric, code, false, false)).toBe(c);
      expect(expectedChar(ltNumeric, code, false, true)).toBe(String((i + 1) % 10));
    });
    expect(expectedChar(ltNumeric, "Equal", false, false)).toBe("ž");
    expect(expectedChar(ltNumeric, "Equal", true, false)).toBe("Ž");
    expect(expectedChar(ltNumeric, "Digit1", true, false)).toBe("Ą");
    expect(expectedChar(ltNumeric, "KeyQ", false, false)).toBe("q");
  });

  it("finds strokes with modifiers on the opposite hand", () => {
    const S = findStroke(ltNumeric, "Š")!;
    expect(S.key.code).toBe("Digit6");
    expect(S.level).toBe("shift");
    expect(modifierCodes(S)).toEqual(["ShiftLeft"]); // Digit6 is a right-hand key
    const one = findStroke(ltNumeric, "1")!;
    expect(one.level).toBe("altgr");
    expect(modifierCodes(one)).toEqual(["AltRight"]);
    expect(findStroke(usQwerty, "1")!.level).toBe("base");
    expect(findStroke(usQwerty, "ą")).toBeNull();
  });

  it("assigns the conventional fingers to home keys", () => {
    const f = (c: string) => findStroke(usQwerty, c)!.key.finger;
    expect([f("a"), f("s"), f("d"), f("f"), f("j"), f("k"), f("l"), f(";")]).toEqual([
      "L5", "L4", "L3", "L2", "R2", "R3", "R4", "R5",
    ]);
    expect(findStroke(usQwerty, "f")!.key.homing).toBe(true);
  });
});
