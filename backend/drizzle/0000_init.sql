CREATE TABLE "benches" (
	"id" serial PRIMARY KEY NOT NULL,
	"high_court_id" integer NOT NULL,
	"name" text NOT NULL,
	"ecourts_url" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "benches_ecourts_url_unique" UNIQUE("ecourts_url"),
	CONSTRAINT "benches_court_name_unique" UNIQUE("high_court_id","name")
);
--> statement-breakpoint
CREATE TABLE "court_searches" (
	"high_court_id" integer PRIMARY KEY NOT NULL,
	"notes" text,
	"searches" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "high_courts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"state_codes" text[] DEFAULT '{}'::text[] NOT NULL,
	"website_cause_list_url" text,
	"display_board_url" text,
	"display_board_note" text,
	"roster_url" text,
	"roster_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "high_courts_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "benches" ADD CONSTRAINT "benches_high_court_id_high_courts_id_fk" FOREIGN KEY ("high_court_id") REFERENCES "public"."high_courts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "court_searches" ADD CONSTRAINT "court_searches_high_court_id_high_courts_id_fk" FOREIGN KEY ("high_court_id") REFERENCES "public"."high_courts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "benches_high_court_id_idx" ON "benches" USING btree ("high_court_id");