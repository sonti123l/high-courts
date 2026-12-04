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
  benches: { name: string; ecourtsUrl: string }[];
}

/** Shape of one file in data/court-searches/. */
export interface CourtSearchSeed {
  /** Matched (case-insensitively) to SeedCourt.name. */
  courtName: string;
  notes?: string;
  searches: CourtSearch[];
}
