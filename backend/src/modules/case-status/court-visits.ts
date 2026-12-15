import type { CourtCaptcha } from "@highcourts/shared";
import { eq, lt } from "drizzle-orm";
import { db } from "../../db/client.js";
import { type BenchRow, courtVisits } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import type { CourtBenchRef, CourtSearch } from "../official-sites/index.js";
import type { VisitState } from "../official-sites/visit.js";
import { takeCourtTurn } from "./court-pace.js";

/**
 * A visit to a court's site for one search with a CAPTCHA: the CAPTCHA goes to the visitor, the
 * visit's state (cookies, form fields) waits in court_visits until they type it (court-first.ts).
 */

/** How long a CAPTCHA stays usable; older visits are deleted. */
const VISIT_MS = 10 * 60_000;

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
export const siteDown = (error: unknown) =>
  new HttpError(502, `The court's website did not answer: ${messageOf(error)}`);
export const benchRef = (row: BenchRow): CourtBenchRef => ({ id: row.id, name: row.name });

/** Deletes visits whose CAPTCHA can no longer be used. */
export const pruneVisits = () =>
  db.delete(courtVisits).where(lt(courtVisits.createdAt, new Date(Date.now() - VISIT_MS)));

export async function courtCaptcha(row: BenchRow, search: CourtSearch): Promise<CourtCaptcha> {
  if (!search.start) throw new HttpError(404, "This court's search has no CAPTCHA.");
  await takeCourtTurn(row.highCourtId);
  let start: Awaited<ReturnType<NonNullable<CourtSearch["start"]>>>;
  try {
    start = await search.start(benchRef(row));
  } catch (error) {
    throw siteDown(error);
  }
  await pruneVisits();
  const [visit] = await db
    .insert(courtVisits)
    .values({ benchId: row.id, state: start.state })
    .returning({ id: courtVisits.id });
  return { visitId: visit.id, image: start.image };
}

/** A visit is used once: the court draws a new CAPTCHA after each search. */
export async function takeVisit(id: string, benchId: number): Promise<VisitState | undefined> {
  const [row] = await db.delete(courtVisits).where(eq(courtVisits.id, id)).returning();
  if (!row || row.benchId !== benchId || Date.now() - row.createdAt.getTime() > VISIT_MS) return undefined;
  return row.state;
}
