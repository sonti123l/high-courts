import type { Step } from "@highcourts/shared";
import type { Locator, Page } from "playwright";
import { readImage } from "../../shared/ocr/read-image.js";

type CaptchaStep = Extract<Step, { action: "captcha" }>;

const MANUAL_CAPTCHA_TIMEOUT = 3 * 60_000;

/**
 * manual: waits for a person to type the CAPTCHA in the visible browser window.
 * ocr:    reads it with the project's tesseract reader (Madras case search only).
 */
export async function captchaStep(page: Page, el: Locator, step: CaptchaStep, court: string) {
  await page.locator(step.image).first().waitFor({ state: "visible" });
  const pattern = step.expectedPattern ? new RegExp(step.expectedPattern) : undefined;

  if (step.mode === "manual") {
    console.log(`${court}: waiting for the CAPTCHA to be typed in the browser window...`);
    await page.bringToFront();
    await el.focus();
    // Continue once the value looks complete and the person has stopped
    // typing for 2s (math answers are 1-3 digits, image codes 4-6 chars).
    const looksDone = (v: string) => (pattern ? pattern.test(v) : v.length >= 4);
    const deadline = Date.now() + MANUAL_CAPTCHA_TIMEOUT;
    let last = "";
    let changedAt = Date.now();
    for (;;) {
      if (Date.now() > deadline) throw new Error(`${court}: CAPTCHA was not entered within 3 minutes`);
      const v = (await el.inputValue().catch(() => "")).trim();
      if (v !== last) {
        last = v;
        changedAt = Date.now();
      } else if (looksDone(v) && Date.now() - changedAt >= 2000) {
        break;
      }
      await page.waitForTimeout(400);
    }
    return;
  }

  const image = page.locator(step.image).first();
  await image.evaluate(async (node) => {
    const img = node as HTMLImageElement;
    if (img.complete && img.naturalWidth > 0) return;
    await new Promise<void>((resolve, reject) => {
      img.addEventListener("load", () => resolve(), { once: true });
      img.addEventListener("error", () => reject(new Error("CAPTCHA image failed to load")), { once: true });
    });
  });
  const captcha = await readImage(await image.screenshot(), {
    preset: "digits",
    expectedPattern: pattern,
  });
  console.log("CAPTCHA:", captcha.text, "Confidence:", captcha.confidence);
  if (!captcha.matchedPattern) throw new Error(`${court}: CAPTCHA could not be read reliably`);
  await el.fill(captcha.text);
}
