import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";

/**
 * One visit to eCourts' "Case Status: search by case number" page. eCourts ties the CAPTCHA,
 * the search answer, the case history and the order PDFs to one session (its cookies), so
 * every step of one search goes through the same EcourtsSession.
 */
const ECOURTS = "https://hcservices.ecourts.gov.in/ecourtindiaHC";
/** eCourts sets cookies for other apps on the same host too; only these paths reach ours. */
const OUR_PATHS = ["/", "/ecourtindiaHC"];
const TIMEOUT_MS = 45_000;

export const stripBom = (text: string) => text.replace(/^﻿/, "");

export interface SearchForm {
  caseType: string;
  caseNumber: string;
  year: string;
  captcha: string;
}

/** A case in the search answer, with what its history request needs. */
export interface CaseMatch {
  internalNo: string;
  caseNumber: string;
  title: string;
  cnr: string;
  courtCode: string;
  token: string;
}

export class EcourtsSession {
  private readonly cookies = new Map<string, string>();

  /**
   * `signal` is the browser's request: once the user cancels or leaves, no further eCourts
   * request of this search is made (above all, no CAPTCHA is submitted, which would count
   * against eCourts' limit for nothing).
   */
  constructor(
    readonly bench: EcourtsBenchCodes,
    cookieHeader = "",
    private readonly signal?: AbortSignal,
  ) {
    for (const pair of cookieHeader.split("; ").filter(Boolean)) {
      const [name, ...value] = pair.split("=");
      this.cookies.set(name, value.join("="));
    }
  }

  /** The session's cookies, to resume it later (for order PDFs). */
  get cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  private codes() {
    const { state, dist, court } = this.bench;
    return { state_code: state, dist_code: dist, court_code: court };
  }

  async request(path: string, form?: Record<string, string>, timeoutMs = TIMEOUT_MS): Promise<Response> {
    const res = await fetch(`${ECOURTS}/${path}`, {
      method: form ? "POST" : "GET",
      headers: {
        ...(this.cookies.size ? { cookie: this.cookieHeader } : {}),
        ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? new URLSearchParams(form) : undefined,
      signal: this.signal
        ? AbortSignal.any([this.signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
    for (const header of res.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split(";").map((part) => part.trim());
      const path = attributes.find((a) => /^path=/i.test(a))?.slice(5) ?? "/";
      if (!OUR_PATHS.includes(path)) continue;
      const [name, ...value] = pair.split("=");
      this.cookies.set(name, value.join("="));
    }
    if (!res.ok) throw new Error(`eCourts returned HTTP ${res.status}`);
    return res;
  }

  /** Opens the search page, which starts the session. */
  async open(): Promise<void> {
    const { state, dist, court } = this.bench;
    await this.request(`cases/case_no.php?state_cd=${state}&dist_cd=${dist}&court_code=${court}`);
  }

  /** eCourts' raw case-type list: "0~Select Case Type#28~WP - Writ Petition(28)#…". Needs no session. */
  async caseTypes(): Promise<string> {
    const res = await this.request("cases/case_no_qry.php", { action_code: "fillCaseType", ...this.codes() });
    return stripBom(await res.text()).trim();
  }

  async captchaImage(): Promise<Buffer> {
    const res = await this.request(`securimage/securimage_show.php?${Math.random()}`);
    return Buffer.from(await res.arrayBuffer());
  }

  /** eCourts' raw answer to a search: case records, or an error word (see search-answer.ts). */
  async search(form: SearchForm): Promise<string> {
    const res = await this.request("cases/case_no_qry.php", {
      action_code: "showRecords",
      ...this.codes(),
      case_type: form.caseType,
      case_no: form.caseNumber,
      rgyear: form.year,
      caseNoType: "new",
      displayOldCaseNo: "NO",
      captcha: form.captcha,
    });
    return stripBom(await res.text()).trim();
  }

  /** The case page (HTML). Only works in the session whose search found the case. */
  async history(match: CaseMatch): Promise<string> {
    const res = await this.request("cases/o_civil_case_history.php", {
      ...this.codes(),
      court_code: match.courtCode,
      case_no: match.internalNo,
      cino: match.cnr,
      token: match.token,
      appFlag: "",
    });
    return res.text();
  }
}
