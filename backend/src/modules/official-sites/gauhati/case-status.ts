import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { getJson, getPage } from "../http.js";
import type { CaseQuery, CourtBenchRef, CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { CASES } from "./case-parts.js";
import { gauhatiCaseRecord } from "./case-record.js";

/**
 * Gauhati High Court's own case-status server (ghcservices.assam.gov.in/casestatus/), which has
 * no CAPTCHA: getrecord.php answers the matching cases as JSON, each opened by its CINO at
 * case-status/proxy/cases/<CINO> (and its orders at case-orders/<CINO>). Case types come per
 * category (2 civil, 3 criminal) from getType.php. It holds the Principal Seat's cases.
 */
const SEARCH = "https://ghcservices.assam.gov.in/casestatus/";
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
    const main = await getJson<Answer<Json>>(`${CASES}proxy/cases/${id}`);
    if (!main.data) continue;
    const [orders, subMatters, linked] = await Promise.all([
      allOrders(id),
      listOf(`${CASES}case-sub/${id}`),
      listOf(`${CASES}case.link/${id}`),
    ]);
    records.push(gauhatiCaseRecord(bench, main.data, { orders, subMatters, linked }));
  }
  return records;
}

type Json = Record<string, unknown>;
/** The site sends orders 15 to a page: at most this many pages are read. */
const MAX_ORDER_PAGES = 20;

/** A part the case page loads as a list (sub-matters, linked cases); none if it fails. */
const listOf = (url: string) =>
  getJson<Answer<Json[]>>(url).then(
    (a) => (Array.isArray(a.data) ? a.data : []),
    () => [],
  );

/** Every order of the case, page by page. */
async function allOrders(id: string): Promise<Json[]> {
  const orders: Json[] = [];
  for (let page = 1; page <= MAX_ORDER_PAGES; page++) {
    const answer = await getJson<Answer<{ data?: Json[]; last_page?: number }>>(
      `${CASES}case-orders/${id}?page=${page}`,
    ).catch(() => undefined);
    orders.push(...(answer?.data?.data ?? []));
    if (!answer?.data?.last_page || page >= answer.data.last_page) break;
  }
  return orders;
}

export const gauhatiCaseSearch: CourtSearch = {
  covers: (bench) => /guwahati|principal/i.test(bench.name),
  caseTypes,
  search,
};
