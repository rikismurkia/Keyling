import { describe, expect, it } from "vitest";
import { STRINGS, translator } from "./strings";

describe("ui strings", () => {
  it("every language has every key, with the same placeholders", () => {
    const keys = Object.keys(STRINGS.lt) as (keyof typeof STRINGS.lt)[];
    for (const [lang, table] of Object.entries(STRINGS)) {
      for (const k of keys) {
        const v = (table as Record<string, string>)[k];
        expect(v, `${lang}.${k}`).toBeTruthy();
        const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
        expect(ph(v!), `${lang}.${k}`).toEqual(ph(STRINGS.lt[k]));
      }
    }
  });

  it("fills placeholders", () => {
    expect(translator("en")("keysLearned", { n: 2, total: 30 })).toBe("2 of 30 keys");
    expect(translator("lt")("pressKey", { key: "F" })).toBe("Spausk F");
  });
});

import { ACHIEVEMENTS, ITEMS } from "../core/rewards/rewards";

describe("reward strings", () => {
  it("every achievement and item has a name in both languages", () => {
    for (const lang of ["lt", "en"] as const) {
      const s = STRINGS[lang] as Record<string, string>;
      for (const a of ACHIEVEMENTS) {
        expect(s[`ach_${a.id}`], `${lang} ach_${a.id}`).toBeTruthy();
        expect(s[`ach_${a.id}_how`], `${lang} ach_${a.id}_how`).toBeTruthy();
      }
      for (const i of ITEMS) expect(s[`item_${i.id}`], `${lang} item_${i.id}`).toBeTruthy();
    }
  });
});
