import type { Bench, BenchCauseList, CourtCauseList } from "@highcourts/shared";
import { HttpError } from "../../shared/http/http-error.js";
import { publicMessage } from "../../shared/http/public-message.js";
import { getCourt } from "../courts/courts.service.js";
import { benchKey, readSavedLists, type SavedList } from "./cause-list-cache.js";
import { canServeWhileRefreshing, isFresh } from "./freshness.js";
import { listKey, messageOf, refreshInBackground, refreshOnce } from "./refresh.js";

/**
 * One bench's lists for a date. A fresh saved copy is answered as it is. A copy that is a little
 * old is answered too, at once, and re-read in the background, so no visitor waits for eCourts
 * while the warm-up job (warm-up.ts) keeps copies saved. Only a bench with no usable copy is read
 * while the visitor waits; if that read fails, the last saved copy is returned marked stale.
 */
async function benchCauseList(bench: Bench, date: string, saved: SavedList | undefined): Promise<BenchCauseList> {
  const answer = (list: SavedList) => ({
    bench,
    entries: list.entries,
    fetchedAt: list.fetchedAt.toISOString(),
    ...(list.fromCourtSite ? { fromCourtSite: true } : {}),
  });
  if (saved && isFresh(date, saved.fetchedAt)) return answer(saved);
  if (saved && canServeWhileRefreshing(date, saved.fetchedAt)) {
    refreshInBackground(bench, date);
    return answer(saved);
  }
  try {
    return answer(await refreshOnce(bench, date));
  } catch (error) {
    if (saved) return { ...answer(saved), stale: true };
    return { bench, entries: [], error: publicMessage(messageOf(error)) };
  }
}

/** Entire cause list of one court for a date. Benches are queried in parallel; one failing doesn't stop the rest. */
export async function getCourtCauseList(courtId: number, date: string): Promise<CourtCauseList> {
  const court = await getCourt(courtId);
  if (!court.hasCauseList) throw new HttpError(404, `${court.name} has no cause list set up yet`);
  if (court.benches.length === 0) {
    throw new HttpError(
      500,
      `${court.name}: no valid eCourts bench URL (check benches: ${court.invalidBenches.join(", ")})`,
    );
  }

  const saved = await readSavedLists(court.benches.map(listKey), date);
  const benches = await Promise.all(
    court.benches.map((bench) => benchCauseList(bench, date, saved.get(benchKey(listKey(bench))))),
  );

  return {
    id: court.id,
    name: court.name,
    date,
    total: benches.reduce((sum, b) => sum + b.entries.length, 0),
    benches,
  };
}
