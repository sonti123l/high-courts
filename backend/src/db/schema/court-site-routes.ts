import { pgTable, text } from "drizzle-orm/pg-core";
import { timestamps } from "./timestamps.js";

/** How a court site that plain fetch cannot reach was last reached (see modules/court-sites/upstream). */
export type CourtSiteRoute = "repaired" | "browser";

/**
 * One row per court site origin that needs more than a plain fetch. Kept in the database
 * because each Vercel instance starts with empty memory: without it, every cold start would
 * fail on the plain fetch first. Sites that answer a plain fetch have no row.
 */
export const courtSiteRoutes = pgTable("court_site_routes", {
  /** e.g. https://bombayhighcourt.gov.in */
  origin: text("origin").primaryKey(),
  route: text("route").$type<CourtSiteRoute>().notNull(),
  ...timestamps,
});

export type CourtSiteRouteRow = typeof courtSiteRoutes.$inferSelect;
