import type { BenchCaseTypes, CaseSearchResponse } from "@highcourts/shared";
import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { type EcourtsBenchCodes, parseEcourtsBenchUrl } from "../benches/ecourts-url.js";
import { answerForJob, answerFrom, limitedError, staleOr } from "./answers.js";
import { isUsable, readResult } from "./case-cache.js";
import { type CaseKey, keyOf } from "./case-key.js";
import { fetchCaseTypes } from "./case-types.js";
import { fetchCase } from "./ecourts-fetch.js";
import { readBudget } from "./queue/budget.js";
import { enqueue, finish, usageOf } from "./queue/jobs.js";
import { advance, type CaseFetcher } from "./queue/runner.js";

/**
 * Case status by case number. eCourts takes only so many searches, so (see README.md):
 * an answer is reused for an hour, searches for the same case share one eCourts search,
 * searches go out at a steady pace in the order they came, and each visitor has a limit.
 */

/** Searches one visitor may have waiting at once, and send to eCourts per hour. */
const VISITOR_ACTIVE = 3;
const VISITOR_PER_HOUR = 30;
const BENCH_CACHE_MS = 5 * 60_000;

const benchCache = new Map<number, { codes: EcourtsBenchCodes; until: number }>();

/** A bench's eCourts codes; kept for a few minutes, as every search needs them. */
export async function benchCodes(benchId: number): Promise<EcourtsBenchCodes> {
  const hit = benchCache.get(benchId);
  if (hit && hit.until > Date.now()) return hit.codes;
  const codes = parseEcourtsBenchUrl((await getBench(benchId)).ecourtsUrl);
  if (!codes) throw new HttpError(400, `Bench ${benchId} has no valid eCourts URL`);
  benchCache.set(benchId, { codes, until: Date.now() + BENCH_CACHE_MS });
  return codes;
}

export async function getCaseTypes(benchId: number): Promise<BenchCaseTypes> {
  const bench = await benchCodes(benchId);
  try {
    return { benchId, caseTypes: await fetchCaseTypes(bench) };
  } catch (error) {
    throw new HttpError(502, `Could not read eCourts: ${error instanceof Error ? error.message : error}`);
  }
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
export async function searchCase(
  query: CaseQuery,
  { refresh, client }: { refresh: boolean; client: string },
  fetcher: CaseFetcher = ecourtsFetcher,
): Promise<CaseSearchResponse> {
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
  const now = await advance(job.id, fetcher);
  if (!now) throw new HttpError(502, "The search was lost. Please try again.");
  return answerForJob(now);
}

/** "How is my search doing?": moves the line one step and answers for the job. */
export async function pollSearch(jobId: string, fetcher: CaseFetcher = ecourtsFetcher): Promise<CaseSearchResponse> {
  const job = await advance(jobId, fetcher);
  if (!job) throw new HttpError(410, "This search has expired. Please search again.");
  return answerForJob(job);
}
