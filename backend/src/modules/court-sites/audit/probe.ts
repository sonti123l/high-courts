import type { CourtSiteRoute } from "../../../db/schema/index.js";
import { fetchInBrowser } from "../upstream/fetch-in-browser.js";
import { fetchDirectWithRetry, type ProxyRequest, reasonOf } from "../upstream/index.js";
import { isRepairableTlsError, repairedAgent } from "../upstream/tls-repair/index.js";

/** The ways a court site can be reached, cheapest first. */
export type Way = "direct" | CourtSiteRoute;

export interface ProbeResult {
  /** The cheapest way that got an answer; null when none did. */
  way: Way | null;
  /** HTTP status of that answer (a 403 is an answer, but the page will not show). */
  status?: number;
  ms: number;
  /** Why the cheaper ways failed. */
  reason?: string;
}

const GET: ProxyRequest = { method: "GET", headers: new Headers({ accept: "text/html,application/xhtml+xml,*/*" }) };

/**
 * Tries each way in, in the same order the mirror does (see upstream/index.ts), but without
 * the remembered routes, so the answer reflects the site as it is now.
 */
export async function probe(url: URL, { browser }: { browser: boolean }): Promise<ProbeResult> {
  const started = performance.now();
  const result = (way: Way | null, status?: number, reason?: string): ProbeResult => ({
    way,
    status,
    reason,
    ms: Math.round(performance.now() - started),
  });

  let reason: string;
  try {
    return result("direct", (await fetchDirectWithRetry(url, GET)).status);
  } catch (error) {
    reason = reasonOf(error);
    if (isRepairableTlsError(error)) {
      try {
        return result("repaired", (await fetchDirectWithRetry(url, GET, await repairedAgent(url))).status, reason);
      } catch (retryError) {
        reason = reasonOf(retryError);
      }
    }
  }
  if (!browser) return result(null, undefined, reason);
  try {
    return result("browser", (await fetchInBrowser(url, GET)).status, reason);
  } catch (error) {
    return result(null, undefined, `${reason}; Chrome: ${reasonOf(error)}`);
  }
}
