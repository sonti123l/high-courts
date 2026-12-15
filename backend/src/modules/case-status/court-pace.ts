import { sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { ecourtsBudget } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";

/**
 * How fast searches may go out to one court's own site, shared by every server instance: a token
 * bucket per court in ecourts_budget (rows named "court-site:<high court id>", next to eCourts'
 * "case-search"). One token is one visit to the court: a CAPTCHA and the search typed into it, or
 * one search on a site without a CAPTCHA. Saved answers and searches shared in flight cost nothing.
 *
 * Court sites publish no limit; this keeps any one of them to about a request every two seconds
 * from us, however many people search at once.
 */
export const COURT_PACE = {
  /** Visits that may go out at once after a quiet spell. */
  capacity: 10,
  /** Steady pace: visits per second (30 a minute). */
  perSecond: 30 / 60,
  /** Refused visitors try again within this many seconds more, spread out so they do not all come back at once. */
  spreadSeconds: 20,
} as const;

/** The court's site has had all the visits it may have for now. Benches also on eCourts are searched there instead. */
export class CourtBusy extends HttpError {
  constructor(retryAfterSeconds: number) {
    super(429, "This court's search is busy right now. Trying again shortly.", retryAfterSeconds);
  }
}

const made = new Set<string>();

/** Takes one visit to the court's site, or throws CourtBusy with when to try again. */
export async function takeCourtTurn(highCourtId: number): Promise<void> {
  const name = `court-site:${highCourtId}`;
  if (!made.has(name)) {
    await db.insert(ecourtsBudget).values({ name, tokens: COURT_PACE.capacity }).onConflictDoNothing();
    made.add(name);
  }
  // One statement, atomic across instances: the row is locked while it runs, and a request that
  // waited for the lock sees the tokens the other one left.
  const level = sql`least(${COURT_PACE.capacity}, tokens + extract(epoch from now() - refilled_at) * ${COURT_PACE.perSecond})`;
  const rows = await db.execute<{ taken: boolean; tokens: number }>(sql`
    with now_level as (select ${level} as tokens from ecourts_budget where name = ${name} for update),
    spend as (
      update ecourts_budget set tokens = (select tokens from now_level) - 1, refilled_at = now()
      where name = ${name} and (select tokens from now_level) >= 1
      returning 1
    )
    select exists (select 1 from spend) as taken, (select tokens from now_level) as tokens`);
  const row = rows[0];
  if (!row || row.taken) return;
  const untilNext = (1 - Number(row.tokens)) / COURT_PACE.perSecond;
  throw new CourtBusy(Math.ceil(untilNext + Math.random() * COURT_PACE.spreadSeconds));
}
