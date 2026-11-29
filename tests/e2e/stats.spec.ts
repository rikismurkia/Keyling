import { expect, test, type Page } from "@playwright/test";
import { onboard, typeCorrect } from "./helpers";

async function home(page: Page) {
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await page.getByRole("button", { name: "Į pradžią" }).click();
}

/** Types the visible words of the speed test; `wrongEvery` makes every n-th word wrong. */
async function typeWords(page: Page, n: number, wrongEvery = 0) {
  const input = page.getByTestId("st-input");
  for (let i = 0; i < n; i++) {
    const word = (await page.locator(".kl-st-words span.is-current").textContent()) ?? "";
    const typed = wrongEvery && (i + 1) % wrongEvery === 0 ? `${word}x` : word;
    await input.pressSequentially(typed);
    await input.press("Space");
  }
}

test("one-minute speed test scores words and saves the result", async ({ page }) => {
  await page.clock.install();
  await onboard(page);
  await home(page);
  await page.getByTestId("speed-test").click();
  await expect(page.getByTestId("st-timer")).toHaveText("1:00");
  await typeWords(page, 12, 4);
  await expect(page.locator(".kl-st-words span.is-bad")).toHaveCount(3);
  // Backspace fixes the current word before it is submitted.
  const input = page.getByTestId("st-input");
  await input.pressSequentially("zz");
  await expect(input).toHaveClass(/is-wrong/);
  await input.press("Backspace");
  await input.press("Backspace");
  await expect(input).not.toHaveClass(/is-wrong/);

  await page.clock.runFor(61_000);
  await expect(page.getByTestId("st-result")).toBeVisible();
  await expect(page.getByTestId("st-result")).toContainText("Teisingi žodžiai");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  const t = saved.profiles[0].speedTests[0];
  expect(t.wordsCorrect).toBe(9);
  expect(t.wordsWrong).toBe(3);
  expect(t.wpm).toBeGreaterThan(0);
  await expect(page.getByTestId("st-wpm")).toHaveText(String(t.wpm));
});

test("statistics show totals, the key map and history; the leaderboard ranks profiles", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 40);
  await home(page);
  await page.getByTestId("stats").click();
  await expect(page.getByTestId("stats-tiles")).toContainText("Praktikos laikas");
  await expect(page.getByTestId("keymap").locator(".kl-key.has-heat").first()).toBeVisible();
  await expect(page.getByTestId("history").locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Atgal" }).click();

  // Two profiles with stored tests.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    const rec = (wpm: number) => ({ at: Date.now() - wpm, language: "lt", layoutId: "lt-numeric", durationMs: 60000, wpm, cpm: wpm * 5, accuracy: 0.96, keysCorrect: wpm * 5, keysWrong: 4, wordsCorrect: wpm, wordsWrong: 2 });
    s.profiles[0].speedTests = [rec(31), rec(35)];
    s.profiles.push({ ...s.profiles[0], id: "p2", name: "Jonas", avatar: "owl", speedTests: [rec(48)] });
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
  await page.getByTestId("leaderboard-btn").click();
  const rows = page.getByTestId("leaderboard").locator("li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Jonas");
  await expect(rows.nth(0)).toContainText("48");
  await expect(rows.nth(1)).toContainText("35");
  await expect(rows.nth(1)).toHaveClass(/is-me/);
  await page.getByRole("button", { name: "anglų" }).click();
  await expect(page.getByTestId("lb-empty")).toBeVisible();
});
