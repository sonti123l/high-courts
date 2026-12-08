import type { CaseRecord, CaseType } from "@highcourts/shared";
import { squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { blockLines } from "../mp/case-record.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Karnataka High Court's case status (judiciary.karnataka.gov.in/casemenu.php). Case types come
 * from loadcasetype.php; the search posts "bench*type*number*year*code" to casestatus.php, which
 * answers "2" when the code is wrong and the case as HTML otherwise. The CAPTCHA (captcha.php)
 * belongs to the session. Benches: B Bengaluru, D Dharwad, K Kalaburagi.
 */
const SITE = "https://judiciary.karnataka.gov.in/";

const benchCode = (bench: CourtBenchRef) =>
  /dharwad/i.test(bench.name) ? "D" : /kalaburagi|gulbarga/i.test(bench.name) ? "K" : "B";

async function caseTypes(): Promise<CaseType[]> {
  const html = await new SiteVisit().postAjax(`${SITE}loadcasetype.php`, { type: "H" });
  return [...html.matchAll(/<option[^>]*value='([^']+)'[^>]*>([^<]*)</g)]
    .filter(([, code]) => code !== "0")
    .map(([, code, name]) => ({ code, name: squash(name) }));
}

async function start() {
  const visit = new SiteVisit();
  await visit.page(`${SITE}casemenu.php`); // opens the session the CAPTCHA is drawn for
  return { image: await visit.image(`${SITE}captcha.php?${Date.now()}`), state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const benchval = [benchCode(bench), query.caseType, query.caseNumber, query.year, captcha.answer.trim()].join("*");
  const html = (await visit.postAjax(`${SITE}casestatus.php`, { benchval })).trim();
  if (html === "2") throw new CaptchaRejected();
  const text = blockLines(html).join(" ");
  if (!/<table/i.test(html)) {
    if (!text || /no (record|data|case|details)|not found|does not exist|invalid case/i.test(text)) return [];
    throw new Error(`The Karnataka High Court site answered: ${text.slice(0, 120)}`);
  }
  return [
    htmlCaseRecord(bench, html, {
      base: `${SITE}casestatus.php`,
      benchName: `Karnataka High Court, ${bench.name}`,
      caseNumber: `${query.caseType} ${query.caseNumber}/${query.year}`,
    }),
  ];
}

export const karnatakaCaseSearch: CourtSearch = { caseTypes, start, search };
