/** Tesseract page-segmentation modes used here (its `tessedit_pageseg_mode` values). */
export const PSM = {
  AUTO: "3",
  SINGLE_BLOCK: "6",
  SINGLE_LINE: "7",
  SINGLE_WORD: "8",
  SPARSE_TEXT: "11",
  RAW_LINE: "13",
} as const;
export type PSM = (typeof PSM)[keyof typeof PSM];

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

export interface PresetConfig {
  whitelist: string;
  psmModes: PSM[];
  expectedPattern?: RegExp;
  singleLine: boolean;
}

const DIGITS = "0123456789";
const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export const PRESETS: Record<Exclude<OcrPreset, "auto">, PresetConfig> = {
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
