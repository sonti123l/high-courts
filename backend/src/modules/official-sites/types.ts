import type { CaseRecord, CaseType, CauseListEntry } from "@highcourts/shared";
import type { ListDocument } from "./list-page.js";
import type { VisitState } from "./visit.js";

/** A bench read from its court's own website (a benches row with `site` set). */
export interface SiteBenchRef {
  id: number;
  name: string;
  /** The court's own cause-list page for the bench (benches.site_url). */
  siteUrl: string;
  /** The site's code for the bench, if it has several (benches.site_code). */
  siteCode: string | null;
}

/** A case number as the site's search takes it (caseType: a code from caseTypes). */
export interface CaseQuery {
  caseType: string;
  caseNumber: string;
  year: string;
}

/**
 * A reader for one court's own website: what eCourts gives for the other courts, read from the
 * court's pages instead. Each reader lives in its own folder (delhi/, …) and is listed in
 * index.ts under the name benches.site uses.
 */
export interface OfficialSite {
  /** The lists the bench published for a date (DD-MM-YYYY). */
  causeLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]>;
  /**
   * The current address of a PDF the site only links with an expiring address, by the key its
   * entry's siteFilePath holds: looked up again when the list is opened.
   */
  fileUrl?(bench: SiteBenchRef, file: string): Promise<string>;
  /** Other hosts of the court its PDFs come from, besides its cause-list and case-status pages'. */
  pdfHosts?: string[];
  /** A list the site gives as data, not a PDF, by the key its entry's siteListPath holds. */
  listPage?(bench: SiteBenchRef, list: string): Promise<ListDocument>;
  /** Case status, where the site offers it: the case types its search takes… */
  caseTypes?(bench: SiteBenchRef): Promise<CaseType[]>;
  /** …and the cases matching a number ([] when there is none). */
  searchCase?(bench: SiteBenchRef, query: CaseQuery): Promise<CaseRecord[]>;
}

/** The site's CAPTCHA, to show the visitor, and the visit it belongs to. */
export interface CaptchaStart {
  /** A data: URL. */
  image: string;
  state: VisitState;
}

/** A bench as its court's own case search sees it. */
export interface CourtBenchRef {
  id: number;
  /** benches.name, e.g. "Madurai Bench": tells benches apart on a court's shared search page. */
  name: string;
}

/** What the visitor answered to the court's CAPTCHA, and the visit it was drawn in. */
export interface CaptchaAnswer {
  state: VisitState;
  answer: string;
}

/**
 * A court's own case search by number, searched before eCourts (court-searches.ts lists
 * them by the address of the court's case-status page). Where the court puts a CAPTCHA in front
 * of it, the visitor reads the CAPTCHA and types it; nothing here reads it for them.
 */
export interface CourtSearch {
  /** Whether it serves this bench, when the court has benches it does not search. Default: all. */
  covers?(bench: CourtBenchRef): boolean;
  /** The case types the court's search takes (its own codes). Omitted: eCourts' short names ("WP"). */
  caseTypes?(bench: CourtBenchRef): Promise<CaseType[]>;
  /** Opens the search page in a new visit and fetches its CAPTCHA. Omitted: the search has none. */
  start?(bench: CourtBenchRef): Promise<CaptchaStart>;
  /** The cases matching the number ([] when there is none), with the visitor's answer if it has a CAPTCHA. */
  search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]>;
}

/** The site refused the visitor's CAPTCHA answer. */
export class CaptchaRejected extends Error {
  constructor() {
    super("The code did not match the picture.");
  }
}
