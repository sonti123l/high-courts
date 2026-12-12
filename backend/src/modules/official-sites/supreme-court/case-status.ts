import { randomBytes } from "node:crypto";
import type { CasePageSection, CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { getPage, textOf } from "../http.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";
import { type Diary, diariesIn, pageRecord, SITE, splitTabs, type Tab, tabSections } from "./case-parts.js";

/**
 * The Supreme Court's case status by number (www.sci.gov.in/case-status-case-no). The page's form
 * goes to the site's admin-ajax.php with its hidden fields and the CAPTCHA the visitor typed; the
 * answer lists the matching cases by diary number. As on the court's page, each case is then
 * opened in the same visit, and each of its tabs (listing dates, orders, …) loaded.
 */
const PAGE = `${SITE}case-status-case-no/`;
const AJAX = `${SITE}wp-admin/admin-ajax.php`;
const FORM_ID = 'id="sciapi-services-case-status-case-no"';
/** Cases opened for one number (it normally has one), and tabs loaded at once. */
const MAX_CASES = 5;
const AT_ONCE = 4;

interface Answer {
  success: boolean;
  /** HTML, {resultsHtml}, or on failure JSON text with a message. */
  data: unknown;
}

function formOf(html: string): string {
  const start = html.indexOf(FORM_ID);
  if (start < 0) throw new Error("The Supreme Court's case-status page has changed (no form found)");
  return html.slice(start, html.indexOf("</form>", start));
}

async function caseTypes(): Promise<CaseType[]> {
  const select = formOf(await getPage(PAGE)).match(/<select\s+name="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option\s+value="(\d+)"[^>]*>([^<]*)</g)].map(([, code, name]) => ({
    code,
    name: squash(decode(name)),
  }));
}

async function start() {
  const visit = new SiteVisit();
  const form = formOf(await visit.page(PAGE));
  for (const [tag] of form.matchAll(/<input type="hidden"[^>]*>/g)) {
    const name = tag.match(/name="([^"]+)"/)?.[1];
    if (name) visit.fields[name] = decode(tag.match(/value="?([^">\s]*)/)?.[1] ?? "");
  }
  // The page comes from a cache, the same for everyone: like its own script, ask for a CAPTCHA of
  // this visit's own, under a new id.
  visit.fields.scid = randomBytes(20).toString("hex");
  return { image: await visit.image(`${SITE}?_siwp_captcha&id=${visit.fields.scid}`), state: visit.state() };
}

function parse(text: string): { html: string } | { message: string } {
  let answer: Answer;
  try {
    answer = JSON.parse(text) as Answer;
  } catch {
    throw new Error("The Supreme Court's website answered something other than a case");
  }
  const { success, data } = answer;
  if (success) return { html: String((data as { resultsHtml?: string } | null)?.resultsHtml ?? data ?? "") };
  let message = String(data ?? "");
  try {
    message = String((JSON.parse(message) as { message?: string }).message ?? message);
  } catch {
    // Already plain text.
  }
  return { message: textOf(message) };
}

async function details(visit: SiteVisit, diary: Diary, tab?: string): Promise<string> {
  const query = new URLSearchParams({
    diary_no: diary.no,
    diary_year: diary.year,
    ...(tab ? { tab_name: tab } : {}),
    action: "get_case_details",
    es_ajax_request: "1",
    language: "en",
  });
  const answer = parse(await visit.page(`${AJAX}?${query}`));
  return "html" in answer ? answer.html : "";
}

/** A tab, tried twice; one that still fails says so on the page rather than going missing. */
async function loadTab(visit: SiteVisit, bench: CourtBenchRef, diary: Diary, tab: Tab): Promise<CasePageSection[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return tabSections(bench, tab, await details(visit, diary, tab.name));
    } catch (error) {
      console.warn(`[supreme-court] ${diary.no}/${diary.year} ${tab.name}:`, error);
    }
  }
  return [
    { kind: "text", title: tab.title, text: "The court's website did not send this part. Refresh to try again." },
  ];
}

async function openCase(visit: SiteVisit, bench: CourtBenchRef, diary: Diary, caseNumber: string): Promise<CaseRecord> {
  const { page, tabs } = splitTabs(await details(visit, diary));
  const record = pageRecord(bench, page, caseNumber);
  const loaded: CasePageSection[][] = [];
  for (let i = 0; i < tabs.length; i += AT_ONCE) {
    const batch = tabs.slice(i, i + AT_ONCE);
    loaded.push(...(await Promise.all(batch.map((tab) => loadTab(visit, bench, diary, tab)))));
  }
  return { ...record, sections: [...record.sections, ...loaded.flat()] };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const answer = parse(
    await visit.postAjax(AJAX, {
      ...visit.fields,
      case_type: query.caseType,
      case_no: query.caseNumber,
      year: query.year,
      siwp_captcha_value: captcha.answer.trim(),
      es_ajax_request: "1",
      action: "get_case_status_case_no",
      language: "en",
    }),
  );
  if ("message" in answer) {
    if (/captcha/i.test(answer.message)) throw new CaptchaRejected();
    if (/no (record|data|case)|not found|nothing found/i.test(answer.message)) return [];
    throw new Error(`The Supreme Court's website answered: ${answer.message.slice(0, 120) || "nothing"}`);
  }
  const caseNumber = `${query.caseNumber}/${query.year}`;
  const diaries = diariesIn(answer.html).slice(0, MAX_CASES);
  if (!diaries.length) {
    const text = textOf(answer.html);
    if (!text || /no (record|data|case)|not found|nothing found/i.test(text)) return [];
    return [pageRecord(bench, answer.html, caseNumber)];
  }
  const cases: CaseRecord[] = [];
  for (const diary of diaries) cases.push(await openCase(visit, bench, diary, caseNumber));
  return cases;
}

export const supremeCourtCaseSearch: CourtSearch = { caseTypes, start, search };
