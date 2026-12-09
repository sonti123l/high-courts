import type { CauseListEntry } from "@highcourts/shared";
import { and, isNotNull } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { type BenchRow, benches } from "../../../db/schema/index.js";
import { type EcourtsBenchCodes, parseEcourtsBenchUrl } from "../../benches/ecourts-url.js";
import { siteOf } from "../../official-sites/index.js";

/**
 * A list eCourts names but will not serve, found on the bench's court's own site (benches.site):
 * eCourts first, the High Court second. Some courts publish the same lists court by court (Kerala),
 * matched by judges and list type; others one list for the whole day (Madurai, Guwahati, Srinagar),
 * matched by kind (supplementary, lawazima, daily).
 */

/** Benches change only on a re-seed: read once per 10 minutes. */
const CACHE_MS = 10 * 60_000;
let cache: { until: number; rows: Map<string, BenchRow> } | undefined;

const keyOf = ({ state, dist, court }: EcourtsBenchCodes) => `${state}:${dist}:${court}`;

async function backupBench(codes: EcourtsBenchCodes): Promise<BenchRow | undefined> {
  if (!cache || cache.until < Date.now()) {
    const rows = await db
      .select()
      .from(benches)
      .where(and(isNotNull(benches.ecourtsUrl), isNotNull(benches.site)));
    const map = new Map<string, BenchRow>();
    for (const row of rows) {
      const parsed = row.ecourtsUrl ? parseEcourtsBenchUrl(row.ecourtsUrl) : undefined;
      if (parsed) map.set(keyOf(parsed), row);
    }
    cache = { until: Date.now() + CACHE_MS, rows: map };
  }
  return cache.rows.get(keyOf(codes));
}

/** "HON'BLE MR. JUSTICE A.K. RAO" → "HONBLEMRJUSTICEAKRAO": judges compared without punctuation. */
const plain = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The kinds a whole-day list is published as, most specific first. */
const KINDS = [/supplementary/i, /lawazima/i, /advance/i, /weekly/i, /daily|regular|cause ?list/i];

/** The court site's entry for the list eCourts named, if there is one. */
export function matchBackupEntry(
  entries: CauseListEntry[],
  list: { judges: string; listType: string },
): CauseListEntry | undefined {
  const judges = plain(list.judges);
  const type = plain(list.listType);
  const sameJudges = entries.filter((e) => judges && plain(e.bench ?? "") === judges);
  const exact = sameJudges.find((e) => plain(e.listType ?? "").startsWith(type));
  if (exact ?? sameJudges[0]) return exact ?? sameJudges[0];
  // A whole-day list names no judges: the one of the same kind (only when the site has no per-court lists).
  if (entries.some((e) => /justice/i.test(e.bench ?? ""))) return undefined;
  const kind = KINDS.find((k) => k.test(list.listType)) ?? KINDS[KINDS.length - 1];
  return entries.find((e) => kind.test(e.listType ?? ""));
}

/** The API path of the court site's copy of a list eCourts will not serve, if the site has one. */
export async function backupListPath(
  codes: EcourtsBenchCodes,
  date: string,
  list: { judges: string; listType: string },
): Promise<string | undefined> {
  const row = await backupBench(codes);
  if (!row) return undefined;
  try {
    const { site, bench } = siteOf(row);
    return matchBackupEntry(await site.causeLists(bench, date), list)?.pdfPath;
  } catch (error) {
    console.warn(`[cause-list] ${row.name} (${row.id}) ${date}: court site's lists failed:`, (error as Error).message);
    return undefined;
  }
}
