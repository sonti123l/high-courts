import { eq, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { type CaseStatusResultRow, caseStatusResults } from "../../db/schema/index.js";
import { type CaseKey, keyOf } from "./case-key.js";
import type { FetchOutcome } from "./ecourts-fetch.js";

/**
 * How long eCourts' answer for a case is reused. A case changes at most once or twice a day
 * (a hearing, an order), and every visitor sees when it was checked and can ask again.
 */
const FRESH_MS = 60 * 60_000;
/** "Refresh" asks eCourts again only if the answer is older than this. */
const MIN_REFRESH_MS = 5 * 60_000;
/** "No such case" is remembered for less long: it may just not be registered yet. */
const NOT_FOUND_MS = 30 * 60_000;
/** Older answers are deleted. Until then they are shown, marked as old, when eCourts can't answer. */
const KEEP_MS = 60 * 24 * 60 * 60_000;

export const readResult = async (key: string): Promise<CaseStatusResultRow | undefined> =>
  (await db.select().from(caseStatusResults).where(eq(caseStatusResults.key, key)))[0];

export const ageOf = (row: CaseStatusResultRow) => Date.now() - row.fetchedAt.getTime();

/** Whether the stored answer can be served instead of asking eCourts. */
export function isUsable(row: CaseStatusResultRow, refresh: boolean): boolean {
  if (refresh) return ageOf(row) < MIN_REFRESH_MS;
  return ageOf(row) < (row.outcome === "found" ? FRESH_MS : NOT_FOUND_MS);
}

/** Stores a found case or a "not found"; other outcomes are not answers about the case. */
export async function saveOutcome(k: CaseKey, outcome: FetchOutcome): Promise<void> {
  if (outcome.kind !== "found" && outcome.kind !== "not-found") return;
  const row = {
    key: keyOf(k),
    state: k.state,
    dist: k.dist,
    court: k.court,
    caseType: k.caseType,
    caseNumber: k.caseNumber,
    year: k.year,
    outcome: outcome.kind,
    result: outcome.kind === "found" ? outcome.result : null,
    session: outcome.kind === "found" ? outcome.session : null,
    fetchedAt: new Date(),
  };
  // A "not found" never overwrites a case found before (eCourts' search sometimes misses one):
  // the case found earlier stays, with the date it was found.
  await db
    .insert(caseStatusResults)
    .values(row)
    .onConflictDoUpdate(
      outcome.kind === "found"
        ? { target: caseStatusResults.key, set: row }
        : {
            target: caseStatusResults.key,
            set: { fetchedAt: row.fetchedAt },
            setWhere: sql`${caseStatusResults.outcome} = 'not-found'`,
          },
    );
}

export const pruneResults = () =>
  db.delete(caseStatusResults).where(lt(caseStatusResults.fetchedAt, new Date(Date.now() - KEEP_MS)));
