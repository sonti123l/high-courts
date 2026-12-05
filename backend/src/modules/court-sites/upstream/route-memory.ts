import { eq } from "drizzle-orm";
import { db } from "../../../db/client.js";
import { type CourtSiteRoute, courtSiteRoutes } from "../../../db/schema/index.js";

export type { CourtSiteRoute } from "../../../db/schema/index.js";

/**
 * Which court sites need a repaired TLS connection or Chrome (court_site_routes table), so a
 * request goes straight to what works. The table is small, so each process reads it once and
 * keeps it in memory. Remembering only saves time: if the database fails, sites are still
 * reached, by trying plain fetch first.
 */
const routes = new Map<string, CourtSiteRoute>();
let loaded: Promise<void> | undefined;

const logError = (action: string, error: unknown) =>
  console.error(`[court-site-routes] ${action} failed:`, error instanceof Error ? error.message : error);

function load(): Promise<void> {
  loaded ??= db
    .select()
    .from(courtSiteRoutes)
    .then(
      (rows) => {
        for (const row of rows) routes.set(row.origin, row.route);
      },
      (error) => {
        logError("load", error);
        loaded = undefined; // try again on a later request
      },
    );
  return loaded;
}

/** How `origin` was last reached, if a plain fetch was not enough. */
export async function knownRoute(origin: string): Promise<CourtSiteRoute | undefined> {
  await load();
  return routes.get(origin);
}

export async function rememberRoute(origin: string, route: CourtSiteRoute): Promise<void> {
  await load();
  if (routes.get(origin) === route) return;
  routes.set(origin, route);
  try {
    await db
      .insert(courtSiteRoutes)
      .values({ origin, route })
      .onConflictDoUpdate({ target: courtSiteRoutes.origin, set: { route } });
  } catch (error) {
    logError("save", error);
  }
}

/** For a site that now answers a plain fetch, or whose remembered route stopped working. */
export async function forgetRoute(origin: string): Promise<void> {
  await load();
  if (!routes.delete(origin)) return;
  try {
    await db.delete(courtSiteRoutes).where(eq(courtSiteRoutes.origin, origin));
  } catch (error) {
    logError("delete", error);
  }
}
