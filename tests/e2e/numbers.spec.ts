import { expect, test, type Page } from "@playwright/test";
import { finishSegment, onboard } from "./helpers";

const KEYS: Record<string, string> = { " ": "Space", ",": "Comma", ".": "Period", "/": "Slash", ";": "Semicolon" };

const LT_CODES: Record<string, string> = { ą: "Digit1", č: "Digit2", ę: "Digit3", ė: "Digit4", į: "Digit5", š: "Digit6", ų: "Digit7", ū: "Digit8", ž: "Equal" };

/** Lithuanian letters: the test keyboard is US, so send the key value the LT layout would produce. */
async function pressLt(page: Page, c: string) {
  const code = LT_CODES[c.toLowerCase()] ?? "";
  await page.getByTestId("play-area").evaluate((el, [key, code, shift]) => {
    for (const type of ["keydown", "keyup"]) el.dispatchEvent(new KeyboardEvent(type, { key, code, shiftKey: shift === "1", bubbles: true }));
  }, [c, code, c !== c.toLowerCase() ? "1" : "0"] as const);
}

async function typeBlock(page: Page): Promise<boolean> {
  const el = page.locator(".kl-block.is-current span");
  if (!(await el.count())) return false;
  const c = ((await el.textContent()) ?? "").replace("␣", " ");
  if (KEYS[c]) await page.keyboard.press(KEYS[c]!);
  else if (/\d/.test(c)) await page.keyboard.press(`Digit${c}`);
  else if (/[^\x00-\x7f]/.test(c)) await pressLt(page, c);
  else if (c !== c.toLowerCase()) await page.keyboard.press(`Shift+Key${c}`);
  else await page.keyboard.press(`Key${c.toUpperCase()}`);
  return true;
}

/** Everything before the digits unlocked and mastered; exercises in the layout's own language. */
async function seedBeforeNumbers(page: Page) {
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    const pr = s.profiles[0];
    const lt = pr.settings.layoutId === "lt-numeric";
    const unlocked = [..."fj dkslaghiertuonvmcwybp", ";", ...(lt ? [..."ėšųūįąžčę"] : []), "⇧", ",", ".", "x", "q", "z", "/"];
    const good = { attempts: 60, firstTryCorrect: 60, misses: 0, recent: Array(20).fill(1), smoothedMs: 150, timedSamples: 50, reactionMs: null, lastPracticed: 0, stableSegments: 4, introducedAt: -100 };
    pr.progress[pr.settings.layoutId] = { layoutId: pr.settings.layoutId, unlocked, keys: Object.fromEntries(unlocked.map((c) => [c, good])), segmentCount: 40, recentCpm: [300] };
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
}

async function goHome(page: Page) {
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await page.locator(".kl-card-actions .kl-btn").first().click();
  await page.getByTestId("journey").waitFor();
}

test("Lithuanian layout: the first number lesson explains AltGr and digits can be typed", async ({ page }) => {
  await onboard(page);
  await finishSegment(page);
  await goHome(page);
  await seedBeforeNumbers(page);
  await expect(page.getByTestId("region-name")).toHaveText("Didžiųjų raidžių pajūris");
  await expect(page.locator(".kl-stop.region-numbers")).toHaveCount(5);
  await page.getByTestId("continue").click();
  await page.getByTestId("play-area").waitFor();
  for (let i = 0; i < 300 && !(await page.locator("#seg-title").count()); i++) {
    if (!(await typeBlock(page))) await page.waitForTimeout(40);
    await page.waitForTimeout(35);
  }
  await expect(page.locator(".kl-unlock")).toContainText("4 7");
  await page.locator("[data-primary]").click();
  await expect(page.locator("#newkey-title")).toBeVisible();
  await expect(page.getByTestId("altgr-note")).toBeVisible();
  // The AltGr key is raised on the keyboard together with the new keys.
  await expect(page.locator(".kl-newkey .kl-key.is-mod", { hasText: "AltGr" })).toHaveCount(1);
  await page.locator("[data-primary]").click();
  // Digits now come as numbers; the hint names AltGr.
  let sawDigit = false;
  for (let i = 0; i < 120 && !(await page.locator("#seg-title").count()); i++) {
    const c = (await page.locator(".kl-block.is-current span").textContent().catch(() => "")) ?? "";
    if (/\d/.test(c)) {
      sawDigit = true;
      await expect(page.getByTestId("finger-hint")).toContainText("AltGr");
    }
    await typeBlock(page);
    await page.waitForTimeout(30);
    if (sawDigit && i > 20) break;
  }
  expect(sawDigit).toBe(true);
});

test("US layout: number lesson has no AltGr note", async ({ page }) => {
  await onboard(page, { ui: "en" });
  await finishSegment(page);
  await goHome(page);
  await seedBeforeNumbers(page);
  await page.getByTestId("continue").click();
  await page.getByTestId("play-area").waitFor();
  for (let i = 0; i < 300 && !(await page.locator("#seg-title").count()); i++) {
    if (!(await typeBlock(page))) await page.waitForTimeout(40);
    await page.waitForTimeout(35);
  }
  await page.locator("[data-primary]").click();
  await expect(page.locator("#newkey-title")).toBeVisible();
  await expect(page.getByTestId("altgr-note")).toHaveCount(0);
});
