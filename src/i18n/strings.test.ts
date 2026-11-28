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
