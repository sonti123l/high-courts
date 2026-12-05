import type { CaseSearchResult } from "@highcourts/shared";
import { useCallback, useEffect, useState } from "react";
import { type CaseQuery, sameQuery } from "../api";

/** A case looked up before, for one-click repeat. Kept in this browser only. */
export interface RecentSearch {
  query: CaseQuery;
  /** e.g. "WP/1000/2024". */
  caseNumber: string;
  /** e.g. "R.V. Constructions vs The State of Andhra Pradesh". */
  title: string;
}

const MAX = 6;
const storageKey = (courtId: number) => `case-status:recent:${courtId}`;

function read(courtId: number): RecentSearch[] {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey(courtId)) ?? "[]");
    return Array.isArray(items) ? items.filter((i) => i?.query && i.caseNumber) : [];
  } catch {
    return []; // storage blocked or corrupted: just no history
  }
}

function write(courtId: number, items: RecentSearch[]) {
  try {
    localStorage.setItem(storageKey(courtId), JSON.stringify(items));
  } catch {
    // storage full or blocked: history is a convenience, not worth failing over
  }
}

/** The court's recent case lookups, newest first. */
export function useRecentSearches(courtId: number) {
  const [items, setItems] = useState<RecentSearch[]>([]);

  // localStorage exists only in the browser, not while the page renders on the server.
  useEffect(() => setItems(read(courtId)), [courtId]);

  const update = useCallback(
    (change: (items: RecentSearch[]) => RecentSearch[]) =>
      setItems((current) => {
        const next = change(current);
        write(courtId, next);
        return next;
      }),
    [courtId],
  );

  const add = useCallback(
    (query: CaseQuery, result: CaseSearchResult) => {
      const record = result.cases[0];
      if (!record) return;
      const item = { query, caseNumber: record.caseNumber, title: record.title };
      update((list) => [item, ...list.filter((i) => !sameQuery(i.query, query))].slice(0, MAX));
    },
    [update],
  );

  const remove = useCallback(
    (query: CaseQuery) => update((list) => list.filter((i) => !sameQuery(i.query, query))),
    [update],
  );

  return { items, add, remove };
}
