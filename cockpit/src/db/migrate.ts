/**
 * Migration runner — applies pending Drizzle migrations using the
 * @neondatabase/serverless HTTP driver (ADR-AH-002 Risk 15 / costCapacity).
 *
 * This script intentionally does NOT use `drizzle-kit migrate` (which would
 * fall back to the pg TCP driver). Instead it uses the neon-http adapter so
 * the migration runner connection is stateless and HTTP-based — the same
 * driver mandate as the Vercel API functions.
 *
 * Usage (from cockpit/ directory):
 *   NEON_DATABASE_URL=<direct-url> npm run db:migrate
 *
 * The NEON_DATABASE_URL is pulled from Vercel env via `vercel env pull` into
 * a gitignored temp file and sourced before invoking this script. The temp
 * file must be deleted immediately after use. Never log or print the URL.
 */

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { resolve } from "path";
import { fileURLToPath } from "url";

const url = process.env.NEON_DATABASE_URL;
if (!url) {
  console.error("Error: NEON_DATABASE_URL environment variable is not set.");
  console.error("Pull it via `vercel env pull` before running db:migrate.");
  process.exit(1);
}

const __dirname = fileURLToPath(new URL(".", import.meta.url));
// Migrations folder is two directories up from src/db/ → cockpit/drizzle/
const migrationsFolder = resolve(__dirname, "../../drizzle");

const sql = neon(url);
const db = drizzle(sql);

console.log("Applying pending migrations...");
await migrate(db, { migrationsFolder });
console.log("Migrations applied successfully.");
