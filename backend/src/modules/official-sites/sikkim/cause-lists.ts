import type { CauseListEntry } from "@highcourts/shared";
import { getPage, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Sikkim High Court's cause-list page (hcs.gov.in/hcs/cause-list) is a table, newest date first:
 * one row a day ("Cause List for 17/12/2026"), one column a bench (Division Bench I, Hon'ble The
 * Chief Justice, Hon'ble Judge I…), a "View" link where that bench sits. `page=N` pages back.
 */
const MAX_PAGES = 3;

const sortable = (ddmmyyyy: string) => ddmmyyyy.split(/[-/]/).reverse().join("");

/** Column id → its heading, e.g. "view-field-full-bench-table-column" → "Full Bench". */
function headings(html: string): Map<string, string> {
  return new Map(
    [...html.matchAll(/<th id="([^"]+)"[^>]*>([\s\S]*?)<\/th>/g)].map(([, id, h]) => [
      id as string,
      textOf(h as string),
    ]),
  );
}

export async function sikkimCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const lists: { url: string; title: string; kind: string }[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(bench.siteUrl);
    url.searchParams.set("page", String(page));
    const html = (await getPage(url.href)).replace(/<!--[\s\S]*?-->/g, "");
    const columns = headings(html);
    let older = false;
    for (const [, row] of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const cells = [...(row as string).matchAll(/<td headers="([^"]+)"[^>]*>([\s\S]*?)<\/td>/g)];
      const day = textOf(cells[0]?.[2] ?? "").match(/(\d{2})\/(\d{2})\/(\d{4})/)?.[0];
      if (!day) continue;
      if (sortable(day) < sortable(date)) older = true;
      if (day.replaceAll("/", "-") !== date) continue;
      for (const [, column, cell] of cells.slice(1)) {
        const href = (cell as string).match(/href="([^"]+\.pdf)"/)?.[1];
        const title = columns.get(column as string) ?? "Cause list";
        if (href) lists.push({ url: new URL(href, url).href, title, kind: "Cause list" });
      }
    }
    if (older) break;
  }
  return pdfEntries(bench, date, lists);
}
