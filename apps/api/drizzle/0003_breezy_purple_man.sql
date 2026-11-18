DROP INDEX "diary_entries_user_time";--> statement-breakpoint
CREATE INDEX "diary_entries_user_time" ON "diary_entries" USING btree ("user_id","occurred_at" DESC NULLS FIRST);