/**
 * Types of the court search (Playwright automation) config.
 *
 * Every court lists the searches its website offers, grouped as:
 *   entire        – the whole cause list for the date (PDFs or the full table)
 *   caseNumber    – one case
 *   advocateName  – one advocate, by name
 *   advocateCode  – one advocate, by enrolment / A.O.R. / advocate code
 *
 * Each search is an ordered list of `steps` that the Playwright runner
 * (open-website.ts) executes, followed by a `result` block that says where the
 * output lands. The configs live in the database (court_searches table).
 *
 * CAPTCHAs: searches behind a CAPTCHA use mode "manual" — the runner fills in
 * everything else and waits for a person to type the code in the browser window.
 */

/** Values the user can supply. The cause-list date is always required. */
export type InputKey = "caseType" | "caseNumber" | "caseYear" | "advocateName" | "advocateCode" | "bench";

export type AutomationInput = { date: string } & Partial<Record<InputKey, string>>;

export type SearchKind = "entire" | "caseNumber" | "advocateName" | "advocateCode";

/** How the site expects the date to be written. */
export type DateFormat = "DD-MM-YYYY" | "YYYY-MM-DD" | "DDMMYYYY";

export type Step =
  /** Click something. `navigates: true` waits for the next page to load. */
  | { action: "click"; selector: string; navigates?: boolean }
  /** Type a user value into a text box. */
  | { action: "fill"; selector: string; input: InputKey }
  /** Choose a dropdown option, either a fixed value or a user value. */
  | {
      action: "select";
      selector: string;
      value?: string;
      input?: InputKey;
      by?: "value" | "label";
      navigates?: boolean;
    }
  /** Type into an autocomplete box and pick the first suggestion. */
  | { action: "autocomplete"; selector: string; input: InputKey; option: string }
  /**
   * Set the cause-list date.
   *  - fill:      plain text / <input type="date">
   *  - select:    a <select> whose option values are dates
   *  - jquery-ui: a jQuery UI datepicker (fires the site's onSelect handler)
   *  - bootstrap: a bootstrap-datepicker dropdown (clicks the day like a person)
   */
  | { action: "date"; selector: string; format: DateFormat; mode: "fill" | "select" | "jquery-ui" | "bootstrap" }
  /**
   * CAPTCHA.
   *  - manual: wait for a person to type it in the visible browser window
   *  - ocr:    the project's original tesseract reader (Madras case search only)
   */
  | { action: "captcha"; image: string; input: string; mode: "ocr" | "manual"; expectedPattern?: string }
  /** Final click that produces the result. `popup: true` = result opens in a new tab. */
  | { action: "submit"; selector: string; navigates?: boolean; popup?: boolean };

export interface CourtField {
  input: InputKey;
  label: string;
  default?: string;
  placeholder?: string;
  required?: boolean;
}

export interface ResultConfig {
  /** Element that contains the results (default: whole page). */
  scope?: string;
  /** Wait for this selector before reading results. */
  waitFor?: string;
  /**
   * Links to return (default: PDF links inside scope).
   * `{DD}`, `{MM}`, `{YYYY}` are replaced with the requested date.
   */
  links?: string;
  /** Set false when the page's tables are layout, not data (results are links). */
  tables?: boolean;
  /** "Next page" link to follow until it disappears, so paginated results are complete. */
  nextPage?: string;
  maxPages?: number;
}

export interface CourtSearch {
  kind: SearchKind;
  /** What the site calls this search. */
  label: string;
  /** False when the site could not be reached to check the selectors. */
  verified: boolean;
  notes?: string;
  /** User inputs (besides the date) that the steps use. */
  fields: CourtField[];
  steps: Step[];
  result?: ResultConfig;
}

/** A court's search config as GET /api/court-searches/:courtId returns it. */
export interface CourtSearchConfig {
  courtId: number;
  courtName: string;
  /** Page the searches start from (the court's own cause-list page). */
  startUrl: string | null;
  notes: string | null;
  searches: CourtSearch[];
}
