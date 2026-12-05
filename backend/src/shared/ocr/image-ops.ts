import sharp, { type Sharp } from "sharp";

/** Pixel-level operations used to build OCR variants. */

export interface GrayImage {
  data: Buffer;
  width: number;
  height: number;
}

/** Pick an upscale factor so glyphs end up roughly 30-60px tall (Tesseract's sweet spot). */
export function chooseScale(height: number, singleLine: boolean): number {
  if (singleLine) {
    if (height < 40) return 5;
    if (height < 80) return 4;
    if (height < 150) return 2;
    return 1;
  }
  if (height < 600) return 3;
  if (height < 1200) return 2;
  return 1;
}

/** Otsu's method: the threshold that best separates foreground from background. */
export function otsuThreshold(pixels: Buffer): number {
  const histogram = new Array<number>(256).fill(0);
  for (const value of pixels) histogram[value]++;

  const total = pixels.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * histogram[i];

  let sumBackground = 0;
  let weightBackground = 0;
  let bestVariance = 0;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    weightBackground += histogram[t];
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;

    sumBackground += t * histogram[t];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sumAll - sumBackground) / weightForeground;
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;

    if (variance > bestVariance) {
      bestVariance = variance;
      threshold = t;
    }
  }
  return threshold;
}

export function mean(pixels: Buffer): number {
  let sum = 0;
  for (const value of pixels) sum += value;
  return sum / pixels.length;
}

/**
 * Convert any input to an upscaled, normalised, dark-text-on-light grayscale image.
 * With `denoise`, a median filter runs at the original resolution, before upscaling,
 * where speckle noise is still only 1-2px wide and easy to remove.
 */
export async function toNormalisedGray(
  input: Buffer,
  singleLine: boolean,
  denoise: boolean,
): Promise<GrayImage & { scale: number }> {
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error("Could not read image dimensions");

  const scale = chooseScale(meta.height, singleLine);

  let pipeline = sharp(input)
    .rotate() // respect EXIF orientation
    .flatten({ background: "#ffffff" }) // drop alpha onto white
    .grayscale();
  if (denoise) pipeline = pipeline.median(3);

  const { data, info } = await pipeline
    .resize(meta.width * scale, meta.height * scale, { kernel: sharp.kernel.lanczos3 })
    .normalise() // stretch contrast to the full 0-255 range
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Tesseract expects dark text on a light background. Invert if the image is mostly dark.
  if (mean(data) < 110) {
    for (let i = 0; i < data.length; i++) data[i] = 255 - data[i];
  }

  return { data, width: info.width, height: info.height, scale };
}

export function fromGray(gray: GrayImage): Sharp {
  return sharp(gray.data, { raw: { width: gray.width, height: gray.height, channels: 1 } });
}

/** Binarise: pixels darker than `threshold` become text (0), the rest background (255). */
export function binarise(gray: GrayImage, threshold: number): GrayImage {
  const data = Buffer.alloc(gray.data.length);
  for (let i = 0; i < data.length; i++) data[i] = gray.data[i] < threshold ? 0 : 255;
  return { data, width: gray.width, height: gray.height };
}

/** The 8-connected neighbours of pixel `index` that lie inside the image. */
function neighbours(index: number, width: number, height: number): number[] {
  const x = index % width;
  const y = (index - x) / width;
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < width && ny < height) out.push(ny * width + nx);
    }
  }
  return out;
}

/** All dark pixels connected to `start` (flood fill), marking them visited. */
function blobAt(start: number, image: GrayImage, visited: Uint8Array): number[] {
  const blob: number[] = [];
  const stack = [start];
  visited[start] = 1;
  for (let index = stack.pop(); index !== undefined; index = stack.pop()) {
    blob.push(index);
    for (const next of neighbours(index, image.width, image.height)) {
      if (image.data[next] === 0 && !visited[next]) {
        visited[next] = 1;
        stack.push(next);
      }
    }
  }
  return blob;
}

/**
 * Remove dark connected blobs smaller than `minArea` pixels (dots, speckles,
 * scattered CAPTCHA noise) while leaving real glyphs, which are much larger.
 */
export function despeckle(binary: GrayImage, minArea: number): GrayImage {
  const image = { ...binary, data: Buffer.from(binary.data) };
  const visited = new Uint8Array(image.width * image.height);
  for (let start = 0; start < image.data.length; start++) {
    if (image.data[start] !== 0 || visited[start]) continue;
    const blob = blobAt(start, image, visited);
    if (blob.length < minArea) for (const index of blob) image.data[index] = 255;
  }
  return image;
}
