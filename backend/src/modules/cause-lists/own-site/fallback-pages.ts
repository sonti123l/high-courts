import { isNotNull } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { benches } from "../../../db/schema/index.js";
import { type EcourtsBenchCodes, parseEcourtsBenchUrl } from "../../benches/ecourts-url.js";

/** Benches change only on a re-seed: their fallback pages are read once per 10 minutes. */
const CACHE_MS = 10 * 60_000;
let cache: { until: number; pages: Map<string, string> } | undefined;

const keyOf = ({ state, dist, court }: EcourtsBenchCodes) => `${state}:${dist}:${court}`;

/** The bench's own-site cause-list page (benches.fallback_cause_list_url), if it has one. */
export async function fallbackPageFor(bench: EcourtsBenchCodes): Promise<string | undefined> {
  if (!cache || cache.until < Date.now()) {
    const rows = await db
      .select({ ecourtsUrl: benches.ecourtsUrl, page: benches.fallbackCauseListUrl })
      .from(benches)
      .where(isNotNull(benches.fallbackCauseListUrl));
    const pages = new Map<string, string>();
    for (const row of rows) {
      const codes = row.ecourtsUrl ? parseEcourtsBenchUrl(row.ecourtsUrl) : undefined;
      if (codes && row.page) pages.set(keyOf(codes), row.page);
    }
    cache = { until: Date.now() + CACHE_MS, pages };
  }
  return cache.pages.get(keyOf(bench));
}
