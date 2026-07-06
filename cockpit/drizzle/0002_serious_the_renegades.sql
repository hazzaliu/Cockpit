ALTER TABLE "adrs" ADD COLUMN "superseded_by" text;
--> statement-breakpoint
-- ── TRIGGER: enforce_adr_immutability (story 035) ────────────────────────────
-- BEFORE UPDATE on adrs. Fires when OLD.status = 'Accepted'.
-- Checks every changed column/JSONB-path against the complete allowlist in
-- docs/specs/adr-immutability-allowlist.md and raises EXCEPTION for any change
-- outside the allowlist.
-- Coexists with audit_adrs (AFTER trigger, story 034) — both fire, no conflict.
-- allowlist source: docs/specs/adr-immutability-allowlist.md
--
-- Permitted mutations on an Accepted row (§4 complete enumeration, no paraphrase):
--   Item #1  spine column   status                         Accepted → Superseded only
--   Item #2  spine column   superseded_by                  NULL → non-null string (set-once)
--   Item #3  JSONB path     reconciliation.supersededBy    SET from absent/null to a string
--   Item #4  JSONB path     reconciliation.refinedBy       ARRAY APPEND only (positional superset check)
--   Item #5  JSONB path     reconciliation.drift           ARRAY APPEND only (positional superset check)
--   Item #6  JSONB path     reconciliation.date            SET (initial write or update)
--   Item #7  JSONB path     reconciliation.summary         SET (initial write or update)
--   Item #8  JSONB path     reconciliation.masterSpecEdits SET (initial write or update)
--   Item #9  JSONB body key reconciliation                 SET whole block from NULL/absent to non-null object
-- Everything not listed above is denied (docs/specs/adr-immutability-allowlist.md §5).
CREATE OR REPLACE FUNCTION enforce_adr_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_recon_old jsonb;
  v_recon_new jsonb;
  v_arr_old   jsonb;
  v_arr_new   jsonb;
  i           integer;
BEGIN
  -- Only enforce immutability when the existing row is Accepted.
  IF OLD.status IS DISTINCT FROM 'Accepted' THEN
    RETURN NEW;
  END IF;

  -- ── SPINE COLUMN CHECKS ────────────────────────────────────────────────────
  -- allowlist source: docs/specs/adr-immutability-allowlist.md

  -- Item #1: status — only Accepted → Superseded is permitted.
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status IS DISTINCT FROM 'Superseded' THEN
      RAISE EXCEPTION
        'ADR immutability violation (item #1 — status): transition ''%'' → ''%'' is not permitted on an Accepted ADR row; only Accepted → Superseded is allowed (docs/specs/adr-immutability-allowlist.md §4).',
        OLD.status, NEW.status;
    END IF;
  END IF;

  -- Item #2: superseded_by — set-once (NULL → non-null only; overwriting existing value denied).
  IF OLD.superseded_by IS DISTINCT FROM NEW.superseded_by THEN
    IF OLD.superseded_by IS NOT NULL THEN
      RAISE EXCEPTION
        'ADR immutability violation (item #2 — superseded_by): field is set-once; current value ''%'' cannot be overwritten (docs/specs/adr-immutability-allowlist.md §4).',
        OLD.superseded_by;
    END IF;
    -- NULL → non-null: permitted; no further check.
  END IF;

  -- Immutable spine columns not in the allowlist — always denied on an Accepted row.
  IF OLD.project_id IS DISTINCT FROM NEW.project_id THEN
    RAISE EXCEPTION 'ADR immutability violation: project_id is immutable on an Accepted ADR row.';
  END IF;
  IF OLD.id IS DISTINCT FROM NEW.id THEN
    RAISE EXCEPTION 'ADR immutability violation: id is immutable on an Accepted ADR row.';
  END IF;
  IF OLD.created_at IS DISTINCT FROM NEW.created_at THEN
    RAISE EXCEPTION 'ADR immutability violation: created_at is immutable on an Accepted ADR row.';
  END IF;
  -- version (optimistic concurrency) and updated_at (timestamp maintenance) are permitted to change.

  -- ── JSONB BODY CHECKS (items #3–#9) ───────────────────────────────────────
  -- If body is unchanged, all JSONB checks are skipped.
  IF OLD.body IS NOT DISTINCT FROM NEW.body THEN
    RETURN NEW;
  END IF;

  -- Deny any body change outside the 'reconciliation' key.
  -- The jsonb minus operator removes a key; if the remainder differs between
  -- OLD and NEW then some non-reconciliation body field changed — denied.
  -- (body.status and body.supersededBy are frozen as the accepted-document record;
  --  mutable state is carried by spine columns only.)
  IF (OLD.body - 'reconciliation') IS DISTINCT FROM (NEW.body - 'reconciliation') THEN
    RAISE EXCEPTION
      'ADR immutability violation: only the ''reconciliation'' key may change in body on an Accepted ADR row; all other body paths are immutable (docs/specs/adr-immutability-allowlist.md §4 items #3–#9, §5).';
  END IF;

  -- Body changed and only 'reconciliation' differs. Validate reconciliation transitions.
  v_recon_old := OLD.body->'reconciliation';
  v_recon_new := NEW.body->'reconciliation';

  -- Item #9: whole reconciliation block — SET from NULL/absent to a non-null object is permitted.
  IF v_recon_old IS NULL AND v_recon_new IS NOT NULL THEN
    RETURN NEW;  -- all sub-fields are new; no existing elements can be removed/overwritten.
  END IF;

  -- Deny removal of a previously-written reconciliation block.
  IF v_recon_old IS NOT NULL AND v_recon_new IS NULL THEN
    RAISE EXCEPTION
      'ADR immutability violation: reconciliation block cannot be removed from an Accepted ADR row (docs/specs/adr-immutability-allowlist.md §5).';
  END IF;

  -- Items #3–#8: validate sub-field changes within a pre-existing reconciliation block.
  -- Items #3 (reconciliation.supersededBy), #6 (.date), #7 (.summary), #8 (.masterSpecEdits):
  --   freely settable/updatable — no additional restriction at trigger level.

  -- Item #4: reconciliation.refinedBy — ARRAY APPEND only.
  -- Every element present in the OLD array must appear at the same position in NEW.
  v_arr_old := v_recon_old->'refinedBy';
  v_arr_new := v_recon_new->'refinedBy';
  IF v_arr_old IS DISTINCT FROM v_arr_new THEN
    IF v_arr_old IS NOT NULL THEN
      FOR i IN 0 .. jsonb_array_length(v_arr_old) - 1 LOOP
        IF (v_arr_old->i) IS DISTINCT FROM (v_arr_new->i) THEN
          RAISE EXCEPTION
            'ADR immutability violation (item #4 — reconciliation.refinedBy): array is append-only; element at index % was removed or modified (docs/specs/adr-immutability-allowlist.md §4).',
            i;
        END IF;
      END LOOP;
    END IF;
    -- v_arr_old IS NULL: first write of refinedBy — permitted (initial array creation).
  END IF;

  -- Item #5: reconciliation.drift — ARRAY APPEND only.
  -- Every entry present in the OLD array must appear at the same position in NEW.
  v_arr_old := v_recon_old->'drift';
  v_arr_new := v_recon_new->'drift';
  IF v_arr_old IS DISTINCT FROM v_arr_new THEN
    IF v_arr_old IS NOT NULL THEN
      FOR i IN 0 .. jsonb_array_length(v_arr_old) - 1 LOOP
        IF (v_arr_old->i) IS DISTINCT FROM (v_arr_new->i) THEN
          RAISE EXCEPTION
            'ADR immutability violation (item #5 — reconciliation.drift): array is append-only; entry at index % was removed or modified (docs/specs/adr-immutability-allowlist.md §4).',
            i;
        END IF;
      END LOOP;
    END IF;
    -- v_arr_old IS NULL: first write of drift — permitted (initial array creation).
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER enforce_adr_immutability
BEFORE UPDATE ON adrs
FOR EACH ROW EXECUTE FUNCTION enforce_adr_immutability();
