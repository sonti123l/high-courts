import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { decode, squash } from "../case-status/parse/html.js";
import { blockLines } from "./mp/case-record.js";
import { sitePdfPath } from "./site-paths.js";
import type { CourtBenchRef } from "./types.js";

/**
 * A court site's case answer read generically, losing nothing: each table on it becomes a section,
 * kept as the site shows it, and the text between tables (headings with values, notes, status
 * lines) is kept too, in its place. A table of "label | value" rows becomes fields; any other
 * table stays a table, its links to the court's documents opening through the API.
 */

const cellsOf = (row: string) => [...row.matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t[hd]>/gi)];
const textIn = (html: string) => blockLines(html).join("\n");

interface Table {
  html: string;
  /** The text just before it: its likely heading. */
  before: string;
  start: number;
  end: number;
}

/** Innermost tables first-to-last, with where each is in the page. */
function tables(html: string): Table[] {
  const out: Table[] = [];
  for (const m of html.matchAll(/<table\b[^>]*>((?:(?!<table\b)[\s\S])*?)<\/table>/gi)) {
    const start = m.index ?? 0;
    const before = blockLines(html.slice(Math.max(0, start - 400), start)).at(-1) ?? "";
    out.push({ html: m[1], before, start, end: start + m[0].length });
  }
  return out;
}

/** Where the page is, and the court's other hosts whose documents it links. */
interface LinkBase {
  base: string;
  pdfHosts?: string[];
}

/** A cell, with a link to one of the court's documents kept as a PDF path. */
function cell(bench: CourtBenchRef, html: string, { base, pdfHosts = [] }: LinkBase): CaseCell {
  const href = html.match(/<a[^>]*href="([^"#]+)"/i)?.[1];
  const text = textIn(html) || (href ? "View" : "");
  if (!href || /^javascript:/i.test(href)) return { text };
  const url = new URL(decode(href), base);
  return [new URL(base).host, ...pdfHosts].includes(url.host)
    ? { text, pdfPath: sitePdfPath(bench, url.href) }
    : { text };
}

function section(bench: CourtBenchRef, table: Table, base: LinkBase): CasePageSection | null {
  const rows = [...table.html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, r]) => cellsOf(r));
  let title = table.before.length < 80 ? table.before : "";
  // A first row of one wide cell is the table's own heading, unless it opens a document.
  const opens = /<a\b[^>]*href=/i.test(rows[0]?.[0]?.[3] ?? "");
  if (rows[0]?.length === 1 && rows.length > 1 && !opens) title = squash(textIn(rows.shift()?.[0]?.[3] ?? "")) || title;
  // A row with only a link (an icon to an order) still has something in it.
  const filled = rows.filter((r) => r.some(([, , , html]) => textIn(html) || /<a\b[^>]*href=/i.test(html)));
  if (!filled.length) return null;
  title ||= "Details";
  // A first row of headings over rows of data (Sr. No. | Date | …) is a table, not label/value pairs.
  const headed = filled.length > 1 && filled[0].length >= 2 && filled[0].every(([, tag]) => tag.toLowerCase() === "h");
  // Label/value pairs only when every value has its label: otherwise a table keeps them all.
  const labelled = (r: RegExpMatchArray[]) =>
    r.every((c, i) => i % 2 === 1 || textIn(c[3]) || !textIn(r.at(i + 1)?.[3] ?? ""));
  const pairs = !headed && filled.every((r) => r.length % 2 === 0 && r.length <= 4 && labelled(r));
  if (pairs && filled.some((r) => r.length >= 2)) {
    const fields: LabelledValue[] = filled.flatMap((r) => {
      const out: LabelledValue[] = [];
      for (let i = 0; i < r.length; i += 2) {
        const label = squash(textIn(r.at(i)?.[3] ?? "")).replace(/\s*:\s*$/, "");
        if (label) out.push({ label, value: textIn(r.at(i + 1)?.[3] ?? "").replace(/^:\s*/, "") });
      }
      return out;
    });
    return { kind: "fields", title, fields };
  }
  const head = filled[0].every(([, tag, , html]) => tag.toLowerCase() === "h" || /<(b|strong)\b/i.test(html));
  const headers = head ? filled[0].map(([, , , html]) => squash(textIn(html))) : [];
  const body = (head ? filled.slice(1) : filled).map((r) => r.map(([, , , html]) => cell(bench, html, base)));
  return { kind: "table", title, headers, rows: body };
}

/** Text outside the tables, as its own section; the line a table takes as its heading is left to it. */
function between(html: string, heading: string | undefined): CasePageSection | null {
  const lines = blockLines(html);
  if (heading && squash(lines.at(-1) ?? "") === squash(heading)) lines.pop();
  const text = lines.join("\n").trim();
  return text ? { kind: "text", title: "Details", text } : null;
}

/** The page in order: its tables, and the text before, between and after them. */
function sectionsOf(bench: CourtBenchRef, clean: string, base: LinkBase): CasePageSection[] {
  const found = tables(clean);
  if (!found.length) return [];
  const out: CasePageSection[] = [];
  let from = 0;
  for (const t of found) {
    const table = section(bench, t, base);
    const gap = between(clean.slice(from, t.start), table && table.title === t.before ? t.before : undefined);
    if (gap) out.push(gap);
    if (table) out.push(table);
    from = t.end;
  }
  const tail = between(clean.slice(from), undefined);
  if (tail) out.push(tail);
  return out;
}

/** The value of the first field whose label matches. */
const field = (sections: CasePageSection[], label: RegExp) =>
  sections.flatMap((s) => (s.kind === "fields" ? s.fields : [])).find((f) => label.test(f.label))?.value ?? "";

export function htmlCaseRecord(
  bench: CourtBenchRef,
  html: string,
  { benchName, caseNumber, ...links }: LinkBase & { benchName: string; caseNumber: string },
): CaseRecord {
  // The site's own menus, banner and footer are not part of the case.
  const clean = html.replace(
    /<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav\b[\s\S]*?<\/nav>|<header\b[\s\S]*?<\/header>|<footer\b[\s\S]*?<\/footer>/gi,
    "",
  );
  const sections = sectionsOf(bench, clean, links);
  if (!sections.length) sections.push({ kind: "text", title: "Details", text: textIn(clean) });
  const petitioner = field(sections, /petitioner|appellant/i).split("\n")[0];
  const respondent = field(sections, /respondent/i).split("\n")[0];
  return {
    cnr: textIn(clean).match(/\b[A-Z]{4}\d{12}\b/)?.[0] ?? "",
    caseNumber,
    title: respondent ? `${petitioner} Vs ${respondent}` : petitioner,
    benchName,
    sections,
  };
}
