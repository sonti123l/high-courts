import type { CourtSearch } from "@highcourts/shared";
import { integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { highCourts } from "./high-courts.js";
import { timestamps } from "./timestamps.js";

/** A court's Playwright search config (steps per search kind). One row per court. */
export const courtSearches = pgTable("court_searches", {
  highCourtId: integer("high_court_id")
    .primaryKey()
    .references(() => highCourts.id, { onDelete: "cascade" }),
  notes: text("notes"),
  searches: jsonb("searches").$type<CourtSearch[]>().notNull(),
  ...timestamps,
});

export type CourtSearchRow = typeof courtSearches.$inferSelect;
