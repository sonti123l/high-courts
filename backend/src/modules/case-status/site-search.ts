import type { BenchCaseTypes, CaseRecord, CaseSearchResponse } from "@highcourts/shared";
import type { BenchRow, CaseStatusResultRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { singleFlight } from "../../shared/resilience/single-flight.js";
import { type CaseQuery, siteOf } from "../official-sites/index.js";
import { answerFrom, NOT_FOUND, staleOr } from "./answers.js";
import { isUsable, readResult, saveOutcome } from "./case-cache.js";
import type { CaseKey } from "./case-key.js";
import { keyOf } from "./case-key.js";

/**
 * Case status for a bench read from its court's own website (benches.site). Unlike eCourts,
 * these sites have shown no search limit, so a search runs straight away, without the line;
 * answers are stored and reused exactly as eCourts' are (case-cache.ts).
 */

const NOT_OFFERED = "Case status is not available for this court yet.";

/**
 * How court-site answers are read. Raised when a reader starts showing more of the case, so an
 * answer stored by the older reader is never served again (Dec 2026: v2, the full case page).
 */
const SITE_ANSWERS = "v2";

/** The stored-answer key: "site:<bench id>:v2:…", which no eCourts key can equal. */
export const siteKey = (benchId: number, q: CaseQuery): CaseKey => ({
  state: "site",
  dist: String(benchId),
  court: SITE_ANSWERS,
  ...q,
});

export async function siteCaseTypes(row: BenchRow): Promise<BenchCaseTypes> {
  const { site, bench } = siteOf(row);
  if (!site.caseTypes) throw new HttpError(404, NOT_OFFERED);
  try {
    return { benchId: bench.id, caseTypes: await site.caseTypes(bench) };
  } catch (error) {
    throw new HttpError(502, `Could not read the court's website: ${error instanceof Error ? error.message : error}`);
  }
}

/** Searches under way on this server, by case: visitors asking for the same case at once share one. */
export const siteSearches = singleFlight<CaseSearchResponse>();

export async function siteSearchCase(row: BenchRow, query: CaseQuery, refresh: boolean): Promise<CaseSearchResponse> {
  const { site, bench } = siteOf(row);
  if (!site.searchCase) throw new HttpError(404, NOT_OFFERED);
  const k = siteKey(bench.id, query);
  const stored = await readResult(keyOf(k));
  if (stored && isUsable(stored, refresh)) return answerFrom(stored, "cache");
  return siteSearches(keyOf(k), () => searchSite(row, query, stored));
}

async function searchSite(
  row: BenchRow,
  query: CaseQuery,
  stored: CaseStatusResultRow | undefined,
): Promise<CaseSearchResponse> {
  const { site, bench } = siteOf(row);
  const k = siteKey(bench.id, query);
  let cases: CaseRecord[];
  try {
    cases = (await site.searchCase?.(bench, query)) ?? [];
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[case-status] ${row.site} search failed for ${keyOf(k)}:`, reason);
    return staleOr(stored, new HttpError(502, `The court's website did not answer: ${reason}`));
  }
  if (cases.length === 0) {
    await saveOutcome(k, { kind: "not-found" });
    // The site's search can miss a case it found before: that earlier answer is kept and shown.
    return staleOr(stored, new HttpError(404, NOT_FOUND));
  }
  const result = { benchId: bench.id, cases };
  await saveOutcome(k, { kind: "found", result, session: "" });
  return { status: "done", result, fetchedAt: new Date().toISOString(), source: "court-site" };
}
