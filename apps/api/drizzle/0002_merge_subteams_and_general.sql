-- Data-only migration: Programming replaces GCS / Telemetry / Computer Vision, and the General division is retired.
-- Every statement is a no-op on an empty database, because migrations run before the seed.
UPDATE "subteams" SET "name" = 'Programming', "sort_order" = 3, "is_active" = true, "updated_at" = now()
WHERE "id" = (
  SELECT "id" FROM "subteams" WHERE "name" IN ('GCS', 'Telemetry', 'Computer Vision') ORDER BY "sort_order" LIMIT 1
) AND NOT EXISTS (SELECT 1 FROM "subteams" WHERE "name" = 'Programming');--> statement-breakpoint
UPDATE "research_notes" SET "subteam_id" = (SELECT "id" FROM "subteams" WHERE "name" = 'Programming')
WHERE "subteam_id" IN (SELECT "id" FROM "subteams" WHERE "name" IN ('GCS', 'Telemetry', 'Computer Vision'));--> statement-breakpoint
UPDATE "references" SET "subteam_id" = (SELECT "id" FROM "subteams" WHERE "name" = 'Programming')
WHERE "subteam_id" IN (SELECT "id" FROM "subteams" WHERE "name" IN ('GCS', 'Telemetry', 'Computer Vision'));--> statement-breakpoint
DELETE FROM "subteams" WHERE "name" IN ('GCS', 'Telemetry', 'Computer Vision');--> statement-breakpoint
UPDATE "users" SET "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'LELA')
WHERE "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'GEN')
  AND EXISTS (SELECT 1 FROM "divisions" WHERE "code" = 'LELA');--> statement-breakpoint
UPDATE "research_notes" SET "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'LELA')
WHERE "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'GEN')
  AND EXISTS (SELECT 1 FROM "divisions" WHERE "code" = 'LELA');--> statement-breakpoint
UPDATE "references" SET "division_id" = NULL
WHERE "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'GEN');--> statement-breakpoint
UPDATE "preflight_checklist_templates" SET "division_id" = NULL
WHERE "division_id" = (SELECT "id" FROM "divisions" WHERE "code" = 'GEN');--> statement-breakpoint
UPDATE "divisions" SET "is_active" = false, "updated_at" = now() WHERE "code" = 'GEN';--> statement-breakpoint
DELETE FROM "divisions" d WHERE d."code" = 'GEN'
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "division_id" = d."id")
  AND NOT EXISTS (SELECT 1 FROM "research_notes" WHERE "division_id" = d."id")
  AND NOT EXISTS (SELECT 1 FROM "airframes" WHERE "division_id" = d."id")
  AND NOT EXISTS (SELECT 1 FROM "flight_logs" WHERE "division_id" = d."id");
