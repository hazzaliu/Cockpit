#!/usr/bin/env tsx
// ────────────────────────────────────────────────────────────────────────────
// Project scaffolder (story 032) — one command onboards a new project.
//
//   npm run init-project -- --id my-app --name "My App" --root ../my-app
//
// Creates the docs/data skeleton, a valid project.json, a CLAUDE.md from the
// template (when absent), a local/ gitignore entry, and appends the project to
// docs/data/projects-registry.json. Idempotent: existing files are never
// overwritten; every item is reported as created or skipped.
// ────────────────────────────────────────────────────────────────────────────
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  copyFileSync,
} from "node:fs";
import { join, resolve, relative } from "node:path";
import { companionRoot, readRegistry } from "../src/data/load-fs";
import { ProjectSchema } from "../src/data/schemas";

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const has = (name: string) => process.argv.includes(`--${name}`);

const id = arg("id");
const name = arg("name") ?? id;
const rootArg = arg("root");
if (!id || !rootArg) {
  console.error('usage: npm run init-project -- --id <id> --name "<name>" --root <path> [--force]');
  process.exit(2);
}

const base = companionRoot();
const projectRoot = resolve(base, rootArg);

// Convention: projects live beside the companion repo. Escaping the shared
// parent directory is usually a typo — require --force to proceed.
const parent = resolve(base, "..");
if (!projectRoot.startsWith(parent) && !has("force")) {
  console.error(
    `refusing: ${projectRoot} is outside the projects parent dir ${parent} (pass --force to override).`,
  );
  process.exit(2);
}

const created: string[] = [];
const skipped: string[] = [];

function ensureDir(p: string) {
  if (existsSync(p)) skipped.push(relative(base, p) + "/");
  else {
    mkdirSync(p, { recursive: true });
    created.push(relative(base, p) + "/");
  }
}
function ensureFile(p: string, content: string) {
  if (existsSync(p)) skipped.push(relative(base, p));
  else {
    writeFileSync(p, content);
    created.push(relative(base, p));
  }
}

// 1. docs/data skeleton
const dataDir = join(projectRoot, "docs", "data");
for (const sub of ["features", "stories", "adrs", "questions", "test-plans", "local"]) {
  ensureDir(join(dataDir, sub));
}

// 2. project.json (validated before writing)
const projectJson = {
  id,
  name,
  slug: id,
  repo: relative(parent, projectRoot),
  description: `${name} — BMAD-managed project.`,
};
const parsed = ProjectSchema.safeParse(projectJson);
if (!parsed.success) {
  console.error(`generated project.json is invalid: ${parsed.error.message}`);
  process.exit(1);
}
ensureFile(join(dataDir, "project.json"), JSON.stringify(projectJson, null, 2) + "\n");

// 3. local/ gitignore entry in the project repo
const gi = join(projectRoot, ".gitignore");
const giLine = "docs/data/local/";
if (existsSync(gi) && readFileSync(gi, "utf8").includes(giLine)) {
  skipped.push(".gitignore entry");
} else {
  appendFileSync(gi, (existsSync(gi) ? "\n" : "") + giLine + "\n");
  created.push(".gitignore entry (docs/data/local/)");
}

// 4. CLAUDE.md from the template (never overwritten)
const claudeMd = join(projectRoot, "CLAUDE.md");
const template = join(base, "CLAUDE.template.md");
if (existsSync(claudeMd)) skipped.push("CLAUDE.md");
else if (existsSync(template)) {
  copyFileSync(template, claudeMd);
  created.push("CLAUDE.md (from CLAUDE.template.md — fill the placeholders via pm)");
} else {
  console.error("warning: CLAUDE.template.md not found in companion root; skipped CLAUDE.md");
}

// 5. registry entry (no duplicates)
const registryPath = join(base, "docs", "data", "projects-registry.json");
const registry = { projects: readRegistry(base) };
if (registry.projects.some((p) => p.id === id)) {
  skipped.push(`registry entry "${id}"`);
} else {
  registry.projects.push({ id, root: relative(base, projectRoot) });
  writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");
  created.push(`registry entry "${id}" → ${relative(base, projectRoot)}`);
}

console.log(`init-project ${id} @ ${relative(base, projectRoot)}`);
for (const c of created) console.log(`  created: ${c}`);
for (const s of skipped) console.log(`  skipped: ${s} (already exists)`);
console.log(
  created.length === 0
    ? "nothing to do — project already scaffolded."
    : "done — the project will appear in the cockpit switcher on next load.",
);
