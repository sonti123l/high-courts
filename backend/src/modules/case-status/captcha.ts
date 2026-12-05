import { readImage } from "../../shared/ocr/read-image.js";
import type { EcourtsSession, SearchForm } from "./ecourts-session.js";
import { readSearchAnswer, type SearchAnswer } from "./search-answer.js";

/**
 * eCourts' CAPTCHA is five lowercase letters and digits in plain type, which the OCR reads in
 * well under a second. A fresh image costs nothing, but every submitted search counts toward
 * eCourts' per-visitor limit, so a doubtful reading is swapped for a new image, not submitted.
 */
const CAPTCHA_OCR = {
  preset: "alphanumeric",
  whitelist: "abcdefghijklmnopqrstuvwxyz0123456789",
  expectedPattern: /^[a-z0-9]{5}$/,
} as const;
/** Readings below this were wrong in testing; those at or above it were accepted. */
const MIN_CONFIDENCE = 80;
const MAX_IMAGES = 6;
const MAX_SUBMITS = 2;

/** Reads the CAPTCHA and searches, until eCourts accepts the CAPTCHA or the attempts run out. */
export async function searchWithCaptcha(
  session: EcourtsSession,
  form: Omit<SearchForm, "captcha">,
): Promise<SearchAnswer> {
  let submits = 0;
  for (let image = 0; image < MAX_IMAGES && submits < MAX_SUBMITS; image++) {
    const reading = await readImage(await session.captchaImage(), CAPTCHA_OCR);
    if (!reading.matchedPattern || reading.confidence < MIN_CONFIDENCE) continue;
    submits++;
    const answer = readSearchAnswer(await session.search({ ...form, captcha: reading.text }));
    if (answer.kind !== "bad-captcha") return answer;
  }
  return { kind: "bad-captcha" };
}
