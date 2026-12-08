import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { getPage } from "../http.js";
import { blockLines } from "../mp/case-record.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Allahabad High Court's case status by number (allahabadhighcourt.in/apps/status_ccms/,
 * "Search by Case Number"). The form carries a captcha_id for the CAPTCHA picture drawn for it;
 * get_CaseInfo answers the matching cases, each opened by viewCaseData(cino, source), whose page
 * get_CaseDetails gives without a CAPTCHA. A wrong code: "Captcha code was not match".
 */
const APP = "https://www.allahabadhighcourt.in/apps/status_ccms/index.php/";
const PAGE = `${APP}case-number`;
/** At most this many matching cases are opened. */
const MAX_CASES = 3;

async function caseTypes(): Promise<CaseType[]> {
  const html = await getPage(PAGE);
  const select = html.match(/<select name="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)].map(([, code, name]) => ({
    code,
    name: squash(decode(name)),
  }));
}

async function start() {
  const visit = new SiteVisit();
  const html = await visit.page(PAGE);
  const id = html.match(/name="captcha_id" value="([^"]+)"/)?.[1];
  if (!id) throw new Error("The Allahabad High Court case-status page has changed (no CAPTCHA found)");
  visit.fields = { id };
  return { image: await visit.image(`${APP}secureimage/securimage?captcha_id=${id}`), state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const info = await visit.postAjax(`${APP}get_CaseInfo`, {
    case_type: query.caseType,
    case_no: query.caseNumber,
    case_year: query.year,
    captcha_id: visit.fields.id ?? "",
    captchacode: captcha.answer.trim(),
    submit: "Go",
  });
  const text = blockLines(info).join(" ");
  const cases = [...info.matchAll(/viewCaseData\(\s*'([^']+)'\s*,\s*'([^']*)'\s*\)/g)].slice(0, MAX_CASES);
  if (!cases.length) {
    if (/captcha/i.test(text)) throw new CaptchaRejected();
    if (!text || /no (record|data|case|details)|not found|does not exist/i.test(text)) return [];
    throw new Error(`The Allahabad High Court site answered: ${text.slice(0, 120)}`);
  }
  const records: CaseRecord[] = [];
  for (const [, cino, source] of cases) {
    const html = await visit.postAjax(`${APP}get_CaseDetails`, { cino, source });
    records.push(
      htmlCaseRecord(bench, html, {
        base: `${APP}get_CaseDetails`,
        benchName: "Allahabad High Court",
        caseNumber: `${query.caseNumber}/${query.year}`,
      }),
    );
  }
  return records;
}

export const allahabadCaseSearch: CourtSearch = { caseTypes, start, search };
