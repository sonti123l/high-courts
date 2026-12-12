import type { Court } from "@highcourts/shared";
import { useEffect, useRef } from "react";
import { type CaseQuery, queryKeyOf, type SearchAsk, sameQuery } from "./api";
import { CaseResultView } from "./components/CaseResultView";
import { CaseSearchForm } from "./components/CaseSearchForm";
import { RecentSearches } from "./components/RecentSearches";
import { SearchOutcome } from "./components/SearchOutcome";
import { SearchProgress } from "./components/SearchProgress";
import { useCaseSearch } from "./hooks/useCaseSearch";
import { useCaseTypes } from "./hooks/useCaseTypes";
import { useRecentSearches } from "./hooks/useRecentSearches";
import { caseLabel } from "./lib/case-label";
import { caseSourceOf } from "./lib/case-source";

interface Props {
  court: Court;
  /** The case named in the page URL, if any. */
  query: CaseQuery | null;
  /** Puts a case in the URL, which runs its search (see the effect below). */
  onQuery: (query: CaseQuery) => void;
}

/** The "Case status" tab of a court: search eCourts (or the court's own site) by case number, then read the case. */
export function CaseStatusTab({ court, query, onQuery }: Props) {
  const { state, search, cancel } = useCaseSearch(court);
  const recent = useRecentSearches(court.id);
  const shown = state.status === "idle" ? query : state.query;
  const types = useCaseTypes(shown?.benchId ?? court.benches[0].id).state;
  const label = shown ? caseLabel(shown, types.status === "ready" ? types.types : undefined) : "";
  const source = caseSourceOf(court, shown?.benchId, types.status === "ready" && types.courtSite);
  // The court site's CAPTCHA typed in the form rides beside the case put in the URL (it is used once).
  const pendingAsk = useRef<Omit<SearchAsk, "refresh"> | undefined>(undefined);

  // The URL decides what is shown: a case put there by the form, a recent chip, the back button
  // or a shared link is searched. Keyed on the values, not the object, which is new every render.
  const key = query ? queryKeyOf(query) : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the case in the URL changes
  useEffect(() => {
    const ask = pendingAsk.current;
    pendingAsk.current = undefined;
    if (query) search(query, ask);
    else cancel();
  }, [key]);

  // Every case found is remembered for one-click repeat.
  const { add } = recent;
  useEffect(() => {
    if (state.status === "found") add(state.query, state.result);
  }, [state, add]);

  // Searching the case already in the URL would not change the URL, so search it directly, and
  // ask the source afresh: searching the same case again means "is there anything new?".
  const runSearch = (q: CaseQuery, ask?: Omit<SearchAsk, "refresh">) => {
    if (query && sameQuery(q, query)) return search(q, { refresh: true, ...ask });
    pendingAsk.current = ask;
    onQuery(q);
  };
  const searching = state.status === "loading";
  // The case on screen: the one found, or the one being refreshed.
  const found = state.status === "found" ? state : state.status === "loading" ? state.previous : undefined;
  // A case the court's site did not have (or did not answer for), found on eCourts: say so.
  const fromEcourts = Boolean(source.thenEcourts && found?.origin === "ecourts");
  const foundSource = fromEcourts ? caseSourceOf(court, shown?.benchId) : source;
  const foundNotice =
    found?.notice ??
    (fromEcourts
      ? "The court's website did not have this case or did not answer, so it came from eCourts."
      : undefined);

  return (
    // One scroll for the whole tab: the form scrolls away and the case gets the screen, while
    // the case's section bar (and an open order, on wide screens) stays pinned.
    <div className="-mx-3 -mb-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3 sm:-mx-4 sm:-mb-4 sm:px-4 sm:pb-4">
      <div className="mb-3 shrink-0">
        <CaseSearchForm court={court} query={query} searching={searching} onSearch={runSearch} />
        <RecentSearches items={recent.items} current={shown} onPick={runSearch} onRemove={recent.remove} />
      </div>
      <div className="flex min-h-[18rem] flex-1 flex-col">
        {found ? (
          <CaseResultView
            // A different case starts with its first match and no order open; a refresh keeps them.
            key={queryKeyOf(found.query)}
            result={found.result}
            fetchedAt={found.fetchedAt}
            notice={foundNotice}
            refreshing={searching}
            refreshError={found.refreshError}
            source={foundSource}
            onRefresh={() => search(found.query, { refresh: true })}
          />
        ) : state.status === "loading" ? (
          <SearchProgress
            label={label}
            source={source}
            startedAt={state.startedAt}
            queue={state.queue}
            onCancel={cancel}
          />
        ) : state.status !== "found" ? (
          <SearchOutcome state={state} label={label} source={source} onRetry={() => shown && search(shown)} />
        ) : null}
      </div>
    </div>
  );
}
