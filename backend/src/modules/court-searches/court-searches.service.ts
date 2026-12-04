import type { CourtSearch, CourtSearchConfig } from "@highcourts/shared";
import { asc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { courtSearches, highCourts } from "../../db/schema/index.js";
import { notFound } from "../../shared/http/http-error.js";
import { getCourtRow } from "../courts/courts.service.js";

/** A court's search config joined with what the runner needs from the court itself. */
const selectConfig = () =>
  db
    .select({
      courtId: highCourts.id,
      courtName: highCourts.name,
      startUrl: highCourts.websiteCauseListUrl,
      notes: courtSearches.notes,
      searches: courtSearches.searches,
    })
    .from(courtSearches)
    .innerJoin(highCourts, eq(highCourts.id, courtSearches.highCourtId));

export async function listCourtSearches(): Promise<CourtSearchConfig[]> {
  return selectConfig().orderBy(asc(highCourts.id));
}

export async function getCourtSearch(courtId: number): Promise<CourtSearchConfig> {
  const [config] = await selectConfig().where(eq(courtSearches.highCourtId, courtId));
  if (!config) throw notFound(`Search config for court ${courtId}`);
  return config;
}

/** Creates or replaces the court's search config. */
export async function putCourtSearch(
  courtId: number,
  input: { notes?: string | null; searches: CourtSearch[] },
): Promise<CourtSearchConfig> {
  await getCourtRow(courtId); // 404 for an unknown court
  const row = { highCourtId: courtId, notes: input.notes ?? null, searches: input.searches };
  await db.insert(courtSearches).values(row).onConflictDoUpdate({ target: courtSearches.highCourtId, set: row });
  return getCourtSearch(courtId);
}

export async function deleteCourtSearch(courtId: number): Promise<void> {
  const deleted = await db
    .delete(courtSearches)
    .where(eq(courtSearches.highCourtId, courtId))
    .returning({ id: courtSearches.highCourtId });
  if (deleted.length === 0) throw notFound(`Search config for court ${courtId}`);
}
