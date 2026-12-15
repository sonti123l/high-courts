import type { CaseStatusJobRow } from "../../../db/schema/index.js";
import { saveOutcome } from "../case-cache.js";
import type { FetchOutcome } from "../ecourts-fetch.js";
import { pauseSearches } from "./budget.js";
import { claimNext, cleanUpJobs, finish, isStuck, touch } from "./jobs.js";

/** Does the eCourts search for a job (fetchCase, or a stand-in in tests). */
export type CaseFetcher = (job: CaseStatusJobRow) => Promise<FetchOutcome>;

/**
 * There is no separate worker: the visitors' own requests move the line. Each request (a new
 * search or a "how is my search doing?") claims the next search in line if the budget allows,
 * runs it, and stores the answer for everyone waiting on that case. So searches go out as fast
 * as the budget allows while anyone waits, in the order they came, and not at all otherwise.
 */
async function runOne(fetcher: CaseFetcher): Promise<boolean> {
  const job = await claimNext();
  if (!job) return false;
  const started = Date.now();
  let outcome: FetchOutcome;
  try {
    outcome = await fetcher(job);
  } catch (error) {
    outcome = { kind: "failed", message: error instanceof Error ? error.message : String(error) };
  }
  console.info(`case-status ${job.key}: ${outcome.kind} in ${Date.now() - started} ms`);
  let error =
    outcome.kind === "limited"
      ? { status: 429, message: "Too many searches are running right now." }
      : outcome.kind === "failed"
        ? { status: 502, message: outcome.message }
        : undefined;
  try {
    if (outcome.kind === "limited") await pauseSearches();
    await saveOutcome(job, outcome);
  } catch (saveError) {
    // The job must still finish: left "running", everyone waiting on it would wait until it counts as stuck.
    console.error(`case-status ${job.key}: could not save the answer:`, saveError);
    error ??= { status: 502, message: "The search finished but its answer could not be saved. Please try again." };
  } finally {
    await finish(job.id, error);
  }
  return true;
}

/**
 * One step for the visitor waiting on `jobId`: keep the job alive, run the next search in line
 * if the budget allows (often theirs), and return their job as it now stands.
 */
export async function advance(jobId: string, fetcher: CaseFetcher): Promise<CaseStatusJobRow | undefined> {
  const job = await touch(jobId);
  if (!job || job.status === "done" || job.status === "failed") return job;
  if (job.status === "running") {
    if (!isStuck(job)) return job;
    await cleanUpJobs();
    return touch(jobId);
  }
  const ran = await runOne(fetcher);
  if (!ran && Math.random() < 0.05) await cleanUpJobs(); // now and then, while idle
  return ran ? touch(jobId) : job;
}
