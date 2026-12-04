import type { AutomationInput } from "@highcourts/shared";
import type { Page } from "playwright";

export function requireInput(input: AutomationInput, key: keyof AutomationInput, court: string): string {
  const value = input[key]?.trim();
  if (!value) throw new Error(`${court}: "${key}" is required`);
  return value;
}

/** Waits for the page to load and its network to go quiet (bounded: some sites never go idle). */
export async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
}
