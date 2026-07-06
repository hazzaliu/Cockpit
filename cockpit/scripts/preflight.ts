#!/usr/bin/env tsx
// ────────────────────────────────────────────────────────────────────────────
// Release preflight gate (ADR-010, story 029).
//
//   npm run preflight -- --base main [--agent <role>]
//
// Hard Rule: release runs this before EVERY merge or push. Any failure exits
// nonzero — STOP, report, do not override. Checks, in order:
//   1. schema      — every entity file in every registered project parses
//   2. ownership   — branch-vs-base diff obeys the ownership manifest
//   3. git-fresh   — git-state.json reflects the actual repo state
//   4. refs        — cross-links resolve within their own project (ADR-012)
// ────────────────────────────────────────────────────────────────────────────
import { loadAllData, registeredRoots } from "../src/data/load-fs";
import { liveGitMeta } from "../src/data/git-live-core";
import { gitStateStale } from "../src/data/flags";
import { GitStateSchema } from "../src/data/schemas";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runOwnershipCheck } from "./ownership-check";
import { checkRefIntegrity } from "./ref-integrity";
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

let failed = false;
function report(check: string, ok: boolean, reason: string) {
  console.log(`  [${ok ? "PASS" : "FAIL"}] ${check} — ${reason}`);
  if (!ok) failed = true;
}

console.log(`preflight — base ${base}${agent ? `, agent ${agent}` : ""}`);

const companionBase = resolve(process.cwd(), "..");

// 1. schema — the full multi-project dataset, always from the companion base
try {
  const data = loadAllData(companionBase);
  report(
    "schema",
    true,
    `${data.stories.length} stories, ${data.features.length} features, ${data.adrs.length} ADRs, ${data.openQuestions.length} questions, ${data.testPlans.length} test plans — all valid`,
  );
} catch (e) {
  report("schema", false, (e as Error).message);
}

// 2. ownership
try {
  const { files, violations } = runOwnershipCheck(repoRoot, base, agent);
  for (const v of violations) console.error(`         ${v.file} :: ${v.field} — ${v.message}`);
  report(
    "ownership",
    violations.length === 0,
    violations.length === 0
      ? `${files.length} changed entity file(s) clean`
      : `${violations.length} violation(s) across ${files.length} changed file(s)`,
  );
} catch (e) {
  report("ownership", false, (e as Error).message);
}

// 3. git-state freshness — the target repo's own snapshot vs its own live git
// (ADR-013: per-project). Note loadAllData always reads from the companion
// base; the snapshot for the target repo is read directly.
try {
  const live = liveGitMeta(repoRoot);
  const snapPath = join(repoRoot, "docs", "data", "git-state.json");
  const snap = existsSync(snapPath)
    ? GitStateSchema.safeParse(JSON.parse(readFileSync(snapPath, "utf8")))
    : null;
  const stale = gitStateStale(snap?.success ? snap.data : null, live);
  report(
    "git-fresh",
    stale === null,
    stale === null ? `snapshot matches live repo (HEAD ${live.headShort})` : stale.detail,
  );
} catch (e) {
  report("git-fresh", false, (e as Error).message);
}

// 4. referential integrity (ADR-012 — cross-links are intra-project)
try {
  const data = loadAllData(companionBase);
  const refs = checkRefIntegrity(data);
  for (const v of refs)
    console.error(
      `         [${v.project}] ${v.entity} :: ${v.field} → "${v.ref}" does not exist in this project`,
    );
  report(
    "refs",
    refs.length === 0,
    refs.length === 0
      ? "all cross-links resolve within their project"
      : `${refs.length} dangling reference(s)`,
  );
} catch (e) {
  report("refs", false, (e as Error).message);
}

if (failed) {
  console.error("preflight FAILED — STOP. Do not merge or push. Fix the failures and re-run.");
  process.exit(1);
}
console.log("preflight passed.");
