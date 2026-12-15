import { eq, sql } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { ecourtsBudget } from "../../../db/schema/index.js";

/**
 * How fast searches may go out to eCourts, shared by every server instance (a token bucket in
 * Postgres). eCourts refused us after about 25-30 searches within a few minutes and let us back
 * about 45 minutes later; it does not publish its limit. So searches go out at a steady pace
 * below that, and when eCourts refuses anyway, all searches pause for a while.
 *
 * Tune these from production: case_status_jobs shows how many searches eCourts refused.
 */
export const BUDGET = {
  name: "case-search",
  /** Searches that may go out at once after a quiet spell. */
  capacity: 4,
  /** Steady pace: searches per second (3 a minute, 180 an hour). */
  perSecond: 3 / 60,
  /** Pause after eCourts says "too many". */
  pauseMs: 20 * 60_000,
  /** One search (CAPTCHA, search, case pages) takes about this long. */
  searchSeconds: 6,
} as const;

/** Called when eCourts answers "errorDataLimit": nothing goes out until the pause ends. */
export async function pauseSearches(): Promise<void> {
  await db
    .update(ecourtsBudget)
    .set({ pausedUntil: new Date(Date.now() + BUDGET.pauseMs), tokens: 0, refilledAt: new Date() })
    .where(eq(ecourtsBudget.name, BUDGET.name));
}

export interface BudgetState {
  /** Searches that could go out right now. */
  tokens: number;
  /** Set while eCourts' limit pause lasts. */
  pausedUntil?: Date;
}

export async function readBudget(): Promise<BudgetState> {
  const [row] = await db
    .select({
      tokens: sql<number>`least(${BUDGET.capacity}, ${ecourtsBudget.tokens} + extract(epoch from now() - ${ecourtsBudget.refilledAt}) * ${BUDGET.perSecond})`,
      pausedUntil: ecourtsBudget.pausedUntil,
    })
    .from(ecourtsBudget)
    .where(eq(ecourtsBudget.name, BUDGET.name));
  const pausedUntil = row?.pausedUntil && row.pausedUntil.getTime() > Date.now() ? row.pausedUntil : undefined;
  return { tokens: pausedUntil ? 0 : Number(row?.tokens ?? 0), ...(pausedUntil ? { pausedUntil } : {}) };
}

/**
 * How often a visitor waiting in line asks how their search is doing. Every check costs a few
 * database queries, so 1,000 people checking every 2 s would be 500 requests a second for nothing:
 * the front of the line checks often (it may be next), the back less. Always well under
 * LIVE_SECONDS (jobs.ts), after which a search nobody asks about is dropped.
 */
export const POLL_SECONDS = { near: 2, far: 10 } as const;

export function pollSeconds(position: number, eta: number): number {
  if (position <= BUDGET.capacity) return POLL_SECONDS.near;
  return Math.round(Math.min(POLL_SECONDS.far, Math.max(POLL_SECONDS.near, eta / 30)));
}

/** Seconds until the `position`-th search in line can go out (rough: for the waiting screen). */
export function etaSeconds(position: number, budget: BudgetState): number {
  if (budget.pausedUntil) return (budget.pausedUntil.getTime() - Date.now()) / 1000;
  const waitForTokens = Math.max(0, position - Math.floor(budget.tokens)) / BUDGET.perSecond;
  return Math.ceil(waitForTokens + BUDGET.searchSeconds);
}
