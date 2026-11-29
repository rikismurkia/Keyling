import { expect, test } from "@playwright/test";
import { finishSegment, onboard } from "./helpers";

async function goHome(page: import("@playwright/test").Page) {
  await page.locator(".kl-overlay .kl-btn").nth(1).click(); // end session
  await page.locator(".kl-card-actions .kl-btn").first().click(); // home
  await page.getByTestId("journey").waitFor();
}

test("the home screen shows the journey: where you are and the next stop", async ({ page }) => {
  await onboard(page);
  await finishSegment(page);
  await goHome(page);
  await expect(page.getByTestId("region-name")).toHaveText("Atraminė pieva");
  await expect(page.getByTestId("stop-0")).toHaveClass(/is-current/);
  await expect(page.getByTestId("stop-0")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("stop-1")).toHaveClass(/is-next/);
  await expect(page.getByTestId("stop-2")).toHaveClass(/is-locked/);
  // The map is a real list, readable without the picture.
  await expect(page.getByRole("list", { name: "Kelionės žemėlapis" }).getByRole("listitem")).toHaveCount(20);
  await expect(page.getByTestId("stop-0")).toContainText("Tu esi čia");
});

test("the journey follows saved progress across regions", async ({ page }) => {
  await onboard(page);
  await finishSegment(page);
  await goHome(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    const p = s.profiles[0].progress["lt-numeric"];
    p.unlocked = ["f", "j", " ", "d", "k", "s", "l", "a", ";", "g", "h", "e", "i"];
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
  await expect(page.getByTestId("region-name")).toHaveText("Tolimųjų klavišų giria");
  await expect(page.getByTestId("stop-5")).toHaveClass(/is-current/);
  await expect(page.getByTestId("stop-4")).toHaveClass(/is-done/);
  await expect(page.getByTestId("stop-6")).toHaveClass(/is-next/);
});
