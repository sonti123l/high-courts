import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { getPage } from "../http.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Kerala High Court's "Case Status: case number" page (hckinfo.keralacourts.in/digicourt/
 * Casedetailssearch/Statuscasenovoice). It shows a CAPTCHA picture; the page's own script checks
 * the typed text against the word the page holds, then posts the case to Stausbycaseno and gets
 * JSON: y_n_flag "YES" with the case as an HTML table (p_table), or "NO" when there is no case.
 * The visitor types the CAPTCHA in our form; the same check is made here before posting.
 */
const SEARCH_PAGE = "https://hckinfo.keralacourts.in/digicourt/Casedetailssearch/Statuscasenovoice";
const SEARCH = "https://hckinfo.keralacourts.in/digicourt/index.php/Casedetailssearch/Stausbycaseno";

interface Answer {
  y_n_flag?: string;
  p_table?: string;
}

async function caseTypes(): Promise<CaseType[]> {
  const html = await getPage(SEARCH_PAGE);
  const select = html.match(/<select[^>]*name="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)]
    .map(([, code, name]) => ({ code, name: squash(name) }))
    .filter((t) => t.name);
}

async function start() {
  const visit = new SiteVisit();
  const html = await visit.page(SEARCH_PAGE);
  const src = html.match(/<img[^>]*src="([^"]*captcha_images\/[^"]+)"/)?.[1];
  const word = html.match(/id="captcha_word_login"[^>]*value="([^"]*)"/)?.[1];
  if (!src || !word) throw new Error("The Kerala High Court case-status page has changed (no CAPTCHA found)");
  visit.fields = { word };
  return { image: await visit.image(new URL(src, SEARCH_PAGE).href), state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const { state, answer } = captcha;
  const visit = new SiteVisit(state);
  // The page's own check, made with what the visitor typed.
  if (answer.trim() !== visit.fields.word) throw new CaptchaRejected();
  const text = await visit.postAjax(SEARCH, {
    case_type: query.caseType,
    case_no: query.caseNumber,
    case_year: query.year,
    captcha_typed_login: answer.trim(),
  });
  let data: Answer;
  try {
    data = JSON.parse(text) as Answer;
  } catch {
    throw new Error("The Kerala High Court site answered something other than a case");
  }
  if (data.y_n_flag !== "YES" || !data.p_table) return [];
  const options = { base: SEARCH, benchName: "High Court of Kerala", caseNumber: `${query.caseNumber}/${query.year}` };
  const record = htmlCaseRecord(bench, data.p_table, options);
  // The result lists the case; its full page (parties, IAs, history, orders…) is a link on it,
  // opened in the same visit, as the visitor's browser would.
  for (const link of casePages(data.p_table).slice(0, MAX_PAGES)) {
    const page = await visit.page(link).catch(() => "");
    if (page) record.sections.push(...htmlCaseRecord(bench, page, { ...options, base: link }).sections);
  }
  return [record];
}

/** At most this many linked case pages are opened. */
const MAX_PAGES = 3;

/** Links on the result to the court's own case pages (not documents, not this search). */
function casePages(html: string): string[] {
  const host = new URL(SEARCH).host;
  const links = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map(([, href]) => new URL(decode(href), SEARCH));
  return [
    ...new Set(
      links
        .filter((u) => u.host === host && !/\.pdf$/i.test(u.pathname) && u.href !== SEARCH)
        .filter((u) => /case|detail|status|view/i.test(u.pathname))
        .map((u) => u.href),
    ),
  ];
}

export const keralaCaseSearch: CourtSearch = { caseTypes, start, search };
