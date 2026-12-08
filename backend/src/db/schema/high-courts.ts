import { sql } from "drizzle-orm";
import { pgTable, serial, text } from "drizzle-orm/pg-core";
import { timestamps } from "./timestamps.js";

/** Every High Court with its own website links. Its eCourts benches are in `benches`. */
export const highCourts = pgTable("high_courts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  /** Map ids (@svg-maps/india) of the states / UTs the court covers, e.g. {tn,py}. */
  stateCodes: text("state_codes").array().notNull().default(sql`'{}'::text[]`),
  /** The court's own cause-list page, where the Playwright searches start. */
  websiteCauseListUrl: text("website_cause_list_url"),
  displayBoardUrl: text("display_board_url"),
  displayBoardNote: text("display_board_note"),
  rosterUrl: text("roster_url"),
  rosterNote: text("roster_note"),
  /**
   * The court's own case-status search, for courts that have one: searched before eCourts where
   * there is a reader for it (official-sites/court-searches.ts, by this address's host), and
   * offered to visitors as a link when a search cannot be answered.
   */
  caseStatusUrl: text("case_status_url"),
  ...timestamps,
});

export type HighCourtRow = typeof highCourts.$inferSelect;
export type NewHighCourt = typeof highCourts.$inferInsert;
