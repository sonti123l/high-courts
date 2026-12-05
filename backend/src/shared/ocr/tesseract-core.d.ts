/** The parts of tesseract.js-core's Emscripten module that engine.ts uses (the package has no types). */
interface TesseractApi {
  Init(dataPath: string | null, languages: string, oem: number): number;
  SetVariable(name: string, value: string): boolean;
  /** Reads the image written to /input. Returns 1 on failure. */
  SetImageFile(exif: number, angle: number): number;
  Recognize(monitor: null): number;
  GetUTF8Text(): string;
  MeanTextConf(): number;
}

interface TesseractModule {
  FS: { writeFile(path: string, data: Uint8Array | string): void };
  TessBaseAPI: new () => TesseractApi;
}

declare module "tesseract.js-core/tesseract-core-simd-lstm.js" {
  const TesseractCore: (options: { wasmBinary?: Uint8Array }) => Promise<TesseractModule>;
  export default TesseractCore;
}

declare module "@tesseract.js-data/eng" {
  /** `langPath` is the package's 4.0.0 folder; the other models sit beside it. */
  const data: { code: string; gzip: boolean; langPath: string };
  export default data;
}
