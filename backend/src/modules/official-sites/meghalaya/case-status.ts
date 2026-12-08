import type { CasePageSection, CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { blockLines } from "../mp/case-record.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Meghalaya High Court's case status (meghalayahighcourt.nic.in/case-status), a Drupal form sent
 * the way its page sends it (Drupal AJAX). Its CAPTCHA picture comes from /math-captcha/image as
 * JSON; the visitor types the answer. The answer is a list of commands, each filling a part of
 * the page: #captcha-message ("Incorrect CAPTCHA answer"), or the case's parts (.case_detials, …).
 */
const SITE = "https://meghalayahighcourt.nic.in/";
const PAGE = `${SITE}case-status`;
const AJAX = `${PAGE}?ajax_form=1&_wrapper_format=drupal_ajax`;
const SEARCH = "🔍 Search";

/** The parts of the page a found case fills, in the page's order. */
const PARTS: [string, string][] = [
  [".case_detials", "Case Details"],
  [".cs_status", "Case Status"],
  [".cat_detials", "Category"],
  [".pet_dtl", "Petitioners"],
  [".res_dtl", "Respondents"],
  [".daily_proc", "Daily Proceedings"],
  [".orders", "Orders"],
  [".decree", "Decree"],
  [".cstable", "Cases"],
];

interface Command {
  command: string;
  selector?: string;
  data?: unknown;
}

async function caseTypes(): Promise<CaseType[]> {
  const html = await new SiteVisit().page(PAGE);
  const select = html.match(/<select[^>]*name="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option value="([^"]+)"[^>]*>([^<]*)</g)].map(([, code, name]) => ({
    code: decode(code),
    name: squash(decode(name)),
  }));
}

async function start() {
  // big_pipe_nojs: the page is sent whole, with its form, rather than filled in by script.
  const visit = new SiteVisit({ cookies: { big_pipe_nojs: "1" } });
  const html = await visit.page(PAGE);
  const form = html.slice(html.indexOf('id="case-status-form1"'));
  const build = form.match(/name="form_build_id" value="([^"]+)"/)?.[1];
  if (!build) throw new Error("The Meghalaya High Court case-status page has changed (no form found)");
  visit.fields = { build };
  const captcha = JSON.parse(await visit.page(`${SITE}math-captcha/image?${Date.now()}`)) as { image?: string };
  if (!captcha.image?.startsWith("data:image/")) throw new Error("The Meghalaya High Court site sent no CAPTCHA");
  return { image: captcha.image, state: visit.state() };
}

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const visit = new SiteVisit(captcha.state);
  const text = await visit.postAjax(AJAX, {
    qry: "case",
    form_build_id: visit.fields.build ?? "",
    form_id: "case_status_form1",
    case_type: query.caseType,
    reg_no: query.caseNumber,
    year: query.year,
    ptyname: "",
    advname: "",
    "captcha[captcha_answer]": captcha.answer.trim(),
    op: SEARCH,
    _triggering_element_name: "op",
    _triggering_element_value: SEARCH,
    _drupal_ajax: "1",
  });
  let commands: Command[];
  try {
    commands = JSON.parse(text) as Command[];
  } catch {
    throw new Error("The Meghalaya High Court site answered something other than a case");
  }
  const filled = (selector: string) =>
    String(commands.find((c) => c.command === "insert" && c.selector === selector)?.data ?? "");
  const said = (selector: string) => blockLines(filled(selector)).join(" ");
  if (/captcha/i.test(said("#captcha-message"))) throw new CaptchaRejected();
  const sections: CasePageSection[] = [];
  for (const [selector, title] of PARTS) {
    const html = filled(selector);
    if (!blockLines(html).length) continue;
    const part = htmlCaseRecord(bench, html, { base: PAGE, benchName: "", caseNumber: "" }).sections;
    sections.push(...part.map((s) => (s.title === "Details" ? { ...s, title } : s)));
  }
  if (!sections.length) {
    const message = said(".contact-form-result-message") || said("#reg_no-message") || said("#ctype-message");
    if (!message || /no (record|data|case)|not found|does not exist/i.test(message)) return [];
    throw new Error(`The Meghalaya High Court site answered: ${message.slice(0, 120)}`);
  }
  const whole = htmlCaseRecord(bench, PARTS.map(([s]) => filled(s)).join("\n"), {
    base: PAGE,
    benchName: "High Court of Meghalaya",
    caseNumber: `${query.caseType} ${query.caseNumber}/${query.year}`,
  });
  return [{ ...whole, sections }];
}

export const meghalayaCaseSearch: CourtSearch = { caseTypes, start, search };
