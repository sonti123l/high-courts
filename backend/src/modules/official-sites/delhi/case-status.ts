import type { CaseRecord, CaseType } from "@highcourts/shared";
import { getJson, getPage, postFormJson } from "../http.js";
import type { CaseQuery, SiteBenchRef } from "../types.js";
import { type DelhiCaseRow, type DelhiOrderRow, delhiCaseRecord } from "./case-record.js";

/**
 * Delhi High Court's "Case Status: case type" page (delhihighcourt.nic.in/app/get-case-type-status).
 * The page shows its CAPTCHA code as text; its script checks the typed code with
 * /app/validateCaptcha, then asks the same address for the cases as JSON (a DataTables
 * request). A case's orders come the same way from its "Click here for Orders" page.
 */
const SEARCH_PAGE = "https://delhihighcourt.nic.in/app/get-case-type-status";
const VALIDATE = "https://delhihighcourt.nic.in/app/validateCaptcha";

const decode = (value: string) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'");

/** The case types in the page's dropdown: the code is the type's own name, e.g. "W.P.(C)". */
export async function delhiCaseTypes(): Promise<CaseType[]> {
  const html = await getPage(SEARCH_PAGE);
  const select = html.match(/<select[^>]*id="case_type"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option value="([^"]+)">\s*([^<]*?)\s*</g)].map(([, code, name]) => ({
    code: decode(code),
    name: decode(name) || decode(code),
  }));
}

/** Opens the page and answers its CAPTCHA, as the page's own script does before a search. */
async function passCaptcha(): Promise<void> {
  const html = await getPage(SEARCH_PAGE);
  const token = html.match(/"_token":\s*"([^"]+)"/)?.[1] ?? html.match(/name="_token" value="([^"]+)"/)?.[1];
  const code =
    html.match(/id="randomid"[^>]*value="([^"]+)"/)?.[1] ?? html.match(/value="([^"]+)"[^>]*id="randomid"/)?.[1];
  if (!token || !code) throw new Error("The Delhi High Court case-status page has changed (no CAPTCHA code found)");
  const answer = await postFormJson<{ success?: boolean }>(VALIDATE, { _token: token, captchaInput: code });
  if (!answer.success) throw new Error("The Delhi High Court site did not accept its own CAPTCHA");
}

const table = (params: Record<string, string>) =>
  new URLSearchParams({ draw: "1", start: "0", length: "200", ...params }).toString();

/** The orders of one case, from its orders page's own data request. */
async function ordersOf(ordersPage: string): Promise<DelhiOrderRow[]> {
  const html = await getPage(ordersPage);
  const dataUrl = html.match(/url:\s*'(https:\/\/delhihighcourt\.nic\.in\/app\/case-type-status-details\/[^']+)'/)?.[1];
  if (!dataUrl) return [];
  return (await getJson<{ data?: DelhiOrderRow[] }>(`${dataUrl}?${table({})}`)).data ?? [];
}

export async function delhiSearchCase(bench: SiteBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  await passCaptcha();
  const { data = [] } = await getJson<{ data?: DelhiCaseRow[] }>(
    `${SEARCH_PAGE}?${table({ case_type: query.caseType, case_number: query.caseNumber, case_year: query.year })}`,
  );
  return Promise.all(
    data.map(async (row) => {
      const ordersPage = row.ctype.match(
        /href=(https:\/\/delhihighcourt\.nic\.in\/app\/case-type-status-details\/\S+?)[\s'>]/,
      )?.[1];
      return delhiCaseRecord(bench, row, ordersPage ? await ordersOf(ordersPage) : []);
    }),
  );
}
