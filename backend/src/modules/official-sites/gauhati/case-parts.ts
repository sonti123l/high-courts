import type { CasePageSection } from "@highcourts/shared";
import { jsonTable, jsonText } from "../json-case.js";
import { sitePdfPath } from "../site-paths.js";
import type { CourtBenchRef } from "../types.js";

/** The parts of a Gauhati High Court case page beyond its details: parties, orders, sub-matters, links. */
type Json = Record<string, unknown>;

export const CASES = "https://ghcservices.assam.gov.in/case-status/";

const str = (v: unknown) => jsonText(v);

/** A side's extra parties, with what the court's page shows for each. */
export function parties(title: string, list: Json[]): CasePageSection | null {
  const named = list.filter((p) => str(p.name));
  if (!named.length) return null;
  const columns: [string, (p: Json, i: number) => string][] = [
    ["No.", (p, i) => str(p.party_no) || String(i + 1)],
    ["Name", (p) => str(p.name)],
    ["Father's name", (p) => str(p.father_name)],
    ["Age", (p) => (str(p.pet_age) === "0" ? "" : str(p.pet_age))],
    ["Address", (p) => str(p.address)],
    ["Advocate", (p) => str(p.adv_name)],
  ];
  const used = columns.filter(([, get]) => named.some((p, i) => get(p, i)));
  return {
    kind: "table",
    title,
    headers: used.map(([h]) => h),
    rows: named.map((p, i) => used.map(([, get]) => ({ text: get(p, i) }))),
  };
}

/** The extra advocates of a side, as the court's page lists them. */
export function extraAdvocates(title: string, advocate: unknown): CasePageSection | null {
  const extra = (advocate as Json | undefined)?.extra_advocates;
  return Array.isArray(extra) && extra.length ? jsonTable(title, extra as Json[]) : null;
}

/** Every order of the case, with its kind, neutral citation and the document. */
export function orders(bench: CourtBenchRef, list: Json[]): CasePageSection | null {
  if (!list.length) return null;
  return {
    kind: "table",
    title: "Court Orders",
    headers: ["Order No.", "Order Date", "Type", "Neutral Citation", "Reportable", "Document"],
    rows: list.map((o) => {
      const year = str(o.uploaded_file_year);
      const file = str(o.uploaded_file_name);
      const url = `${CASES}order-document/${encodeURIComponent(year)}/${encodeURIComponent(file)}`;
      const type =
        str(o.judgment) === "Y" ? "JUDGEMENT" : str((o.document_type as Json | undefined)?.docu_name) || "ORDER";
      return [
        { text: str(o.order_no) },
        { text: str(o.order_dt) },
        { text: type },
        { text: str(o.nc) },
        { text: str(o.reportable_judgement) === "Yes" ? "Yes" : "No" },
        year && file && o.uploaded_file_exists !== false
          ? { text: "View", pdfPath: sitePdfPath(bench, url) }
          : { text: "Not uploaded" },
      ];
    }),
  };
}

/** Sub-matters and linked cases: shown as the site gives them. */
export const listed = (title: string, rows: Json[]) => (rows.length ? jsonTable(title, rows) : null);
