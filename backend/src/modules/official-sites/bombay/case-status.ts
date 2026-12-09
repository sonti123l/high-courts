import type { CaseRecord, CaseType } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { getJson } from "../http.js";
import type { CaseQuery, CourtBenchRef, CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { bombayCaseDetails, withoutCaseDetails } from "./case-record.js";

/**
 * Bombay High Court's case status by number (bombayhighcourt.gov.in/bhc/casestatus/casenumber),
 * for its Appellate Side and Original Side. The search has no CAPTCHA: the page's form, with its
 * session token, is posted and the answer is JSON, {status: true, page: the case as HTML} or
 * {status: false, message: "Case not found"}. Case types come per side from get-case-types-by-side.
 */
const SITE = "https://bombayhighcourt.gov.in/bhc/";
const PAGE = `${SITE}casestatus/casenumber`;

/** The site's "side" for the bench: 1 Appellate, 2 Original. */
const sideOf = (bench: CourtBenchRef) => (/original/i.test(bench.name) ? "2" : "1");

interface SiteType {
  case_type: number;
  type_name: string;
  full_form: string;
}

interface Answer {
  status?: boolean;
  page?: string;
  message?: string;
}

async function caseTypes(bench: CourtBenchRef): Promise<CaseType[]> {
  const types = await getJson<SiteType[]>(`${SITE}get-case-types-by-side?side=${sideOf(bench)}`);
  return types.map((t) => ({ code: String(t.case_type), name: squash(`${t.type_name} - ${t.full_form}`) }));
}

async function search(bench: CourtBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  const visit = new SiteVisit();
  const html = await visit.page(PAGE);
  const form = html.slice(html.indexOf('id="getCaseByCaseNo"'));
  const token = form.match(/name="_token" value="([^"]+)"/)?.[1];
  const secret = form.match(/name="form_secret" value="([^"]+)"/)?.[1];
  if (!token || !secret) throw new Error("The Bombay High Court case-status page has changed (no form found)");
  const text = await visit.postAjax(PAGE, {
    _token: token,
    form_secret: secret,
    side: sideOf(bench),
    stampreg: "R",
    case_type: query.caseType,
    case_no: query.caseNumber,
    year: query.year,
  });
  let answer: Answer;
  try {
    answer = JSON.parse(text) as Answer;
  } catch {
    throw new Error("The Bombay High Court site answered something other than a case");
  }
  if (!answer.status || !answer.page) {
    if (/not found|no (record|case)/i.test(answer.message ?? "")) return [];
    throw new Error(`The Bombay High Court site answered: ${answer.message ?? "nothing"}`);
  }
  // The details tab is read into fields below; the rest of the page as htmlCaseRecord reads it.
  const record = htmlCaseRecord(bench, withoutCaseDetails(answer.page), {
    base: PAGE,
    benchName: `Bombay High Court, ${bench.name}`,
    caseNumber: `${query.caseNumber}/${query.year}`,
  });
  const details = bombayCaseDetails(answer.page);
  if (!details) return [record];
  const { fields, heading } = details;
  const first = (label: RegExp) => fields.find((f) => label.test(f.label))?.value.split("\n")[0];
  const [petitioner, respondent] = [first(/^petitioner$/i), first(/^respondent$/i)];
  return [
    {
      ...record,
      caseNumber: heading.match(/Case No\.\s*(\S+)/)?.[1] ?? record.caseNumber,
      title: petitioner && respondent ? `${petitioner} Vs ${respondent}` : record.title,
      sections: [{ kind: "fields", title: "Case Details", fields }, ...record.sections],
    },
  ];
}

export const bombayCaseSearch: CourtSearch = {
  // The search's sides are the principal seat's; the other benches stay on eCourts.
  covers: (bench) => /^(appellate|original) side$/i.test(bench.name),
  caseTypes,
  search,
};
