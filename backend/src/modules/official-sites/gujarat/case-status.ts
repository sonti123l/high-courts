import type { CaseRecord, CaseType } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { gujaratCaseRecord } from "./case-record.js";

/**
 * Gujarat High Court's case status (gujarathc-casestatus.nic.in/gujarathc/). Case types come
 * from GetCaseTypeDataOnLoad (civil and criminal, by casecode); the CAPTCHA (CaptchaServlet)
 * belongs to the session; GetData takes the case as "R#type#number#year" with the typed code and
 * answers JSON: {data: [{ERROR: "Invalid Captcha"}]} or the case's parts (gujarat/case-record.ts).
 */
const SITE = "https://gujarathc-casestatus.nic.in/gujarathc/";

interface SiteType {
  casecode: string;
  casetype: string;
  description: string;
}

async function caseTypes(): Promise<CaseType[]> {
  const answer = JSON.parse(await new SiteVisit().postAjax(`${SITE}GetCaseTypeDataOnLoad`, {}));
  const groups = (answer?.finaldata?.[0]?.casetypearray ?? []) as Record<string, SiteType[]>[];
  return groups
    .flatMap((g) => Object.values(g).flat())
    .map((t) => ({ code: String(t.casecode), name: squash(`${t.casetype} - ${t.description}`) }));
}

async function start() {
  const visit = new SiteVisit();
  await visit.page(SITE); // opens the session the CAPTCHA is drawn for
  return { image: await visit.image(`${SITE}CaptchaServlet?ct=S&tm=${Date.now()}`), state: visit.state() };
}

async function search(_bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const text = await visit.postAjax(`${SITE}GetData`, {
    ccin: `R#${query.caseType}#${query.caseNumber}#${query.year}`,
    servicecode: "1",
    challengeString: captcha.answer.trim(),
  });
  let data: Record<string, unknown>[];
  try {
    data = (JSON.parse(text) as { data?: Record<string, unknown>[] }).data ?? [];
  } catch {
    throw new Error("The Gujarat High Court site answered something other than a case");
  }
  const error = data.find((d) => typeof d.ERROR === "string")?.ERROR as string | undefined;
  if (error && /captcha/i.test(error)) throw new CaptchaRejected();
  if (error && /no (record|data|case)|not found|does not exist|invalid case/i.test(error)) return [];
  if (error) throw new Error(`The Gujarat High Court site answered: ${error}`);
  if (!data.some((d) => "maindetails" in d)) return [];
  return [gujaratCaseRecord(data, `${query.caseNumber}/${query.year}`)];
}

export const gujaratCaseSearch: CourtSearch = { caseTypes, start, search };
