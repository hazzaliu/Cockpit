#!/usr/bin/env node
// ────────────────────────────────────────────────────────────────────────────
// Pre-dev git-state refresh — runs automatically via the `predev` npm hook.
//
// For every known project repo (same set as the import.meta.glob blocks in
// src/data/seed.ts) this script:
//   1. Sanity-parses every docs/data/**/*.json so a malformed file fails HERE
//      with a clear path+error instead of as an opaque SSR 500 at first render.
//   2. Regenerates docs/data/git-state.json from live git: local branches
//      (ahead/behind/merged), remote branches (merged), worktree issues, and
//      feature-JSON ↔ branch cross-checks. This is what feeds the cockpit
//      Overview panels, so the Overview is always a fresh snapshot on dev start.
//
// A missing sibling repo is skipped silently (matches the loader's graceful
// degrade). A failed `git fetch` (offline) degrades to local-only data and is
// recorded via fetchOk:false rather than failing the dev server.
// ────────────────────────────────────────────────────────────────────────────
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Keep in sync with the glob blocks in src/data/seed.ts.
const PROJECTS = [
  { id: "claude-agents", root: resolve(__dirname, "../..") },
  { id: "budget-master", root: resolve(__dirname, "../../../budget-master-kilo") },
  { id: "family-hub", root: resolve(__dirname, "../../../family-hub") },
];

const ENTITY_DIRS = ["features", "stories", "adrs", "questions", "test-plans"];

function git(root, args, opts = {}) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    timeout: opts.timeout ?? 15_000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

// ── 1. JSON sanity pass ──────────────────────────────────────────────────────
function checkJson(root, projectId) {
  const dataDir = join(root, "docs/data");
  const files = [join(dataDir, "project.json")];
  for (const d of ENTITY_DIRS) {
    const dir = join(dataDir, d);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (f.endsWith(".json")) files.push(join(dir, f));
    }
  }
  const errors = [];
  for (const f of files) {
    if (!existsSync(f)) continue;
    try {
      JSON.parse(readFileSync(f, "utf8"));
    } catch (e) {
      errors.push(`  ${projectId}: ${f}\n    ${e.message}`);
    }
  }
  return errors;
}

// ── 2. Git snapshot ──────────────────────────────────────────────────────────
function mainBranch(root) {
  try {
    const head = git(root, ["symbolic-ref", "refs/remotes/origin/HEAD"]);
    return head.replace("refs/remotes/origin/", "");
  } catch {
    return "main";
  }
}

function parseTrack(track) {
  // "[ahead 2, behind 1]" | "[ahead 2]" | "[behind 1]" | "[gone]" | ""
  const ahead = /ahead (\d+)/.exec(track);
  const behind = /behind (\d+)/.exec(track);
  return { ahead: ahead ? Number(ahead[1]) : 0, behind: behind ? Number(behind[1]) : 0 };
}

function branchSet(root, args) {
  try {
    return new Set(
      git(root, args)
        .split("\n")
        .map((l) => l.replace(/^[*+ ]+/, "").trim())
        .filter(Boolean),
    );
  } catch {
    return new Set();
  }
}

function snapshot(root) {
  let fetchOk = true;
  try {
    git(root, ["fetch", "--prune", "--quiet", "origin"], { timeout: 20_000 });
  } catch {
    fetchOk = false; // offline or no remote — degrade to local-only data
  }

  const main = mainBranch(root);
  const current = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const mergedLocal = branchSet(root, ["branch", "--merged", main]);
  const mergedRemote = branchSet(root, ["branch", "-r", "--merged", main]);

  const FMT = "%(refname:short)|%(upstream:track)|%(subject)|%(committerdate:relative)";
  const localBranches = git(root, ["for-each-ref", "refs/heads", `--format=${FMT}`])
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, track, subject, when] = line.split("|");
      const { ahead, behind } = parseTrack(track);
      return {
        name,
        current: name === current,
        ahead,
        behind,
        lastCommit: subject,
        when,
        merged: name !== main && mergedLocal.has(name),
      };
    });

  const remoteBranches = git(root, ["for-each-ref", "refs/remotes/origin", `--format=${FMT}`])
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, , subject, when] = line.split("|");
      return { name, lastCommit: subject, when, merged: mergedRemote.has(name) };
    })
    // "origin" (no slash) is the HEAD symref's short name, not a branch.
    .filter(
      (b) => b.name.includes("/") && b.name !== `origin/${main}` && !b.name.endsWith("/HEAD"),
    );

  const worktreeIssues = [];

  // Dirty working tree — ignore this script's own output file, which is
  // regenerated on every dev start and committed by release at cycle ends.
  const dirtyLines = git(root, ["status", "--porcelain"])
    .split("\n")
    .filter((l) => l.trim() && !l.includes("docs/data/git-state.json"));
  if (dirtyLines.length > 0) {
    worktreeIssues.push({
      kind: "uncommitted",
      label: `Uncommitted changes on ${current}`,
      detail: `${dirtyLines.length} file(s) modified or untracked — commit or stash before release operations.`,
    });
  }

  // Stray / locked worktrees beyond the primary checkout
  try {
    const wt = git(root, ["worktree", "list", "--porcelain"]);
    const entries = wt.split("\n\n").filter(Boolean);
    for (const entry of entries.slice(1)) {
      const path = /^worktree (.+)$/m.exec(entry)?.[1] ?? "unknown";
      const locked = /^locked/m.test(entry);
      worktreeIssues.push({
        kind: "worktree",
        label: `Extra worktree${locked ? " (locked)" : ""}`,
        detail: `${path} — verify it is intentional; crashed sessions leave these behind.`,
      });
    }
  } catch {
    // worktree subcommand unavailable — skip
  }

  // Feature JSON ↔ branch cross-check
  const featuresDir = join(root, "docs/data/features");
  const localNames = new Set(localBranches.map((b) => b.name));
  const remoteNames = new Set(remoteBranches.map((b) => b.name.replace(/^origin\//, "")));
  const declaredBranches = new Set();
  if (existsSync(featuresDir)) {
    for (const f of readdirSync(featuresDir).filter((f) => f.endsWith(".json"))) {
      try {
        const feature = JSON.parse(readFileSync(join(featuresDir, f), "utf8"));
        if (feature.branch && feature.branch !== main) declaredBranches.add(feature.branch);
        // Only In Progress features must have a live branch; Backlog/Scoping
        // features legitimately declare branches that don't exist yet.
        if (feature.phase === "In Progress" && feature.branch && feature.branch !== main) {
          if (!localNames.has(feature.branch) && !remoteNames.has(feature.branch)) {
            worktreeIssues.push({
              kind: "branch-mismatch",
              label: `Feature ${feature.id ?? f} declares missing branch`,
              detail: `branch "${feature.branch}" (phase ${feature.phase}) exists neither locally nor on origin.`,
            });
          }
        }
      } catch {
        // parse errors already reported by the JSON sanity pass
      }
    }
  }
  for (const b of localBranches) {
    if (b.name === main || b.merged) continue;
    if (!declaredBranches.has(b.name)) {
      worktreeIssues.push({
        kind: "stale",
        label: `Unmerged branch with no feature: ${b.name}`,
        detail:
          "No non-Done feature JSON declares this branch — review whether it is abandoned work.",
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    fetchOk,
    localBranches,
    remoteBranches,
    worktreeIssues,
  };
}

// ── Main ─────────────────────────────────────────────────────────────────────
const jsonErrors = [];
for (const p of PROJECTS) {
  if (!existsSync(join(p.root, "docs/data"))) continue; // sibling absent — skip
  jsonErrors.push(...checkJson(p.root, p.id));
}
if (jsonErrors.length > 0) {
  console.error("✖ Malformed cockpit data JSON — fix before starting the dev server:\n");
  console.error(jsonErrors.join("\n"));
  process.exit(1);
}

for (const p of PROJECTS) {
  if (!existsSync(join(p.root, "docs/data"))) continue;
  try {
    const state = snapshot(p.root);
    writeFileSync(join(p.root, "docs/data/git-state.json"), JSON.stringify(state, null, 2) + "\n");
    const stale =
      state.localBranches.filter((b) => b.merged).length +
      state.remoteBranches.filter((b) => b.merged).length;
    console.log(
      `✓ ${p.id}: git-state refreshed — ${state.localBranches.length} local, ` +
        `${state.remoteBranches.length} remote branch(es), ${stale} stale (merged), ` +
        `${state.worktreeIssues.length} issue(s)${state.fetchOk ? "" : " [offline — fetch skipped]"}`,
    );
  } catch (e) {
    console.warn(
      `⚠ ${p.id}: could not refresh git-state (${e.message}) — panels will show the last snapshot`,
    );
  }
}
