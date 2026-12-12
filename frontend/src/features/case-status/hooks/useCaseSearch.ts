import type { CaseSearchResult, Court } from "@highcourts/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { type CaseAnswer, type CaseQuery, caseStatusApi, type QueuePlace, type SearchAsk, sameQuery } from "../api";
import { onEcourts } from "../lib/case-source";
import { caseTypeName } from "./useCaseTypes";

type Found = {
  status: "found";
  query: CaseQuery;
  result: CaseSearchResult;
  /** When eCourts gave this answer (ms): now, or an earlier search shared by everyone. */
  fetchedAt: number;
  /** Where the case is from: eCourts also for a bench whose court's site was searched first. */
  origin?: "ecourts" | "court-site";
  /** Why an older answer is shown (eCourts limiting or not answering). */
  notice?: string;
  refreshError?: string;
};

/**
 * The tab's search. "notFound" and "limited" are ordinary outcomes, shown calmly, not errors.
 * Refreshing a case keeps its result on screen (`previous`) until the new one arrives.
 */
export type SearchState =
  | { status: "idle" }
  | { status: "loading"; query: CaseQuery; startedAt: number; queue?: QueuePlace; previous?: Found }
  | Found
  /** "captcha": the court's site needs its code typed (none yet, expired or wrong). */
  | { status: "notFound" | "error" | "captcha"; query: CaseQuery; message: string }
  /** `retryAt`: when trying again makes sense (ms). */
  | { status: "limited"; query: CaseQuery; message: string; retryAt: number };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

function failure(query: CaseQuery, error: unknown): SearchState {
  const message = messageOf(error);
  if (error instanceof ApiError && error.status === 404) return { status: "notFound", query, message };
  if (error instanceof ApiError && [410, 422, 428].includes(error.status)) return { status: "captcha", query, message };
  if (error instanceof ApiError && error.status === 429) {
    return { status: "limited", query, message, retryAt: Date.now() + (error.retryAfterSeconds ?? 60) * 1000 };
  }
  return { status: "error", query, message };
}

/** The result being refreshed, if `query` is the case already on screen. */
function previousFor(state: SearchState, query: CaseQuery): Found | undefined {
  const shown = state.status === "loading" ? state.previous : state;
  return shown?.status === "found" && sameQuery(shown.query, query) ? shown : undefined;
}

export function useCaseSearch(court: Court) {
  // The court's page is made anew for each court (key), so the first one is this one.
  const { current: searched } = useRef(court);
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const running = useRef<AbortController | null>(null);

  /**
   * `refresh`: ask again even if a recent answer is stored (the Refresh button). `court`: the court
   * site's CAPTCHA as typed; if that site does not answer, eCourts is searched instead (if it has the bench).
   */
  const search = useCallback(
    async (query: CaseQuery, { refresh = false, court: code, ecourts }: Partial<SearchAsk> = {}) => {
      running.current?.abort(); // a new search replaces one still running
      const controller = new AbortController();
      running.current = controller;
      setState((s) => ({ status: "loading", query, startedAt: Date.now(), previous: previousFor(s, query) }));
      try {
        const ask = (more: Partial<SearchAsk>) =>
          caseStatusApi.search(query, {
            refresh,
            ...more,
            signal: controller.signal,
            onQueued: (queue) => setState((s) => (s.status === "loading" ? { ...s, queue } : s)),
          });
        let answer: CaseAnswer;
        let notice: string | undefined;
        try {
          answer = await ask({ court: code, ecourts });
        } catch (error) {
          // The court's site did not answer: search eCourts, which names the case type its own way.
          const typeName = onEcourts(searched, query.benchId) && caseTypeName(query.benchId, query.caseType);
          if (!code || !typeName || !(error instanceof ApiError) || error.status !== 502) throw error;
          answer = await ask({ ecourts: { typeName } });
          notice = "The court's website did not answer, so this came from eCourts.";
        }
        const reason = notice ?? answer.stale?.reason;
        setState({
          status: "found",
          query,
          result: answer.result,
          fetchedAt: Date.parse(answer.fetchedAt),
          ...(answer.origin ? { origin: answer.origin } : {}),
          ...(reason ? { notice: reason } : {}),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((s) => {
          // A failed refresh keeps the case on screen and says what went wrong.
          if (s.status === "loading" && s.previous) return { ...s.previous, refreshError: messageOf(error) };
          return failure(query, error);
        });
      }
    },
    [searched],
  );

  /** Stops the search (the backend drops it once we stop asking); a refresh falls back to the case on screen. */
  const cancel = useCallback(() => {
    running.current?.abort();
    setState((s) => (s.status === "loading" && s.previous ? s.previous : { status: "idle" }));
  }, []);

  // Leaving the court page stops the request.
  useEffect(() => () => running.current?.abort(), []);

  return { state, search, cancel };
}
