import type { Bench } from "./court.js";

/** One published list (a PDF) of one bench. */
export interface CauseListEntry {
  srNo: string;
  /** Judges sitting in this bench. */
  bench: string;
  listType: string;
  /** DD-MM-YYYY */
  date: string;
  /** Path on the API that serves the PDF. */
  pdfPath: string;
}

export interface BenchCauseList {
  bench: Bench;
  entries: CauseListEntry[];
  /** Set when eCourts could not be read for this bench and no saved copy exists; the others still load. */
  error?: string;
  /** When these entries were read from eCourts (ISO time). They may come from the API's saved copy. */
  fetchedAt?: string;
  /** eCourts could not be read just now: these entries are the last saved copy, from fetchedAt. */
  stale?: boolean;
  /** eCourts did not answer for this eCourts bench: these entries were read from the court's own website. */
  fromCourtSite?: boolean;
}

/** GET /api/courts/:id/cause-list?date=DD-MM-YYYY */
export interface CourtCauseList {
  id: number;
  name: string;
  date: string;
  total: number;
  benches: BenchCauseList[];
}
