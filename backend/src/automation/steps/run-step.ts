import type { AutomationInput, Step } from "@highcourts/shared";
import type { Page } from "playwright";
import { requireInput, settle } from "../page.js";
import type { Job } from "../types.js";
import { captchaStep } from "./captcha-step.js";
import { dateStep } from "./date-step.js";

/** Runs one configured step. Returns the page to continue on (a submit may open a popup). */
export async function runStep(page: Page, step: Step, input: AutomationInput, job: Job): Promise<Page> {
  const court = job.court;
  const el = page.locator(step.action === "captcha" ? step.input : step.selector).first();

  switch (step.action) {
    case "click": {
      await el.waitFor({ state: "visible" });
      if (step.navigates) {
        await Promise.all([page.waitForNavigation(), el.click()]);
        await settle(page);
      } else {
        await el.click();
      }
      return page;
    }

    case "fill": {
      await el.waitFor({ state: "visible" });
      await el.fill(requireInput(input, step.input, court));
      return page;
    }

    case "select": {
      const value = step.input ? input[step.input]?.trim() : step.value;
      if (!value) return page; // optional select left at its default
      await el.waitFor({ state: "attached" });
      const option = step.by === "label" ? { label: value } : { value };
      if (step.navigates) {
        await Promise.all([page.waitForNavigation({ timeout: 60_000 }), el.selectOption(option)]);
        await settle(page);
      } else {
        await el.selectOption(option);
      }
      return page;
    }

    case "autocomplete": {
      await el.waitFor({ state: "visible" });
      await el.fill("");
      await el.pressSequentially(requireInput(input, step.input, court), { delay: 60 });
      const option = page.locator(step.option).first();
      await option.waitFor({ state: "visible", timeout: 15_000 }).catch(() => {
        throw new Error(`${court}: no suggestion matched "${input[step.input]}"`);
      });
      await option.click();
      return page;
    }

    case "date":
      await dateStep(page, el, step, input, court);
      return page;

    case "captcha":
      await captchaStep(page, el, step, court);
      return page;

    case "submit": {
      await el.waitFor({ state: "visible" });
      if (step.popup) {
        const [popup] = await Promise.all([page.waitForEvent("popup", { timeout: 60_000 }), el.click()]);
        await settle(popup);
        return popup;
      }
      if (step.navigates) {
        await Promise.all([page.waitForNavigation({ timeout: 60_000 }), el.click()]);
      } else {
        await el.click();
      }
      await settle(page);
      return page;
    }
  }
}
