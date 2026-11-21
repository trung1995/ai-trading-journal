DROP INDEX "diary_entries_user_time";--> statement-breakpoint
ALTER TABLE "diary_entries" ALTER COLUMN "occurred_at" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "diary_entries" ALTER COLUMN "occurred_at" SET DEFAULT now();--> statement-breakpoint
CREATE INDEX "diary_entries_user_time" ON "diary_entries" USING btree ("user_id","occurred_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);