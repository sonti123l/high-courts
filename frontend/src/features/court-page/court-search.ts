import type { Section } from "./sections";

/**
 * What a court page's URL remembers, so refresh, the back button and shared links land on the
 * same view: the open tab, and the case being looked up in the Case status tab.
 *   /court/7?tab=case-status&bench=12&type=63&no=1000&year=2024
 */
export interface CourtSearch {
  tab?: Section;
  /** Numbers, not strings: the router would quote number-like strings in the URL (type=%2263%22). */
  bench?: number;
  /** eCourts' codes are numbers; a court site's may be names ("APPL", "W.P.(C)", "2-4"). */
  type?: number | string;
  no?: number;
  year?: number;
}

const SECTIONS: Section[] = ["cause-list", "case-status", "display-board", "roster"];

/** A case type code as the backend accepts it (case-status.schemas.ts). */
const TYPE_CODE = /^[A-Za-z0-9 .()[\]/&-]{1,40}$/;

/** A case type code for the URL: a number stays a number, so the router does not quote it. */
export const typeForUrl = (code: string): number | string => (/^[1-9]\d{0,8}$/.test(code) ? Number(code) : code);

const pick = (value: unknown, pattern: RegExp) => {
  const text = typeof value === "number" ? String(value) : value;
  return typeof text === "string" && pattern.test(text) ? text : undefined;
};

/** Keeps only well-formed values: a hand-edited or old link never breaks the page. */
export function parseCourtSearch(search: Record<string, unknown>): CourtSearch {
  const tab = SECTIONS.find((s) => s === search.tab);
  const bench = pick(search.bench, /^\d{1,9}$/);
  // "NaN": a link saved while text codes were still made numbers (Dec 2026).
  const type = search.type === "NaN" ? undefined : pick(search.type, TYPE_CODE);
  const no = pick(search.no, /^\d{1,7}$/);
  const year = pick(search.year, /^\d{4}$/);
  return {
    ...(tab ? { tab } : {}),
    ...(bench && type && no && year
      ? { bench: Number(bench), type: typeForUrl(type), no: Number(no), year: Number(year) }
      : {}),
  };
}
