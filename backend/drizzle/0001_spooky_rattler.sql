CREATE TABLE "cause_list_cache" (
	"state" text NOT NULL,
	"dist" text NOT NULL,
	"court" text NOT NULL,
	"list_date" text NOT NULL,
	"entries" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "cause_list_cache_state_dist_court_list_date_pk" PRIMARY KEY("state","dist","court","list_date")
);
