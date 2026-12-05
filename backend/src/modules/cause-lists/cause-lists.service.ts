import type { Bench, BenchCauseList, CourtCauseList } from "@highcourts/shared";
import { HttpError } from "../../shared/http/http-error.js";
import { getCourt } from "../courts/courts.service.js";
import { benchKey, readSavedLists, type SavedList, saveList } from "./cause-list-cache.js";
import { queryCauseLists } from "./ecourts.client.js";
import { parseCauseLists } from "./ecourts.parser.js";
import { isFresh } from "./freshness.js";

/**
 * One bench's lists for a date: the saved copy while it is fresh, otherwise eCourts (saving
 * what it answers). If eCourts fails, the last saved copy is better than nothing: it is
 * returned marked stale.
 */
async function benchCauseList(bench: Bench, date: string, saved: SavedList | undefined): Promise<BenchCauseList> {
  const now = new Date();
  if (saved && isFresh(date, saved.fetchedAt, now)) {
    return { bench, entries: saved.entries, fetchedAt: saved.fetchedAt.toISOString() };
  }
  try {
    const { text } = await queryCauseLists(bench, date);
    const entries = parseCauseLists(text, bench);
    await saveList(bench, date, { entries, fetchedAt: now });
    return { bench, entries, fetchedAt: now.toISOString() };
  } catch (error) {
    if (saved) return { bench, entries: saved.entries, fetchedAt: saved.fetchedAt.toISOString(), stale: true };
    return { bench, entries: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** Entire cause list of one court for a date. Benches are queried in parallel; one failing doesn't stop the rest. */
export async function getCourtCauseList(courtId: number, date: string): Promise<CourtCauseList> {
  const court = await getCourt(courtId);
  if (!court.hasCauseList) throw new HttpError(404, `${court.name} has no eCourts cause list set up yet`);
  if (court.benches.length === 0) {
    throw new HttpError(
      500,
      `${court.name}: no valid eCourts bench URL (check benches: ${court.invalidBenches.join(", ")})`,
    );
  }

  const saved = await readSavedLists(court.benches, date);
  const benches = await Promise.all(
    court.benches.map((bench) => benchCauseList(bench, date, saved.get(benchKey(bench)))),
  );

  return {
    id: court.id,
    name: court.name,
    date,
    total: benches.reduce((sum, b) => sum + b.entries.length, 0),
    benches,
  };
}
