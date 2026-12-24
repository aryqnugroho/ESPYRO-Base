-- Kelas becomes Prodi, members no longer belong to a division, and each division has at most one leader.
ALTER TABLE "users" RENAME COLUMN "class_name" TO "study_program";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "division_id" DROP NOT NULL;--> statement-breakpoint
UPDATE "users" SET "division_id" = NULL WHERE "role" <> 'DIVISION_LEADER';--> statement-breakpoint
CREATE UNIQUE INDEX "users_one_leader_per_division" ON "users" USING btree ("division_id") WHERE "users"."role" = 'DIVISION_LEADER';--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_division_only_for_division_leader" CHECK (("users"."role" = 'DIVISION_LEADER') = ("users"."division_id" IS NOT NULL));--> statement-breakpoint
-- Demo cleanup. Matches only the exact markers the old seed wrote; demo assets used by a real record are archived, not deleted.
DELETE FROM "battery_logs" WHERE "notes" LIKE 'Demo:%'
  AND "battery_id" IN (SELECT "id" FROM "batteries" WHERE "notes" LIKE 'Demo pack%');--> statement-breakpoint
DELETE FROM "battery_logs" WHERE "flight_log_id" IN (SELECT "id" FROM "flight_logs" WHERE "mission_title" LIKE '%(Demo)');--> statement-breakpoint
DELETE FROM "flight_logs" WHERE "mission_title" LIKE '%(Demo)';--> statement-breakpoint
-- Only the editor writes block ids, so a demo note that has them holds someone's edits.
UPDATE "research_notes" SET "archived_at" = now()
WHERE "title" LIKE '%(Demo)' AND "client_uuid" IS NULL AND "archived_at" IS NULL AND jsonb_path_exists("content_json", '$[*].id');--> statement-breakpoint
DELETE FROM "research_notes"
WHERE "title" LIKE '%(Demo)' AND "client_uuid" IS NULL AND NOT jsonb_path_exists("content_json", '$[*].id');--> statement-breakpoint
DELETE FROM "batteries" b WHERE b."notes" LIKE 'Demo pack%'
  AND NOT EXISTS (SELECT 1 FROM "flight_logs" WHERE "battery_id" = b."id")
  AND NOT EXISTS (SELECT 1 FROM "battery_logs" WHERE "battery_id" = b."id");--> statement-breakpoint
UPDATE "batteries" SET "archived_at" = now() WHERE "notes" LIKE 'Demo pack%' AND "archived_at" IS NULL;--> statement-breakpoint
DELETE FROM "airframes" a WHERE a."reg_code" IN ('ESP-LL-26', 'ESP-FW-26') AND a."name" LIKE '%(Demo)'
  AND NOT EXISTS (SELECT 1 FROM "flight_logs" WHERE "airframe_id" = a."id");--> statement-breakpoint
UPDATE "airframes" SET "archived_at" = now()
WHERE "reg_code" IN ('ESP-LL-26', 'ESP-FW-26') AND "name" LIKE '%(Demo)' AND "archived_at" IS NULL;--> statement-breakpoint
DELETE FROM "motors" m WHERE m."name" IN ('SunnySky X2820 800KV', 'T-Motor AT3520 550KV')
  AND NOT EXISTS (SELECT 1 FROM "airframes" WHERE "default_motor_id" = m."id");--> statement-breakpoint
UPDATE "motors" m SET "is_active" = false WHERE m."name" IN ('SunnySky X2820 800KV', 'T-Motor AT3520 550KV')
  AND NOT EXISTS (SELECT 1 FROM "airframes" WHERE "default_motor_id" = m."id" AND "archived_at" IS NULL);--> statement-breakpoint
DELETE FROM "propellers" p WHERE p."name" IN ('APC 13x6.5E', 'APC 15x8E')
  AND NOT EXISTS (SELECT 1 FROM "airframes" WHERE "default_propeller_id" = p."id");--> statement-breakpoint
UPDATE "propellers" p SET "is_active" = false WHERE p."name" IN ('APC 13x6.5E', 'APC 15x8E')
  AND NOT EXISTS (SELECT 1 FROM "airframes" WHERE "default_propeller_id" = p."id" AND "archived_at" IS NULL);
