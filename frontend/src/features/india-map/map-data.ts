import type { Court } from "@highcourts/shared";
import india from "@svg-maps/india";

interface MapData {
  viewBox: string;
  locations: { id: string; name: string; path: string }[];
}

/** Outline of India's states and UTs (@svg-maps/india, CC BY 4.0). */
export const INDIA = india as unknown as MapData;

/** Map id → state name, e.g. "tn" → "Tamil Nadu". */
export const STATE_NAMES: Record<string, string> = Object.fromEntries(INDIA.locations.map((l) => [l.id, l.name]));

/** The court's states, by name, e.g. Gauhati → ["Arunachal Pradesh", "Assam", …]. */
export const stateNamesOf = (court: Court): string[] =>
  court.stateCodes
    .map((code) => STATE_NAMES[code])
    .filter(Boolean)
    .sort();

/** Which court covers each state (from each court's stateCodes). */
export function courtByState(courts: Court[]): Map<string, Court> {
  const byState = new Map<string, Court>();
  for (const court of courts) for (const code of court.stateCodes) byState.set(code, court);
  return byState;
}
