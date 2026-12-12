import type { CauseListEntry } from "@highcourts/shared";
import { indiaDate, isPastDate } from "../../cause-lists/freshness.js";
import { getPage, textOf } from "../http.js";
import { pdfEntries } from "../pdf-index.js";
import type { SiteBenchRef } from "../types.js";

/**
 * The Supreme Court's published lists (www.sci.gov.in/cause-list, "Cause Lists at a Glance"): a
 * table open to everyone, one column per kind of list, each cell a date linking its PDF on
 * api.sci.gov.in. (The search form below it, by judge or advocate, has a CAPTCHA and is not used.)
 */
const COLUMNS: [title: string, kind: string][] = [
  ["Judges – Miscellaneous matters", "Advance list"],
  ["Judges – Miscellaneous matters", "Main list"],
  ["Judges – Miscellaneous matters", "Supplementary list"],
  ["Judges – Regular matters", "Main list"],
  ["Judges – Regular matters", "Supplementary list"],
  ["Chamber matters", "Main list"],
  ["Chamber matters", "Supplementary list"],
  ["Single Judge matters", "Main list"],
  ["Single Judge matters", "Supplementary list"],
  ["Review and Curative petitions", "Main list"],
  ["Review and Curative petitions", "Supplementary list"],
  ["Registrar's court", "Main list"],
  ["Registrar's court", "Supplementary list"],
  ["Weekly list", "Main list"],
];

/** DD-MM-YYYY → a number that sorts by date. */
const sortable = (date: string) => Number(date.split("-").reverse().join(""));

/** Whether a cell's text names the date: "14-12-2026", or a weekly list's first and last day. */
function covers(text: string, date: string): boolean {
  const days = (text.match(/\d{2}-\d{2}-\d{4}/g) ?? []).map(sortable);
  const day = sortable(date);
  return days.length > 1 ? day >= days[0] && day <= days[days.length - 1] : days[0] === day;
}

interface Published {
  url: string;
  title: string;
  kind: string;
}

/** The table's lists for a date, in its columns' order. */
export function listsOn(html: string, date: string): Published[] {
  const body = html.match(/<table class="causelist-glance[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)?.[1];
  if (body === undefined) throw new Error("The Supreme Court's cause-list page has changed (no list table found)");
  const found: (Published & { column: number })[] = [];
  for (const [, row] of body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    // The first row starts with a cell spanning all rows ("ALL COURTS").
    const cells = [...row.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].filter(([, attrs]) => !/rowspan/.test(attrs));
    if (cells.length !== COLUMNS.length) {
      throw new Error("The Supreme Court's cause-list page has changed (its columns are different)");
    }
    cells.forEach(([, , cell], column) => {
      for (const [, url, text] of cell.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
        const [title, kind] = COLUMNS[column];
        if (covers(textOf(text), date)) found.push({ url, title, kind, column });
      }
    });
  }
  return found.sort((a, b) => a.column - b.column);
}

const isWeekend = (date: string) => [0, 6].includes(new Date(date.split("-").reverse().join("-")).getUTCDay());

export async function supremeCourtCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const lists = listsOn(await getPage(bench.siteUrl), date);
  // A day's lists leave the page once it is over. Saying "none" then would replace the copy saved
  // while they were there, so a court day that is missing is an error, which keeps that copy.
  if (!lists.length && !isWeekend(date) && (isPastDate(date) || date === indiaDate())) {
    throw new Error("The Supreme Court's website lists only current and coming dates, and has nothing for this one.");
  }
  return pdfEntries(bench, date, lists);
}
