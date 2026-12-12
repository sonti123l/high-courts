import type { CasePageSection } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import type { CourtBenchRef } from "../types.js";

/** The parts of a Supreme Court case page (see case-status.ts for how they are fetched). */
export const SITE = "https://www.sci.gov.in/";
/** Where the court keeps its lists, orders and judgments. */
export const PDF_HOSTS = ["api.sci.gov.in", "webapi.sci.gov.in"];

const attr = (tag: string, name: string) => decode(tag.match(new RegExp(`${name}=["']([^"']*)["']`))?.[1] ?? "");

/** A case is known to the site by its diary number and year. */
export interface Diary {
  no: string;
  year: string;
}

/** The cases a search found: each result row carries its case's diary number. */
export function diariesIn(html: string): Diary[] {
  const seen = new Map<string, Diary>();
  for (const [tag] of html.matchAll(/<tr\b[^>]*data-diary-no=[^>]*>/g)) {
    const diary = { no: attr(tag, "data-diary-no"), year: attr(tag, "data-diary-year") };
    if (/^\d+$/.test(diary.no) && /^\d{4}$/.test(diary.year)) seen.set(`${diary.no}/${diary.year}`, diary);
  }
  return [...seen.values()];
}

/** A part of the case page the site loads only when its heading is opened (Listing Dates, Orders, …). */
export interface Tab {
  name: string;
  title: string;
}

const INNER_TABLE = /<table\b[^>]*>(?:(?!<table\b)[\s\S])*?<\/table>/gi;
const isUnopenedTab = (table: string) => table.includes("caseDetailsTabHeading");

/** The tabs of a case page still to be fetched, and the page without their empty shells. */
export function splitTabs(html: string): { page: string; tabs: Tab[] } {
  const tabs: Tab[] = [];
  const page = html.replace(INNER_TABLE, (table) => {
    if (!isUnopenedTab(table)) return table;
    const tag = table.match(/<[^>]*caseDetailsTabHeading[^>]*>/)?.[0] ?? "";
    const heading = table.match(/<thead[\s\S]*?<\/thead>/i)?.[0] ?? table;
    const name = attr(tag, "data-tab-name");
    if (name) tabs.push({ name, title: squash(decode(heading.replace(/<[^>]+>/g, " "))) || name });
    return "";
  });
  return { page, tabs };
}

/** The court's viewer page for a PDF → the PDF itself, which the viewer frames. */
const directPdfs = (html: string) => html.replace(/\/view-pdf\/\?/g, "/sci-get-pdf/?");

/** A cell holding several documents ("03-05-2023 [ROP]", one a line) as one row each: a row opens one document. */
const oneLinkARow = (html: string) =>
  html.replace(/<tr\b[^>]*>\s*<td[^>]*>((?:(?!<\/?t[dr]\b)[\s\S])*)<\/td>\s*<\/tr>/gi, (row, cell: string) => {
    const links = cell.split(/(?=<a\b)/i);
    if (links.filter((l) => /^<a\b/i.test(l)).length < 2) return row;
    return links
      .filter((l) => l.replace(/<[^>]+>|\s|&nbsp;/g, ""))
      .map((l) => `<tr><td>${l}</td></tr>`)
      .join("");
  });

const read = (bench: CourtBenchRef, html: string, caseNumber: string) =>
  htmlCaseRecord(bench, oneLinkARow(directPdfs(html)), {
    base: SITE,
    pdfHosts: PDF_HOSTS,
    benchName: "Supreme Court of India",
    caseNumber,
  });

/** The main part of a case page, as a case record. */
export const pageRecord = read;

/** One tab's content (table rows, or a table of its own) as sections under the tab's heading. */
export function tabSections(bench: CourtBenchRef, tab: Tab, html: string): CasePageSection[] {
  if (!html.replace(/<[^>]+>|\s|&nbsp;/g, "")) return [];
  const { sections } = read(bench, /^\s*<t(r|body)\b/i.test(html) ? `<table>${html}</table>` : html, "");
  return sections.map((s) => (s.title === "Details" ? { ...s, title: tab.title } : s));
}
