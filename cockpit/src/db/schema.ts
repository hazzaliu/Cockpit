/**
 * Drizzle ORM schema for BMAD entity tables (story 033).
 *
 * Data model: hybrid spine + JSONB (ADR-AH-002 §2).
 * - Composite primary key: (project_id, id) — cross-project id collision prevention.
 * - Typed relational spine columns for filter/join targets (AC4).
 * - `body JSONB NOT NULL` — shape validated at API layer by Zod (story 032 decision).
 * - No pg_jsonschema CHECK constraints (story 032: Zod-only validation chosen).
 *
 * Table creation order respects: projects first (foundational), then all referencing tables.
 */

import { bigserial, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

// ─── Shared column factories ────────────────────────────────────────────────

/** Composite PK spine present on every entity table. */
const spineBase = {
  project_id: text("project_id").notNull(),
  id: text("id").notNull(),
  version: integer("version").notNull().default(1),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  body: jsonb("body").notNull(),
};

// ─── projects (foundational — everything conceptually references project_id) ─

export const projects = pgTable(
  "projects",
  {
    ...spineBase,
    /** Display-scoped slug for human-readable project prefixes (ADR-AH-002 §12). */
    slug: text("slug"),
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── features ───────────────────────────────────────────────────────────────

export const features = pgTable(
  "features",
  {
    ...spineBase,
    /** Filter/join target: Backlog | Scoping | In Progress | Done. */
    phase: text("phase"),
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── stories ────────────────────────────────────────────────────────────────

export const stories = pgTable(
  "stories",
  {
    ...spineBase,
    /** Filter/join target: Draft | Approved | In Progress | In Review | Done | Blocked. */
    status: text("status"),
    /** Filter/join target: links the story to its parent feature id. */
    feature_id: text("feature_id"),
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── adrs ───────────────────────────────────────────────────────────────────

export const adrs = pgTable(
  "adrs",
  {
    ...spineBase,
    /** Filter/join target: Proposed | Accepted | Superseded. */
    status: text("status"),
    /**
     * Authoritative forward pointer to the superseding ADR id (story 035).
     * Set-once: NULL until supersession, then set to the superseding ADR id.
     * Relational spine column per adr-immutability-allowlist.md §2 (allowlist item #2).
     * Mirrors body.supersededBy (JSONB) but queryable without extraction.
     */
    superseded_by: text("superseded_by"),
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── open_questions ──────────────────────────────────────────────────────────

export const open_questions = pgTable(
  "open_questions",
  {
    ...spineBase,
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── test_plans ──────────────────────────────────────────────────────────────

export const test_plans = pgTable(
  "test_plans",
  {
    ...spineBase,
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── git_states ──────────────────────────────────────────────────────────────

export const git_states = pgTable(
  "git_states",
  {
    ...spineBase,
  },
  (table) => [primaryKey({ columns: [table.project_id, table.id] })],
);

// ─── audit_log ───────────────────────────────────────────────────────────────
// Append-only. Populated exclusively by the record_entity_audit() trigger on
// each of the 7 entity tables (ADR-AH-002 §6). No FK to entity tables — rows
// must survive entity deletion. No triggers on this table (AC4).

export const audit_log = pgTable("audit_log", {
  id: bigserial("id", { mode: "bigint" }).primaryKey(),
  entity_type: text("entity_type").notNull(),
  entity_id: text("entity_id").notNull(),
  project_id: text("project_id").notNull(),
  actor: text("actor"),
  operation: text("operation").notNull(),
  before_body: jsonb("before_body"),
  after_body: jsonb("after_body"),
  recorded_at: timestamp("recorded_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
