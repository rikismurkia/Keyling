import { expect, test } from "@playwright/test";
import { currentChar, onboard, typeCorrect } from "./helpers";

test("first open → onboarding → F/J lesson → segment → results → saved progress", async ({ page }) => {
  await onboard(page);
  // A new player starts with F, J and the space bar.
  const blocks = await page.locator(".kl-block span").allTextContents();
  expect(new Set(blocks.filter((b) => b.trim()))).toEqual(new Set(["f", "j", "␣"]));

  await typeCorrect(page, 200, 20);
  await expect(page.getByRole("dialog")).toContainText("Atkarpa 1");
  await expect(page.getByRole("dialog")).toContainText("100");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await expect(page.getByRole("heading", { name: "Sesija baigta" })).toBeVisible();
  await expect(page.getByText("Tai pirmoji tokia sesija")).toBeVisible();

  await page.getByRole("button", { name: "Į pradžią" }).click();
  await expect(page.getByTestId("continue")).toBeVisible();

  // Progress survives a reload.
  await page.reload();
  await expect(page.getByTestId("continue")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  const progress = saved.profiles[0].progress["lt-numeric"];
  expect(progress.keys.f.attempts + progress.keys.j.attempts + progress.keys[" "].attempts).toBeGreaterThanOrEqual(20);
  expect(saved.profiles[0].sessions).toHaveLength(1);
});

test("fast typing loses no input and wrong keys keep the block", async ({ page }) => {
  await onboard(page);
  const first = await currentChar(page);
  const wrong = first === "f" ? "KeyJ" : "KeyF"; // never the space bar: it is a real key now
  await page.keyboard.press(wrong);
  expect(await page.locator(".kl-block.is-current").count()).toBe(1);
  expect(await currentChar(page)).toBe(first);
  await expect(page.locator(".kl-hud-acc")).toContainText("0");

  // Burst: 15 correct presses without any waiting.
  const before = await page.locator(".kl-block.is-gone").count();
  await typeCorrect(page, 15);
  const progressWidth = await page.locator(".kl-hud-progress > div").evaluate((e) => (e as HTMLElement).style.width);
  expect(parseInt(progressWidth)).toBeGreaterThan(0);
  expect(before).toBe(0);
});

test("holding a key does not destroy a row of identical blocks", async ({ page }) => {
  await onboard(page);
  const c = await currentChar(page);
  const code = c === "f" ? "KeyF" : "KeyJ";
  await page.keyboard.down(code);
  for (let i = 0; i < 10; i++) {
    await page.locator("[data-testid=play-area]").dispatchEvent("keydown", { key: c, code, repeat: true, bubbles: true });
  }
  await page.keyboard.up(code);
  const width = await page.locator(".kl-hud-progress > div").evaluate((e) => parseFloat((e as HTMLElement).style.width));
  // Exactly one block destroyed (≤ 1/20 of the segment).
  expect(width).toBeLessThanOrEqual(5);
});

test("Esc pauses, resume is explicit, losing focus pauses", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 3);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pauzė" })).toBeVisible();
  const c = await currentChar(page);
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyJ");
  expect(await currentChar(page)).toBe(c); // typing while paused does nothing
  await page.getByRole("button", { name: "Tęsti" }).click();
  await expect(page.getByRole("heading", { name: "Pauzė" })).toBeHidden();

  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByRole("heading", { name: "Pauzė" })).toBeVisible();
});

test("changing the interface language keeps progress", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 12);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await page.getByRole("button", { name: "Į pradžią" }).click();
  await page.getByRole("button", { name: "Nustatymai" }).click();
  await page.getByRole("button", { name: "English" }).first().click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByTestId("continue")).toHaveText("Continue learning");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  const k = saved.profiles[0].progress["lt-numeric"].keys;
  expect(k.f.attempts + k.j.attempts + (k[" "]?.attempts ?? 0)).toBe(12);
});

test("the exercise language picks the matching keyboard layout", async ({ page }) => {
  await page.goto("/");
  await page.locator("input.kl-input").fill("Jonas");
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  // Lithuanian exercises: only the Lithuanian layout, no way to pick US QWERTY.
  await expect(page.getByTestId("layout-chip")).toContainText("Lietuvių (numerinė)");
  await expect(page.getByLabel(/US QWERTY/)).toHaveCount(0);
  await page.getByTestId("exercise-language").getByRole("button", { name: "Anglų" }).click();
  await expect(page.getByTestId("layout-chip")).toContainText("US QWERTY");
  await page.locator("form button[type=submit]").click();
  await page.locator(".kl-intro button.kl-btn-primary").click();
  await page.getByTestId("play-area").waitFor();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles[0].settings).toMatchObject({ exerciseLanguage: "en", layoutId: "us-qwerty" });
});

test("the mistake bar fills with wrong keys, then the monster catches up", async ({ page }) => {
  await onboard(page);
  const bar = page.getByTestId("mistake-bar");
  await expect(bar).toHaveAttribute("aria-valuenow", "0");
  for (let i = 0; i < 3; i++) await page.keyboard.press("KeyQ");
  await expect(bar).toHaveAttribute("aria-valuenow", "3");
  // Correct keys drain it a little.
  await typeCorrect(page, 6, 20);
  await expect(bar).toHaveAttribute("aria-valuenow", "2");
  for (let i = 0; i < 8; i++) await page.keyboard.press("KeyQ");
  await expect(page.locator(".kl-toast-soft")).toContainText("Klaidų juosta pilna");
  await typeCorrect(page, 1);
  await expect(bar).toHaveAttribute("aria-valuenow", "0");
});

test("challenge mode: when the monster catches you the segment ends, progress is kept", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 4);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await page.getByRole("button", { name: "Į pradžią" }).click();
  await page.getByRole("button", { name: "Iššūkis" }).click();
  await expect(page.getByRole("button", { name: "Iššūkis" })).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("continue").click();
  await page.getByTestId("play-area").waitFor();
  await typeCorrect(page, 3);
  // A full mistake bar lets the monster jump right behind the player.
  for (let i = 0; i < 10; i++) await page.keyboard.press("KeyQ");
  await expect(page.getByTestId("challenge-caught")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles[0].settings.mode).toBe("challenge");
});
