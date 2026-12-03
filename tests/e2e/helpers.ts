import type { Page } from "@playwright/test";

/** Physical key codes for the characters used in early lessons (US and LT numeric share letters). */
const PUNCT: Record<string, string> = { ";": "Semicolon", " ": "Space", ",": "Comma", ".": "Period", "/": "Slash" };

export function codeFor(c: string): string {
  if (PUNCT[c]) return PUNCT[c]!;
  if (/^[a-z]$/.test(c)) return `Key${c.toUpperCase()}`;
  return c;
}

export async function onboard(page: Page, opts: { name?: string; ui?: "lt" | "en" } = {}) {
  await page.goto("/");
  if (opts.ui === "en") await page.getByRole("button", { name: "English" }).click();
  await page.locator("input.kl-input").fill(opts.name ?? "Ona");
  // Three onboarding steps: about you, look, learning.
  await page.locator("form button[type=submit]").click();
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
    await page.keyboard.press(codeFor(c));
    if (delayMs) await page.waitForTimeout(delayMs);
  }
}

/** Type until the segment interlude appears (or `max` presses). */
export async function finishSegment(page: Page, delayMs = 35, max = 120) {
  for (let i = 0; i < max; i++) {
    if (await page.locator("#seg-title").count()) return;
    const c = await currentChar(page);
    if (c === null) { await page.waitForTimeout(50); continue; }
    await page.keyboard.press(codeFor(c));
    await page.waitForTimeout(delayMs);
  }
}
