import type { CauseListEntry } from "@highcourts/shared";
import { benchPdfLinks, pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Gauhati High Court's "Consolidated Cause List" page (ghconline.gov.in) covers the Principal Seat.
 * Its files are named by kind and date: NewCList/<kind>-DD-MM-YYYY[-n].pdf.
 */
const KINDS: Record<string, string> = {
  dl: "Daily cause list",
  sl: "Supplementary list",
  lz: "Lawazima list",
  no: "Notice",
  vc: "Video conference list",
  vl: "Vacation list",
  la: "Lok Adalat list",
  ro: "Roster",
};

export async function gauhatiCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const file = new RegExp(`/NewCList/([a-z]+)-${date}(?:-(\\d+))?\\.pdf$`, "i");
  const lists = (await benchPdfLinks(bench)).flatMap((link) => {
    const [, code = "", part] = link.url.match(file) ?? [];
    if (!code) return [];
    const kind = KINDS[code.toLowerCase()] ?? `List (${code})`;
    return [{ url: link.url, title: "All courts", kind: part ? `${kind} ${part}` : kind }];
  });
  return pdfEntries(bench, date, lists);
}
