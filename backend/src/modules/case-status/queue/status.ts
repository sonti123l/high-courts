import { sql } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { readBudget } from "./budget.js";
import { LIVE_SECONDS } from "./jobs.js";

/** A snapshot of the line and the budget, for watching load (GET /api/case-status/queue). */
export async function queueStatus() {
  const [budget, counts] = await Promise.all([
    readBudget(),
    db.execute<Record<string, number>>(sql`
      select
        count(*) filter (where status = 'waiting' and last_seen_at > now() - make_interval(secs => ${LIVE_SECONDS}))::int as waiting,
        count(*) filter (where status = 'running')::int as running,
        count(*) filter (where status = 'done' and finished_at > now() - interval '1 hour')::int as "doneLastHour",
        count(*) filter (where status = 'failed' and error_status = 429 and finished_at > now() - interval '1 hour')::int as "refusedLastHour",
        count(*) filter (where status = 'failed' and error_status = 502 and finished_at > now() - interval '1 hour')::int as "failedLastHour",
        (select count(*)::int from case_status_results) as "casesStored"
      from case_status_jobs`),
  ]);
  return {
    tokens: Math.floor(budget.tokens * 10) / 10,
    pausedUntil: budget.pausedUntil?.toISOString() ?? null,
    ...counts[0],
  };
}
