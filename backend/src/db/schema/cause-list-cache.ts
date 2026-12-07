import type { CauseListEntry } from "@highcourts/shared";
import { boolean, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/**
 * The last answer eCourts gave for one bench and date, so repeat visits don't wait on eCourts
 * and a list can still be shown while eCourts is down. Keyed by eCourts' own bench codes rather
 * than benches.id, so editing a bench's URL can never serve another bench's list.
 */
export const causeListCache = pgTable(
  "cause_list_cache",
  {
    state: text("state").notNull(),
    dist: text("dist").notNull(),
    court: text("court").notNull(),
    /** DD-MM-YYYY, as eCourts takes it. */
    listDate: text("list_date").notNull(),
    entries: jsonb("entries").$type<CauseListEntry[]>().notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    /** eCourts did not answer, so these entries were read from the court's own website instead. */
    fromCourtSite: boolean("from_court_site").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.state, t.dist, t.court, t.listDate] })],
);

export type CauseListCacheRow = typeof causeListCache.$inferSelect;
