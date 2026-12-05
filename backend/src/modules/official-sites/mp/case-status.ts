import type { CasePageSection, CaseRecord, CaseType } from "@highcourts/shared";
import { fetchFromCourtSite } from "../../court-sites/upstream/index.js";
import { getPage } from "../http.js";
import type { CaseQuery, SiteBenchRef } from "../types.js";
import { mpCaseRecord, tabSections } from "./case-record.js";

/**
 * MP High Court's case status by number (mphc.gov.in/case-status): the page's form posts the
 * case type, number and year with the bench (branch "01" Jabalpur, "02" Indore, "03" Gwalior)
 * and answers the case page, or a redirect back when there is no such case. Each tab of the
 * page is then loaded the way its script does: POST /case-status-tab {tab_data, fil_no}.
 */
const PAGE = "https://mphc.gov.in/case-status";
const TAB = "https://mphc.gov.in/case-status-tab";

/** The page's tabs that hold the case's record, with their titles. */
const TABS: [string, string][] = [
  ["judgement", "Judgement/Orders"],
  ["listing", "Listing"],
  ["ia", "I.A."],
  ["connected", "Connected"],
  ["document", "Documents"],
  ["notices", "Notices"],
];

const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&#0?39;/g, "'");

export async function mpCaseTypes(): Promise<CaseType[]> {
  const html = await getPage(PAGE);
  const select = html.match(/<select[^>]*id="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option value="(\d+)"[^>]*>\s*([^<]*?)\s*</g)].map(([, code, name]) => ({
    code,
    name: decode(name),
  }));
}

async function post(url: string, form: Record<string, string>, headers: Record<string, string> = {}) {
  const res = await fetchFromCourtSite(new URL(url), {
    method: "POST",
    headers: new Headers({ "content-type": "application/x-www-form-urlencoded", ...headers }),
    body: new TextEncoder().encode(new URLSearchParams(form).toString()).buffer as ArrayBuffer,
  });
  return { status: res.status, text: new TextDecoder().decode(res.body) };
}

async function loadTab(bench: SiteBenchRef, token: string, filNo: string, [tab, title]: [string, string]) {
  const res = await post(
    TAB,
    { tab_data: tab, fil_no: filNo },
    { "x-csrf-token": token, "x-requested-with": "XMLHttpRequest", accept: "application/json" },
  );
  if (res.status !== 200) return [];
  const page = (JSON.parse(res.text) as { page?: string }).page ?? "";
  return tabSections(bench, title, page);
}

export async function mpSearchCase(bench: SiteBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  const form = await getPage(PAGE);
  const token = form.match(/name="_token" value="([^"]+)"/)?.[1];
  if (!token) throw new Error("The MP High Court case-status page has changed (no form token found)");
  const branch = (bench.siteCode ?? "1").padStart(2, "0");
  const res = await post(PAGE, {
    _token: token,
    branch,
    fil_no: "",
    case_type: query.caseType,
    case_no: query.caseNumber,
    year_registration: query.year,
  });
  // No such case: the site redirects back to the empty form.
  if (res.status === 302 || !res.text.includes("case-details-table")) {
    if (res.status === 200 || res.status === 302) return [];
    throw new Error(`mphc.gov.in answered HTTP ${res.status}`);
  }
  const filNo = res.text.match(/id="fil_no" value="(\d+)"/)?.[1];
  const tabs: CasePageSection[] = filNo
    ? (await Promise.all(TABS.map((tab) => loadTab(bench, token, filNo, tab)))).flat()
    : [];
  return [mpCaseRecord(bench, res.text, tabs)];
}
