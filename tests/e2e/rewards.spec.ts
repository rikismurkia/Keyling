import { expect, test } from "@playwright/test";
import { onboard, typeCorrect } from "./helpers";

test("first segment earns an achievement and the leaf can be worn", async ({ page }) => {
  await onboard(page);
  await typeCorrect(page, 200, 20);
  await expect(page.getByTestId("earned")).toContainText("Naujas pasiekimas");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await expect(page.getByTestId("earned")).toBeVisible();
  await page.getByRole("button", { name: "Į pradžią" }).click();

  await page.getByTestId("wardrobe").click();
  await expect(page.getByTestId("ach-firstSegment")).toHaveClass(/is-done/);
  await expect(page.getByTestId("item-crown")).toBeDisabled();
  await page.getByTestId("item-leaf").click();
  await expect(page.getByTestId("item-leaf")).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles[0].rewards.equipped.hat).toBe("leaf");
  expect(saved.profiles[0].rewards.earned).toContain("firstSegment");
});

test("rewards can be switched off", async ({ page }) => {
  await onboard(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await page.getByRole("button", { name: "Į pradžią" }).click();
  await page.getByRole("button", { name: "Nustatymai" }).click();
  await page.getByTestId("tab-comfort").click();
  await page.getByLabel("Rodyti pasiekimus ir apdovanojimus").uncheck();
  await page.getByRole("button", { name: "Baigti", exact: true }).click();
  await expect(page.getByTestId("wardrobe")).toHaveCount(0);
});
