import type { LabelledValue } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { blockLines } from "../mp/case-record.js";

/**
 * The "Case Details" tab of a Bombay High Court case page, which is laid out in rows of divs
 * (label | value) rather than a table: its heading line ("Case No. WP/1000/2024 with CNR No. …
 * was filed on … by … against …") and its fields.
 */
export function bombayCaseDetails(page: string): { fields: LabelledValue[]; heading: string } | null {
  const start = page.indexOf('id="cn_CaseNoUpdates"');
  if (start < 0) return null;
  const end = page.indexOf('class="card tab-pane', start + 1);
  const tab = page.slice(start, end > 0 ? end : undefined).replace(/<!--[\s\S]*?-->/g, "");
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
