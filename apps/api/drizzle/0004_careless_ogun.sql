ALTER TABLE "diary_entries" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "diary_entries" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "diary_entries_user_idem" ON "diary_entries" USING btree ("user_id","idempotency_key");