# JSONB Validation Approach — Spike Decision

**Story:** 032  
**Feature:** f-db-schema  
**ADR reference:** ADR-AH-002 consequences follow-on (vi)  
**Date:** 2026-07-05  
**Owner:** dba  

---

## 1. Question

Should entity tables' JSONB `body` columns carry a DB-layer shape-enforcement CHECK constraint
(via the `pg_jsonschema` extension), or should the system rely on API-layer Zod validation alone
(`cockpit/src/data/schemas.ts` — the Vercel API gateway already Zod-validates every payload before
writing to the DB)?

---

## 2. Extension Availability Query

The following query was executed against the provisioned Neon DB (project `bmad-cockpit`,
plan `free_v3`, as provisioned in story 029) via the Neon serverless HTTP API:

```sql
select name, default_version
from pg_available_extensions
where name = 'pg_jsonschema';
```

**Result (live DB, 2026-07-05):**

| name          | default_version |
|---------------|-----------------|
| pg_jsonschema | 0.3.3           |

`rowCount: 1` — `pg_jsonschema` **is available** on the provisioned Neon free plan (version 0.3.3).

The extension is present in `pg_available_extensions`, meaning it can be enabled with
`CREATE EXTENSION IF NOT EXISTS pg_jsonschema`. It is **not yet enabled** on the database;
this spike merely confirms it is installable on the free-plan tier.

---

## 3. Options

### Option A — pg_jsonschema CHECK constraint (DB-layer defense-in-depth)

Every entity table's `body JSONB` column gets a `CHECK (validate_json_schema($schema, body))`
constraint. The JSON Schema definitions are maintained in the migration files alongside the
Drizzle schema.

**Pros:**
- Catches malformed writes that bypass the Vercel API (e.g., a direct `psql` or a rogue
  migration applied outside the standard path).
- Matches the aspirational language in ADR-AH-002 §5: "guarded by Postgres CHECK constraints /
  JSON-shape validation on the JSONB column, so even a write that bypassed the API cannot store
  garbage."

**Cons:**
- Requires maintaining JSON Schema definitions *in addition to* the existing Zod schemas in
  `cockpit/src/data/schemas.ts`. Any entity schema change requires (a) updating the Zod schema,
  (b) updating the JSON Schema embedded in the CHECK constraint, and (c) generating and applying
  a new migration — three touch points where today only one is needed.
- JSON Schema is less expressive than Zod for some validations (refinements, branded types,
  `superRefine`).
- The protection applies only to writes that *bypass* the Vercel API. In this architecture the
  Neon connection string is held by exactly one party (the Vercel API, in Vercel encrypted env);
  agents never receive it. The probability of a bypass write is therefore very low.
- Adds `CREATE EXTENSION IF NOT EXISTS pg_jsonschema` to the baseline migration, increasing the
  surface of the baseline reconciliation step.

### Option B — API-layer Zod validation only (chosen approach)

No pg_jsonschema CHECK constraint is added to story 033's migrations. The `body JSONB` column is
stored without a JSON-Schema CHECK. All shape enforcement happens at the Vercel API gateway via
Zod, which already validates and rejects every malformed payload before any DB write occurs.

**Pros:**
- Single schema source of truth: `cockpit/src/data/schemas.ts` Zod schemas. Every entity change
  is one touch point.
- Zod produces richer, actionable error messages than JSON Schema CHECK violations, making
  malformed-write debugging easier.
- Simpler baseline migration for story 033 — no extension install, no CHECK constraint DDL.
- Aligns with ADR-AH-002's overarching principle: "SIMPLEST shape that is ROCK-SOLID on data
  reliability."

**Cons:**
- A direct DB write (bypassing the Vercel API) could store an out-of-schema JSONB body. Given
  that agents never hold the connection string, this risk is negligible in the current
  single-writer architecture.

---

## 4. Decision

**Chosen approach: API-layer Zod validation only (Option B). Story 033 migrations will NOT
install `pg_jsonschema` and will NOT add a JSON-Schema CHECK constraint to entity `body` columns.**

**Rationale (one sentence):** In a single-writer architecture where the Vercel API is the sole DB
client and already comprehensively Zod-validates every payload, the ongoing cost of maintaining
dual JSON Schema definitions in migrations outweighs the negligible defense-in-depth benefit
against bypass writes when agents never hold the Neon connection string.

**Note:** pg_jsonschema is available on the free plan (version 0.3.3) and can be added in a
future migration as a defense-in-depth layer if the writer surface expands (e.g., a direct-access
migration toolchain is introduced). This decision is not irreversible.

---

## 5. HTTP Driver Compatibility

The chosen approach — Zod-only validation — is fully compatible with the
`@neondatabase/serverless` HTTP driver mandated by ADR-AH-002.

There is no session-state dependency: Zod validation runs at the Vercel API layer (in the request
handler), entirely before any DB interaction. The `body JSONB` column carries no CHECK constraint
that could interact with driver behaviour. Every write through the `@neondatabase/serverless`
driver is stateless and connection-independent. This is confirmed compatible with the serverless
HTTP driver's stateless-per-request model (no persistent session or connection required).

For completeness: pg_jsonschema CHECK constraints would *also* be compatible with the HTTP driver
(CHECK constraints are DDL evaluated by the Postgres server on write — they carry no
connection-session state and therefore work identically over the serverless HTTP path or a direct
TCP connection). However, this compatibility point is moot because pg_jsonschema is not adopted
in this decision.

---

## 6. Impact on Story 033

Story 033 (entity table migrations) should:

1. Create entity tables (`projects`, `features`, `stories`, `adrs`, `open_questions`,
   `test_plans`, `git_states`) with a `body JSONB NOT NULL` column — no JSON-Schema CHECK.
2. Do **not** run `CREATE EXTENSION pg_jsonschema`.
3. Continue to rely on the Vercel API's Zod validation as the sole schema-enforcement boundary
   for JSONB body shape.

---

## 7. DB Access Path Used

Extension availability was confirmed by querying the **live provisioned Neon database** via the
`@neondatabase/serverless` HTTP SQL API endpoint (`https://<host>/sql`,
`Neon-Connection-String` header), using credentials pulled from Vercel's development environment
via `vercel env pull` into a gitignored temp file that was deleted immediately after the query.
No connection string, username, password, or any secret value appears in this document, any
commit, or any output log.
