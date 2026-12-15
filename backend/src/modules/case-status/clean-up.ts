import { pruneResults } from "./case-cache.js";
import { pruneVisits } from "./court-visits.js";
import { cleanUpJobs } from "./queue/jobs.js";

/**
 * Closes searches whose server died, and deletes finished searches (after a day), stored answers
 * (after 60 days) and used-up CAPTCHA visits. Runs with the scheduled warm-up, so it happens even
 * when nobody is searching. A failure here never fails the warm-up.
 */
export async function cleanUpCaseStatus(): Promise<void> {
  for (const step of [cleanUpJobs, pruneResults, pruneVisits]) {
    try {
      await step();
    } catch (error) {
      console.error("[clean-up] case status:", error instanceof Error ? error.message : error);
    }
  }
}
