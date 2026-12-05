import type { Bench, BenchCauseList, CauseListEntry, CourtCauseList } from "@highcourts/shared";
import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { getCourt } from "../courts/courts.service.js";
import { siteOf } from "../official-sites/index.js";
import { benchKey, readSavedLists, type SavedList, saveList } from "./cause-list-cache.js";
import { queryCauseLists } from "./ecourts.client.js";
import { parseCauseLists } from "./ecourts.parser.js";
import { isFresh } from "./freshness.js";

/**
 * The saved-copy key of a bench: eCourts' codes, or for a bench read from its court's site,
 * "site/<bench id>/-" (no eCourts code can start with "site").
 */
const listKey = (bench: Bench): EcourtsBenchCodes =>
  bench.source === "ecourts" ? bench : { state: "site", dist: String(bench.id), court: "-" };

/** The lists a bench published for a date, from eCourts or the court's own site. */
async function readLists(bench: Bench, date: string): Promise<CauseListEntry[]> {
  if (bench.source === "ecourts") return parseCauseLists((await queryCauseLists(bench, date)).text, bench);
  const { site, bench: ref } = siteOf(await getBench(bench.id));
  return site.causeLists(ref, date);
}

/**
 * One bench's lists for a date: the saved copy while it is fresh, otherwise its source (saving
 * what it answers). If the source fails, the last saved copy is better than nothing: it is
 * returned marked stale.
 */
async function benchCauseList(bench: Bench, date: string, saved: SavedList | undefined): Promise<BenchCauseList> {
  const now = new Date();
  if (saved && isFresh(date, saved.fetchedAt, now)) {
    return { bench, entries: saved.entries, fetchedAt: saved.fetchedAt.toISOString() };
  }
  try {
    const entries = await readLists(bench, date);
    await saveList(listKey(bench), date, { entries, fetchedAt: now });
    return { bench, entries, fetchedAt: now.toISOString() };
  } catch (error) {
    if (saved) return { bench, entries: saved.entries, fetchedAt: saved.fetchedAt.toISOString(), stale: true };
    return { bench, entries: [], error: error instanceof Error ? error.message : String(error) };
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
