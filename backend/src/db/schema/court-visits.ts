import { index, integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import type { VisitState } from "../../modules/official-sites/visit.js";

/**
 * A court-site visit waiting for the visitor's CAPTCHA answer: the site's cookies and form
 * fields, kept between the two requests (CAPTCHA, then search), which may reach different
 * servers. Used once and then deleted; rows older than a few minutes are dropped.
 */
export const courtVisits = pgTable(
  "court_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    benchId: integer("bench_id").notNull(),
    state: jsonb("state").$type<VisitState>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("court_visits_created_at_idx").on(t.createdAt)],
);
