import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { decode, squash } from "../case-status/parse/html.js";
import { blockLines } from "./mp/case-record.js";
import { sitePdfPath } from "./site-paths.js";
import type { CourtBenchRef } from "./types.js";

/**
 * A court site's case answer read generically: each table on it becomes a section, kept as the
 * site shows it. A table of "label | value" rows becomes fields; any other table stays a table,
 * its links to the court's documents opening through the API. Used by the CAPTCHA searches,
 * whose answer pages are simple tables.
 */

const cellsOf = (row: string) => [...row.matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t[hd]>/gi)];
const textIn = (html: string) => blockLines(html).join("\n");

/** Innermost tables first-to-last, each with the text just before it (its likely heading). */
function tables(html: string): { html: string; before: string }[] {
  const out: { html: string; before: string }[] = [];
  for (const m of html.matchAll(/<table\b[^>]*>((?:(?!<table\b)[\s\S])*?)<\/table>/gi)) {
    const before = blockLines(html.slice(Math.max(0, (m.index ?? 0) - 400), m.index)).at(-1) ?? "";
    out.push({ html: m[1], before });
  }
  return out;
}

/** A cell, with a link to one of the court's documents kept as a PDF path. */
function cell(bench: CourtBenchRef, html: string, base: string): CaseCell {
  const href = html.match(/<a[^>]*href="([^"#]+)"/i)?.[1];
  const text = textIn(html) || (href ? "View" : "");
  if (!href || /^javascript:/i.test(href)) return { text };
  const url = new URL(decode(href), base);
  return url.host === new URL(base).host ? { text, pdfPath: sitePdfPath(bench, url.href) } : { text };
}

function section(bench: CourtBenchRef, table: { html: string; before: string }, base: string): CasePageSection | null {
  const rows = [...table.html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, r]) => cellsOf(r));
  let title = table.before.length < 80 ? table.before : "";
  // A first row of one wide cell is the table's own heading.
  if (rows[0]?.length === 1 && rows.length > 1) title = squash(textIn(rows.shift()?.[0]?.[3] ?? "")) || title;
  const filled = rows.filter((r) => r.some(([, , , html]) => textIn(html)));
  if (!filled.length) return null;
  title ||= "Details";
  // A first row of headings over rows of data (Sr. No. | Date | …) is a table, not label/value pairs.
  const headed = filled.length > 1 && filled[0].length > 2 && filled[0].every(([, tag]) => tag.toLowerCase() === "h");
  const pairs = !headed && filled.every((r) => r.length % 2 === 0 && r.length <= 4);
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

/** The value of the first field whose label matches. */
const field = (sections: CasePageSection[], label: RegExp) =>
  sections.flatMap((s) => (s.kind === "fields" ? s.fields : [])).find((f) => label.test(f.label))?.value ?? "";

export function htmlCaseRecord(
  bench: CourtBenchRef,
  html: string,
  { base, benchName, caseNumber }: { base: string; benchName: string; caseNumber: string },
): CaseRecord {
  const clean = html.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "");
  const sections = tables(clean)
    .map((t) => section(bench, t, base))
    .filter((s): s is CasePageSection => s !== null);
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
