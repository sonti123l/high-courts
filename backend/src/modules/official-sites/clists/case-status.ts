import type { CaseRecord, CaseType } from "@highcourts/shared";
import { htmlCaseRecord } from "../html-case.js";
import { getPage } from "../http.js";
import { blockLines } from "../mp/case-record.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Madras High Court's case status by number (hcmadras.tn.gov.in/case_status_mas.php, and
 * case_status_mdu.php for the Madurai Bench). The page lists the case types in its script
 * (availableTags: {value: "SA_SECOND APPEAL", id: 38}), shows a CAPTCHA picture drawn for the
 * session (securimage, namespace "contact"), and posts the case with the typed code to
 * case_status_result[_mdu].php, which answers the case as HTML. The visitor types the code.
 */
const SITE = "https://hcmadras.tn.gov.in/";

const madurai = (bench: CourtBenchRef) => /madurai/i.test(bench.name);
const pageOf = (bench: CourtBenchRef) => `${SITE}case_status_${madurai(bench) ? "mdu" : "mas"}.php`;
const resultOf = (bench: CourtBenchRef) => `${SITE}case_status_result${madurai(bench) ? "_mdu" : ""}.php`;

async function caseTypes(bench: CourtBenchRef): Promise<CaseType[]> {
  const html = await getPage(pageOf(bench));
  const list = html.match(/availableTags\s*=\s*(\[[\s\S]*?\]);/)?.[1];
  if (!list) throw new Error("The Madras High Court case-status page has changed (no case types found)");
  return (JSON.parse(list) as { value: string; id: number }[]).map((t) => ({
    code: String(t.id),
    // "SA_SECOND APPEAL" → "SA - SECOND APPEAL", as eCourts names it.
    name: t.value.replace("_", " - "),
  }));
}

async function start(bench: CourtBenchRef) {
  const visit = new SiteVisit();
  await visit.page(pageOf(bench)); // opens the session the CAPTCHA is drawn for
  const image = await visit.image(`${SITE}securimage_show.php?namespace=contact&${Date.now()}`);
  return { image, state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const { state, answer } = captcha;
  const visit = new SiteVisit(state);
  const html = await visit.postAjax(resultOf(bench), {
    case_nme: query.caseType,
    case_no: query.caseNumber,
    case_year: query.year,
    caseno_captcha: answer.trim(),
  });
  const text = blockLines(html).join(" ");
  if (!/<table/i.test(html)) {
    if (/captcha|security code/i.test(text)) throw new CaptchaRejected();
    if (!text || /no (record|data|case)|not found|invalid case/i.test(text)) return [];
    throw new Error(`The Madras High Court site answered: ${text.slice(0, 120)}`);
  }
  return [
    htmlCaseRecord(bench, html, {
      base: resultOf(bench),
      benchName: `Madras High Court, ${bench.name}`,
      caseNumber: `${query.caseNumber}/${query.year}`,
    }),
  ];
}

export const madrasCaseSearch: CourtSearch = { caseTypes, start, search };
