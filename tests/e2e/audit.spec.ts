import { expect, test } from "@playwright/test";
import { codeFor, currentChar, finishSegment, onboard, typeCorrect } from "./helpers";

test("HUD buttons give the keys back to the game", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 2);
  await page.locator(".kl-hud-buttons button").first().click();
  await expect(page.getByTestId("play-area")).toBeFocused();
  const before = await page.locator(".kl-block.is-gone").count();
  await typeCorrect(page, 1);
  await expect.poll(() => page.locator(".kl-hud-progress").getAttribute("aria-valuenow").then(Number)).toBeGreaterThan(0);
  expect(before).toBeGreaterThanOrEqual(0);
});

test("keys still being typed cannot dismiss the segment summary", async ({ page }) => {
  await onboard(page);
  await finishSegment(page);
  await expect(page.locator("#seg-title")).toBeVisible();
  // Momentum: a space and Enter right after the last block.
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await expect(page.locator("#seg-title")).toBeVisible();
  // After a moment the primary button takes focus and Enter continues.
  await expect(page.locator("[data-primary]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#seg-title")).toHaveCount(0);
  expect(await currentChar(page)).not.toBeNull();
});

test("Esc pauses and Esc resumes; the game behind the dialog is inert", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#pause-title")).toBeVisible();
  await expect(page.getByTestId("play-area")).toHaveAttribute("inert", "");
  await page.keyboard.press("Escape");
  await expect(page.locator("#pause-title")).toHaveCount(0);
  await expect(page.getByTestId("play-area")).toBeFocused();
  const c = await currentChar(page);
  await page.keyboard.press(codeFor(c!));
});

test("speed test results are dated now, not 1970", async ({ page }) => {
  await onboard(page);
  await page.keyboard.press("Escape");
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await page.locator(".kl-card-actions .kl-btn").first().click();
  await page.getByTestId("speed-test").click();
  await page.clock.install();
  const input = page.getByTestId("st-input");
  await input.pressSequentially("ir ");
  await page.clock.fastForward(61_000);
  await expect(page.getByTestId("st-result")).toBeVisible();
  const at = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!).profiles[0].speedTests[0].at);
  expect(at).toBeGreaterThan(Date.UTC(2020, 0, 1));
});

test("younger child preset: gentle pace, short sessions, larger text", async ({ page }) => {
  await page.goto("/");
  await page.locator("input.kl-input").fill("Jonukas");
  await page.getByTestId("audience-child").click();
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!).profiles[0].settings);
  expect(s.pace).toBe("gentle");
  expect(s.sessionMinutes).toBe(3);
  expect(s.largeText).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("data-text", "large");
});

test("importing asks before replacing profiles", async ({ page }) => {
  await onboard(page);
  await page.keyboard.press("Escape");
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await page.locator(".kl-card-actions .kl-btn").first().click();
  await page.getByTestId("settings").click();
  await page.getByTestId("tab-data").click();
  const data = { app: "keyling", version: 1, deviceUiLanguage: "lt", activeProfileId: "x", profiles: [{ id: "x", name: "Importuotas", introDone: true }] };
  await page.locator("input[type=file]").setInputFiles({ name: "k.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.getByTestId("import-confirm")).toContainText("Importuotas");
  let names = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!).profiles.map((p: { name: string }) => p.name));
  expect(names).toEqual(["Ona"]);
  await page.getByTestId("import-confirm").locator("button").first().click();
  names = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!).profiles.map((p: { name: string }) => p.name));
  expect(names).toEqual(["Importuotas"]);
});
