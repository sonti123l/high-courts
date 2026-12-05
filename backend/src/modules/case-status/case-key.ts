import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";

/** A case number on one bench, as eCourts' search takes it. */
export interface CaseKey extends EcourtsBenchCodes {
  caseType: string;
  caseNumber: string;
  year: string;
}

/** "state:dist:court:caseType:caseNumber:year", e.g. "2:1:1:63:1000:2024". */
export const keyOf = (k: CaseKey) => [k.state, k.dist, k.court, k.caseType, k.caseNumber, k.year].join(":");

export const KEY_PATTERN = /^\d{1,3}:\d{1,3}:\d{1,3}:\d{1,5}:\d{1,7}:\d{4}$/;

export function parseKey(key: string): CaseKey | undefined {
  if (!KEY_PATTERN.test(key)) return undefined;
  const [state, dist, court, caseType, caseNumber, year] = key.split(":");
  return { state, dist, court, caseType, caseNumber, year };
}
