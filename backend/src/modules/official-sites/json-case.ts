import type { CasePageSection, LabelledValue } from "@highcourts/shared";
import { squash } from "../case-status/parse/html.js";
import { blockLines } from "./mp/case-record.js";

/**
 * A court site's case answered as JSON, shown in full: every value a person can read, as fields
 * or tables. Only the site's internal bookkeeping is left out: database ids, codes that stand for
 * a name given elsewhere, yes/no flags and change stamps (INTERNAL).
 */
type Json = Record<string, unknown>;

/** Keys that are the site's bookkeeping, not part of the case as a person reads it. */
const INTERNAL =
  /^(id|.*_id|.*_cd|.*_code|.*code|amd|display|.*_flag|flag_.*|timestamp|created_at|updated_at|deleted_at|jocode|orgid|resorgid|est_code_src|error)$/i;

/** "date_next_list" → "Date next list"; "petitionerAdv" → "Petitioner adv". */
export const humanLabel = (key: string) => {
  const words = key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_.]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** "2025-12-08T18:30:00.000000Z" (midnight in India, stored as UTC) → "09-12-2025". */
function isoDate(text: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) return undefined;
  const d = new Date(Date.parse(text) + 5.5 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

const EMPTY = /^(|-|--|null|undefined|0000-00-00|01\/01\/(1900|5000))$/i;

/** A value as text: dates readable, HTML as lines, lists and objects spelled out; "" when empty. */
export function jsonText(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(jsonText).filter(Boolean).join("\n");
  if (typeof value === "object") {
    return Object.entries(value as Json)
      .filter(([k]) => !INTERNAL.test(k))
      .map(([k, v]) => [humanLabel(k), jsonText(v)])
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
  }
  const text = String(value).trim();
  const lines = /<[a-z][^>]*>/i.test(text) ? blockLines(text).join("\n") : squash(text);
  return EMPTY.test(lines) ? "" : (isoDate(lines) ?? lines);
}

const isRows = (v: unknown): v is Json[] =>
  Array.isArray(v) && v.length > 0 && v.every((r) => r && typeof r === "object");

/** Rows of objects as a table: every column with something in it, in the site's order. */
export function jsonTable(title: string, rows: Json[], skip: RegExp = INTERNAL): CasePageSection | null {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !skip.test(k));
  const columns = keys.filter((k) => rows.some((r) => jsonText(r[k])));
  if (!columns.length) return null;
  return {
    kind: "table",
    title,
    headers: columns.map(humanLabel),
    rows: rows.map((r) => columns.map((k) => ({ text: jsonText(r[k]) }))),
  };
}

/**
 * Everything in `data` not already shown (`shown`: keys used elsewhere): plain values as fields
 * titled `title`, each list of rows as its own table, each nested object's values as fields.
 */
export function jsonRest(data: Json, shown: Set<string>, title = "More details"): CasePageSection[] {
  const fields: LabelledValue[] = [];
  const tables: CasePageSection[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (shown.has(key) || INTERNAL.test(key)) continue;
    if (isRows(value)) {
      const table = jsonTable(humanLabel(key), value);
      if (table) tables.push(table);
      continue;
    }
    const text = jsonText(value);
    if (text) fields.push({ label: humanLabel(key), value: text });
  }
  return [...(fields.length ? [{ kind: "fields" as const, title, fields }] : []), ...tables];
}
