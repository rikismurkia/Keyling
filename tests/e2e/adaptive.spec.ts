import { expect, test } from "@playwright/test";
import { codeFor, finishSegment, onboard } from "./helpers";

test("a new key is introduced with its finger after stable practice", async ({ page }) => {
  test.setTimeout(90_000);
  await onboard(page);
  let introduced = false;
  for (let seg = 0; seg < 5 && !introduced; seg++) {
    await finishSegment(page);
    await expect(page.locator("#seg-title")).toBeVisible();
    if (seg === 0) await expect(page.getByRole("dialog")).toContainText("Iki naujo klavišo: D K");
    await page.getByRole("button", { name: "Tęsti" }).click();
    introduced = (await page.locator("#newkey-title").count()) > 0;
  }
  expect(introduced).toBe(true);
  await expect(page.locator("#newkey-title")).toContainText("D");
  await expect(page.getByRole("dialog")).toContainText("kairės didysis");
  await page.getByRole("button", { name: "Pradėti" }).click();
  const chars = new Set((await page.locator(".kl-block span").allTextContents()).map((s) => s.trim()));
  expect([...chars].every((c) => ["f", "j", "␣", "d", "k"].includes(c))).toBe(true);
  expect(chars.has("d") || chars.has("k")).toBe(true);
});

test("skill check unlocks what the player already knows", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.locator("input.kl-input").fill("Rūta");
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  await page.getByLabel("Jau šiek tiek moku: trumpas patikrinimas").check();
  await page.locator("form button[type=submit]").click();
  await page.locator(".kl-intro button.kl-btn-primary").click();
  await page.getByRole("button", { name: "Pradėti patikrinimą" }).click();
  const area = page.getByTestId("placement-area");
  // Pass the first four steps, then hesitate on the fifth.
  for (let i = 0; i < 300; i++) {
    if (await page.getByTestId("placement-result").count()) break;
    const step = await page.locator(".kl-placement .kl-muted").first().textContent();
    const slow = step?.startsWith("Žingsnis 5");
    const c = (await area.locator("span.is-current").textContent()) ?? "";
    await page.keyboard.press(codeFor(c === "␣" ? " " : c));
    await page.waitForTimeout(slow ? 1500 : 60);
  }
  await expect(page.getByTestId("placement-result")).toContainText("Atrakinta klavišų: 9");
  await page.getByRole("button", { name: "Tęsti mokymąsi" }).click();
  await page.getByTestId("play-area").waitFor();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles[0].placementPending).toBe(false);
  expect(saved.profiles[0].progress["lt-numeric"].unlocked).toEqual(["f", "j", " ", "d", "k", "s", "l", "a", ";"]);
});
