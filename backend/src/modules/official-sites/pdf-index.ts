import type { CauseListEntry } from "@highcourts/shared";
import { getPage, textOf } from "./http.js";
import { sitePdfPath } from "./site-paths.js";
import type { SiteBenchRef } from "./types.js";

/**
 * Many court sites publish cause lists as a page of PDF links, the date in the link's text or
 * file name. These helpers read such a page; each court's reader says which links are its lists.
 */
export interface PdfLink {
  url: string;
  /** The link's text, as plain text. */
  text: string;
  /** The page's HTML just before the link (for readers that need its row or heading). */
  before: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Every link to a PDF on a page, resolved against the page's address. */
export function pdfLinks(html: string, pageUrl: string): PdfLink[] {
  const links: PdfLink[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+\.pdf)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = (m[1] as string).trim().replace(/&amp;/g, "&");
    let url: string;
    try {
      url = new URL(href, pageUrl).href;
    } catch {
      continue;
    }
    const index = m.index ?? 0;
    links.push({
      url,
      text: textOf(m[2] as string).replace(/\s+/g, " "),
      before: html.slice(Math.max(0, index - 3000), index),
    });
  }
  return links;
}

/**
 * Whether a text names the date (DD-MM-YYYY) in one of the ways court sites write it:
 * 07-12-2026, 07/12/2026, 07.12.2026, 07_12_2026, 07122026, "7th December 2026", "7 Dec, 2026".
 */
export function namesDate(text: string, date: string): boolean {
  const [dd, mm, yyyy] = date.split("-") as [string, string, string];
  const day = String(Number(dd));
  const numeric = new RegExp(
    `(?<!\\d)0?${day}\\s*[-/._ ]\\s*0?${Number(mm)}\\s*[-/._ ]\\s*${yyyy}(?!\\d)|(?<!\\d)${dd}${mm}${yyyy}(?!\\d)`,
  );
  if (numeric.test(text)) return true;
  const month = MONTHS[Number(mm) - 1] as string;
  return new RegExp(`(?<!\\d)${day}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${month}[a-z]*\\.?,?\\s+${yyyy}`, "i").test(text);
}

/** Whether a text names some date (in the forms namesDate reads). */
export const namesSomeDate = (text: string) =>
  /(?<!\d)\d{1,2}\s*[-/._ ]\s*\d{1,2}\s*[-/._ ]\s*(?:19|20)\d{2}(?!\d)|(?<!\d)\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?[a-z]{3,9}\.?,?\s+(?:19|20)\d{2}/i.test(
    text,
  );

/**
 * Whether a link is for the date: by its text when the text names a date, else by its file name
 * (not the folders above it, which some sites name after the week).
 */
export function linkNamesDate(link: PdfLink, date: string): boolean {
  if (namesSomeDate(link.text)) return namesDate(link.text, date);
  return namesDate(decodeURIComponent(new URL(link.url).pathname.split("/").pop() ?? ""), date);
}

/** Lists found on a court site's page, as cause-list entries opened through the API. */
export function pdfEntries(
  bench: SiteBenchRef,
  date: string,
  lists: { url: string; title: string; kind: string }[],
): CauseListEntry[] {
  const seen = new Set<string>();
  return lists
    .filter((list) => !seen.has(list.url) && seen.add(list.url))
    .map((list, i) => ({
      srNo: String(i + 1),
      bench: list.title.replace(/\s+/g, " ").trim(),
      listType: list.kind,
      date,
      pdfPath: sitePdfPath(bench, list.url),
    }));
}

/** The PDF links on the bench's cause-list page. */
export async function benchPdfLinks(bench: SiteBenchRef, url = bench.siteUrl): Promise<PdfLink[]> {
  return pdfLinks(await getPage(url), url);
}
