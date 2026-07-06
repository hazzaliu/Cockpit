CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"project_id" text NOT NULL,
	"actor" text,
	"operation" text NOT NULL,
	"before_body" jsonb,
	"after_body" jsonb,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Trigger function: one definition, attached to all 7 entity tables.
-- Captures INSERT/UPDATE/DELETE mutations into audit_log (ADR-AH-002 §6).
-- actor defaults to 'unknown' for direct-DB writes; story 038 populates it
-- via an X-BMAD-Actor header through the API layer.
-- NOT attached to audit_log itself (AC4: audit_log is genuinely append-only).
CREATE OR REPLACE FUNCTION record_entity_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO audit_log (entity_type, entity_id, project_id, actor, operation, before_body, after_body)
    VALUES (TG_TABLE_NAME, NEW.id, NEW.project_id, 'unknown', 'INSERT', NULL, NEW.body);
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    INSERT INTO audit_log (entity_type, entity_id, project_id, actor, operation, before_body, after_body)
    VALUES (TG_TABLE_NAME, NEW.id, NEW.project_id, 'unknown', 'UPDATE', OLD.body, NEW.body);
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    INSERT INTO audit_log (entity_type, entity_id, project_id, actor, operation, before_body, after_body)
    VALUES (TG_TABLE_NAME, OLD.id, OLD.project_id, 'unknown', 'DELETE', OLD.body, NULL);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_adrs
AFTER INSERT OR UPDATE OR DELETE ON adrs
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_features
AFTER INSERT OR UPDATE OR DELETE ON features
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_git_states
AFTER INSERT OR UPDATE OR DELETE ON git_states
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_open_questions
AFTER INSERT OR UPDATE OR DELETE ON open_questions
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_projects
AFTER INSERT OR UPDATE OR DELETE ON projects
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_stories
AFTER INSERT OR UPDATE OR DELETE ON stories
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
--> statement-breakpoint
CREATE TRIGGER audit_test_plans
AFTER INSERT OR UPDATE OR DELETE ON test_plans
FOR EACH ROW EXECUTE FUNCTION record_entity_audit();
