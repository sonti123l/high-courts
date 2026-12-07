import type { CourtLink, CourtSearch } from "@highcourts/shared";

/** Shape of one court in data/high-courts.ts. */
export interface SeedCourt {
  /** Kept as-is: the frontend links to /court/:id. */
  id: number;
  name: string;
  stateCodes: string[];
  websiteCauseListUrl: string | null;
  displayBoard?: CourtLink;
  roster?: CourtLink;
  /** The court's own case-status search (see the high_courts schema). */
  caseStatusUrl?: string;
  benches: SeedBench[];
}

/** The court's own site, read by one of modules/official-sites' readers (fields: see the benches schema). */
interface SeedSite {
  site: string;
  siteUrl: string;
  siteCode?: string;
}

/**
 * A bench read from eCourts (with its court's site as the backup when `backup` is set), or only
 * from the court's own site.
 */
export type SeedBench =
  | { name: string; ecourtsUrl: string; fallbackCauseListUrl?: string; backup?: SeedSite }
  | ({ name: string } & SeedSite);

/** Shape of one file in data/court-searches/. */
export interface CourtSearchSeed {
  /** Matched (case-insensitively) to SeedCourt.name. */
  courtName: string;
  notes?: string;
  searches: CourtSearch[];
}
