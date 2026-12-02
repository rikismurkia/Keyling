import { expect, test } from "@playwright/test";
import { codeFor, currentChar, onboard } from "./helpers";

// The last key of a segment is released while the interlude dialog has focus.
// That key must still count on its first press in the next segment.
test("the first press after a segment break always counts", async ({ page }) => {
  test.setTimeout(90_000);
  await onboard(page);
  for (let seg = 0; seg < 3; seg++) {
    let last = "";
    for (let i = 0; i < 150; i++) {
      if (await page.locator("#seg-title").count()) break;
      const c = await currentChar(page);
      if (c === null) { await page.waitForTimeout(50); continue; }
      last = c;
      await page.keyboard.press(codeFor(c));
      await page.waitForTimeout(30);
    }
    await expect(page.locator("#seg-title")).toBeVisible();
    await page.waitForTimeout(600);
    await page.keyboard.press(seg % 2 ? "Enter" : "Space");
    if (await page.locator("#newkey-title").count()) {
      await page.getByRole("button", { name: "Pradėti" }).click();
    }
    await expect(page.locator("[role=dialog]")).toHaveCount(0);
    const before = await currentChar(page);
    const accBefore = await page.locator(".kl-hud-acc").textContent();
    // Press the key that ended the previous segment: it is either right (the block goes)
    // or wrong (accuracy drops), but never silently swallowed.
    await page.keyboard.press(codeFor(last));
    if (before === last) {
      await expect(page.locator(".kl-block.is-gone")).toHaveCount(1);
    } else {
      await expect(page.locator(".kl-hud-acc")).not.toHaveText(accBefore ?? "");
    }
    // Finish this segment for the next round.
  }
});
