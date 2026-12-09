import type { CaseRecord, LabelledValue } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { jsonRest } from "../json-case.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Andhra Pradesh High Court's case status (digi-courts.aphc.ap.gov.in/csis_ap/). The case type is
 * typed as its short name ("WP"), so the bench's eCourts case types are offered, by short name.
 * The CAPTCHA (loadCaptcha) belongs to the session; the search answers base64 JSON: [] when
 * there is no case, else the case, or {error} ("captcha is not matched").
 */
const SITE = "https://digi-courts.aphc.ap.gov.in/csis_ap/";

type Answer = Record<string, string | undefined> & { error?: string };

async function start() {
  const visit = new SiteVisit();
  await visit.page(SITE); // opens the session the CAPTCHA is drawn for
  return { image: await visit.image(`${SITE}loadCaptcha?date=${Date.now()}`), state: visit.state() };
}

/** The site's own labels for the fields it shows. */
const FIELDS: [keyof Answer & string, string][] = [
  ["maincasenum", "Case number"],
  ["srcasenum", "SR number"],
  ["cino", "CNR number"],
  ["petitioner", "Petitioner"],
  ["respondent", "Respondent"],
  ["petitioneradv", "Petitioner's advocate"],
  ["respondentadv", "Respondent's advocate"],
  ["naturecd", "Case category"],
  ["district", "District"],
  ["filingdate", "Filing date"],
  ["registrationdate", "Registration date"],
  ["nexthdate", "Next hearing date"],
  ["purname", "Purpose"],
  ["judname", "Judge(s)"],
  ["postingstage", "Stage"],
  ["pdrstatus", "Status"],
  ["dispdate", "Disposal date"],
  ["disptype", "Disposal type"],
];

/** Keys shown above, or used for the case number and title. */
const SHOWN = new Set([...FIELDS.map(([k]) => k), "maincasenum", "error"]);

const unset = (v: string | undefined) => !v || v === "-" || v === "null" || /^01\/01\/(1900|5000)$/.test(v);

function record(query: CaseQuery, a: Answer): CaseRecord {
  const fields: LabelledValue[] = FIELDS.filter(([k]) => !unset(a[k])).map(([k, label]) => ({
    label,
    value: squash(String(a[k])),
  }));
  const shown = (k: string) => (unset(a[k]) ? "" : squash(String(a[k])));
  return {
    cnr: shown("cino"),
    caseNumber: shown("maincasenum") || `${query.caseType}/${query.caseNumber}/${query.year}`,
    title: shown("respondent") ? `${shown("petitioner")} Vs ${shown("respondent")}` : shown("petitioner"),
    benchName: "High Court of Andhra Pradesh",
    // Everything else the court answered (history, orders, other parties…), so nothing is left out.
    sections: [{ kind: "fields", title: "Case details", fields }, ...jsonRest(a, SHOWN, "More details")],
  };
}

async function search(_bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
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
  const error = answers.find((a) => a.error && a.error !== "-")?.error;
  if (error && /captcha/i.test(error)) throw new CaptchaRejected();
  if (error && /no (record|data|case|details)|not found/i.test(error)) return [];
  if (error) throw new Error(`The Andhra Pradesh High Court site answered: ${error}`);
  return answers.map((a) => record(query, a));
}

export const andhraCaseSearch: CourtSearch = { start, search };
