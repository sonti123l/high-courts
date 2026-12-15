import type { CaseSearchResponse } from "@highcourts/shared";
import type { CaseStatusJobRow, CaseStatusResultRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { publicMessage } from "../../shared/http/public-message.js";
import { readResult } from "./case-cache.js";
import { etaSeconds, pollSeconds, readBudget } from "./queue/budget.js";
import { positionOf } from "./queue/jobs.js";

type Done = Extract<CaseSearchResponse, { status: "done" }>;

export const NOT_FOUND = "No case found with this case type, number and year.";

/** A stored answer as the API's answer, or the "no such case" error. */
export function answerFrom(row: CaseStatusResultRow, source: Done["source"]): Done {
  if (row.outcome !== "found" || !row.result) throw new HttpError(404, NOT_FOUND);
  // A court site's answers are stored under "site:…" keys (site-search.ts), eCourts' under its codes.
  const origin = row.key.startsWith("site:") ? "court-site" : "ecourts";
  return { status: "done", result: row.result, fetchedAt: row.fetchedAt.toISOString(), source, origin };
}

/** When eCourts can't answer, a case found earlier is better than an error: shown, marked as old. */
export function staleOr(row: CaseStatusResultRow | undefined, error: HttpError): Done {
  if (row?.outcome !== "found" || !row.result) throw error;
  return { ...answerFrom(row, "cache"), stale: { reason: publicMessage(error.message, error.status) } };
}

export function limitedError(pausedUntil: Date | undefined): HttpError {
  const seconds = pausedUntil ? (pausedUntil.getTime() - Date.now()) / 1000 : 60;
  return new HttpError(429, "Too many searches are running right now.", seconds);
}

/** The API's answer for a job as it now stands. */
export async function answerForJob(job: CaseStatusJobRow): Promise<CaseSearchResponse> {
  if (job.status === "running") return { status: "queued", jobId: job.id, position: 0, etaSeconds: 5, pollSeconds: 2 };
  if (job.status === "waiting") {
    const [position, budget] = await Promise.all([positionOf(job), readBudget()]);
    if (budget.pausedUntil) return staleOr(await readResult(job.key), limitedError(budget.pausedUntil));
    const eta = etaSeconds(position, budget);
    return { status: "queued", jobId: job.id, position, etaSeconds: eta, pollSeconds: pollSeconds(position, eta) };
  }
  const row = await readResult(job.key);
  if (job.status === "done") {
    if (!row) throw new HttpError(404, NOT_FOUND);
    return answerFrom(row, "ecourts");
  }
  if (job.errorStatus === 410) throw new HttpError(410, "This search has expired. Please search again.");
  if (job.errorStatus === 429) return staleOr(row, limitedError((await readBudget()).pausedUntil));
  return staleOr(row, new HttpError(502, job.errorMessage ?? "The search did not get an answer. Please try again."));
}
