import type { CaseRecord, CaseType, CauseListEntry } from "@highcourts/shared";
import type { ListDocument } from "./list-page.js";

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
  /** A list the site gives as data, not a PDF, by the key its entry's siteListPath holds. */
  listPage?(bench: SiteBenchRef, list: string): Promise<ListDocument>;
  /** Case status, where the site offers it: the case types its search takes… */
  caseTypes?(bench: SiteBenchRef): Promise<CaseType[]>;
  /** …and the cases matching a number ([] when there is none). */
  searchCase?(bench: SiteBenchRef, query: CaseQuery): Promise<CaseRecord[]>;
}
