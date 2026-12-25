CREATE INDEX IF NOT EXISTS "flight_logs_div_created_idx" ON "flight_logs" ("division_id", "created_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "flight_logs_status_active_idx" ON "flight_logs" ("status") WHERE "archived_at" IS NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "battery_logs_battery_created_idx" ON "battery_logs" ("battery_id", "created_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "research_notes_div_status_updated_idx" ON "research_notes" ("division_id", "status", "updated_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "note_revisions_note_version_idx" ON "note_revisions" ("note_id", "version" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "note_attachments_note_idx" ON "note_attachments" ("note_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refresh_tokens_user_idx" ON "refresh_tokens" ("user_id");
