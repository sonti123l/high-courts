import type { LabelledValue } from "@highcourts/shared";

/**
 * Small readers for eCourts' case page. Its HTML is not well formed (unclosed rows, "</br>",
 * headings inside tables), so it is read by splitting at tags rather than with a DOM parser.
 */
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const decode = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? entity;
    return String.fromCodePoint(code[1] === "x" ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1)));
  });

/** Collapses whitespace to single spaces. */
export const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Visible text, keeping line breaks from <br> (and eCourts' "</br>"). */
export function textOf(html: string): string {
  return decode(html.replace(/<\/?br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .split("\n")
    .map(squash)
    .join("\n")
    .trim();
}

export interface Section {
  heading: string;
  html: string;
}

/** The page cut at its <h2> headings: each heading with the HTML up to the next one. */
export function sections(html: string): Section[] {
  return html
    .split(/<h2[^>]*>/i)
    .slice(1)
    .map((part) => {
      const end = part.search(/<\/h2>/i);
      return { heading: squash(textOf(part.slice(0, end))), html: part.slice(end + 5) };
    });
}

/**
 * "Label : value" lines. On this page a label and its value sit in separate tags and the value
 * starts with ":", e.g. <label>Filing Date</label>: 09-01-2024. A label with no value gets "".
 */
export function labelledValues(html: string): LabelledValue[] {
  const segments = html
    .split(/<[^>]+>/)
    .map((s) => squash(decode(s)))
    .filter(Boolean);
  const out: LabelledValue[] = [];
  let label: string | undefined;
  for (const segment of segments) {
    if (segment.startsWith(":")) {
      if (label !== undefined) out.push({ label, value: squash(segment.slice(1)) });
      label = undefined;
    } else {
      if (label !== undefined) out.push({ label, value: "" });
      label = segment.replace(/\s*:\s*$/, "");
    }
  }
  if (label !== undefined) out.push({ label, value: "" });
  return out;
}

export interface RawTable {
  /** Column names, from a row of <th> cells or of bold cells; [] when the table has none. */
  headers: string[];
  /** Each row's cells as HTML, without the header row and without empty rows. */
  rows: string[][];
}

export const isBold = (cell: string) => /<(b|strong)\b/i.test(cell);

/**
 * The table rows in a section. eCourts wraps each heading in a one-cell layout table, so the
 * leftovers of those (rows with no text) are dropped.
 */
export function readTable(html: string): RawTable {
  const rows = html
    .split(/<tr[^>]*>/i)
    .slice(1)
    .map((row) => ({ th: /<th\b/i.test(row), cells: row.split(/<t[dh][^>]*>/i).slice(1) }))
    .filter((row) => row.cells.some((cell) => textOf(cell)));
  const first = rows[0];
  const header = first && (first.th || (rows.length > 1 && first.cells.every(isBold)));
  if (!header) return { headers: [], rows: rows.map((r) => r.cells) };
  return { headers: first.cells.map((cell) => squash(textOf(cell))), rows: rows.slice(1).map((r) => r.cells) };
}

/** A cell's text with eCourts' line breaks, blank lines dropped. */
export const cellText = (cell: string) => textOf(cell).split("\n").filter(Boolean).join("\n");
