import type { BenchCaseTypes, CaseSearchResponse, CaseType } from "@highcourts/shared";
import type { BenchRow, CaseStatusResultRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { courtCaseStatusUrl } from "../courts/courts.service.js";
import { CaptchaRejected, type CaseQuery, type CourtSearch, courtSearchAt } from "../official-sites/index.js";
import type { VisitState } from "../official-sites/visit.js";
import { answerFrom, NOT_FOUND, staleOr } from "./answers.js";
import { isUsable, readResult, saveOutcome } from "./case-cache.js";
import { keyOf } from "./case-key.js";
import { CourtBusy, takeCourtTurn } from "./court-pace.js";
import { benchRef, courtCaptcha, messageOf, siteDown, takeVisit } from "./court-visits.js";
import { siteKey, siteSearches } from "./site-search.js";

/**
 * Case status from the court's own site first, eCourts second, for eCourts benches whose
 * court has a reader for its case search (official-sites/court-searches.ts). Where the court's
 * search has a CAPTCHA, the visitor gets it (courtCaptcha), types it, and the search runs in that
 * same visit. When the court's site has no such case, or does not answer, eCourts is searched
 * (case-status.service): eCourts may hold cases, or details, the court's site does not. A court
 * that is not on eCourts (the Supreme Court) is searched the same way, with nothing after it.
 */

/** The court's case types are read again after this long. */
const TYPES_MS = 60 * 60_000;

/** The court's own search for a bench, if its court has one that serves the bench. */
export async function courtSearchOf(row: BenchRow): Promise<CourtSearch | undefined> {
  const search = courtSearchAt(await courtCaseStatusUrl(row.highCourtId));
  return search && (search.covers?.(benchRef(row)) ?? true) ? search : undefined;
}

const typesCache = new Map<number, { types: CaseType[]; until: number }>();

/**
 * The court's case types: its own, or (a search that takes the type as typed, e.g. "WP") eCourts'
 * with their short names as codes. Undefined when the court's site does not answer.
 */
export async function courtCaseTypes(
  row: BenchRow,
  search: CourtSearch,
  ecourtsTypes: () => Promise<CaseType[]>,
): Promise<BenchCaseTypes | undefined> {
  let types = typesCache.get(row.id);
  if (!types || types.until < Date.now()) {
    try {
      const read = search.caseTypes
        ? await search.caseTypes(benchRef(row))
        : (await ecourtsTypes()).map((t) => ({ code: t.name.split(" - ")[0].trim(), name: t.name }));
      if (!read.length) throw new Error("no case types found");
      types = { types: read.sort((a, b) => a.name.localeCompare(b.name)), until: Date.now() + TYPES_MS };
      typesCache.set(row.id, types);
    } catch (error) {
      console.warn(`[case-status] bench ${row.id}: court case types failed, using eCourts':`, messageOf(error));
      return undefined;
    }
  }
  return { benchId: row.id, caseTypes: types.types, captcha: Boolean(search.start), courtSite: true };
}

/** The name of one of the court's case types, as last read (for searching eCourts instead). */
export const courtTypeName = (benchId: number, code: string) =>
  typesCache.get(benchId)?.types.find((t) => t.code === code)?.name;

export interface CourtAttempt {
  visitId?: string;
  captcha?: string;
  refresh: boolean;
}

/**
 * No CAPTCHA typed yet: the answer is the CAPTCHA to type (status "captcha"), fetched only now that
 * no saved answer will do. 410: the CAPTCHA expired · 422: typed wrong · 429: the court is busy
 * (CourtBusy, court-pace.ts) · 502: site down. eCourts is tried after 429 and 502 (courtFirstSearch).
 */
export async function courtSearchCase(
  row: BenchRow,
  search: CourtSearch,
  query: CaseQuery,
  attempt: CourtAttempt,
): Promise<CaseSearchResponse> {
  const k = siteKey(row.id, query);
  const stored = await readResult(keyOf(k));
  if (stored && isUsable(stored, attempt.refresh)) return answerFrom(stored, "cache");
  // Without a CAPTCHA, visitors asking for the same case at once share one search.
  if (!search.start) {
    return siteSearches(keyOf(k), async () => {
      await takeCourtTurn(row.highCourtId);
      return askCourt(row, search, query, stored);
    });
  }
  if (!attempt.visitId || !attempt.captcha) return { status: "captcha", captcha: await courtCaptcha(row, search) };
  const state = await takeVisit(attempt.visitId, row.id);
  if (!state) throw new HttpError(410, "That code has expired. Type the new one and search again.");
  return askCourt(row, search, query, stored, { state, answer: attempt.captcha });
}

async function askCourt(
  row: BenchRow,
  search: CourtSearch,
  query: CaseQuery,
  stored: CaseStatusResultRow | undefined,
  captcha?: { state: VisitState; answer: string },
): Promise<CaseSearchResponse> {
  const k = siteKey(row.id, query);
  let cases: Awaited<ReturnType<CourtSearch["search"]>>;
  try {
    cases = await search.search(benchRef(row), query, captcha);
  } catch (error) {
    if (error instanceof CaptchaRejected) {
      throw new HttpError(422, "The code did not match the picture. Type the new code and search again.");
    }
    console.error(`[case-status] bench ${row.id}: court search failed for ${keyOf(k)}:`, messageOf(error));
    throw siteDown(error);
  }
  if (cases.length === 0) {
    await saveOutcome(k, { kind: "not-found" });
    return staleOr(stored, new HttpError(404, NOT_FOUND));
  }
  const result = { benchId: row.id, cases };
  await saveOutcome(k, { kind: "found", result, session: "" });
  return { status: "done", result, fetchedAt: new Date().toISOString(), source: "court-site", origin: "court-site" };
}

/** Why eCourts is searched after the court's site: it had no such case, did not answer, or is busy. */
export type FallbackReason = "not-found" | "site-down" | "busy";

const reasonOf = (error: HttpError): FallbackReason | undefined =>
  error instanceof CourtBusy
    ? "busy"
    : error.status === 404
      ? "not-found"
      : error.status === 502
        ? "site-down"
        : undefined;

/**
 * The court's own search first. When it has no such case (404), the site does not answer (502) or
 * has had all the visits it may have for now (CourtBusy), eCourts is searched instead: `fallback`
 * names the case type for that. A CAPTCHA to type, expired (410) or typed wrong (422) goes back to the visitor. `ecourtsTypes`: eCourts' types,
 * for a court whose search takes eCourts' names (see courtCaseTypes).
 */
export async function courtFirstSearch(
  row: BenchRow,
  search: CourtSearch,
  query: CaseQuery,
  attempt: CourtAttempt,
  ecourtsTypes: () => Promise<CaseType[]>,
): Promise<{ answer: CaseSearchResponse } | { fallback: string; reason: FallbackReason }> {
  try {
    const asked = search.start ? attempt : { refresh: attempt.refresh };
    return { answer: await courtSearchCase(row, search, query, asked) };
  } catch (error) {
    const reason = error instanceof HttpError ? reasonOf(error) : undefined;
    if (!reason) throw error;
    // The types are kept per server instance: this one may not have read them yet.
    if (!courtTypeName(row.id, query.caseType)) await courtCaseTypes(row, search, ecourtsTypes);
    const name = courtTypeName(row.id, query.caseType);
    if (!name) throw error;
    return { fallback: name, reason };
  }
}
