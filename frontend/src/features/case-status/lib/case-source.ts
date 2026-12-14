import type { Court } from "@highcourts/shared";

/** How a bench's cases are searched, as far as the screens need to know. */
export interface CaseSource {
  /** Searched on eCourts, which takes longer and knows a case by its bench. */
  ecourts: boolean;
  /** The court's own case-status search, offered when a search fails (Court.caseStatus). */
  courtSearch?: string;
}

/** `courtFirst`: the bench is searched on the court's own site first (its case types say so). */
export function caseSourceOf(court: Court, benchId: number | undefined, courtFirst = false): CaseSource {
  const bench = court.benches.find((b) => b.id === benchId) ?? court.benches[0];
  return {
    ecourts: bench?.source === "ecourts" && !courtFirst,
    ...(court.caseStatus ? { courtSearch: court.caseStatus.url } : {}),
  };
}

/** Whether eCourts has the bench: one read only from its court's site has nothing to fall back to. */
export const onEcourts = (court: Court, benchId: number) =>
  court.benches.find((b) => b.id === benchId)?.source === "ecourts";
