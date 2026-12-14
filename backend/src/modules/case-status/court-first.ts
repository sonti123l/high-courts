import type { BenchCaseTypes, CaseSearchResponse, CaseType, CourtCaptcha } from "@highcourts/shared";
import { eq, lt } from "drizzle-orm";
import { db } from "../../db/client.js";
import { type BenchRow, type CaseStatusResultRow, courtVisits } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { courtCaseStatusUrl } from "../courts/courts.service.js";
import {
  CaptchaRejected,
  type CaseQuery,
  type CourtBenchRef,
  type CourtSearch,
  courtSearchAt,
} from "../official-sites/index.js";
import type { VisitState } from "../official-sites/visit.js";
import { answerFrom, NOT_FOUND, staleOr } from "./answers.js";
import { isUsable, readResult, saveOutcome } from "./case-cache.js";
import { keyOf } from "./case-key.js";
import { siteKey, siteSearches } from "./site-search.js";

/**
 * Case status from the court's own site first, eCourts second, for eCourts benches whose
 * court has a reader for its case search (official-sites/court-searches.ts). Where the court's
 * search has a CAPTCHA, the visitor gets it (courtCaptcha), types it, and the search runs in that
 * same visit. When the court's site has no such case, or does not answer, eCourts is searched
 * (case-status.service): eCourts may hold cases, or details, the court's site does not. A court
 * that is not on eCourts (the Supreme Court) is searched the same way, with nothing after it.
 */

/** How long a CAPTCHA stays usable; older visits are deleted. */
const VISIT_MS = 10 * 60_000;
/** The court's case types are read again after this long. */
const TYPES_MS = 60 * 60_000;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const siteDown = (error: unknown) => new HttpError(502, `The court's website did not answer: ${messageOf(error)}`);
const benchRef = (row: BenchRow): CourtBenchRef => ({ id: row.id, name: row.name });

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

/** Deletes visits whose CAPTCHA can no longer be used. */
export const pruneVisits = () =>
  db.delete(courtVisits).where(lt(courtVisits.createdAt, new Date(Date.now() - VISIT_MS)));

export async function courtCaptcha(row: BenchRow, search: CourtSearch): Promise<CourtCaptcha> {
  if (!search.start) throw new HttpError(404, "This court's search has no CAPTCHA.");
  let start: Awaited<ReturnType<NonNullable<CourtSearch["start"]>>>;
  try {
    start = await search.start(benchRef(row));
  } catch (error) {
    throw siteDown(error);
  }
  await pruneVisits();
  const [visit] = await db
    .insert(courtVisits)
    .values({ benchId: row.id, state: start.state })
    .returning({ id: courtVisits.id });
  return { visitId: visit.id, image: start.image };
}

/** A visit is used once: the court draws a new CAPTCHA after each search. */
async function takeVisit(id: string, benchId: number): Promise<VisitState | undefined> {
  const [row] = await db.delete(courtVisits).where(eq(courtVisits.id, id)).returning();
  if (!row || row.benchId !== benchId || Date.now() - row.createdAt.getTime() > VISIT_MS) return undefined;
  return row.state;
}

export interface CourtAttempt {
  visitId?: string;
  captcha?: string;
  refresh: boolean;
}

/** 428: no CAPTCHA typed yet · 410: the CAPTCHA expired · 422: typed wrong · 502: site down (try eCourts). */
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
  if (!search.start) return siteSearches(keyOf(k), () => askCourt(row, search, query, stored));
  if (!attempt.visitId || !attempt.captcha) {
    throw new HttpError(428, "Type the code shown in the form, then search.");
  }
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

/** Why eCourts is searched after the court's site: it had no such case, or it did not answer. */
export type FallbackReason = "not-found" | "site-down";

/**
 * The court's own search first. When it has no such case (404) or the site does not answer (502),
 * eCourts is searched instead: `fallback` names the case type for that. A CAPTCHA to type (428),
 * expired (410) or typed wrong (422) goes back to the visitor. `ecourtsTypes`: eCourts' types,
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
    if (!(error instanceof HttpError) || (error.status !== 404 && error.status !== 502)) throw error;
    // The types are kept per server instance: this one may not have read them yet.
    if (!courtTypeName(row.id, query.caseType)) await courtCaseTypes(row, search, ecourtsTypes);
    const name = courtTypeName(row.id, query.caseType);
    if (!name) throw error;
    return { fallback: name, reason: error.status === 404 ? "not-found" : "site-down" };
  }
}
