import { index, integer, pgTable, serial, text, unique } from "drizzle-orm/pg-core";
import { highCourts } from "./high-courts.js";
import { timestamps } from "./timestamps.js";

/** One row per eCourts bench page of a High Court (Bombay has 7, most courts 1). */
export const benches = pgTable(
  "benches",
  {
    id: serial("id").primaryKey(),
    highCourtId: integer("high_court_id")
      .notNull()
      .references(() => highCourts.id, { onDelete: "cascade" }),
    /** e.g. "Principal Bench", "Madurai Bench". */
    name: text("name").notNull(),
    /** hcservices.ecourts.gov.in/.../highcourt_causelist.php?state_cd=..&dist_cd=..&court_code=.. */
    ecourtsUrl: text("ecourts_url").notNull().unique(),
    /** Display order within the court. */
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("benches_high_court_id_idx").on(t.highCourtId),
    unique("benches_court_name_unique").on(t.highCourtId, t.name),
  ],
);

export type BenchRow = typeof benches.$inferSelect;
export type NewBench = typeof benches.$inferInsert;
