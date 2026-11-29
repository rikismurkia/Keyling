import { expect, test, type Page } from "@playwright/test";
import { finishSegment, onboard } from "./helpers";

async function goHome(page: Page) {
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await page.locator(".kl-card-actions .kl-btn").first().click();
  await page.getByTestId("journey").waitFor();
}

const KEYS: Record<string, string> = { " ": "Space", ",": "Comma", ".": "Period" };

test("sentences are locked for a beginner and explain why", async ({ page }) => {
  await onboard(page);
  await finishSegment(page);
  await goHome(page);
  await expect(page.getByTestId("sentences")).toBeDisabled();
  await expect(page.locator("#sentences-note")).toBeVisible();
});

test("sentence mode: whole sentences from unlocked keys, statistics kept, no unlocks", async ({ page }) => {
  await onboard(page, { ui: "en" });
  await finishSegment(page);
  await goHome(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    const pr = s.profiles[0];
    const layout = pr.settings.layoutId;
    pr.progress[layout].unlocked = [..."fj dkslaghiertuonvmcwybp", ";"];
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
  await expect(page.getByTestId("sentences")).toBeEnabled();
  await page.getByTestId("sentences").click();
  await page.getByTestId("play-area").waitFor();
  const line = page.getByTestId("sentence-line");
  await expect(line).not.toBeEmpty();
  const first = (await line.textContent())!;
  // Shift and the full stop are still locked: lower case, no marks.
  expect(first).toBe(first.toLowerCase());
  expect(first).not.toMatch(/[.,?]/);
  expect(first.trim().split(" ").length).toBeGreaterThan(2);
  for (let i = 0; i < 200; i++) {
    if (await page.locator("#seg-title").count()) break;
    const el = page.locator(".kl-block.is-current span");
    if (!(await el.count())) { await page.waitForTimeout(40); continue; }
    const c = ((await el.textContent()) ?? "").replace("␣", " ");
    await page.keyboard.press(KEYS[c] ?? `Key${c.toUpperCase()}`);
    await page.waitForTimeout(25);
  }
  await expect(page.locator("#seg-title")).toHaveText(/Sentences/);
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await expect(page.locator("#results-title")).toBeVisible();
  const saved = await page.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem("keyling:save")!).profiles[0];
    return { last: pr.sessions[pr.sessions.length - 1], unlocked: pr.progress[pr.settings.layoutId].unlocked.length };
  });
  expect(saved.last.content).toBe("sentences");
  expect(saved.last.correct).toBeGreaterThan(40);
  expect(saved.unlocked).toBe(25);
});
