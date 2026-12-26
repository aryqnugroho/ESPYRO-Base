ALTER TABLE "preflight_checklist_templates" ADD COLUMN "section" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "preflight_checklist_templates" ADD COLUMN "is_required" boolean DEFAULT true NOT NULL;
