import type { CauseListEntry } from "@highcourts/shared";
import { getPage, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Orissa High Court's cause-list page (orissahighcourt.nic.in/cause-list/) is a table of the
 * latest list of each kind (Weekly List, Supplementary List, Notice, Lawazima…) with its upload
 * time; its daily lists are on eCourts only. A kind is offered for a date when it was uploaded in
 * the few days up to it. Each row links a viewer page (cause-list-pdf-view/<id>/) that embeds the
 * PDF (uploads/cause_list/<n>.pdf).
 */
const RECENT_DAYS = 3;

const ROW = /<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>\s*<a href="([^"]+)"[\s\S]*?<td>\s*(\d{2})-(\d{2})-(\d{4})[^<]*<\/td>/g;

const dayNumber = (d: string, m: string, y: string) => Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000;

export async function odishaCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const [dd, mm, yyyy] = date.split("-") as [string, string, string];
  const wanted = dayNumber(dd, mm, yyyy);
  const html = (await getPage(bench.siteUrl)).replace(/<!--[\s\S]*?-->/g, "");
  const rows = [...html.matchAll(ROW)].filter(([, , , d, m, y]) => {
    const uploaded = dayNumber(d as string, m as string, y as string);
    return uploaded <= wanted && uploaded > wanted - 1 - RECENT_DAYS;
  });
  const lists = await Promise.all(
    rows.map(async ([, kind, viewer, d, m, y]) => {
      const page = await getPage(viewer as string);
      const pdf = page.match(/<object[^>]*data="([^"]+\.pdf)"/)?.[1];
      const title = textOf(kind as string);
      return pdf ? { url: new URL(pdf, viewer).href, title, kind: `${title} · uploaded ${d}-${m}-${y}` } : undefined;
    }),
  );
  return pdfEntries(
    bench,
    date,
    lists.filter((list) => list !== undefined),
  );
}
