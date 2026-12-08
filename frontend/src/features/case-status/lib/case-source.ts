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

/** `courtFirst`: the bench is searched on the court's own site first (its case types say so). */
export function caseSourceOf(court: Court, benchId: number | undefined, courtFirst = false): CaseSource {
  const bench = court.benches.find((b) => b.id === benchId) ?? court.benches[0];
  const courtSearch = court.caseStatus ? { courtSearch: court.caseStatus.url } : {};
  if (bench?.source === "site") return { name: `the ${court.name} website`, ecourts: false };
  if (courtFirst) return { name: `the ${court.name} website`, ecourts: false, ...courtSearch };
  return { name: "eCourts", ecourts: true, ...courtSearch };
}

/** "the Delhi High Court website" → "The Delhi High Court website", to start a sentence. */
export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
