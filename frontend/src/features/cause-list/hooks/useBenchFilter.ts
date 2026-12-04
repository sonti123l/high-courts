import type { CourtCauseList } from "@highcourts/shared";
import { useEffect, useMemo, useState } from "react";

/** Text filter + which bench sections are expanded, for one cause-list result. */
export function useBenchFilter(result: CourtCauseList | null) {
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<Set<number>>(new Set());

  // New result: clear the filter, open the first bench that has lists.
  useEffect(() => {
    setFilter("");
    const first = result?.benches.find((b) => b.entries.length > 0);
    setOpen(new Set(first ? [first.bench.id] : []));
  }, [result]);

  const query = filter.trim().toLowerCase();
  const benches = useMemo(() => {
    if (!result) return [];
    if (!query) return result.benches;
    return result.benches.map((b) => ({
      ...b,
      // A match on the bench name keeps all of its lists.
      entries: b.bench.name.toLowerCase().includes(query)
        ? b.entries
        : b.entries.filter((e) => `${e.bench} ${e.listType} ${e.srNo}`.toLowerCase().includes(query)),
    }));
  }, [result, query]);

  const allOpen = benches.length > 0 && benches.every((b) => open.has(b.bench.id));
  const toggle = (id: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(benches.map((b) => b.bench.id)));
  // While filtering, every bench with a match is open.
  const isOpen = (id: number, matches: number) => (query ? matches > 0 : open.has(id));

  return {
    filter,
    setFilter,
    filtering: query !== "",
    benches,
    shown: benches.reduce((n, b) => n + b.entries.length, 0),
    allOpen,
    toggle,
    toggleAll,
    isOpen,
  };
}
