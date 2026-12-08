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
export const listKey = (bench: Bench): EcourtsBenchCodes =>
  bench.source === "ecourts" ? bench : { state: "site", dist: String(bench.id), court: "-" };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** How long eCourts is waited for when the court's own site can answer instead (eCourts answers in seconds when well). */
const BACKED_UP_TIMEOUT_MS = 25_000;

/** The lists a bench published for a date, from its court's own site (benches.site). */
async function readFromSite(benchId: number, date: string): Promise<CauseListEntry[]> {
  const { site, bench } = siteOf(await getBench(benchId));
  return site.causeLists(bench, date);
}

/**
 * The lists a bench published for a date. An eCourts bench that also has its court's site set up
 * (benches.site) falls back to the site when eCourts fails: the court publishes the same lists
 * there. Benches without a site reader only have eCourts.
 */
async function readLists(bench: Bench, date: string): Promise<Omit<SavedList, "fetchedAt">> {
  if (bench.source !== "ecourts") return { entries: await readFromSite(bench.id, date) };
  try {
    const timeout = bench.backupLink ? BACKED_UP_TIMEOUT_MS : undefined;
    return { entries: parseCauseLists((await queryCauseLists(bench, date, timeout)).text, bench) };
  } catch (ecourtsError) {
    if (!bench.backupLink) throw ecourtsError;
    try {
      const entries = await readFromSite(bench.id, date);
      console.warn(
        `[cause-list] ${bench.name} (${bench.id}) ${date}: from its court's site: ${messageOf(ecourtsError)}`,
      );
      return { entries, fromCourtSite: true };
    } catch (siteError) {
      throw new Error(`${messageOf(ecourtsError)}; the court's own site failed too: ${messageOf(siteError)}`);
    }
  }
}

/** Reads a bench's lists from its source and saves them as the bench's copy for the date. */
export async function refreshBenchList(bench: Bench, date: string): Promise<SavedList> {
  const list = { ...(await readLists(bench, date)), fetchedAt: new Date() };
  await saveList(listKey(bench), date, list);
  return list;
}

/**
 * One bench's lists for a date: the saved copy while it is fresh, otherwise its source (saving
 * what it answers). If the source fails, the last saved copy is better than nothing: it is
 * returned marked stale.
 */
async function benchCauseList(bench: Bench, date: string, saved: SavedList | undefined): Promise<BenchCauseList> {
  const answer = (list: SavedList) => ({
    bench,
    entries: list.entries,
    fetchedAt: list.fetchedAt.toISOString(),
    ...(list.fromCourtSite ? { fromCourtSite: true } : {}),
  });
  if (saved && isFresh(date, saved.fetchedAt)) return answer(saved);
  try {
    return answer(await refreshBenchList(bench, date));
  } catch (error) {
    if (saved) return { ...answer(saved), stale: true };
    return { bench, entries: [], error: messageOf(error) };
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
