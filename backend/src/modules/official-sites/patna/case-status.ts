import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { getPage } from "../http.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Patna High Court's case status by number (patnahighcourt.gov.in/casesearch/main_case_no), an
 * ASP.NET form: the page's hidden fields (__VIEWSTATE, …) go back with the case and the typed
 * CAPTCHA (/captcha, drawn for the session). The answer is the same page with a message
 * (lblMsg: "You have entered wrong code…") or the matching cases in a table of MainContent.
 */
const SITE = "https://patnahighcourt.gov.in/";
const PAGE = `${SITE}casesearch/main_case_no`;
const F = "ctl00$MainContent$";

const hiddenFields = (html: string) =>
  Object.fromEntries(
    [...html.matchAll(/<input type="hidden" name="([^"]+)"[^>]*value="([^"]*)"/g)].map(([, k, v]) => [k, decode(v)]),
  );

async function caseTypes(): Promise<CaseType[]> {
  const html = await getPage(PAGE);
  const select = html.match(/<select name="ctl00\$MainContent\$ddlCaseType"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)]
    .filter(([, code]) => code !== "0")
    .map(([, code, name]) => ({ code, name: squash(decode(name)) }));
}

async function start() {
  const visit = new SiteVisit();
  visit.fields = hiddenFields(await visit.page(PAGE));
  if (!visit.fields.__VIEWSTATE) throw new Error("The Patna High Court case-status page has changed (no form found)");
  return { image: await visit.image(`${SITE}captcha?${Date.now()}`), state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const html = await visit.postForm(PAGE, {
    ...visit.fields,
    [`${F}ddlCaseType`]: query.caseType,
    [`${F}txtCaseNo`]: query.caseNumber,
    [`${F}txtYear`]: query.year,
    [`${F}txtCaptcha`]: captcha.answer.trim(),
    [`${F}btnSeach`]: "Show",
  });
  const message = squash(decode(html.match(/id="ctl00_MainContent_lblMsg"[^>]*>([^<]*)</)?.[1] ?? ""));
  if (/code/i.test(message)) throw new CaptchaRejected();
  // The cases are in tables of the page's main part (ids ctl00_MainContent_…); the menus' tables are not.
  const tables = html.match(/<table[^>]*id="ctl00_MainContent_[\s\S]*?<\/table>/g);
  if (!tables) {
    if (/no (record|data|case)|not found|does not exist/i.test(message)) return [];
    throw new Error(`The Patna High Court site answered: ${message || "no case table"}`);
  }
  return [
    htmlCaseRecord(bench, tables.join("\n"), {
      base: PAGE,
      benchName: "Patna High Court",
      caseNumber: `${query.caseNumber}/${query.year}`,
    }),
  ];
}

export const patnaCaseSearch: CourtSearch = { caseTypes, start, search };
