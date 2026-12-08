import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { blockLines } from "../mp/case-record.js";
import type { CaseQuery, CourtBenchRef, CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { tidyCasePage } from "./case-page.js";

/**
 * Himachal Pradesh High Court's case status (highcourt.hp.gov.in, "Case Search"). No CAPTCHA:
 * process-ajax.php (action bindCaseName) gives the case types and the session's form token, and
 * casequery_action.php answers the case as HTML tables (details, status, parties, acts, orders).
 */
const SITE = "https://highcourt.hp.gov.in/caseinfo/";

interface Types {
  token?: string;
  data?: { casecode: string | number; casename: string }[];
}

async function session(visit: SiteVisit): Promise<Types> {
  try {
    return JSON.parse(await visit.postAjax(`${SITE}process-ajax.php`, { action: "bindCaseName" })) as Types;
  } catch {
    throw new Error("The Himachal Pradesh High Court site sent no case types");
  }
}

async function caseTypes(): Promise<CaseType[]> {
  const { data = [] } = await session(new SiteVisit());
  const types = data.map((t) => ({ code: String(t.casecode), name: squash(decode(t.casename)) }));
  // The page's own first choice, which the list leaves out.
  if (!types.some((t) => t.code === "1")) types.unshift({ code: "1", name: "CWP - 1 (Civil Writ Petition)" });
  return types;
}

async function search(bench: CourtBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  const visit = new SiteVisit();
  const { token } = await session(visit);
  if (!token) throw new Error("The Himachal Pradesh High Court site gave no form token");
  const html = await visit.postAjax(`${SITE}casequery_action.php`, {
    type: "R",
    case_type: query.caseType,
    caseNo: query.caseNumber,
    year: query.year,
    csrf_token: token,
  });
  const clean = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, "");
  if (!/<table/i.test(clean)) {
    const text = blockLines(clean).join(" ");
    if (/no (record|data|case)|not found|does not exist/i.test(text)) return [];
    throw new Error(`The Himachal Pradesh High Court site answered: ${text.slice(0, 120) || "nothing"}`);
  }
  const page = tidyCasePage(clean);
  const record = htmlCaseRecord(bench, page.html, {
    base: SITE,
    benchName: "High Court of Himachal Pradesh",
    caseNumber: `${query.caseNumber}/${query.year}`,
  });
  const registered = blockLines(clean)
    .join(" ")
    .match(/Registration No:\s*(\S+)/)?.[1];
  return [
    {
      ...record,
      caseNumber: registered ?? record.caseNumber,
      title: page.respondent ? `${page.petitioner} Vs ${page.respondent}` : page.petitioner || record.title,
    },
  ];
}

export const himachalCaseSearch: CourtSearch = { caseTypes, search };
