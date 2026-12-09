import type { CaseRecord } from "@highcourts/shared";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { andhraCaseRecord, SITE } from "./case-record.js";

/**
 * Andhra Pradesh High Court's case status (digi-courts.aphc.ap.gov.in/csis_ap/). The case type is
 * typed as its short name ("WP"), so the bench's eCourts case types are offered, by short name.
 * The CAPTCHA (loadCaptcha) belongs to the session; the search answers base64 JSON: [] when
 * there is no case, else the case, or {error} ("captcha is not matched").
 */
type Answer = Record<string, unknown> & { error?: string };

async function start() {
  const visit = new SiteVisit();
  await visit.page(SITE); // opens the session the CAPTCHA is drawn for
  return { image: await visit.image(`${SITE}loadCaptcha?date=${Date.now()}`), state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const params = new URLSearchParams({
    searchtype: "casenumber",
    mtype: query.caseType,
    mno: query.caseNumber,
    myear: query.year,
    captcha: captcha.answer.trim(),
  });
  const text = (await visit.postAjax(`${SITE}getCaseDetails.action?${params}`, {})).trim();
  let answers: Answer[];
  try {
    answers = JSON.parse(Buffer.from(text, "base64").toString("utf8")) as Answer[];
  } catch {
    throw new Error("The Andhra Pradesh High Court site answered something other than a case");
  }
  const error = answers.map((a) => (typeof a.error === "string" ? a.error : "")).find((e) => e && e !== "-");
  if (error && /captcha/i.test(error)) throw new CaptchaRejected();
  if (error && /no (record|data|case|details)|not found/i.test(error)) return [];
  if (error) throw new Error(`The Andhra Pradesh High Court site answered: ${error}`);
  return answers.map((a) => andhraCaseRecord(bench, query, a));
}

export const andhraCaseSearch: CourtSearch = { start, search };
