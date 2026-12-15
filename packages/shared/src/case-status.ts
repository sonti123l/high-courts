/** A case type a bench accepts, e.g. { code: "28", name: "WP - Writ Petition" }. */
export interface CaseType {
  code: string;
  name: string;
}

/** GET /api/case-status/benches/:benchId/case-types[?source=ecourts] */
export interface BenchCaseTypes {
  benchId: number;
  caseTypes: CaseType[];
  /**
   * The types are the High Court site's own, and a search goes to that site first: it needs the
   * court's CAPTCHA (GET …/court-captcha), typed by the visitor, sent as `visit` and `captcha`.
   */
  captcha?: boolean;
  /** The court's site did not answer, so these are eCourts' types and searches go to eCourts. */
  courtSiteDown?: boolean;
  /** Searches go to the High Court's own site first (with or without a CAPTCHA), eCourts after. */
  courtSite?: boolean;
}

/** GET /api/case-status/benches/:benchId/court-captcha — the court's CAPTCHA, for one search. */
export interface CourtCaptcha {
  /** Sent back as `visit` with the search. Usable once, for 10 minutes. */
  visitId: string;
  /** The CAPTCHA picture, as a data: URL. */
  image: string;
}

/** One "label : value" line of the eCourts case page, e.g. { label: "Filing Date", value: "09-01-2024" }. */
export interface LabelledValue {
  label: string;
  value: string;
}

/** A table cell: its text (lines split by "\n") and, for an order, the path to its PDF. */
export interface CaseCell {
  text: string;
  /** Path on the API that serves the order's PDF. Works for a limited time. */
  pdfPath?: string;
}

/**
 * One section of eCourts' case page, as eCourts shows it: its heading, and its content in one
 * of four shapes. Labels, column names and row order are eCourts' own.
 */
export type CasePageSection = { title: string } & (
  | { kind: "fields"; fields: LabelledValue[] }
  | { kind: "table"; headers: string[]; rows: CaseCell[][] }
  /** Numbered entries, e.g. parties: each entry's lines ("1) Name", "Advocate- X"). */
  | { kind: "list"; items: string[][] }
  | { kind: "text"; text: string }
);

/** One case: the line eCourts' search answer gives for it, and its case page section by section. */
export interface CaseRecord {
  /** eCourts' case number, unique across India, e.g. "APHC010014912024". */
  cnr: string;
  /** e.g. "WP/1000/2024". */
  caseNumber: string;
  /** The parties as eCourts' search answer names them, e.g. "M/s. R.V. Constructions Vs The State of AP". */
  title: string;
  /** The page's heading, e.g. "Principal Bench at Andhra Pradesh". */
  benchName: string;
  /** In eCourts' order: Case Details, Case Status, Petitioner and Advocate, … */
  sections: CasePageSection[];
}

/** GET /api/case-status/search?benchId=&caseType=&caseNumber=&year= */
export interface CaseSearchResult {
  benchId: number;
  /** Usually one; more when eCourts matches the number under both old and new numbering. */
  cases: CaseRecord[];
}

/**
 * GET /api/case-status/search and GET /api/case-status/search/jobs/:jobId.
 * - done: the case, from eCourts or the court's own site just now, or from an earlier search (`source: "cache"`);
 *   `stale` says why an older answer is shown (eCourts limiting or not answering).
 * - queued: eCourts takes searches at a limited pace, so a search may wait its turn. Ask
 *   GET /search/jobs/:jobId every couple of seconds; stop asking and it is dropped.
 * Errors: 404 no such case, 429 eCourts or this visitor's limit (`retryAfterSeconds`), 502 eCourts failed.
 * A bench searched on the court's site first (BenchCaseTypes.captcha) adds: 428 no CAPTCHA typed,
 * 410 the CAPTCHA expired, 422 typed wrong, 502 the site did not answer (search with source=ecourts
 * and `typeName`, the case type's name, which eCourts may code differently).
 */
export type CaseSearchResponse =
  | {
      status: "done";
      result: CaseSearchResult;
      /** When eCourts gave this answer (ISO 8601). */
      fetchedAt: string;
      /** Where this answer came from just now ("cache": stored from an earlier search). */
      source: "ecourts" | "court-site" | "cache";
      /**
       * Where the case itself is from: the court's own site, or eCourts (also when the court's
       * site, searched first, did not have it or did not answer).
       */
      origin?: "ecourts" | "court-site";
      stale?: { reason: string };
    }
  | {
      status: "queued";
      jobId: string;
      /** 0 = being searched now; 1 = next… */
      position: number;
      etaSeconds: number;
      /** When to ask again: soon near the front of the line, less often further back. */
      pollSeconds: number;
    }
  | {
      /**
       * The court's own site needs a CAPTCHA for this search and no saved answer will do: type it,
       * then search again with its visitId. Loaded only now, so opening the form costs the court nothing.
       */
      status: "captcha";
      captcha: CourtCaptcha;
    };
