# ADR Immutability Allowlist

**Document status:** Authoritative spec (do not edit without a superseding story)
**Story:** 031
**Feature:** f-db-schema
**ADR refs:** ADR-AH-002 §5 (concurrency/immutability), Risk 6
**Date authored:** 2026-07-05

---

## 1. Purpose

This document is the **complete, authoritative allowlist** of every permitted mutation to an ADR
row whose `status` column value is `Accepted`. It is the contract against which the DB-level
immutability trigger (story 035) and its CI test (story 044) must be authored. Nothing is
implied; every permitted operation is enumerated explicitly, with rationale.

ADR-AH-002 §5 noted that the earlier two-item paraphrase of the allowlist was already internally
inconsistent: the real supersession flow touches at least four distinct locations, two of which
carry the name `supersededBy` but occupy different positions in the schema and carry different
semantics. That inconsistency is already visible in the live ADR corpus (see §3). This document
resolves it and provides the precise specification the trigger implementation requires.

**Trigger story:** 035 (implement the DB trigger, authored from this spec)
**CI test story:** 044 (author the immutability trigger test from §4 of this document)

---

## 2. Schema Surface

The canonical schema is `AdrSchema` in `cockpit/src/data/schemas.ts`. In the DB hybrid model
(ADR-AH-002 §2), a thin relational spine carries indexed/filterable columns, and the full entity
body is stored in a JSONB `body` column. The relevant fields:

**Relational spine columns (UPDATE checked at column level by the trigger):**

| Spine column | Zod type in AdrSchema | Notes |
|---|---|---|
| `status` | `z.enum(["Proposed", "Accepted", "Superseded"])` | The primary immutability gate; trigger fires on every UPDATE to an Accepted row |
| `supersededBy` | `z.string().optional()` | Top-level field; authoritative forward pointer to the superseding ADR (see §3) |

**JSONB body sub-fields (the trigger inspects path-level changes inside the `body` column):**

| JSONB path | Zod type | Notes |
|---|---|---|
| `reconciliation` | `z.object({...}).optional()` | The whole reconciliation block; may be absent initially |
| `reconciliation.date` | `z.string().optional()` | Date of the reconciliation event |
| `reconciliation.summary` | `z.string().optional()` | Human-readable narrative of the reconciliation |
| `reconciliation.masterSpecEdits` | `z.string().optional()` | Records edits to the master spec document |
| `reconciliation.supersededBy` | `z.string().nullable().optional()` | Contextual copy of the superseding ADR id within the reconciliation narrative |
| `reconciliation.refinedBy` | `z.array(z.string()).optional()` | Array of ADR ids that refine (but do not supersede) this ADR |
| `reconciliation.drift` | `z.array(z.object({...}))` | Array of drift entries; required within `reconciliation` if the block is present |

All other AdrSchema fields (`id`, `title`, `date`, `phase`, `context`, `options`, `chosen`,
`decision`, `consequences`, `costCapacity`, `supersedes`, `relatedStoryIds`,
`relatedOqIds`, and every other JSONB path) are **immutable** once a row reaches `Accepted`
status.

---

## 3. Reconciling the Two `supersededBy` Locations

### 3.1 The inconsistency in the live corpus

Two distinct fields carry the name `supersededBy` on an ADR entity:

| Location | Schema path | Zod type | DB storage |
|---|---|---|---|
| Top-level | `AdrSchema.supersededBy` | `z.string().optional()` | Relational spine column |
| Inside reconciliation | `AdrSchema.reconciliation.supersededBy` | `z.string().nullable().optional()` | JSONB body path |

The live ADR corpus already uses both inconsistently across files:

- **`docs/data/adrs/ADR-005.json`** sets the top-level `supersededBy: "ADR-AH-002"` AND
  `reconciliation.supersededBy: "ADR-AH-002"` — same value, duplicated in both locations.
  This is the redundancy the trigger spec must handle.
- **`docs/data/adrs/ADR-AH-002.json`** sets `reconciliation.refinedBy: ["ADR-AH-003"]` within
  its reconciliation block but has neither a top-level `supersededBy` nor a
  `reconciliation.supersededBy` — because ADR-AH-002 was refined, not superseded; it remains
  Accepted. This is the live example of the `refinedBy` pattern.

### 3.2 Resolution: top-level `supersededBy` is the authoritative field

**The top-level `supersededBy` spine column is the authoritative forward pointer for the
supersession relationship.** This is the field the trigger, cockpit queries, and inter-ADR JOIN
lookups must use.

Rationale:
1. It is a relational spine column, queryable without JSONB extraction, indexable, and legible in
   a simple `WHERE superseded_by IS NOT NULL` or JOIN condition.
2. The DB trigger inspects spine columns at the column level; reading a spine column is cheaper and
   less error-prone than extracting a JSONB path.
3. `reconciliation.supersededBy` (JSONB) is a contextual copy within the human-readable
   reconciliation narrative — it documents the supersession in prose form, not as a machine
   pointer.
4. The Zod type difference reinforces this: the spine `supersededBy` is `z.string().optional()`
   (once set it is a non-null string), while `reconciliation.supersededBy` is
   `z.string().nullable().optional()` (may be null, tracking an explicit "not superseded"
   state in narrative context).

### 3.3 Whether both may be set in the same update

**Yes — and both should be set together in a supersession write.** The pattern in
`ADR-005.json` (both fields set to the same value) is the canonical form. A supersession write
sets all of the following in a single atomic transaction:

1. `status` spine column: `Accepted → Superseded`
2. `supersededBy` spine column (top-level): from NULL to the superseding ADR id
3. `reconciliation.supersededBy` (JSONB): from absent/null to the same superseding ADR id

The trigger must permit all three to change simultaneously in one UPDATE. The API layer is
responsible for enforcing that a supersession write includes all three atomically; the trigger
only verifies that every changed field appears in the allowlist.

**Constraint on value equality:** if `reconciliation.supersededBy` is set, it must equal the
top-level `supersededBy` value. The trigger does **not** enforce value equality between the two
fields (that is an application/API Zod validation concern). The trigger only permits the write to
proceed.

**Setting `reconciliation.supersededBy` without the spine field** is structurally permitted by
the trigger (JSONB reconciliation paths are writable) but produces an inconsistent state. The API
must reject such a partial write.

---

## 4. Permitted Mutations on an Accepted ADR Row

The table below is the **complete allowlist**. Every item listed is permitted. Everything not
listed is denied (see §5).

| # | Target | Column / JSONB path | Permitted operation | Rationale |
|---|---|---|---|---|
| 1 | Spine column | `status` | Transition `Accepted → Superseded` only | Primary supersession marker; the only permitted status change on an Accepted row. All other status transitions (`Accepted → Proposed`, `Accepted → Accepted`) are denied. |
| 2 | Spine column | `supersededBy` (top-level) | SET from NULL to a non-null string | Authoritative forward pointer naming the superseding ADR. Set-once: the trigger must deny any write that changes `supersededBy` from one non-null value to another. |
| 3 | JSONB body path | `reconciliation.supersededBy` | SET from absent/null to a string | Contextual copy of the superseding ADR id within the reconciliation narrative block. Not the authoritative pointer (that is #2). Must match #2 in value (enforced at the API layer). |
| 4 | JSONB body path | `reconciliation.refinedBy` | ARRAY APPEND — add one or more new ADR ids | An Accepted ADR may be refined by a later ADR while remaining Accepted (no status change). The `refinedBy` array is append-only: existing elements may not be removed or overwritten. Live example: ADR-AH-002 after ADR-AH-003 was accepted. |
| 5 | JSONB body path | `reconciliation.drift` | ARRAY APPEND — add one or more drift entry objects | Drift entries record discrepancies between designed and as-built state. Appending a new entry is the one permitted content-edit to a reconciliation block on an Accepted ADR. Existing drift entries are immutable; no removals or overwrites. |
| 6 | JSONB body path | `reconciliation.date` | SET (initial write or update) | Date of the reconciliation event; may be set when a reconciliation block is first added or updated as a block is amended. |
| 7 | JSONB body path | `reconciliation.summary` | SET (initial write or update) | Human-readable narrative of the reconciliation event; may be set or updated when a reconciliation block is added or extended. |
| 8 | JSONB body path | `reconciliation.masterSpecEdits` | SET (initial write or update) | Records edits made to the master-spec document as part of the reconciliation; may be set or updated. |
| 9 | JSONB body (whole block) | `reconciliation` | SET from NULL/absent to a non-null object | Adding a reconciliation block to an ADR row that previously had none. Sub-field writes #3–#8 are subsumed by this: an entirely new reconciliation object is a single permitted JSONB write. |

### Implementation notes for the trigger author (story 035)

- **Items 1 and 2** change spine columns. The trigger must check OLD vs NEW at the column level
  without JSONB extraction.
- **Items 3–9** all modify the `body` JSONB column. The trigger must distinguish between a JSONB
  write that touches only paths within `reconciliation.*` (permitted) and one that modifies any
  JSONB path outside `reconciliation` (denied). A JSONB diff of OLD vs NEW body should confirm
  that every changed key path is within `reconciliation`.
- **Combined writes:** items 1 + 2 + 3 frequently occur together (supersession write). Items 4 or
  5 may occur together with items 6–8 (reconciliation block amendment). The trigger must permit
  any valid combination of items from the allowlist within a single UPDATE.
- **Independent gates:** the spine-column gate (#1, #2) and the JSONB-path gate (#3–#9) are
  independent. An UPDATE that changes only `reconciliation.*` with no spine column change is
  permitted. An UPDATE that transitions `status → Superseded` while also amending reconciliation
  fields is permitted. An UPDATE that changes any non-listed spine column alongside permitted
  changes is still denied in full.
- **`refinedBy` and `drift` append-only check:** for items 4 and 5, the trigger must verify that
  the NEW array is a superset of the OLD array (every OLD element is present at the same position
  in NEW). A write that removes or reorders existing elements is denied.

---

## 5. Deny-All Statement

**Everything not listed in §4 is denied. All other updates to an Accepted ADR row are refused by
the trigger.**

This includes, without limitation:

- Any change to the `id`, `projectId`, `title`, `date`, `phase`, `context`, `options`, `chosen`,
  `decision`, `consequences`, `costCapacity`, `supersedes`, `relatedStoryIds`, or `relatedOqIds`
  fields — all are immutable once a row reaches `Accepted` status.
- Any status transition other than `Accepted → Superseded`; in particular `Accepted → Proposed`
  is denied.
- Setting `supersededBy` (top-level spine) when it is already non-null — the field is set-once.
  Overwrites of an existing supersededBy value are denied.
- Removing elements from `reconciliation.refinedBy` — the array is append-only.
- Removing elements from `reconciliation.drift` — each drift entry is permanent once appended.
- Replacing or reordering existing elements in `reconciliation.refinedBy` or
  `reconciliation.drift`.
- Writing to any JSONB body path outside `reconciliation.*` (even a no-op write that sets a
  field to its existing value is denied to eliminate ambiguity).
- Setting `reconciliation.supersededBy` without also setting the top-level `supersededBy` spine
  column is structurally permitted by the trigger but semantically incomplete; the API is
  responsible for enforcing the atomic three-field supersession write.

The trigger raises an exception for any denied UPDATE. There is no silent no-op fallback: a
denied write produces a hard error that the API surfaces to the calling CLI and agent.

---

## 6. Application Layer vs. Trigger Responsibilities

The trigger (story 035) enforces the structural allowlist. The API layer (stories 036–038)
enforces additional semantic constraints that are impractical to express in a trigger:

| Constraint | Enforced by |
|---|---|
| Every changed field is in the §4 allowlist | DB trigger (story 035) |
| `reconciliation.supersededBy` matches the top-level `supersededBy` value | API / Zod validation |
| A supersession write sets all three of `status`, top-level `supersededBy`, and `reconciliation.supersededBy` atomically | API transaction |
| `supersededBy` references an ADR id that exists in the `adrs` table | API (existence check; or a FK if one is added) |
| Optimistic version check (UPDATE rejected if version does not match) | API optimistic-concurrency layer (ADR-AH-002 §5) |

---

## 7. CI Test Contract (story 044)

The immutability trigger CI test (ADR-AH-002 §11b) is authored from §4. For each row in the §4
allowlist:
- Attempt the permitted operation against a fixture Accepted ADR row and assert the UPDATE
  succeeds.
- Attempt a variation that changes a field not in the allowlist and assert the trigger raises an
  exception.

The two `supersededBy` locations (#2 and #3) must each have their own positive test case (setting
each in isolation and together) and their own negative test case (attempting to overwrite a
non-null top-level `supersededBy`; attempting to change a field adjacent to `reconciliation`
while leaving `reconciliation` unchanged).

Tenant-isolation (§11a) and migration-parity (§11c) tests are separate stories and are not gated
on this document.
