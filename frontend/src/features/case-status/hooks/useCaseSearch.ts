import type { CaseSearchResult } from "@highcourts/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { type CaseQuery, caseStatusApi, type QueuePlace, sameQuery } from "../api";

type Found = {
  status: "found";
  query: CaseQuery;
  result: CaseSearchResult;
  /** When eCourts gave this answer (ms): now, or an earlier search shared by everyone. */
  fetchedAt: number;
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
  | { status: "notFound" | "error"; query: CaseQuery; message: string }
  /** `retryAt`: when trying again makes sense (ms). */
  | { status: "limited"; query: CaseQuery; message: string; retryAt: number };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

function failure(query: CaseQuery, error: unknown): SearchState {
  const message = messageOf(error);
  if (error instanceof ApiError && error.status === 404) return { status: "notFound", query, message };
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

export function useCaseSearch() {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const running = useRef<AbortController | null>(null);

  /** `refresh`: ask eCourts again even if a recent answer is stored (the Refresh button). */
  const search = useCallback(async (query: CaseQuery, { refresh = false } = {}) => {
    running.current?.abort(); // a new search replaces one still running
    const controller = new AbortController();
    running.current = controller;
    setState((s) => ({ status: "loading", query, startedAt: Date.now(), previous: previousFor(s, query) }));
    try {
      const answer = await caseStatusApi.search(query, {
        refresh,
        signal: controller.signal,
        onQueued: (queue) => setState((s) => (s.status === "loading" ? { ...s, queue } : s)),
      });
      setState({
        status: "found",
        query,
        result: answer.result,
        fetchedAt: Date.parse(answer.fetchedAt),
        ...(answer.stale ? { notice: answer.stale.reason } : {}),
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState((s) => {
        // A failed refresh keeps the case on screen and says what went wrong.
        if (s.status === "loading" && s.previous) return { ...s.previous, refreshError: messageOf(error) };
        return failure(query, error);
      });
    }
  }, []);

  /** Stops the search (the backend drops it once we stop asking); a refresh falls back to the case on screen. */
  const cancel = useCallback(() => {
    running.current?.abort();
    setState((s) => (s.status === "loading" && s.previous ? s.previous : { status: "idle" }));
  }, []);

  // Leaving the court page stops the request.
  useEffect(() => () => running.current?.abort(), []);

  return { state, search, cancel };
}
