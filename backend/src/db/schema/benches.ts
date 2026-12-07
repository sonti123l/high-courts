import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, serial, text, unique } from "drizzle-orm/pg-core";
import { highCourts } from "./high-courts.js";
import { timestamps } from "./timestamps.js";

/**
 * One row per bench of a High Court whose cause lists the app shows (Bombay has 7, most
 * courts 1). A bench is read from eCourts (`ecourtsUrl`) or, for courts eCourts does not
 * cover, from the court's own website by one of the readers in modules/official-sites
 * (`site` names it). A bench with both is read from eCourts, and from its court's site when
 * eCourts does not answer.
 */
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
    ecourtsUrl: text("ecourts_url").unique(),
    /** The official-site reader for this bench, e.g. "delhi" (modules/official-sites/index.ts). */
    site: text("site"),
    /** The court's own cause-list page for this bench (shown to people, and where the reader starts). */
    siteUrl: text("site_url"),
    /** The court site's own code for the bench, when it has several (e.g. MP: 1 Jabalpur, 2 Indore). */
    siteCode: text("site_code"),
    /**
     * The court's own "Quick Download" cause-list page (Rajasthan High Court's format), used when
     * eCourts lists a PDF but will not serve it. See cause-lists/own-site/.
     */
    fallbackCauseListUrl: text("fallback_cause_list_url"),
    /** Display order within the court. */
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("benches_high_court_id_idx").on(t.highCourtId),
    unique("benches_court_name_unique").on(t.highCourtId, t.name),
    check(
      "benches_has_source",
      sql`${t.ecourtsUrl} is not null or (${t.site} is not null and ${t.siteUrl} is not null)`,
    ),
  ],
);

export type BenchRow = typeof benches.$inferSelect;
export type NewBench = typeof benches.$inferInsert;
