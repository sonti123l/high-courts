import type { Court } from "@highcourts/shared";

/** Where a bench's case status comes from, as the screens name it. */
export interface CaseSource {
  /** "eCourts" or "the Delhi High Court website". */
  name: string;
  /** eCourts asks for a CAPTCHA and limits searches; court sites have not. */
  ecourts: boolean;
  /** The court's own case-status search, offered when eCourts cannot answer (Court.caseStatus). */
  courtSearch?: string;
}

export function caseSourceOf(court: Court, benchId: number | undefined): CaseSource {
  const bench = court.benches.find((b) => b.id === benchId) ?? court.benches[0];
  return bench?.source === "site"
    ? { name: `the ${court.name} website`, ecourts: false }
    : { name: "eCourts", ecourts: true, ...(court.caseStatus ? { courtSearch: court.caseStatus.url } : {}) };
}

/** "the Delhi High Court website" → "The Delhi High Court website", to start a sentence. */
export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
