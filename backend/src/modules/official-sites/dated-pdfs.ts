import type { CauseListEntry } from "@highcourts/shared";
import { benchPdfLinks, linkNamesDate, pdfEntries } from "./pdf-index.js";
import type { SiteBenchRef } from "./types.js";

/**
 * A court page that links its lists as PDFs titled (or named) with their day, e.g.
 * Jharkhand's "Entire Cause List" ("DAILY CAUSELIST FOR MONDAY THE 7th DECEMBER 2026") and the
 * J&K High Court's wing pages ("Causelist Dated:- 07-12-2026"). A day's lists are the links that
 * name it: daily, supplementary, notices.
 */
function kindOf(title: string): string {
  if (/supplementary/i.test(title)) return "Supplementary list";
  if (/notice/i.test(title)) return "Notice";
  if (/advance/i.test(title)) return "Advance list";
  if (/daily/i.test(title)) return "Daily cause list";
  return "Cause list";
}

export async function datedPdfCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const lists = (await benchPdfLinks(bench))
    .filter((link) => linkNamesDate(link, date))
    .map((link) => ({ url: link.url, title: link.text || "Cause list", kind: kindOf(link.text) }));
  return pdfEntries(bench, date, lists);
}
