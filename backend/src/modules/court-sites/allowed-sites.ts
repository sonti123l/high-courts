import type { CourtLink } from "@highcourts/shared";
import { getCourt } from "../courts/courts.service.js";
import { siteOf } from "./mirror-path.js";

const CACHE_MS = 60_000;
const cache = new Map<number, { sites: string[]; until: number }>();

/**
 * Sites a court's pages may be served from: the hosts of its display board and roster.
 * A framed page loads dozens of assets, each checked here, so the answer is cached briefly.
 */
export async function allowedSites(courtId: number): Promise<string[]> {
  const hit = cache.get(courtId);
  if (hit && hit.until > Date.now()) return hit.sites;

  const court = await getCourt(courtId);
  const links = [court.displayBoard, court.roster].filter((l): l is CourtLink => l !== null);
  const sites = [...new Set(links.map((l) => siteOf(new URL(l.url).hostname)))];
  cache.set(courtId, { sites, until: Date.now() + CACHE_MS });
  return sites;
}
