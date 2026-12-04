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
  /** Set when eCourts could not be read for this bench; the others still load. */
  error?: string;
}

/** GET /api/courts/:id/cause-list?date=DD-MM-YYYY */
export interface CourtCauseList {
  id: number;
  name: string;
  date: string;
  total: number;
  benches: BenchCauseList[];
}
