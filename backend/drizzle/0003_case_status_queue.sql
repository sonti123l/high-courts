CREATE TABLE "case_status_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"state" text NOT NULL,
	"dist" text NOT NULL,
	"court" text NOT NULL,
	"case_type" text NOT NULL,
	"case_number" text NOT NULL,
	"year" text NOT NULL,
	"bench_id" integer NOT NULL,
	"client" text NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"error_status" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "case_status_results" (
	"key" text PRIMARY KEY NOT NULL,
	"state" text NOT NULL,
	"dist" text NOT NULL,
	"court" text NOT NULL,
	"case_type" text NOT NULL,
	"case_number" text NOT NULL,
	"year" text NOT NULL,
	"outcome" text NOT NULL,
	"result" jsonb,
	"session" text,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ecourts_budget" (
	"name" text PRIMARY KEY NOT NULL,
	"tokens" double precision NOT NULL,
	"refilled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paused_until" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "case_status_jobs_active_key" ON "case_status_jobs" USING btree ("key") WHERE "case_status_jobs"."status" in ('waiting', 'running');--> statement-breakpoint
CREATE INDEX "case_status_jobs_queue_idx" ON "case_status_jobs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "case_status_jobs_client_idx" ON "case_status_jobs" USING btree ("client","created_at");--> statement-breakpoint
CREATE INDEX "case_status_results_fetched_at_idx" ON "case_status_results" USING btree ("fetched_at");
--> statement-breakpoint
INSERT INTO "ecourts_budget" ("name", "tokens") VALUES ('case-search', 4) ON CONFLICT DO NOTHING;
