import { expect, test } from "@playwright/test";
import { onboard } from "./helpers";

async function toSettings(page: import("@playwright/test").Page) {
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Baigti sesiją" }).click();
  await page.getByRole("button", { name: "Į pradžią" }).click();
  await page.getByRole("button", { name: "Nustatymai" }).click();
}

test("a profile can be renamed, get a new avatar and be deleted", async ({ page }) => {
  await onboard(page, { name: "Ona" });
  await toSettings(page);
  const section = page.getByTestId("profile-section");
  await section.getByRole("textbox").fill("Onutė");
  await section.getByRole("button", { name: "Pelėda" }).click();
  await page.reload();
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles[0]).toMatchObject({ name: "Onutė", avatar: "owl" });

  // A second profile; deleting it returns to the first one.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    s.profiles.push({ ...s.profiles[0], id: "p2", name: "Jonas" });
    s.activeProfileId = "p2";
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
  await page.getByRole("button", { name: "Nustatymai" }).click();
  await page.getByRole("button", { name: "Ištrinti profilį" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Jonas");
  await page.getByRole("button", { name: "Ne" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Ištrinti profilį" }).click();
  await page.getByRole("button", { name: "Taip, ištrinti" }).click();
  await expect(page.getByTestId("continue")).toBeVisible();
  saved = await page.evaluate(() => JSON.parse(localStorage.getItem("keyling:save")!));
  expect(saved.profiles.map((p: { name: string }) => p.name)).toEqual(["Onutė"]);
  expect(saved.activeProfileId).toBe(saved.profiles[0].id);

  // Deleting the last profile opens onboarding.
  await page.getByRole("button", { name: "Nustatymai" }).click();
  await page.getByRole("button", { name: "Ištrinti profilį" }).click();
  await page.getByRole("button", { name: "Taip, ištrinti" }).click();
  await expect(page.locator("input.kl-input")).toBeVisible();
});

test("the game is installable and opens offline", async ({ page, context }) => {
  await page.goto("/");
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href;
    return (await fetch(href)).json();
  });
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("input.kl-input")).toBeVisible();
  await context.setOffline(false);
});

test("the top bar reaches every screen and switches players without scrolling", async ({ page }) => {
  await onboard(page, { name: "Ona" });
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("keyling:save")!);
    s.profiles.push({ ...s.profiles[0], id: "p2", name: "Jonas", avatar: "robot" });
    localStorage.setItem("keyling:save", JSON.stringify(s));
  });
  await page.reload();
  await page.getByTestId("continue").waitFor();
  // Navigation is in the top bar on every menu screen.
  await page.getByTestId("stats").click();
  await expect(page.getByTestId("stats")).toHaveAttribute("aria-current", "page");
  await page.getByTestId("settings").click();
  await expect(page.getByRole("tab", { selected: true })).toHaveText("Profilis");
  await page.getByTestId("tab-learning").click();
  await expect(page.getByTestId("layout-chip")).toBeVisible();
  // Switch player from the menu.
  await page.getByTestId("profile-menu").click();
  await page.getByRole("menuitemradio", { name: /Jonas/ }).click();
  await expect(page.getByTestId("profile-menu")).toContainText("Jonas");
  await page.getByTestId("nav-home").click();
  await expect(page.locator(".kl-hero-text")).toContainText("Jonas");
  // New player straight from the menu.
  await page.getByTestId("profile-menu").click();
  await page.getByTestId("new-profile").click();
  await expect(page.locator("input.kl-input")).toBeVisible();
});
