/**
 * Drizzle Kit configuration (story 033).
 *
 * ADR-AH-002 Risk 15 / costCapacity: the migration runner MUST use the
 * @neondatabase/serverless HTTP driver — NOT the pg TCP driver and NOT the
 * pooled PgBouncer endpoint. This config is consumed by `drizzle-kit generate`
 * (which needs no DB connection) and supplies the schema/out paths that
 * `src/db/migrate.ts` (our neon-http migrator) also respects.
 *
 * NEVER use `db:push` — only versioned migrations (CLAUDE.md Hard Rule 5).
 */

import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // NEON_DATABASE_URL must be the direct (unpooled) Neon connection string.
    // Pull it via `vercel env pull` into a gitignored temp file before running
    // db:generate or db:migrate. Never commit this value.
    url: process.env.NEON_DATABASE_URL!,
  },
});
