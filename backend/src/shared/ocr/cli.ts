/** pnpm ocr [image] [preset] — try the OCR on an image file. */
import type { OcrPreset } from "./presets.js";
import { readImage } from "./read-image.js";
import { closeOcrWorkers } from "./worker-pool.js";

const [, , imagePath = "captcha.png", preset = "digits"] = process.argv;

readImage(imagePath, { preset: preset as OcrPreset, debug: true })
  .then((result) => {
    console.log("\nExtracted text:", result.text);
    console.log("Confidence:", result.confidence.toFixed(1));
    console.log("Matched pattern:", result.matchedPattern);
    console.log(`Best pass: variant=${result.best.variant} psm=${result.best.psm}`);
  })
  .catch(console.error)
  .finally(closeOcrWorkers);
