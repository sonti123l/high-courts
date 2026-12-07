import type { CauseListEntry } from "@highcourts/shared";
import { postFormJson, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Uttarakhand High Court's cause-list page (ehcr.uk.gov.in/uk_causelist/view_causelist.php) asks
 * view_causelist_ajax.php for a date (rad_val=a: every kind; cause_date=YYYY-MM-DD) and gets
 * { data: <table> }: one row a list, "DAILY CAUSELIST (Uploaded Date …)", with its PDF under
 * uploaded_causelist/.
 */
function kindOf(title: string): string {
  if (/supplementary/i.test(title)) return "Supplementary list";
  if (/advance/i.test(title)) return "Advance list";
  if (/weekly/i.test(title)) return "Weekly list";
  if (/defect/i.test(title)) return "Defect list";
  return "Daily cause list";
}

export async function uttarakhandCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const api = new URL("view_causelist_ajax.php", bench.siteUrl).href;
  const { data = "" } = await postFormJson<{ data?: string }>(api, {
    rad_val: "a",
    cause_date: date.split("-").reverse().join("-"),
  });
  const lists = [...data.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, row]) => {
    const href = (row as string).match(/href=["']([^"']+\.pdf)["']/i)?.[1];
    const cells = [...(row as string).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, c]) => textOf(c as string));
    if (!href || cells.length < 2) return [];
    const title = (cells[1] as string).replace(/\s*\(Uploaded Date[^)]*\)\s*$/i, "").trim();
    return [{ url: new URL(href, api).href, title, kind: kindOf(title) }];
  });
  return pdfEntries(bench, date, lists);
}
