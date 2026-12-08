import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { getPage } from "../http.js";
import { blockLines } from "../mp/case-record.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Chhattisgarh High Court's case status (highcourt.cg.gov.in/hcbilaspurweb/case_status_new.php),
 * a form posted to itself (choice 1: by case number) with the code typed from captcha.php, drawn
 * for the session. The answer is the same page with the result after the search buttons:
 * "Invalid Captcha Code", or the case; a case's full history page, when linked, is opened too.
 */
const SITE = "https://highcourt.cg.gov.in/hcbilaspurweb/";
const PAGE = `${SITE}case_status_new.php`;
/** At most this many linked case pages are opened. */
const MAX_CASES = 3;

async function caseTypes(): Promise<CaseType[]> {
  const html = await getPage(PAGE);
  const select = html.match(/<select name="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option value=["']?(\d+)["']?[^>]*>([^<]*)</g)].map(([, code, name]) => ({
    code,
    name: squash(decode(name)),
  }));
}

async function start() {
  const visit = new SiteVisit();
  await visit.page(PAGE); // opens the session the CAPTCHA is drawn for
  return { image: await visit.image(`${SITE}captcha.php?${Math.random()}`), state: visit.state() };
}

/** The part of the answer page after the search form's buttons: where the result is shown. */
function resultOf(html: string): string {
  const from = html.lastIndexOf('value="Free Search"');
  if (from < 0) return "";
  const comment = html.indexOf("-->", from); // the buttons after Go sit in a comment
  const end = html.indexOf("</form>", from);
  return html.slice(comment < 0 ? from : comment + 3, end < 0 ? undefined : end);
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const html = await visit.postForm(PAGE, {
    state_code: "",
    district_code: "",
    choice: "1",
    filing_no: "",
    case_type: query.caseType,
    case_no: query.caseNumber,
    case_year: query.year,
    captcha: captcha.answer.trim(),
    button1: "Go",
  });
  const result = resultOf(html);
  const text = blockLines(result).join(" ");
  if (/captcha/i.test(text)) throw new CaptchaRejected();
  const options = { benchName: "High Court of Chhattisgarh", caseNumber: `${query.caseNumber}/${query.year}` };
  if (!/<table/i.test(result)) {
    if (/no (record|data|case)|not found|does not exist/i.test(text)) return [];
    throw new Error(`The Chhattisgarh High Court site answered: ${text.slice(0, 120) || "no case"}`);
  }
  // A list of cases, each linking to its history page: those pages are the cases.
  const links = [...result.matchAll(/href=["']([^"'#]*(?:history|detail)[^"']*)["']/gi)]
    .map(([, href]) => new URL(decode(href), PAGE))
    .filter((u) => u.hostname === new URL(PAGE).hostname)
    .slice(0, MAX_CASES);
  if (!links.length) return [htmlCaseRecord(bench, result, { base: PAGE, ...options })];
  const records: CaseRecord[] = [];
  for (const link of links) {
    records.push(htmlCaseRecord(bench, await visit.page(link.href), { base: link.href, ...options }));
  }
  return records;
}

export const chhattisgarhCaseSearch: CourtSearch = { caseTypes, start, search };
