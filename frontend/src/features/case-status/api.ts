import type { BenchCaseTypes, CaseSearchResponse } from "@highcourts/shared";
import { getJson } from "@/lib/api-client";

/** One request may run an eCourts search (CAPTCHA, search, case pages) before answering. */
const SEARCH_TIMEOUT_MS = 90_000;
/** How often a search waiting in line asks how it is doing. The backend drops it if we stop. */
const POLL_MS = 2000;

export interface CaseQuery {
  benchId: number;
  caseType: string;
  caseNumber: string;
  year: string;
}

export type CaseAnswer = Extract<CaseSearchResponse, { status: "done" }>;
export type QueuePlace = Extract<CaseSearchResponse, { status: "queued" }>;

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

export const caseStatusApi = {
  /** `fresh` (a retry) adds a query the browser has not seen, so a failure it kept is not shown again. */
  caseTypes: (benchId: number, fresh = false) =>
    getJson<BenchCaseTypes>(`/api/case-status/benches/${benchId}/case-types${fresh ? `?retry=${Date.now()}` : ""}`),

  /**
   * Searches a case and, if it has to wait its turn for eCourts, keeps asking until it is done,
   * reporting its place in line. Rejects with the API's error (404, 429, 502) or on cancel.
   */
  async search(
    query: CaseQuery,
    { refresh, signal, onQueued }: { refresh: boolean; signal: AbortSignal; onQueued: (place: QueuePlace) => void },
  ): Promise<CaseAnswer> {
    const params = new URLSearchParams({
      ...query,
      benchId: String(query.benchId),
      ...(refresh ? { refresh: "1" } : {}),
    });
    let answer = await getJson<CaseSearchResponse>(`/api/case-status/search?${params}`, SEARCH_TIMEOUT_MS, signal);
    while (answer.status === "queued") {
      onQueued(answer);
      await pause(POLL_MS, signal);
      answer = await getJson<CaseSearchResponse>(
        `/api/case-status/search/jobs/${answer.jobId}`,
        SEARCH_TIMEOUT_MS,
        signal,
      );
    }
    return answer;
  },
};
