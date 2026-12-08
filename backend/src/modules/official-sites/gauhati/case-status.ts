import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { getJson, getPage } from "../http.js";
import type { CaseQuery, CourtBenchRef, CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { gauhatiCaseRecord } from "./case-record.js";

/**
 * Gauhati High Court's own case-status server (ghcservices.assam.gov.in/casestatus/), which has
 * no CAPTCHA: getrecord.php answers the matching cases as JSON, each opened by its CINO at
 * case-status/proxy/cases/<CINO> (and its orders at case-orders/<CINO>). Case types come per
 * category (2 civil, 3 criminal) from getType.php. It holds the Principal Seat's cases.
 */
const SEARCH = "https://ghcservices.assam.gov.in/casestatus/";
const CASES = "https://ghcservices.assam.gov.in/case-status/";
const MAX_CASES = 3;

interface Found {
  cino: string;
  type_name?: string;
}
interface Answer<T> {
  status?: boolean;
  data?: T;
  msg?: string;
}

async function caseTypes(): Promise<CaseType[]> {
  const types = new Map<string, CaseType>();
  for (const category of ["2", "3"]) {
    const html = await getPage(`${SEARCH}getType.php?case_category_input=${category}`);
    for (const [, code, name] of html.matchAll(/<option value=["']?(\d+)["']?[^>]*>([^<]*)</g)) {
      types.set(code, { code, name: squash(decode(name)) });
    }
  }
  return [...types.values()];
}

async function search(bench: CourtBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  const visit = new SiteVisit();
  await visit.page(SEARCH);
  const text = await visit.postAjax(`${SEARCH}getrecord.php`, {
    category: "",
    type: query.caseType,
    reg_number: query.caseNumber,
    reg_year: query.year,
  });
  let found: Found[];
  try {
    found = JSON.parse(text) as Found[];
  } catch {
    if (/no record/i.test(text)) return [];
    throw new Error("The Gauhati High Court site answered something other than a case");
  }
  if (!Array.isArray(found)) return [];
  const records: CaseRecord[] = [];
  for (const { cino } of found.filter((f) => f.cino).slice(0, MAX_CASES)) {
    const id = encodeURIComponent(cino);
    const main = await getJson<Answer<Record<string, unknown>>>(`${CASES}proxy/cases/${id}`);
    if (!main.data) continue;
    const orders = await getJson<Answer<{ data?: Record<string, unknown>[] }>>(`${CASES}case-orders/${id}`).catch(
      () => ({}) as Answer<{ data?: Record<string, unknown>[] }>,
    );
    records.push(gauhatiCaseRecord(bench, main.data, orders.data?.data ?? []));
  }
  return records;
}

export const gauhatiCaseSearch: CourtSearch = {
  covers: (bench) => /guwahati|principal/i.test(bench.name),
  caseTypes,
  search,
};
