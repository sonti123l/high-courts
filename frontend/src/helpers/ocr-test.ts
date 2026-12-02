import sharp, { type Sharp } from "sharp";
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";

/**
 * Multi-pass OCR built on tesseract.js + sharp.
 *
 * Tesseract on its own works well only on clean, high-resolution, black-on-white
 * text. This helper improves on that by:
 *   1. Preprocessing the image into several variants: upscaling, grayscale,
 *      contrast normalisation, auto-invert for dark backgrounds, denoising,
 *      and Otsu / offset binarisation, with a white border.
 *   2. Running each variant through several page-segmentation modes.
 *   3. Voting: identical readings from different passes add up their
 *      confidence, and readings matching `expectedPattern` get a large bonus.
 *   4. Stopping early once a confident, pattern-matching reading is found.
 */

export type OcrPreset = "auto" | "digits" | "alphanumeric" | "line" | "document";

export interface OcrOptions {
    /** Tuning preset. "auto" picks "line" or "document" based on image size. */
    preset?: OcrPreset;
    /** Tesseract language(s), e.g. "eng" or ["eng", "tam"]. */
    lang?: string | string[];
    /** Restrict recognised characters (overrides the preset's whitelist). */
    whitelist?: string;
    /** A reading that matches this is strongly preferred (e.g. /^\d{6}$/). */
    expectedPattern?: RegExp;
    /** Page segmentation modes to try (overrides the preset's list). */
    psmModes?: PSM[];
    /** Stop once a pattern-matching reading reaches this confidence (0-100). */
    earlyExitConfidence?: number;
    /** Log every attempt to the console. */
    debug?: boolean;
}

export interface OcrAttempt {
    variant: string;
    psm: PSM;
    text: string;
    confidence: number;
}

export interface OcrResult {
    text: string;
    confidence: number;
    /** Whether `text` matches `expectedPattern` (true when no pattern was given). */
    matchedPattern: boolean;
    /** The variant and PSM that produced the winning reading. */
    best: OcrAttempt;
    attempts: OcrAttempt[];
}

interface PresetConfig {
    whitelist: string;
    psmModes: PSM[];
    expectedPattern?: RegExp;
    singleLine: boolean;
}

const DIGITS = "0123456789";
const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

const PRESETS: Record<Exclude<OcrPreset, "auto">, PresetConfig> = {
    digits: {
        whitelist: DIGITS,
        psmModes: [PSM.SINGLE_LINE, PSM.SINGLE_WORD, PSM.RAW_LINE],
        expectedPattern: /^\d{4,8}$/,
        singleLine: true,
    },
    alphanumeric: {
        whitelist: ALNUM,
        psmModes: [PSM.SINGLE_LINE, PSM.SINGLE_WORD, PSM.RAW_LINE],
        expectedPattern: /^[A-Za-z0-9]{4,8}$/,
        singleLine: true,
    },
    line: {
        whitelist: "",
        psmModes: [PSM.SINGLE_LINE, PSM.RAW_LINE, PSM.SINGLE_BLOCK],
        singleLine: true,
    },
    document: {
        whitelist: "",
        psmModes: [PSM.AUTO, PSM.SINGLE_BLOCK, PSM.SPARSE_TEXT],
        singleLine: false,
    },
};

interface Variant {
    name: string;
    image: Buffer;
}

interface GrayImage {
    data: Buffer;
    width: number;
    height: number;
}

/* ------------------------------------------------------------------ */
/* Preprocessing                                                       */
/* ------------------------------------------------------------------ */

/** Pick an upscale factor so glyphs end up roughly 30-60px tall (Tesseract's sweet spot). */
function chooseScale(height: number, singleLine: boolean): number {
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
function otsuThreshold(pixels: Buffer): number {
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
        const variance =
            weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;

        if (variance > bestVariance) {
            bestVariance = variance;
            threshold = t;
        }
    }
    return threshold;
}

function mean(pixels: Buffer): number {
    let sum = 0;
    for (const value of pixels) sum += value;
    return sum / pixels.length;
}

/**
 * Convert any input to an upscaled, normalised, dark-text-on-light grayscale image.
 * With `denoise`, a median filter runs at the original resolution, before upscaling,
 * where speckle noise is still only 1-2px wide and easy to remove.
 */
async function toNormalisedGray(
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

function fromGray(gray: GrayImage): Sharp {
    return sharp(gray.data, { raw: { width: gray.width, height: gray.height, channels: 1 } });
}

/** Binarise: pixels darker than `threshold` become text (0), the rest background (255). */
function binarise(gray: GrayImage, threshold: number): GrayImage {
    const data = Buffer.alloc(gray.data.length);
    for (let i = 0; i < data.length; i++) data[i] = gray.data[i] < threshold ? 0 : 255;
    return { data, width: gray.width, height: gray.height };
}

/**
 * Remove dark connected blobs smaller than `minArea` pixels (dots, speckles,
 * scattered CAPTCHA noise) while leaving real glyphs, which are much larger.
 */
function despeckle(binary: GrayImage, minArea: number): GrayImage {
    const { width, height } = binary;
    const data = Buffer.from(binary.data);
    const visited = new Uint8Array(width * height);
    const stack: number[] = [];
    const component: number[] = [];

    for (let start = 0; start < data.length; start++) {
        if (data[start] !== 0 || visited[start]) continue;

        component.length = 0;
        stack.push(start);
        visited[start] = 1;

        while (stack.length > 0) {
            const index = stack.pop()!;
            component.push(index);
            const x = index % width;
            const y = (index - x) / width;

            // 8-connected neighbours
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = x + dx;
                    const ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
                    const next = ny * width + nx;
                    if (data[next] === 0 && !visited[next]) {
                        visited[next] = 1;
                        stack.push(next);
                    }
                }
            }
        }

        if (component.length < minArea) {
            for (const index of component) data[index] = 255;
        }
    }

    return { data, width, height };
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

async function buildVariants(input: Buffer, singleLine: boolean): Promise<Variant[]> {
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

    return Promise.all(
        specs.map(async ([name, build]) => ({ name, image: await finish(build(), padding) })),
    );
}

/* ------------------------------------------------------------------ */
/* Recognition                                                         */
/* ------------------------------------------------------------------ */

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
 * Read text from an image file path or Buffer.
 *
 * @example CAPTCHA (digits only)
 *   const { text } = await readImage("captcha.png", { preset: "digits", expectedPattern: /^\d{6}$/ });
 *
 * @example Any image
 *   const { text, confidence } = await readImage(buffer);
 */
export async function readImage(
    image: string | Buffer = "captcha.png",
    options: OcrOptions = {},
): Promise<OcrResult> {
    const input = await toBuffer(image);
    const meta = await sharp(input).metadata();
    const presetName = resolvePreset(options.preset ?? "auto", meta.height ?? 0);
    const preset = PRESETS[presetName];

    const whitelist = options.whitelist ?? preset.whitelist;
    const expectedPattern = options.expectedPattern ?? preset.expectedPattern;
    const psmModes = options.psmModes ?? preset.psmModes;
    const earlyExitConfidence = options.earlyExitConfidence ?? 85;
    const compact = preset.singleLine && whitelist !== "";

    const variants = await buildVariants(input, preset.singleLine);

    const worker: Worker = await createWorker(options.lang ?? "eng", OEM.LSTM_ONLY);
    const attempts: OcrAttempt[] = [];
    // Readings from different passes that agree are summed, so consensus beats a single fluke.
    const votes = new Map<string, { score: number; best: OcrAttempt }>();

    try {
        await worker.setParameters({
            tessedit_char_whitelist: whitelist,
            preserve_interword_spaces: "1",
            user_defined_dpi: "300",
        });

        outer: for (const psm of psmModes) {
            await worker.setParameters({ tessedit_pageseg_mode: psm });

            for (const variant of variants) {
                const { data } = await worker.recognize(variant.image);
                const text = cleanText(data.text, compact);
                const attempt: OcrAttempt = {
                    variant: variant.name,
                    psm,
                    text,
                    confidence: data.confidence,
                };
                attempts.push(attempt);

                if (options.debug) {
                    console.log(
                        `[ocr] psm=${psm} variant=${variant.name} conf=${data.confidence.toFixed(1)} text=${JSON.stringify(text)}`,
                    );
                }

                if (!text) continue;

                const matches = expectedPattern ? expectedPattern.test(text) : true;
                const score = data.confidence + (matches && expectedPattern ? 100 : 0);
                const entry = votes.get(text);
                if (entry) {
                    entry.score += score;
                    if (attempt.confidence > entry.best.confidence) entry.best = attempt;
                } else {
                    votes.set(text, { score, best: attempt });
                }

                if (matches && expectedPattern && data.confidence >= earlyExitConfidence) {
                    break outer;
                }
            }
        }
    } finally {
        await worker.terminate();
    }

    let winner: { score: number; best: OcrAttempt } | undefined;
    for (const entry of votes.values()) {
        if (!winner || entry.score > winner.score) winner = entry;
    }

    const best = winner?.best ?? { variant: "none", psm: psmModes[0], text: "", confidence: 0 };

    return {
        text: best.text,
        confidence: best.confidence,
        matchedPattern: expectedPattern ? expectedPattern.test(best.text) : best.text !== "",
        best,
        attempts,
    };
}

/* ------------------------------------------------------------------ */
/* CLI: npx tsx src/helpers/ocr-test.ts [image] [preset]               */
/* ------------------------------------------------------------------ */

if (process.argv[1]?.replace(/\\/g, "/").endsWith("helpers/ocr-test.ts")) {
    const [, , imagePath = "captcha.png", preset = "digits"] = process.argv;

    readImage(imagePath, { preset: preset as OcrPreset, debug: true })
        .then((result) => {
            console.log("\nExtracted text:", result.text);
            console.log("Confidence:", result.confidence.toFixed(1));
            console.log("Matched pattern:", result.matchedPattern);
            console.log(`Best pass: variant=${result.best.variant} psm=${result.best.psm}`);
        })
        .catch(console.error);
}
