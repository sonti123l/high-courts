import type { CauseListEntry } from "@highcourts/shared";
import { indiaDate } from "../cause-lists/freshness.js";
import { pdfEntries } from "./pdf-index.js";
import type { SiteBenchRef } from "./types.js";

/**
 * Some courts publish their entire cause list as one PDF at a fixed address that always holds the
 * latest list (Karnataka, one per bench; Andhra Pradesh), with no date the page states. As a
 * backup it is offered for today and tomorrow only, named for what it is: the latest list the court
 * has published, whose date is inside it.
 */
export function latestPdfEntries(bench: SiteBenchRef, date: string, url: string): CauseListEntry[] {
  if (date !== indiaDate(0) && date !== indiaDate(1)) return [];
  return pdfEntries(bench, date, [
    { url, title: "Entire cause list", kind: "Latest published by the court (check the date inside)" },
  ]);
}

/** Karnataka: entire_causelist.php shows pdfs/consolidatedCauselist/<bench>consolidation.pdf (siteCode: blr, dwd, klb). */
export async function karnatakaCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const url = new URL(`pdfs/consolidatedCauselist/${bench.siteCode ?? "blr"}consolidation.pdf`, bench.siteUrl).href;
  return latestPdfEntries(bench, date, url);
}

/** Andhra Pradesh: the cause-list page's "Entire Cause List" button opens /Hcdbs/upload/apclist.pdf. */
export async function andhraCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  return latestPdfEntries(bench, date, new URL("/Hcdbs/upload/apclist.pdf", bench.siteUrl).href);
}
