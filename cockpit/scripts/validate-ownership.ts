#!/usr/bin/env tsx
// Region-ownership validator (ADR-010, story 028).
//
//   npm run validate:ownership -- --base main --agent developer   # strict
//   npm run validate:ownership -- --base main                     # audit mode
//
// Agents self-run this after editing entity files. Release re-runs it inside
// `npm run preflight` before any merge or push. Nonzero exit = violation.
import { resolve } from "node:path";
import { runOwnershipCheck } from "./ownership-check";
import { registeredRoots } from "../src/data/load-fs";
import type { WriterRole } from "../src/data/ownership";

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const base = arg("base") ?? "main";
const agent = (arg("agent") as WriterRole | null) ?? null;

/** Resolve --project <id> to a repo root via the registry; --dir overrides.
 *  Default: the companion repo, with a printed notice (story 035). */
function resolveRepoRoot(): string {
  const dir = arg("dir");
  if (dir) return dir;
  const project = arg("project");
  const base = resolve(process.cwd(), "..");
  if (project) {
    const match = registeredRoots(base).find((r) => r.pid === project);
    if (!match) {
      console.error(
        `unknown project "${project}" — registered: ${registeredRoots(base)
          .map((r) => r.pid)
          .join(", ")}`,
      );
      process.exit(2);
    }
    return match.root;
  }
  console.log(`(no --project given — defaulting to the companion repo at ${base})`);
  return base;
}

const repoRoot = resolveRepoRoot();

const { files, violations } = runOwnershipCheck(repoRoot, base, agent);

console.log(
  `ownership check — base ${base}, ${agent ? `agent "${agent}" (strict)` : "audit mode"}`,
);
console.log(`  ${files.length} changed entity file(s) under docs/data/`);

if (violations.length === 0) {
  console.log("  OK — no ownership violations.");
  process.exit(0);
}
for (const v of violations) {
  console.error(`  VIOLATION ${v.file} :: ${v.field} — ${v.message}`);
}
console.error(`  ${violations.length} violation(s).`);
process.exit(1);
