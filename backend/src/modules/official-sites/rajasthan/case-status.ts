import type { CaseRecord, CaseType } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { type CaptchaAnswer, CaptchaRejected, type CaseQuery, type CourtBenchRef, type CourtSearch } from "../types.js";
import { pngData, SiteVisit } from "../visit.js";

/**
 * Rajasthan High Court's case status (hcraj.nic.in/cishcraj-jdp/ for the Principal Seat at
 * Jodhpur, cishcraj-jp/ for the Jaipur Bench). Every field is sent base64-encoded. The CAPTCHA
 * comes as JSON (setgetcaptcha: {image}); filters/getrecord with requestType=count answers
 * "SecCodeError" for a wrong code, else the number of cases; requestType=data lists them, each
 * opened by its cino at filings/casedtlpartone. Case types come per category (1 criminal,
 * 2 civil, 3 writ), so a type's code here is "category-type", e.g. "3-52".
 */
const SITE = "https://hcraj.nic.in/";
const appOf = (bench: CourtBenchRef) => `${SITE}${/jaipur/i.test(bench.name) ? "cishcraj-jp" : "cishcraj-jdp"}/`;
const b64 = (s: string) => Buffer.from(s).toString("base64");
const CATEGORIES = ["1", "2", "3"];
/** At most this many matching cases are opened. */
const MAX_CASES = 3;

/** Every field the page's search sends; the ones not searched on go empty or "0", as the page sends them. */
const EMPTY =
  "casetype caseno caseyear diarycno partytname advctname adv_code filingfromdate filingtodate regfromdate regtodate pstatus dstatus sbstatus dbtatus prvcno jshipdt judshipplace judshipcourt firno firpolicestation cnr case_no";
const ZERO = "basetype diaryyr depttype deptcode petres prvcyear judships firyear firdistrict";

async function caseTypes(bench: CourtBenchRef): Promise<CaseType[]> {
  const visit = new SiteVisit();
  const types: CaseType[] = [];
  for (const category of CATEGORIES) {
    const html = await visit.postAjax(`${appOf(bench)}filters/getajaxdata`, {
      basetype: b64(category),
      queryType: "getCaseTpyes",
      _csrfToken: "false",
    });
    for (const [, code, name] of html.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)) {
      if (code !== "0") types.push({ code: `${category}-${code}`, name: squash(decode(name)) });
    }
  }
  return types;
}

async function start(bench: CourtBenchRef) {
  const visit = new SiteVisit();
  await visit.page(appOf(bench)); // opens the session the CAPTCHA is drawn for
  const answer = JSON.parse(await visit.postAjax(`${appOf(bench)}causelists/setgetcaptcha?${Math.random()}`, {}));
  if (typeof answer?.image !== "string") throw new Error("The Rajasthan High Court site sent no CAPTCHA");
  return { image: pngData(answer.image), state: visit.state() };
}

const htmlOf = (text: string) => {
  try {
    return (JSON.parse(text) as { html?: string })?.html ?? "";
  } catch {
    return "";
  }
};

async function search(bench: CourtBenchRef, query: CaseQuery, captcha?: CaptchaAnswer): Promise<CaseRecord[]> {
  if (!captcha) throw new CaptchaRejected();
  const app = appOf(bench);
  const visit = new SiteVisit(captcha.state);
  const [category, type] = query.caseType.split("-");
  const form: Record<string, string> = {};
  for (const k of EMPTY.split(" ")) form[k] = b64("");
  for (const k of ZERO.split(" ")) form[k] = b64("0");
  Object.assign(form, {
    basetype: b64(category),
    casetype: b64(type ?? ""),
    caseno: b64(query.caseNumber),
    caseyear: b64(query.year),
    searchtype: b64("2"),
    csrfToken: "false",
    captcha: captcha.answer.trim(),
    queryType: "getRecord",
    inpURN: b64(""),
  });
  const count = (await visit.postAjax(`${app}filters/getrecord`, { ...form, requestType: "count" })).trim();
  if (count === "SecCodeError") throw new CaptchaRejected();
  if (count === "0") return [];
  if (!/^\d+$/.test(count)) throw new Error(`The Rajasthan High Court site answered: ${count.slice(0, 80)}`);
  const list = htmlOf(await visit.postAjax(`${app}filters/getrecord`, { ...form, urn: b64(""), requestType: "data" }));
  const targets = [
    ...list.matchAll(/id="btnonclick_[^"]*"[^>]*data-target="([^"]+)"|data-target="([^"]+)"[^>]*id="btnonclick_/g),
  ]
    .map((m) => m[1] ?? m[2])
    .slice(0, MAX_CASES);
  if (!targets.length) throw new Error("The Rajasthan High Court site listed no case to open");
  const records: CaseRecord[] = [];
  for (const target of targets) {
    const [cino, tbType] = target.split("~");
    const page = await visit.postAjax(`${app}filings/casedtlpartone`, {
      cino: b64(cino),
      tb_type: b64(tbType ?? ""),
      QueryType: "UsingCaseNo",
    });
    const html = htmlOf(page);
    if (!html) continue; // "2" / "3": not registered / not filed
    records.push(
      htmlCaseRecord(bench, html, {
        base: app,
        benchName: `Rajasthan High Court, ${bench.name}`,
        caseNumber: `${query.caseNumber}/${query.year}`,
      }),
    );
  }
  return records;
}

export const rajasthanCaseSearch: CourtSearch = { caseTypes, start, search };
