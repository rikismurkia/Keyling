import { describe, expect, it } from "vitest";
import { ltNumeric, usQwerty } from "../layouts/layouts";
import { checkCompatibility, teachingOrder } from "./compat";
import { en, lt } from "./languages";

describe("languages", () => {
  it("word lists only use the language's letters", () => {
    for (const lang of [en, lt]) {
      const letters = new Set(lang.letters);
      for (const w of lang.words) {
        expect(w.length).toBeGreaterThan(0);
        for (const c of w) expect(letters.has(c), `${lang.id}: "${w}" has ${c}`).toBe(true);
      }
    }
  });

  it("explains that US QWERTY cannot type Lithuanian letters", () => {
    const res = checkCompatibility(usQwerty, lt);
    expect(res.ok).toBe(false);
    expect(res.missing).toEqual(expect.arrayContaining(["ą", "ž"]));
    expect(res.suggestions).toContain("lt-numeric");
    expect(checkCompatibility(ltNumeric, en).ok).toBe(true);
    expect(checkCompatibility(ltNumeric, lt).ok).toBe(true);
  });

  it("teaching order skips letters the language does not use", () => {
    const ltOrder = teachingOrder(ltNumeric, lt).flat();
    expect(ltOrder).not.toContain("q");
    expect(ltOrder).not.toContain("w");
    expect(ltOrder).toContain("ė");
    for (const c of lt.letters) expect(ltOrder).toContain(c);
    const enOrder = teachingOrder(ltNumeric, en).flat();
    expect(enOrder).not.toContain("ė");
    expect(enOrder).toContain("q");
    expect(teachingOrder(usQwerty, en)[0]).toEqual(["f", "j", " "]);
  });
});
