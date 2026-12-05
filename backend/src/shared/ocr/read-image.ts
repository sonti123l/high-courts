import sharp from "sharp";
import type { PSM, Worker } from "tesseract.js";
import { type OcrAttempt, type OcrOptions, type OcrPreset, type OcrResult, PRESETS } from "./presets.js";
import { buildVariants, type Variant } from "./variants.js";
import { withWorker } from "./worker-pool.js";

/**
 * Multi-pass OCR built on tesseract.js + sharp:
 *   1. preprocess the image into several variants (see variants.ts);
 *   2. run each through several page-segmentation modes;
 *   3. vote: identical readings add up their confidence, and readings matching
 *      `expectedPattern` get a large bonus;
 *   4. stop early once a confident, pattern-matching reading is found.
 */

function cleanText(raw: string, compact: boolean): string {
  if (compact) return raw.replace(/\s+/g, "");
  return raw
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function resolvePreset(preset: OcrPreset, height: number): Exclude<OcrPreset, "auto"> {
  if (preset !== "auto") return preset;
  return height <= 150 ? "line" : "document";
}

async function toBuffer(image: string | Buffer): Promise<Buffer> {
  if (Buffer.isBuffer(image)) return image;
  const { readFile } = await import("node:fs/promises");
  return readFile(image);
}

/**
 * Readings from different passes that agree add up their score, so consensus beats a
 * single fluke; readings matching the expected pattern get a large bonus.
 */
class Ballot {
  private readonly votes = new Map<string, { score: number; best: OcrAttempt }>();

  constructor(private readonly expectedPattern?: RegExp) {}

  /** Counts one reading. Returns true when it is a confident pattern match (stop early). */
  cast(attempt: OcrAttempt, earlyExitConfidence: number): boolean {
    if (!attempt.text) return false;
    const matches = this.expectedPattern?.test(attempt.text) ?? true;
    const score = attempt.confidence + (matches && this.expectedPattern ? 100 : 0);
    const entry = this.votes.get(attempt.text);
    if (!entry) this.votes.set(attempt.text, { score, best: attempt });
    else {
      entry.score += score;
      if (attempt.confidence > entry.best.confidence) entry.best = attempt;
    }
    return Boolean(matches && this.expectedPattern && attempt.confidence >= earlyExitConfidence);
  }

  winner(): OcrAttempt | undefined {
    let top: { score: number; best: OcrAttempt } | undefined;
    for (const entry of this.votes.values()) if (!top || entry.score > top.score) top = entry;
    return top?.best;
  }
}

/** Every variant × page-segmentation mode, until one reading is a confident match. */
async function recognizeAll(
  worker: Worker,
  variants: Variant[],
  psmModes: PSM[],
  compact: boolean,
  ballot: Ballot,
  options: OcrOptions,
): Promise<OcrAttempt[]> {
  const attempts: OcrAttempt[] = [];
  const earlyExitConfidence = options.earlyExitConfidence ?? 85;
  for (const psm of psmModes) {
    await worker.setParameters({ tessedit_pageseg_mode: psm });
    for (const variant of variants) {
      const { data } = await worker.recognize(variant.image);
      const attempt = { variant: variant.name, psm, text: cleanText(data.text, compact), confidence: data.confidence };
      attempts.push(attempt);
      if (options.debug) {
        console.log(
          `[ocr] psm=${psm} variant=${variant.name} conf=${data.confidence.toFixed(1)} text=${JSON.stringify(attempt.text)}`,
        );
      }
      if (ballot.cast(attempt, earlyExitConfidence)) return attempts;
    }
  }
  return attempts;
}

/**
 * Read text from an image file path or Buffer.
 *
 * @example CAPTCHA (digits only)
 *   const { text } = await readImage("captcha.png", { preset: "digits", expectedPattern: /^\d{6}$/ });
 */
export async function readImage(image: string | Buffer = "captcha.png", options: OcrOptions = {}): Promise<OcrResult> {
  const input = await toBuffer(image);
  const meta = await sharp(input).metadata();
  const preset = PRESETS[resolvePreset(options.preset ?? "auto", meta.height ?? 0)];
  const whitelist = options.whitelist ?? preset.whitelist;
  const expectedPattern = options.expectedPattern ?? preset.expectedPattern;
  const psmModes = options.psmModes ?? preset.psmModes;
  const compact = preset.singleLine && whitelist !== "";

  const variants = await buildVariants(input, preset.singleLine);
  const ballot = new Ballot(expectedPattern);
  // Parameters are set on every reading: the shared worker keeps the previous reading's.
  const attempts: OcrAttempt[] = await withWorker(options.lang ?? "eng", async (worker) => {
    await worker.setParameters({
      tessedit_char_whitelist: whitelist,
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    });
    return recognizeAll(worker, variants, psmModes, compact, ballot, options);
  });

  const best = ballot.winner() ?? { variant: "none", psm: psmModes[0], text: "", confidence: 0 };
  return {
    text: best.text,
    confidence: best.confidence,
    matchedPattern: expectedPattern ? expectedPattern.test(best.text) : best.text !== "",
    best,
    attempts,
  };
}
