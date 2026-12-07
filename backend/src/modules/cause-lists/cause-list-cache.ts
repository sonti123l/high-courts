import type { CauseListEntry } from "@highcourts/shared";
import { and, eq, or } from "drizzle-orm";
import { db } from "../../db/client.js";
import { causeListCache } from "../../db/schema/index.js";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";

/**
 * The saved copies of eCourts' answers (cause_list_cache table). The cache only saves time:
 * if the database cannot be read or written, cause lists still load straight from eCourts.
 */
export interface SavedList {
  entries: CauseListEntry[];
  fetchedAt: Date;
  /** Read from the court's own website because eCourts did not answer (see cause-lists.service.ts). */
  fromCourtSite?: boolean;
}

/** Map key for a bench: eCourts identifies a bench by these three codes. */
export const benchKey = ({ state, dist, court }: EcourtsBenchCodes) => `${state}/${dist}/${court}`;

/** The saved copy for each of the benches on `date` that has one, by benchKey. */
export async function readSavedLists(benches: EcourtsBenchCodes[], date: string): Promise<Map<string, SavedList>> {
  const saved = new Map<string, SavedList>();
  if (benches.length === 0) return saved;
  try {
    const rows = await db
      .select()
      .from(causeListCache)
      .where(
        and(
          eq(causeListCache.listDate, date),
          or(
            ...benches.map((b) =>
              and(
                eq(causeListCache.state, b.state),
                eq(causeListCache.dist, b.dist),
                eq(causeListCache.court, b.court),
              ),
            ),
          ),
        ),
      );
    for (const row of rows) {
      saved.set(benchKey(row), { entries: row.entries, fetchedAt: row.fetchedAt, fromCourtSite: row.fromCourtSite });
    }
  } catch (error) {
    console.error("[cause-list-cache] read failed:", error instanceof Error ? error.message : error);
  }
  return saved;
}

/** Saves what eCourts just answered for one bench and date, replacing the older copy. */
export async function saveList(bench: EcourtsBenchCodes, date: string, list: SavedList): Promise<void> {
  const { state, dist, court } = bench;
  const row = { entries: list.entries, fetchedAt: list.fetchedAt, fromCourtSite: list.fromCourtSite ?? false };
  try {
    await db
      .insert(causeListCache)
      .values({ state, dist, court, listDate: date, ...row })
      .onConflictDoUpdate({
        target: [causeListCache.state, causeListCache.dist, causeListCache.court, causeListCache.listDate],
        set: row,
      });
  } catch (error) {
    console.error("[cause-list-cache] save failed:", error instanceof Error ? error.message : error);
  }
}
