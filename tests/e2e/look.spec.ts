import { expect, test, type Page } from "@playwright/test";

async function start(page: Page, audience: "child" | "teen" | "adult") {
  await page.goto("/");
  await page.locator("input.kl-input").fill("Ona");
  await page.getByTestId(`audience-${audience}`).click();
}

async function intoGame(page: Page) {
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  await page.locator(".kl-intro button.kl-btn-primary").click();
  await page.getByTestId("play-area").waitFor();
}

test("the audience sets the look at once: theme and avatars change while choosing", async ({ page }) => {
  await start(page, "child");
  await expect(page.locator("html")).toHaveAttribute("data-look", "playful");
  const playfulPaper = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
  await page.getByTestId("audience-adult").click();
  await expect(page.locator("html")).toHaveAttribute("data-look", "minimal");
  const minimalPaper = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
  expect(minimalPaper).not.toBe(playfulPaper);
  // Adults start with neutral figures instead of animals, drawn in the chosen look.
  await page.locator("form button[type=submit]").click();
  await expect(page.getByTestId("avatar-figure")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".kl-avatar svg").first()).toHaveAttribute("data-look", "minimal");
  // Any look can be picked here and the page wears it at once.
  await page.getByTestId("look-night").check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-look", "night");
});

test("playful look: friendly monster without claws or teeth, no shake or flash when caught", async ({ page }) => {
  await start(page, "child");
  await intoGame(page);
  const monster = page.locator(".kl-actor-monster svg");
  await expect(monster).toHaveAttribute("data-look", "playful");
  // Claws are white polygons on the arms; the playful monster has round mittens instead.
  await expect(monster.locator(".kl-m-arm polygon[fill='#fffaf2']")).toHaveCount(0);
  await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>("[data-testid=scene]")!;
    s.dataset.threat = "close";
    s.dataset.caught = "true";
  });
  const fx = await page.evaluate(() => {
    const s = document.querySelector("[data-testid=scene]")!;
    return { shake: getComputedStyle(s).animationName, flash: getComputedStyle(s, "::before").content, vignette: getComputedStyle(s, "::after").content };
  });
  expect(fx).toEqual({ shake: "none", flash: "none", vignette: "none" });
});

test("bold look: the scene pulses when the monster is close and shakes when it catches up", async ({ page }) => {
  await start(page, "teen");
  await intoGame(page);
  await expect(page.locator(".kl-actor-monster svg .kl-m-arm polygon[fill='#fffaf2']")).toHaveCount(4);
  await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>("[data-testid=scene]")!;
    s.dataset.threat = "close";
    s.dataset.caught = "true";
  });
  const fx = await page.evaluate(() => {
    const s = document.querySelector("[data-testid=scene]")!;
    return { shake: getComputedStyle(s).animationName, vignette: getComputedStyle(s, "::after").animationName };
  });
  expect(fx).toEqual({ shake: "kl-shake", vignette: "kl-threat" });
});

test("minimal look: plain monster, no effects; the look can be changed in settings", async ({ page }) => {
  await start(page, "adult");
  await intoGame(page);
  await expect(page.locator(".kl-actor-monster svg .kl-m-arm")).toHaveCount(0);
  await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>("[data-testid=scene]")!;
    s.dataset.caught = "true";
  });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("[data-testid=scene]")!).animationName)).toBe("none");
  await page.keyboard.press("Escape");
  await page.locator(".kl-overlay .kl-btn").nth(1).click();
  await page.locator(".kl-card-actions .kl-btn").first().click();
  await page.getByTestId("journey").waitFor();
  await page.getByTestId("settings").click();
  await page.getByTestId("tab-look").click();
  await page.getByTestId("look-playful").check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-look", "playful");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-look", "playful");
});
