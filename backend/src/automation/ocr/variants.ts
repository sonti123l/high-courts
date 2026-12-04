import type { Sharp } from "sharp";
import { binarise, despeckle, fromGray, type GrayImage, otsuThreshold, toNormalisedGray } from "./image-ops.js";

export interface Variant {
  name: string;
  image: Buffer;
}

/** Add a white margin: Tesseract misreads glyphs that touch the image edge. */
function finish(pipeline: Sharp, padding: number): Promise<Buffer> {
  return pipeline
    .extend({
      top: padding,
      bottom: padding,
      left: padding,
      right: padding,
      background: { r: 255, g: 255, b: 255 },
    })
    .png()
    .toBuffer();
}

/** Several cleaned-up versions of the image, most promising first (so early exit triggers sooner). */
export async function buildVariants(input: Buffer, singleLine: boolean): Promise<Variant[]> {
  const [gray, smoothed] = await Promise.all([
    toNormalisedGray(input, singleLine, false),
    toNormalisedGray(input, singleLine, true),
  ]);
  const otsu = otsuThreshold(gray.data);
  const otsuSmoothed = otsuThreshold(smoothed.data);
  const padding = Math.max(10, Math.round(gray.height * 0.15));
  const clamp = (value: number) => Math.min(250, Math.max(5, value));

  // Blobs smaller than ~8 source pixels are noise. Single-line inputs (CAPTCHAs)
  // get a larger cut-off, since they have no punctuation worth keeping.
  const minArea = gray.scale * gray.scale * (singleLine ? 12 : 4);
  const clean = (image: GrayImage) => fromGray(despeckle(image, minArea));

  // Ordered from most to least likely to help, so early exit triggers sooner.
  const specs: Array<[string, () => Sharp]> = [
    ["otsu", () => fromGray(binarise(gray, otsu))],
    ["denoise+otsu+despeckle", () => clean(binarise(smoothed, otsuSmoothed))],
    ["otsu+despeckle", () => clean(binarise(gray, otsu))],
    ["denoise-gray", () => fromGray(smoothed).sharpen({ sigma: 1 })],
    ["sharpen-gray", () => fromGray(gray).sharpen({ sigma: 1 })],
    // Higher threshold = thicker strokes (helps faint text); lower = thinner (splits touching glyphs).
    ["otsu-thicker+despeckle", () => clean(binarise(smoothed, clamp(otsuSmoothed + 25)))],
    ["otsu-thinner+despeckle", () => clean(binarise(smoothed, clamp(otsuSmoothed - 25)))],
    ["blur+otsu", () => fromGray(gray).blur(1).threshold(otsu)], // smooths jagged edges
  ];

  return Promise.all(specs.map(async ([name, build]) => ({ name, image: await finish(build(), padding) })));
}
