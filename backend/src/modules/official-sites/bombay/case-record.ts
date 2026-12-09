import type { LabelledValue } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { blockLines } from "../mp/case-record.js";

/**
 * The "Case Details" tab of a Bombay High Court case page, which is laid out in rows of divs
 * (label | value) rather than a table: its heading line ("Case No. WP/1000/2024 with CNR No. …
 * was filed on … by … against …") and its fields.
 */
/** Where the "Case Details" tab is in the page: its <div>, from its opening tag to the matching close. */
function detailsTab(page: string): { start: number; end: number } | null {
  const id = page.indexOf('id="cn_CaseNoUpdates"');
  if (id < 0) return null;
  const start = page.lastIndexOf("<div", id);
  let depth = 0;
  for (const m of page.slice(start).matchAll(/<div\b|<\/div\s*>/gi)) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return { start, end: start + (m.index ?? 0) + m[0].length };
  }
  return { start, end: page.length };
}

/** The page without its "Case Details" tab (read into fields by bombayCaseDetails), for the rest. */
export function withoutCaseDetails(page: string): string {
  const tab = detailsTab(page);
  return tab ? page.slice(0, tab.start) + page.slice(tab.end) : page;
}

export function bombayCaseDetails(page: string): { fields: LabelledValue[]; heading: string } | null {
  const where = detailsTab(page);
  if (!where) return null;
  const tab = page.slice(where.start, where.end).replace(/<!--[\s\S]*?-->/g, "");
  const heading = squash(blockLines(tab.match(/class="card-header">([\s\S]*?)<\/div>/)?.[1] ?? "").join(" "));
  const fields: LabelledValue[] = [];
  for (const [, label, value] of tab.matchAll(
    /<div class="row py-1">\s*<div class="col-xxl-4[^"]*">([\s\S]*?)<\/div>\s*<div class="col-xxl-8[^"]*">([\s\S]*?)<\/div>\s*<\/div>/g,
  )) {
    const name = squash(blockLines(label).join(" "));
    const text = blockLines(value).join("\n");
    if (name && text) fields.push({ label: name, value: text });
  }
  if (heading) fields.unshift({ label: "Case", value: heading });
  return fields.length ? { fields, heading } : null;
}
