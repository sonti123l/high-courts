import type { CauseListEntry } from "@highcourts/shared";
import { fetchFromCourtSite } from "../../court-sites/upstream/index.js";
import { sitePdfPath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Delhi High Court's "Pdf Cause List" page (delhihighcourt.nic.in/web/cause-lists/cause-list)
 * is a table of the published PDFs, ten a page, newest first: title, date (DD-MM-YYYY), file.
 * `field_date_value_1=YYYY-MM-DD` keeps one date and `page=N` (from 0) pages through it.
 */
const MAX_PAGES = 10;
const PAGE_SIZE = 10;

const ROW =
  /views-field-title">([\s\S]*?)<\/td>\s*<td[^>]*views-field-field-date">([\s\S]*?)<\/td>[\s\S]*?href="([^"]+\.pdf)"[^>]*>[\s\S]*?<\/a>\s*(?:\(([^)]+)\))?/gi;

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

interface Row {
  title: string;
  date: string;
  href: string;
  size?: string;
}

export function parseDelhiCauseListPage(html: string): Row[] {
  return [...html.matchAll(ROW)].map(([, title, date, href, size]) => ({
    title: text(title),
    date: text(date),
    href,
    size: size?.trim(),
  }));
}

/** "Supplementary Cause List-3 …" → "Supplementary list"; the title itself says the rest. */
function kindOf(title: string): string {
  if (/pronounce/i.test(title)) return "Pronouncement of judgments";
  if (/supplementary/i.test(title)) return "Supplementary list";
  if (/advance/i.test(title)) return "Advance list";
  return "Cause list";
}

export async function delhiCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const [day, month, year] = date.split("-");
  const rows: Row[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(bench.siteUrl);
    url.search = new URLSearchParams({ field_date_value_1: `${year}-${month}-${day}`, page: String(page) }).toString();
    const res = await fetchFromCourtSite(url, { method: "GET", headers: new Headers() });
    if (res.status !== 200) throw new Error(`delhihighcourt.nic.in answered HTTP ${res.status}`);
    const found = parseDelhiCauseListPage(new TextDecoder().decode(res.body));
    rows.push(...found);
    if (found.length < PAGE_SIZE) break;
  }
  // Oldest first, as eCourts numbers its lists; the site lists newest first.
  return rows
    .filter((row) => row.date === date)
    .reverse()
    .map((row, i) => ({
      srNo: String(i + 1),
      bench: row.title,
      listType: row.size ? `${kindOf(row.title)} · ${row.size}` : kindOf(row.title),
      date,
      pdfPath: sitePdfPath(bench, new URL(row.href, bench.siteUrl).href),
    }));
}
