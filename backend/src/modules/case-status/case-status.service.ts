import type { BenchCaseTypes, CaseSearchResponse, CourtCaptcha } from "@highcourts/shared";
import type { BenchRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { type EcourtsBenchCodes, parseEcourtsBenchUrl } from "../benches/ecourts-url.js";
import { answerForJob, answerFrom, limitedError, NOT_FOUND, staleOr } from "./answers.js";
import { isUsable, readResult } from "./case-cache.js";
import { type CaseKey, keyOf } from "./case-key.js";
import { fetchCaseTypes } from "./case-types.js";
import { type CourtAttempt, courtCaseTypes, courtFirstSearch, courtSearchCase, courtSearchOf } from "./court-first.js";
import { courtCaptcha } from "./court-visits.js";
import { fetchCase } from "./ecourts-fetch.js";
import { etaSeconds, readBudget } from "./queue/budget.js";
import { enqueue, finish, positionOf, usageOf, withdraw } from "./queue/jobs.js";
import { advance, type CaseFetcher } from "./queue/runner.js";
import { siteCaseTypes, siteSearchCase } from "./site-search.js";
import { ecourtsTypeFor } from "./type-names.js";

/**
 * Case status by case number. Benches read from their court's own site go to site-search.ts.
 * eCourts takes only so many searches, so (see README.md):
 * an answer is reused for an hour, searches for the same case share one eCourts search,
 * searches go out at a steady pace in the order they came, and each visitor has a limit.
 */

/** Searches one visitor may have waiting at once, and send to eCourts per hour. */
const VISITOR_ACTIVE = 3;
const VISITOR_PER_HOUR = 30;
/** Longest line: about an hour at 3 a minute. Later visitors are told when to come back. */
const MAX_WAITING = 200;
const BENCH_CACHE_MS = 5 * 60_000;

const benchCache = new Map<number, { row: BenchRow; until: number }>();

/** A bench's row; kept for a few minutes, as every search needs it. */
async function benchRow(benchId: number): Promise<BenchRow> {
  const hit = benchCache.get(benchId);
  if (hit && hit.until > Date.now()) return hit.row;
  const row = await getBench(benchId);
  benchCache.set(benchId, { row, until: Date.now() + BENCH_CACHE_MS });
  return row;
}

/** Benches with only their court's own site. Benches on eCourts are searched on their court's own
 * site first where it has a reader (court-first.ts), on eCourts otherwise. */
function siteOnly(row: BenchRow): boolean {
  return Boolean(row.site) && !row.ecourtsUrl;
}

/** A bench's eCourts codes. */
export async function benchCodes(benchId: number): Promise<EcourtsBenchCodes> {
  const url = (await benchRow(benchId)).ecourtsUrl;
  const codes = url ? parseEcourtsBenchUrl(url) : undefined;
  if (!codes) throw new HttpError(400, `Bench ${benchId} has no valid eCourts URL`);
  return codes;
}

/** Types of a bench that is not on eCourts: there is nothing to fall back to. */
async function siteOnlyTypes(row: BenchRow): Promise<BenchCaseTypes> {
  const court = await courtSearchOf(row);
  if (!court) return siteCaseTypes(row);
  const types = await courtCaseTypes(row, court, async () => []);
  if (!types) throw new HttpError(502, "The court's website did not answer. Please try again.");
  return types;
}

/** `source: "ecourts"`: eCourts' types even for a bench searched on its court's site first. */
export async function getCaseTypes(benchId: number, source?: "ecourts"): Promise<BenchCaseTypes> {
  const row = await benchRow(benchId);
  if (siteOnly(row)) return siteOnlyTypes(row);
  const court = source === "ecourts" ? undefined : await courtSearchOf(row);
  const bench = await benchCodes(benchId);
  const courtTypes = court && (await courtCaseTypes(row, court, () => fetchCaseTypes(bench)));
  if (courtTypes) return courtTypes;
  try {
    return { benchId, caseTypes: await fetchCaseTypes(bench), ...(court ? { courtSiteDown: true } : {}) };
  } catch (error) {
    throw new HttpError(502, `Could not read eCourts: ${error instanceof Error ? error.message : error}`);
  }
}

/** The court site's CAPTCHA for one search, on a bench searched there first. */
export async function getCourtCaptcha(benchId: number): Promise<CourtCaptcha> {
  const row = await benchRow(benchId);
  const court = await courtSearchOf(row);
  if (!court) throw new HttpError(404, "This bench is not searched on its court's website.");
  return courtCaptcha(row, court);
}

export interface CaseQuery {
  benchId: number;
  caseType: string;
  caseNumber: string;
  year: string;
}

export const ecourtsFetcher: CaseFetcher = (job) => fetchCase(job, job.benchId);

export async function caseKeyOf(query: CaseQuery): Promise<CaseKey> {
  const { benchId, ...form } = query;
  return { ...(await benchCodes(benchId)), ...form };
}

/** A new search: the stored answer if it will do, else a place in line (and maybe the search itself). */
/** How a search is asked: the court-site CAPTCHA, or eCourts after the court's site failed. */
export interface SearchOptions extends Partial<Omit<CourtAttempt, "refresh">> {
  refresh: boolean;
  client: string;
  source?: "ecourts";
  /** The case type's name on the court's site, matched to eCourts' code (source=ecourts). */
  typeName?: string;
}

export async function searchCase(
  asked: CaseQuery,
  { refresh, client, visitId, captcha, source, typeName: askedTypeName }: SearchOptions,
  fetcher: CaseFetcher = ecourtsFetcher,
): Promise<CaseSearchResponse> {
  const row = await benchRow(asked.benchId);
  const court = await courtSearchOf(row);
  if (siteOnly(row)) {
    return court
      ? courtSearchCase(row, court, asked, { visitId, captcha, refresh })
      : siteSearchCase(row, asked, refresh);
  }
  let typeName = askedTypeName;
  let notOnCourtSite = false;
  if (court && source !== "ecourts") {
    const ecourtsTypes = async () => fetchCaseTypes(await benchCodes(row.id));
    const first = await courtFirstSearch(row, court, asked, { visitId, captcha, refresh }, ecourtsTypes);
    if ("answer" in first) return first.answer;
    typeName = first.fallback;
    notOnCourtSite = first.reason === "not-found";
  }
  // A case type named on the court's site, searched on eCourts: eCourts' own code for it.
  const query = court && typeName ? { ...asked, caseType: await ecourtsCode(row.id, typeName, notOnCourtSite) } : asked;
  if (!/^\d{1,5}$/.test(query.caseType)) throw new HttpError(400, "Invalid query — caseType: must be a case type code");
  const k = await caseKeyOf(query);
  // One round trip for all three (they run side by side on the pool).
  const [stored, budget, usage] = await Promise.all([readResult(keyOf(k)), readBudget(), usageOf(client)]);
  if (stored && isUsable(stored, refresh)) return answerFrom(stored, "cache");
  if (budget.pausedUntil) return staleOr(stored, limitedError(budget.pausedUntil));
  if (usage.active >= VISITOR_ACTIVE) {
    return staleOr(stored, new HttpError(429, "Please wait for your other searches to finish first.", 10));
  }
  if (usage.lastHour >= VISITOR_PER_HOUR) {
    const message = `You have run ${VISITOR_PER_HOUR} searches in the last hour, the most one person can. Cases you searched before still open.`;
    return staleOr(stored, new HttpError(429, message, 15 * 60));
  }
  const job = await enqueue(k, query.benchId, client);
  // Checked again now that the search is in: requests sent at the same moment all passed the
  // check above before any of them was saved.
  if (job.client === client && (await usageOf(client)).active > VISITOR_ACTIVE) {
    await finish(job.id, { status: 429, message: "Too many searches at once." });
    return staleOr(stored, new HttpError(429, "Please wait for your other searches to finish first.", 10));
  }
  // A new search (not one joined) far back in line: checked after joining, as the place is then fixed.
  const place = job.client === client && job.status === "waiting" ? await positionOf(job) : 0;
  if (place > MAX_WAITING) {
    const wait = etaSeconds(place, budget);
    await withdraw(job.id);
    const message = `Case search is very busy right now. Please try again in about ${Math.ceil(wait / 60)} minutes.`;
    return staleOr(stored, new HttpError(429, message, wait));
  }
  const now = await advance(job.id, fetcher);
  if (!now) throw new HttpError(502, "The search was lost. Please try again.");
  return answerForJob(now);
}

/**
 * eCourts' code for a case type named on the court's site. When the court's site had no such case
 * and eCourts has no such type, the answer is simply that there is no such case.
 */
async function ecourtsCode(benchId: number, typeName: string, notOnCourtSite: boolean): Promise<string> {
  try {
    return await ecourtsTypeFor(await benchCodes(benchId), typeName);
  } catch (error) {
    if (notOnCourtSite && error instanceof HttpError && error.status === 409) throw new HttpError(404, NOT_FOUND);
    throw error;
  }
}

/** "How is my search doing?": moves the line one step and answers for the job. */
export async function pollSearch(jobId: string, fetcher: CaseFetcher = ecourtsFetcher): Promise<CaseSearchResponse> {
  const job = await advance(jobId, fetcher);
  if (!job) throw new HttpError(410, "This search has expired. Please search again.");
  return answerForJob(job);
}
