import type { Bench, CauseListEntry } from "@highcourts/shared";
import { waitUntil } from "@vercel/functions";
import { getBench } from "../benches/benches.service.js";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { siteOf } from "../official-sites/index.js";
import { benchKey, type SavedList, saveList } from "./cause-list-cache.js";
import { queryCauseLists } from "./ecourts.client.js";
import { parseCauseLists } from "./ecourts.parser.js";

/**
 * Reading a bench's lists from its source (eCourts, else the court's own site) and saving them
 * as the bench's copy for the date. Visitors, the warm-up job and background refreshes all read
 * through refreshOnce, so a bench is never read twice at the same time by one server.
 */

/**
 * The saved-copy key of a bench: eCourts' codes, or for a bench read from its court's site,
 * "site/<bench id>/-" (no eCourts code can start with "site").
 */
export const listKey = (bench: Bench): EcourtsBenchCodes =>
  bench.source === "ecourts" ? bench : { state: "site", dist: String(bench.id), court: "-" };

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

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

/** Reads in progress on this server, by bench and date. */
const running = new Map<string, Promise<SavedList>>();

/** Reads a bench's lists and saves them; joins the read already in progress for the same bench and date. */
export function refreshOnce(bench: Bench, date: string): Promise<SavedList> {
  const key = `${benchKey(listKey(bench))}@${date}`;
  const inFlight = running.get(key);
  if (inFlight) return inFlight;
  const read = (async () => {
    const list = { ...(await readLists(bench, date)), fetchedAt: new Date() };
    await saveList(listKey(bench), date, list);
    return list;
  })().finally(() => running.delete(key));
  running.set(key, read);
  return read;
}

/**
 * Refreshes a bench's copy after the visitor already has the saved one. On Vercel, waitUntil
 * keeps the function alive until the read ends; elsewhere the server simply keeps running it.
 */
export function refreshInBackground(bench: Bench, date: string): void {
  const read = refreshOnce(bench, date).catch((error) => {
    console.warn(`[cause-list] ${bench.name} (${bench.id}) ${date}: background refresh failed: ${messageOf(error)}`);
  });
  waitUntil(read);
}
