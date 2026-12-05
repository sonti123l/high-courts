import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { cellText, decode, isBold, labelledValues, readTable, sections, squash, textOf } from "./html.js";

/** Turns an order's eCourts link (display_pdf.php?…) into a path on this API, or undefined. */
export type OrderPdfPath = (ecourtsHref: string) => string | undefined;

/**
 * eCourts glues the judge's code to the name ("3329VENKATESWARLU NIMMAGADDA"); the code means
 * nothing to a reader, so it is the one thing taken out.
 */
const tidy = ({ label, value }: LabelledValue): LabelledValue => ({
  label,
  value: /^coram$/i.test(label) ? value.replace(/^\d+/, "") : value,
});

function cell(html: string, pdfPath: OrderPdfPath): CaseCell {
  const href = /href\s*=\s*['"]([^'"]*display_pdf\.php[^'"]*)['"]/i.exec(html)?.[1];
  const path = href ? pdfPath(decode(href)) : undefined;
  return { text: cellText(html), ...(path ? { pdfPath: path } : {}) };
}

/** "1) Name", then the lines that belong to it ("Advocate- X"), until the next number. */
function numberedItems(lines: string[]): string[][] {
  const items: string[][] = [];
  for (const line of lines) {
    if (/^\d+\)/.test(line) || items.length === 0) items.push([line]);
    else items.at(-1)?.push(line);
  }
  return items;
}

/** One section in the shape eCourts gives it: a table, label/value lines, a numbered list, or text. */
function readSection(title: string, html: string, pdfPath: OrderPdfPath): CasePageSection {
  const table = readTable(html);
  if (table.headers.length > 0) {
    const width = table.headers.length;
    const rows = table.rows.map((cells) =>
      Array.from({ length: width }, (_, i) => (cells[i] === undefined ? { text: "" } : cell(cells[i], pdfPath))),
    );
    return { title, kind: "table", headers: table.headers, rows };
  }
  if (table.rows.length > 0) {
    // A table with no header row: label/value pairs (Category Details), or plain rows.
    if (table.rows.every((cells) => cells.length === 2 && isBold(cells[0]))) {
      const fields = table.rows.map(([label, value]) => ({ label: squash(textOf(label)), value: cellText(value) }));
      return { title, kind: "fields", fields };
    }
    return { title, kind: "table", headers: [], rows: table.rows.map((cells) => cells.map((c) => cell(c, pdfPath))) };
  }
  const lines = textOf(html).split("\n").filter(Boolean);
  if (lines[0] && /^\d+\)/.test(lines[0])) return { title, kind: "list", items: numberedItems(lines) };
  const fields = labelledValues(html).map(tidy);
  if (fields.length > 0) return { title, kind: "fields", fields };
  return { title, kind: "text", text: lines.join("\n") };
}

/**
 * Reads eCourts' case page (o_civil_case_history.php) section by section, in its order and with
 * its headings, labels and columns. Courts differ in which sections they show (Linked Cases,
 * Document Details…); every section on the page is kept.
 */
export function parseCaseHistory(
  html: string,
  match: { cnr: string; caseNumber: string; title: string },
  pdfPath: OrderPdfPath,
): CaseRecord {
  const [bench, ...rest] = sections(html);
  if (!rest.some((s) => /^Case Details/i.test(s.heading))) {
    throw new Error(`eCourts did not return the case page: ${squash(textOf(html)).slice(0, 120)}`);
  }
  return {
    cnr: match.cnr,
    caseNumber: match.caseNumber,
    title: squash(decode(match.title)),
    benchName: bench.heading,
    sections: rest.map((s) => readSection(s.heading, s.html, pdfPath)),
  };
}
