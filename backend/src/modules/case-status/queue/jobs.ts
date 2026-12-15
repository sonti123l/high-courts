import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { type CaseStatusJobRow, caseStatusJobs } from "../../../db/schema/index.js";
import { type CaseKey, keyOf } from "../case-key.js";
import { BUDGET } from "./budget.js";

/** A waiting search nobody has asked about for this long has no one waiting: it is skipped. */
export const LIVE_SECONDS = 20;
/** A search running longer than this died with its server instance: it is failed. */
export const STUCK_SECONDS = 150;
const KEEP_FINISHED_MS = 24 * 60 * 60_000;

/** Whether a search died with the server instance that was running it. */
export const isStuck = (job: CaseStatusJobRow) =>
  job.status === "running" && job.startedAt !== null && Date.now() - job.startedAt.getTime() > STUCK_SECONDS * 1000;

/**
 * Puts a search in line, or joins the one already waiting or running for the same case. A search
 * whose server died is closed first: joining it would hand this visitor its failure.
 */
export async function enqueue(k: CaseKey, benchId: number, client: string): Promise<CaseStatusJobRow> {
  const job = await joinLine(k, benchId, client);
  if (!isStuck(job)) return job;
  await failStuckJobs();
  return joinLine(k, benchId, client);
}

async function joinLine(k: CaseKey, benchId: number, client: string): Promise<CaseStatusJobRow> {
  const [job] = await db
    .insert(caseStatusJobs)
    .values({ key: keyOf(k), ...k, benchId, client })
    .onConflictDoUpdate({
      target: caseStatusJobs.key,
      targetWhere: sql`${caseStatusJobs.status} in ('waiting', 'running')`,
      set: { lastSeenAt: sql`now()` },
    })
    .returning();
  return job;
}

/** Marks the job as still wanted and returns it as it is now. */
export async function touch(id: string): Promise<CaseStatusJobRow | undefined> {
  const [job] = await db
    .update(caseStatusJobs)
    .set({ lastSeenAt: sql`now()` })
    .where(eq(caseStatusJobs.id, id))
    .returning();
  return job;
}

/** 1 for the next search to go out, 2 for the one after it… */
export async function positionOf(job: CaseStatusJobRow): Promise<number> {
  const [{ ahead }] = await db
    .select({ ahead: sql<number>`count(*)::int` })
    .from(caseStatusJobs)
    .where(
      and(
        eq(caseStatusJobs.status, "waiting"),
        gt(caseStatusJobs.lastSeenAt, sql`now() - make_interval(secs => ${LIVE_SECONDS})`),
        lt(caseStatusJobs.createdAt, job.createdAt),
      ),
    );
  return ahead + 1;
}

/**
 * Takes one token from the budget and the oldest waiting search someone still waits for, in one
 * statement (one round trip, atomic across instances: the budget row is locked while it runs,
 * and a search another instance is claiming is skipped). Nothing when the budget is empty or
 * paused, or nobody waits.
 */
export async function claimNext(): Promise<CaseStatusJobRow | undefined> {
  const rows = await db.execute<{ id: string }>(sql`
    with budget as (
      select least(${BUDGET.capacity}, tokens + extract(epoch from now() - refilled_at) * ${BUDGET.perSecond}) as tokens
      from ecourts_budget
      where name = ${BUDGET.name} and (paused_until is null or paused_until < now())
      for update
    ), job as (
      select id from case_status_jobs
      where status = 'waiting'
        and last_seen_at > now() - make_interval(secs => ${LIVE_SECONDS})
        and exists (select 1 from budget where tokens >= 1)
      order by created_at
      limit 1
      for update skip locked
    ), spend as (
      update ecourts_budget set tokens = (select tokens from budget) - 1, refilled_at = now()
      where name = ${BUDGET.name} and exists (select 1 from job)
    )
    update case_status_jobs set status = 'running', started_at = now()
    where id in (select id from job)
    returning id`);
  const id = rows[0]?.id;
  if (!id) return undefined;
  const [job] = await db.select().from(caseStatusJobs).where(eq(caseStatusJobs.id, id));
  return job;
}

/** Takes a search out of line as if it never joined (it does not count toward the visitor's limit). */
export async function withdraw(id: string): Promise<void> {
  await db.delete(caseStatusJobs).where(eq(caseStatusJobs.id, id));
}

export async function finish(id: string, error?: { status: number; message: string }): Promise<void> {
  await db
    .update(caseStatusJobs)
    .set({
      status: error ? "failed" : "done",
      errorStatus: error?.status ?? null,
      errorMessage: error?.message ?? null,
      finishedAt: sql`now()`,
    })
    .where(eq(caseStatusJobs.id, id));
}

/**
 * Takes back a search just put in line, unless another visitor has joined it since (joining moves
 * last_seen_at past created_at): their search must not fail for this visitor's limit.
 */
export async function withdraw(id: string): Promise<void> {
  await db
    .update(caseStatusJobs)
    .set({ status: "failed", errorStatus: 429, errorMessage: "Too many searches at once.", finishedAt: sql`now()` })
    .where(
      and(
        eq(caseStatusJobs.id, id),
        eq(caseStatusJobs.status, "waiting"),
        sql`${caseStatusJobs.lastSeenAt} = ${caseStatusJobs.createdAt}`,
      ),
    );
}

/** Searches by this visitor in the last hour that went to eCourts, and those still waiting. */
export async function usageOf(client: string): Promise<{ lastHour: number; active: number }> {
  const [row] = await db
    .select({
      lastHour: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${caseStatusJobs.status} in ('waiting', 'running'))::int`,
    })
    .from(caseStatusJobs)
    .where(and(eq(caseStatusJobs.client, client), gt(caseStatusJobs.createdAt, sql`now() - interval '1 hour'`)));
  return row ?? { lastHour: 0, active: 0 };
}

const failStuckJobs = () =>
  db
    .update(caseStatusJobs)
    .set({
      status: "failed",
      errorStatus: 502,
      errorMessage: "The search was interrupted. Please try again.",
      finishedAt: sql`now()`,
    })
    .where(
      and(
        eq(caseStatusJobs.status, "running"),
        lt(caseStatusJobs.startedAt, sql`now() - make_interval(secs => ${STUCK_SECONDS})`),
      ),
    );

/** Fails searches whose server died mid-search or that nobody waits for, and forgets old ones. */
export async function cleanUpJobs(): Promise<void> {
  await db
    .update(caseStatusJobs)
    .set({
      status: "failed",
      errorStatus: 410,
      errorMessage: "Nobody was waiting for this search.",
      finishedAt: sql`now()`,
    })
    .where(
      and(
        eq(caseStatusJobs.status, "waiting"),
        lt(caseStatusJobs.lastSeenAt, sql`now() - make_interval(secs => ${LIVE_SECONDS * 3})`),
      ),
    );
  await failStuckJobs();
  await db
    .delete(caseStatusJobs)
    .where(
      and(
        inArray(caseStatusJobs.status, ["done", "failed"]),
        lt(caseStatusJobs.createdAt, new Date(Date.now() - KEEP_FINISHED_MS)),
      ),
    );
}
