// Vercel compiles a function from its imports alone, so the engine's types are referenced here.
/// <reference path="./tesseract-core.d.ts" />
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import eng from "@tesseract.js-data/eng";
import TesseractCore from "tesseract.js-core/tesseract-core-simd-lstm.js";

/**
 * The Tesseract engine (WebAssembly), run in this process.
 *
 * tesseract.js runs the engine in a worker thread, and on Vercel that worker stalled while
 * starting, silently: every case search hung until Vercel killed it (504, no CORS header, so
 * browsers reported "cannot reach the backend"). The engine itself starts in well under a
 * second here and reads a CAPTCHA in tens of milliseconds, so no worker is needed.
 *
 * Nothing is downloaded at run time: the engine and the English model come from npm packages.
 * Both packages are imported, so Vercel's file tracing deploys them; the data files they hold
 * (read, not imported, so not traced) are listed in vercel.json `includeFiles`. Keep the two
 * in step when changing either package or adding a language.
 */

/** Tesseract's LSTM-only engine mode: the only one the -lstm build and the _best_int model hold. */
const OEM_LSTM_ONLY = 1;

const require = createRequire(import.meta.url);

/** The engine file the -lstm SIMD build loads. */
const ENGINE_FILE = require.resolve("tesseract.js-core/tesseract-core-simd-lstm.wasm");

/** The installed languages. Each package holds models; the small fast _best_int one is used. */
const LANGUAGES: Record<string, { langPath: string }> = { eng };
function modelFile(lang: string): string {
  const data = LANGUAGES[lang];
  if (!data) throw new Error(`OCR language "${lang}" is not installed (add @tesseract.js-data/${lang})`);
  return join(dirname(data.langPath), "4.0.0_best_int", `${lang}.traineddata.gz`);
}

export interface Reading {
  text: string;
  confidence: number;
}

/** One loaded engine with its language(s). Calls are synchronous: no reading can interleave. */
export class OcrEngine {
  constructor(
    private readonly module: TesseractModule,
    private readonly api: TesseractApi,
  ) {}

  setParameters(params: Record<string, string | number>): void {
    for (const [name, value] of Object.entries(params)) this.api.SetVariable(name, String(value));
  }

  /** Reads an encoded image (PNG, JPEG, …) with the current parameters. */
  recognize(image: Buffer): Reading {
    this.module.FS.writeFile("/input", image);
    if (this.api.SetImageFile(1, 0) === 1) throw new Error("The OCR engine could not read the image");
    this.api.Recognize(null);
    return { text: this.api.GetUTF8Text(), confidence: this.api.MeanTextConf() };
  }
}

async function load(languages: string[]): Promise<OcrEngine> {
  const module = await TesseractCore({ wasmBinary: readFileSync(ENGINE_FILE) });
  for (const lang of languages) {
    module.FS.writeFile(`/${lang}.traineddata`, gunzipSync(readFileSync(modelFile(lang))));
  }
  const api = new module.TessBaseAPI();
  if (api.Init(null, languages.join("+"), OEM_LSTM_ONLY) === -1) {
    throw new Error(`The OCR engine could not load the language model(s): ${languages.join(", ")}`);
  }
  return new OcrEngine(module, api);
}

/** One engine per language set, loaded on first use and kept: it is a few dozen MB. */
const engines = new Map<string, Promise<OcrEngine>>();

/** Runs `use` with the engine for `languages`, loading it on first use. */
export async function withEngine<T>(languages: string | string[], use: (engine: OcrEngine) => T): Promise<T> {
  const list = [languages].flat();
  const key = list.join("+");
  let engine = engines.get(key);
  if (!engine) {
    engine = load(list);
    engines.set(key, engine);
    engine.catch(() => engines.delete(key)); // a failed load is retried on the next reading
  }
  return use(await engine);
}
