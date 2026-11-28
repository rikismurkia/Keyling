import type { Page } from "@playwright/test";

/** Physical key codes for the characters used in early lessons (US and LT numeric share letters). */
export const CODE: Record<string, string> = {
  f: "KeyF", j: "KeyJ", d: "KeyD", k: "KeyK", s: "KeyS", l: "KeyL", a: "KeyA", ";": "Semicolon", " ": "Space",
};

export async function onboard(page: Page, opts: { name?: string; ui?: "lt" | "en" } = {}) {
  await page.goto("/");
  if (opts.ui === "en") await page.getByRole("button", { name: "English" }).click();
  await page.locator("input.kl-input").fill(opts.name ?? "Ona");
  await page.locator("form button[type=submit]").click();
  await page.locator("form button[type=submit]").click();
  await page.locator(".kl-intro button.kl-btn-primary").click();
  await page.getByTestId("play-area").waitFor();
}

export async function currentChar(page: Page): Promise<string | null> {
  const el = page.locator(".kl-block.is-current span");
  if ((await el.count()) === 0) return null;
  const t = (await el.textContent()) ?? "";
  return t === "␣" ? " " : t;
}

/** Type the current block correctly using its physical key, `n` times. */
export async function typeCorrect(page: Page, n: number, delayMs = 0) {
  for (let i = 0; i < n; i++) {
    const c = await currentChar(page);
    if (c === null) return;
    await page.keyboard.press(CODE[c] ?? c);
    if (delayMs) await page.waitForTimeout(delayMs);
  }
}
