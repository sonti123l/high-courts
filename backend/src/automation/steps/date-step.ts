import type { AutomationInput, Step } from "@highcourts/shared";
import type { Locator, Page } from "playwright";
import { formatDate, parseDate, selectDate } from "../dates.js";

type DateStep = Extract<Step, { action: "date" }>;

/** Sets the cause-list date the way the site expects (see the `mode` docs on the Step type). */
export async function dateStep(page: Page, el: Locator, step: DateStep, input: AutomationInput, court: string) {
  const value = formatDate(input.date, step.format);

  if (step.mode === "jquery-ui") {
    await el.waitFor({ state: "visible" });
    await selectDate(page, step.selector, input.date);
  } else if (step.mode === "bootstrap") {
    // Click through the bootstrap-datepicker like a person: some sites compute
    // hidden tokens in the picker's change handler (e.g. Bombay).
    const { DD, MM, YYYY } = parseDate(input.date);
    const target = new Date(Number(YYYY), Number(MM) - 1, 1);
    await el.click();
    const days = page.locator(".datepicker-dropdown .datepicker-days").last();
    await days.waitFor({ state: "visible" });
    for (let i = 0; i < 240; i++) {
      const shown = new Date(Date.parse(`1 ${await days.locator(".datepicker-switch").innerText()}`));
      if (shown.getFullYear() === target.getFullYear() && shown.getMonth() === target.getMonth()) break;
      await days.locator(shown < target ? ".next" : ".prev").click();
    }
    await days
      .locator("td.day:not(.old):not(.new):not(.disabled)", { hasText: new RegExp(`^${Number(DD)}$`) })
      .first()
      .click();
  } else if (step.mode === "select") {
    // Options load asynchronously on some sites (e.g. Chhattisgarh).
    await page.waitForFunction(
      (sel) => ((document.querySelector(sel) as HTMLSelectElement | null)?.options.length ?? 0) > 1,
      step.selector,
      { timeout: 20_000 },
    );
    const available = await el.evaluate((s) => Array.from((s as HTMLSelectElement).options).map((o) => o.value));
    if (!available.includes(value)) {
      throw new Error(`${court}: no cause list for ${input.date}. Available: ${available.filter(Boolean).join(", ")}`);
    }
    await el.selectOption(value);
  } else {
    await el.waitFor({ state: "visible" });
    await el.fill(value);
  }
}
