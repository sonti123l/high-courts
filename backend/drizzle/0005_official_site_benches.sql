ALTER TABLE "benches" ALTER COLUMN "ecourts_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "benches" ADD COLUMN "site" text;--> statement-breakpoint
ALTER TABLE "benches" ADD COLUMN "site_url" text;--> statement-breakpoint
ALTER TABLE "benches" ADD COLUMN "site_code" text;--> statement-breakpoint
ALTER TABLE "benches" ADD CONSTRAINT "benches_has_source" CHECK ("benches"."ecourts_url" is not null or ("benches"."site" is not null and "benches"."site_url" is not null));