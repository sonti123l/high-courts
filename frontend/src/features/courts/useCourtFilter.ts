import type { Court } from "@highcourts/shared";
import { useMemo } from "react";
import { stateNamesOf } from "../india-map/map-data";
import { isSupremeCourt } from "./supreme-court";

export interface CourtWithStates {
  court: Court;
  states: string[];
}

/** High Courts sorted by name; a search looks through every court, by court, state or bench name. */
export function useCourtFilter(courts: Court[], query: string): CourtWithStates[] {
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = courts
      .map((court) => ({ court, states: stateNamesOf(court) }))
      .sort((a, b) => a.court.name.localeCompare(b.court.name));
    if (!q) return all.filter(({ court }) => !isSupremeCourt(court));
    return all.filter(
      ({ court, states }) =>
        court.name.toLowerCase().includes(q) ||
        states.some((s) => s.toLowerCase().includes(q)) ||
        court.benches.some((b) => b.name.toLowerCase().includes(q)),
    );
  }, [courts, query]);
}
