import type { Court } from "@highcourts/shared";
import { useMemo } from "react";
import { stateNamesOf } from "../india-map/map-data";

export interface CourtWithStates {
  court: Court;
  states: string[];
}

/** Courts sorted by name, filtered by court, state or bench name. */
export function useCourtFilter(courts: Court[], query: string): CourtWithStates[] {
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = courts
      .map((court) => ({ court, states: stateNamesOf(court) }))
      .sort((a, b) => a.court.name.localeCompare(b.court.name));
    if (!q) return all;
    return all.filter(
      ({ court, states }) =>
        court.name.toLowerCase().includes(q) ||
        states.some((s) => s.toLowerCase().includes(q)) ||
        court.benches.some((b) => b.name.toLowerCase().includes(q)),
    );
  }, [courts, query]);
}
