import type { CauseListEntry } from "@highcourts/shared";
import { postFormAjax, textOf } from "../http.js";
import { sitePdfPath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Kerala High Court's cause-list page (hckinfo.keralacourts.in/digicourt/…/viewCauselist) asks
 * Casedetailssearch/clistbyDate for a date (clist_date=YYYY-MM-DD) and gets a table, one row a
 * bench list: No, Bench (the judges), Court/Room, Cause List Type, Time, and a View link to the PDF
 * (Casedetailssearch/viewlist/…).
 */
const URL_PATH = "index.php/Casedetailssearch/clistbyDate";

export async function keralaCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const api = new URL(URL_PATH, new URL("/digicourt/", bench.siteUrl)).href;
  const html = await postFormAjax(api, { clist_date: date.split("-").reverse().join("-") });
  const entries: CauseListEntry[] = [];
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...(row as string).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, c]) => c as string);
    const link = (row as string).match(/href="([^"]*\/viewlist\/[^"]*)"/)?.[1]?.trim();
    if (cells.length < 5 || !link) continue;
    const [, judges = "", room = "", kind = "", time = ""] = cells.map(textOf);
    entries.push({
      srNo: String(entries.length + 1),
      bench: judges.replace(/\s*,\s*/g, ", "),
      listType: [kind, room && `Court ${room.split("/")[0]?.trim()}`, time].filter(Boolean).join(" · "),
      date,
      pdfPath: sitePdfPath(bench, new URL(link, api).href),
    });
  }
  return entries;
}
