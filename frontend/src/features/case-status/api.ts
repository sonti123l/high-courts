import type { BenchCaseTypes, CaseSearchResponse, CourtCaptcha } from "@highcourts/shared";
import { getJson } from "@/lib/api-client";

/** One request may run an eCourts search (CAPTCHA, search, case pages) before answering. */
const SEARCH_TIMEOUT_MS = 90_000;

export interface CaseQuery {
  benchId: number;
  caseType: string;
  caseNumber: string;
  year: string;
}

/** The court site's CAPTCHA as the visitor typed it, for one search (benches searched there first). */
export interface CourtCode {
  visitId: string;
  captcha: string;
}

/** How a search is asked, beyond the case itself. */
export interface SearchAsk {
  refresh: boolean;
  /** Court site first: the CAPTCHA typed for it. */
  court?: CourtCode;
  /**
   * The court's site did not answer: search eCourts, matching the case type by its name, or
   * (no name) with the code as it is, when the case types shown are eCourts' own.
   */
  ecourts?: { typeName?: string };
}

export type CaseAnswer = Extract<CaseSearchResponse, { status: "done" }>;
export type QueuePlace = Extract<CaseSearchResponse, { status: "queued" }>;
/** The court's site needs its CAPTCHA typed for this search: shown in the form, then searched again. */
export type CodeAsked = Extract<CaseSearchResponse, { status: "captcha" }>;

/** The case as one string, for comparing and for effect dependencies. */
export const queryKeyOf = (q: CaseQuery) => `${q.benchId}/${q.caseType}/${q.caseNumber}/${q.year}`;

export const sameQuery = (a: CaseQuery, b: CaseQuery) =>
  a.benchId === b.benchId && a.caseType === b.caseType && a.caseNumber === b.caseNumber && a.year === b.year;

/** Waits `ms`, or rejects at once when the search is cancelled. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

/**
 * In the case-types address, raised when what the answer means changes (2: court sites first),
 * so a browser never shows a list it kept from before.
 */
const CASE_TYPES_VERSION = 2;

export const caseStatusApi = {
  /** `fresh` (a retry) adds a query the browser has not seen, so a failure it kept is not shown again. */
  caseTypes: (benchId: number, fresh = false) =>
    getJson<BenchCaseTypes>(
      `/api/case-status/benches/${benchId}/case-types?v=${CASE_TYPES_VERSION}${fresh ? `&retry=${Date.now()}` : ""}`,
    ),

  /** A new CAPTCHA from the court's site, for one search (the "new code" button, or after a code expired or was wrong). */
  courtCaptcha: (benchId: number) =>
    getJson<CourtCaptcha>(`/api/case-status/benches/${benchId}/court-captcha`, SEARCH_TIMEOUT_MS),

  /**
   * Searches a case and, if it has to wait its turn for eCourts, keeps asking until it is done,
   * reporting its place in line. Or, on a court site with a CAPTCHA, the CAPTCHA to type first.
   * Rejects with the API's error (404, 429, 502) or on cancel.
   */
  async search(
    query: CaseQuery,
    {
      refresh,
      court,
      ecourts,
      signal,
      onQueued,
    }: SearchAsk & { signal: AbortSignal; onQueued: (place: QueuePlace) => void },
  ): Promise<CaseAnswer | CodeAsked> {
    const params = new URLSearchParams({
      ...query,
      benchId: String(query.benchId),
      ...(refresh ? { refresh: "1" } : {}),
      ...(court ? { visit: court.visitId, captcha: court.captcha } : {}),
      ...(ecourts ? { source: "ecourts" } : {}),
      ...(ecourts?.typeName ? { typeName: ecourts.typeName } : {}),
    });
    let answer = await getJson<CaseSearchResponse>(`/api/case-status/search?${params}`, SEARCH_TIMEOUT_MS, signal);
    while (answer.status === "queued") {
      onQueued(answer);
      // An older backend sends no pollSeconds: every 2 s, as before.
      await pause((answer.pollSeconds ?? 2) * 1000, signal);
      answer = await getJson<CaseSearchResponse>(
        `/api/case-status/search/jobs/${answer.jobId}`,
        SEARCH_TIMEOUT_MS,
        signal,
      );
    }
    return answer;
  },
};
