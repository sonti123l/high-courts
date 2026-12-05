import type { CaseSearchResult } from "@highcourts/shared";
import { sql } from "drizzle-orm";
import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Case status searches go to eCourts, which answers only so many searches from one server
 * before it refuses ("errorDataLimit"). These tables let many visitors share that allowance:
 * a case looked up once is served to everyone from case_status_results for a while; searches
 * waiting for eCourts line up in case_status_jobs; ecourts_budget paces how fast they go out.
 * See modules/case-status/README.md.
 */

/** The case a search key names, on one bench (eCourts' own codes, like cause_list_cache). */
const caseKey = {
  state: text("state").notNull(),
  dist: text("dist").notNull(),
  court: text("court").notNull(),
  caseType: text("case_type").notNull(),
  caseNumber: text("case_number").notNull(),
  year: text("year").notNull(),
};

export type CaseOutcome = "found" | "not-found";

/** eCourts' last answer for a case number. */
export const caseStatusResults = pgTable(
  "case_status_results",
  {
    /** "state:dist:court:caseType:caseNumber:year" */
    key: text("key").primaryKey(),
    ...caseKey,
    outcome: text("outcome").$type<CaseOutcome>().notNull(),
    result: jsonb("result").$type<CaseSearchResult>(),
    /** Cookies of the eCourts visit that found it: its order PDFs open only through that visit. */
    session: text("session"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("case_status_results_fetched_at_idx").on(t.fetchedAt)],
);

export type JobStatus = "waiting" | "running" | "done" | "failed";

/** A search waiting for (or done by) eCourts. Visitors searching the same case share one job. */
export const caseStatusJobs = pgTable(
  "case_status_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    ...caseKey,
    /** The bench searched (its codes are in the key); the answer names it. */
    benchId: integer("bench_id").notNull(),
    /** Hash of the visitor's IP address, for the per-visitor limit. Never the address itself. */
    client: text("client").notNull(),
    status: text("status").$type<JobStatus>().notNull().default("waiting"),
    errorStatus: integer("error_status"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Last time a visitor asked about it. Nobody asking for a while = nobody waiting: skipped. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    // One active job per case: a second visitor joins the first one's job.
    uniqueIndex("case_status_jobs_active_key").on(t.key).where(sql`${t.status} in ('waiting', 'running')`),
    index("case_status_jobs_queue_idx").on(t.status, t.createdAt),
    index("case_status_jobs_client_idx").on(t.client, t.createdAt),
  ],
);

/** A token bucket shared by every server instance, and a pause when eCourts says "too many". */
export const ecourtsBudget = pgTable("ecourts_budget", {
  name: text("name").primaryKey(),
  tokens: doublePrecision("tokens").notNull(),
  refilledAt: timestamp("refilled_at", { withTimezone: true }).notNull().defaultNow(),
  pausedUntil: timestamp("paused_until", { withTimezone: true }),
});

export type CaseStatusResultRow = typeof caseStatusResults.$inferSelect;
export type CaseStatusJobRow = typeof caseStatusJobs.$inferSelect;
