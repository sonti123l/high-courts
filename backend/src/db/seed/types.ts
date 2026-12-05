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
  benches: SeedBench[];
}

/** A bench read from eCourts, or from the court's own site (fields: see the benches schema). */
export type SeedBench =
  | { name: string; ecourtsUrl: string; fallbackCauseListUrl?: string }
  | { name: string; site: string; siteUrl: string; siteCode?: string };

/** Shape of one file in data/court-searches/. */
export interface CourtSearchSeed {
  /** Matched (case-insensitively) to SeedCourt.name. */
  courtName: string;
  notes?: string;
  searches: CourtSearch[];
}
