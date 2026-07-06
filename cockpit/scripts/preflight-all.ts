#!/usr/bin/env tsx
// ────────────────────────────────────────────────────────────────────────────
// Blast-radius gate (story 036).
//
//   npm run preflight-all
//
// Live symlinks propagate template changes to EVERY consuming project
// instantly — including breaking ones. Before pushing companion-repo changes
// that touch cockpit/src/data/, cockpit/scripts/, agents/, skills/, or
// bmad-workflow.md, release runs this: for every registered project root that
// exists, it validates schemas, referential integrity, and (best effort,
// where a snapshot exists) git-state freshness. Per-project PASS/FAIL table;
// any failure exits nonzero — STOP, do not push.
// ────────────────────────────────────────────────────────────────────────────
import { resolve } from "node:path";
import { loadAllData, registeredRoots, companionRoot } from "../src/data/load-fs";
import { liveGitMeta } from "../src/data/git-live-core";
import { gitStateStale } from "../src/data/flags";
import { checkRefIntegrity } from "./ref-integrity";

const base = companionRoot();
let failed = false;

console.log("preflight-all — validating every registered project against the current template");

// Schema + refs run over the merged dataset once (per-file errors name the
// project via the path), then are attributed per project for the table.
let data: ReturnType<typeof loadAllData> | null = null;
let schemaError = "";
try {
  data = loadAllData(base);
} catch (e) {
  schemaError = (e as Error).message;
}
const refs = data ? checkRefIntegrity(data) : [];

const rows: { project: string; schema: string; refs: string; gitFresh: string }[] = [];
for (const { pid, root } of registeredRoots(base)) {
  // schema: an exception during loadAllData names the offending file; attribute
  // it to the project whose root the path falls under.
  const schemaCell = schemaError
    ? schemaError.includes(resolve(root))
      ? `FAIL — ${schemaError.slice(0, 100)}`
      : "not reached (another project failed to load)"
    : "PASS";

  const projectRefs = refs.filter((r) => r.project === pid);
  const refsCell =
    projectRefs.length === 0
      ? "PASS"
      : `FAIL — ${projectRefs.length} dangling ref(s): ${projectRefs
          .slice(0, 3)
          .map((r) => `${r.entity}.${r.field}→${r.ref}`)
          .join(", ")}`;

  let gitCell = "—";
  try {
    const live = liveGitMeta(root);
    const snap = data?.gitStates[pid] ?? null;
    if (snap === null) gitCell = "no snapshot yet (flagged in cockpit, not fatal here)";
    else {
      const stale = gitStateStale(snap, live);
      gitCell = stale === null ? "PASS" : `FAIL — ${stale.detail.slice(0, 90)}`;
    }
  } catch {
    gitCell = "not a git checkout (skipped)";
  }

  const rowFailed =
    schemaCell.startsWith("FAIL") || refsCell.startsWith("FAIL") || gitCell.startsWith("FAIL");
  if (rowFailed || schemaError) failed = failed || rowFailed || !!schemaError;
  rows.push({ project: pid, schema: schemaCell, refs: refsCell, gitFresh: gitCell });
}

for (const r of rows) {
  console.log(`  ${r.project}`);
  console.log(`    schema:    ${r.schema}`);
  console.log(`    refs:      ${r.refs}`);
  console.log(`    git-fresh: ${r.gitFresh}`);
}

if (failed) {
  console.error(
    "preflight-all FAILED — a registered project does not validate against the current template. STOP: do not push template changes.",
  );
  process.exit(1);
}
console.log(
  "preflight-all passed — every registered project validates against the current template.",
);
