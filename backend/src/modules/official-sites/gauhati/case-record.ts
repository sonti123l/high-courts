import type { CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { jsonText } from "../json-case.js";
import type { CourtBenchRef } from "../types.js";
import { extraAdvocates, listed, orders, parties } from "./case-parts.js";

/**
 * A Gauhati High Court case from its case-status server's JSON, with everything the court's own
 * case page shows: proxy/cases/<CINO> (details, parties, advocates), case-orders/<CINO> (every
 * page of orders), case-sub/<CINO> (sub-matters) and case.link/<CINO> (linked cases).
 */
type Json = Record<string, unknown>;

export interface GauhatiParts {
  orders: Json[];
  subMatters: Json[];
  linked: Json[];
}

const str = (v: unknown) => jsonText(v);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Json) : {});
const rows = (v: unknown) => (Array.isArray(v) ? (v as Json[]) : []);

/** "MR. A R SIKDAR (AS-334-1994)": an advocate with the enrolment number the court's page shows. */
const advocate = (a: Json, fallback: unknown) => {
  const name = str(a.adv_name) || str(fallback);
  return name && str(a.adv_reg) ? `${name} (${str(a.adv_reg)})` : name;
};

function fields(c: Json): LabelledValue[] {
  const type = (k: string) => str(obj(c[k]).type_name);
  const bench = obj(c.bench);
  const benchName = [str(bench.bench_type_name), str(bench.bench_abbreviation)].filter(Boolean);
  const list: [string, string][] = [
    ["Case number", `${type("registered_case_type")} ${str(c.reg_no)}/${str(c.reg_year)}`],
    ["Case type", str(obj(c.registered_case_type).full_form)],
    ["CNR number", str(c.cino)],
    ["Filing number", `${type("filing_case_type")} ${str(c.fil_no)}/${str(c.fil_year)}`],
    ["e-Filing number", str(c.efilno)],
    ["Filing date", str(c.date_of_filing)],
    ["Registration date", str(c.dt_regis)],
    ["Status", str(c.case_state)],
    ["Age of case", str(c.age_of_case_formatted)],
    ["Next listing date", str(c.date_next_list)],
    ["Listed for", str(obj(c.next_purpose).purpose_name)],
    ["Last listing date", str(c.date_last_list)],
    ["Days since last listed", str(c.days_since_last_listed)],
    ["Decision date", str(c.date_of_decision)],
    ["Bench", benchName.length === 2 ? `${benchName[0]} (${benchName[1]})` : benchName.join("")],
    ["Subject", str(obj(c.subject).subject_name)],
    ["Petitioner", str(c.pet_name)],
    ["Petitioner's age", str(c.pet_age) === "0" ? "" : str(c.pet_age)],
    ["Petitioner's advocate", advocate(obj(c.petitioner_advocate), c.pet_adv)],
    ["Respondent", str(c.res_name)],
    ["Respondent's advocate", advocate(obj(c.respondent_advocate), c.res_adv)],
  ];
  return list.filter(([, v]) => v && !/^\s*\/?\s*$/.test(v)).map(([label, value]) => ({ label, value }));
}

export function gauhatiCaseRecord(bench: CourtBenchRef, c: Json, parts: GauhatiParts): CaseRecord {
  const sections: CasePageSection[] = [{ kind: "fields", title: "Case Details", fields: fields(c) }];
  for (const s of [
    parties("Extra petitioners", rows(c.petitioners)),
    parties("Extra respondents", rows(c.respondents)),
    extraAdvocates("Other advocates for the petitioner", c.petitioner_advocate),
    extraAdvocates("Other advocates for the respondent", c.respondent_advocate),
    orders(bench, parts.orders),
    listed("Sub-Matters", parts.subMatters),
    listed("Linked Cases", parts.linked),
  ]) {
    if (s) sections.push(s);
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
