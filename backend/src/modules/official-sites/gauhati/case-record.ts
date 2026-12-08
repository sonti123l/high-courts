import type { CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { sitePdfPath } from "../site-paths.js";
import type { CourtBenchRef } from "../types.js";

/**
 * A Gauhati High Court case from its case-status server's JSON (case-status/proxy/cases/<CINO>,
 * and case-orders/<CINO> for its orders), as the court's own case page shows it.
 */
type Json = Record<string, unknown>;

const SITE = "https://ghcservices.assam.gov.in/case-status/";

const str = (v: unknown) => (v == null ? "" : squash(String(v)));
/** "2025-12-08T18:30:00.000000Z" (midnight in India, as UTC) → "09-12-2025". */
function date(v: unknown): string {
  const t = Date.parse(str(v));
  if (Number.isNaN(t)) return "";
  const d = new Date(t + 5.5 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Json) : {});
const rows = (v: unknown) => (Array.isArray(v) ? (v as Json[]) : []);

function fields(c: Json): LabelledValue[] {
  const type = (k: string) => str(obj(c[k]).type_name);
  const list: [string, string][] = [
    ["Case number", `${type("registered_case_type")} ${str(c.reg_no)}/${str(c.reg_year)}`],
    ["CNR number", str(c.cino)],
    ["Filing number", `${type("filing_case_type")} ${str(c.fil_no)}/${str(c.fil_year)}`],
    ["Filing date", date(c.date_of_filing)],
    ["Registration date", date(c.dt_regis)],
    ["Status", str(c.case_state)],
    ["Next listing date", date(c.date_next_list)],
    ["Listed for", str(obj(c.next_purpose).purpose_name)],
    ["Last listing date", date(c.date_last_list)],
    ["Decision date", date(c.date_of_decision)],
    ["Bench", str(obj(c.bench).bench_type_name)],
    ["Subject", str(obj(c.subject).subject_name)],
    ["Petitioner", str(c.pet_name)],
    ["Petitioner's advocate", str(obj(c.petitioner_advocate).adv_name) || str(c.pet_adv)],
    ["Respondent", str(c.res_name)],
    ["Respondent's advocate", str(obj(c.respondent_advocate).adv_name) || str(c.res_adv)],
  ];
  return list.filter(([, v]) => v && !/^\s*\/?\s*$/.test(v)).map(([label, value]) => ({ label, value }));
}

function parties(title: string, list: Json[]): CasePageSection | null {
  const named = list.filter((p) => str(p.name));
  if (!named.length) return null;
  return {
    kind: "table",
    title,
    headers: ["No.", "Name", "Advocate"],
    rows: named.map((p, i) => [
      { text: str(p.party_no) || String(i + 1) },
      { text: str(p.name) },
      { text: str(p.adv_name) },
    ]),
  };
}

export function gauhatiCaseRecord(bench: CourtBenchRef, c: Json, orders: Json[]): CaseRecord {
  const sections: CasePageSection[] = [{ kind: "fields", title: "Case Details", fields: fields(c) }];
  for (const s of [
    parties("Extra petitioners", rows(c.petitioners)),
    parties("Extra respondents", rows(c.respondents)),
  ]) {
    if (s) sections.push(s);
  }
  if (orders.length) {
    sections.push({
      kind: "table",
      title: "Orders",
      headers: ["Order No.", "Order Date", "Document"],
      rows: orders.map((o) => {
        const year = str(o.uploaded_file_year);
        const file = str(o.uploaded_file_name);
        const url = `${SITE}order-document/${encodeURIComponent(year)}/${encodeURIComponent(file)}`;
        return [
          { text: str(o.order_no) },
          { text: date(o.order_dt) },
          year && file ? { text: "View", pdfPath: sitePdfPath(bench, url) } : { text: "" },
        ];
      }),
    });
  }
  const type = str(obj(c.registered_case_type).type_name);
  return {
    cnr: str(c.cino),
    caseNumber: `${type} ${str(c.reg_no)}/${str(c.reg_year)}`.trim(),
    title: str(c.res_name) ? `${str(c.pet_name)} Vs ${str(c.res_name)}` : str(c.pet_name),
    benchName: "Gauhati High Court",
    sections,
  };
}
