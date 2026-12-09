import type { CasePageSection, CaseRecord } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { jsonText } from "../json-case.js";

/**
 * A Gujarat High Court case from GetData's JSON: `data` is a list of one-key objects, each a
 * part of the case page (maindetails, litigant, respondant, advocate, orderhistory, …) holding
 * rows. Each part with rows becomes a table, the main details a list of fields.
 */
type Row = Record<string, unknown>;

const TITLES: Record<string, string> = {
  maindetails: "Case Details",
  litigant: "Petitioners",
  respondant: "Respondents",
  advocate: "Advocates",
  officeobjection: "Office Objections",
  classification: "Classification",
  lowercourt: "Lower Court Details",
  detention: "Detention",
  officedetails: "Documents Filed",
  linkedmatters: "Linked Matters",
  linkedmatterscp: "Listing History",
  orderhistory: "Orders",
  groupmatter: "Group Matters",
  taggedorder: "Tagged Orders",
  notbefore: "Not Before",
  departmentdetail: "Departments",
  firdetail: "FIR Details",
  otherlcdetails: "Other Lower Court Details",
  applicationmatters: "Applications",
  lpamatters: "LPA Matters",
  caveatdetails: "Caveats",
};

/** Internal ids and codes the page does not show. */
const HIDDEN = /^(ccin|cino|rnum|srno|advcd|classcode|litiganttypecode|mccin|tref)/i;

/** A value as text: HTML as lines, nested lists and objects spelled out (json-case.ts). */
const text = (v: unknown) => jsonText(v);
/** "casedescriptionlm" → "casedescription" → "Casedescription"; "LCJUDGEMENTDATE" → "Lcjudgementdate". */
const label = (key: string) => {
  const k = key.replace(/(lmcp|lm|oh)$/i, "");
  return k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
};

/** A part's rows: a list of rows, or one row. */
const rowsOf = (value: unknown): Row[] =>
  Array.isArray(value) ? (value as Row[]) : value && typeof value === "object" ? [value as Row] : [];

function section(key: string, rows: Row[]): CasePageSection | null {
  if (!rows.length) return null;
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !HIDDEN.test(k));
  const filled = rows.filter((r) => keys.some((k) => text(r[k])));
  if (!keys.length || !filled.length) return null;
  const title = TITLES[key] ?? label(key);
  if (filled.length === 1 && keys.length > 2) {
    const fields = keys.map((k) => ({ label: label(k), value: text(filled[0][k]) })).filter((f) => f.value);
    return { kind: "fields", title, fields };
  }
  return {
    kind: "table",
    title,
    headers: keys.map(label),
    rows: filled.map((r) => keys.map((k) => ({ text: text(r[k]) }))),
  };
}

export function gujaratCaseRecord(data: Row[], caseNumber: string): CaseRecord {
  const sections = data
    .flatMap((part) => Object.entries(part))
    .map(([key, value]) => section(key, rowsOf(value)))
    .filter((s): s is CasePageSection => s !== null);
  const main = (data.find((p) => "maindetails" in p)?.maindetails as Row[] | undefined)?.[0] ?? {};
  const names = (key: string, field: string) =>
    ((data.find((p) => key in p)?.[key] as Row[] | undefined) ?? []).map((r) => squash(text(r[field])));
  const [petitioner] = names("litigant", "litigantname");
  const [respondent] = names("respondant", "respondantname");
  return {
    cnr: text(main.cino),
    caseNumber: text(main.casedesc) || caseNumber,
    title: respondent ? `${petitioner ?? ""} Vs ${respondent}` : (petitioner ?? ""),
    benchName: "High Court of Gujarat",
    sections,
  };
}
