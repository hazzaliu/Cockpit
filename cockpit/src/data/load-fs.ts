// ────────────────────────────────────────────────────────────────────────────
// Node-only, registry-driven data loader (ADR-011, story 031).
//
// Replaces the hardcoded import.meta.glob blocks that previously lived in
// seed.ts. Project roots come from docs/data/projects-registry.json in the
// companion repo — adding a project is one registry entry, no source edit.
//
// NEVER import this from client components — it uses node:fs. Consumers:
//   • src/server/load-data.ts   (server fn feeding the root route loader)
//   • scripts/preflight.ts      (schema check inside the release gate)
//   • test files                (schema validation suite)
//
// Validation semantics are unchanged from seed.ts: every file must pass its
// Zod schema (parseOrThrow names the offending file); projectId is injected
// at load time and never stored on disk; a registered-but-absent repo
// contributes nothing (graceful degrade).
// ────────────────────────────────────────────────────────────────────────────
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ZodTypeAny, ZodError } from "zod";
import type { Adr, Feature, OpenQuestion, Project, Story, TestPlan } from "./types";
import {
  AdrSchema,
  FeatureSchema,
  GitStateSchema,
  OpenQuestionSchema,
  ProjectSchema,
  StorySchema,
  TestPlanSchema,
} from "./schemas";
import type { CockpitData } from "./data-context";

export interface RegistryEntry {
  id: string;
  root: string; // relative to the companion repo root
}

/** Companion repo root — the parent of cockpit/ (cwd for dev, preview, scripts, tests). */
export function companionRoot(): string {
  return resolve(process.cwd(), "..");
}

export function readRegistry(base: string = companionRoot()): RegistryEntry[] {
  const p = join(base, "docs", "data", "projects-registry.json");
  if (!existsSync(p)) return [{ id: "claude-agents", root: "." }];
  const raw = JSON.parse(readFileSync(p, "utf8")) as { projects?: RegistryEntry[] };
  if (!Array.isArray(raw.projects) || raw.projects.length === 0) {
    throw new Error(`Invalid projects registry at ${p}: expected { projects: [...] }`);
  }
  return raw.projects;
}

export function parseOrThrow<T>(
  schema: ZodTypeAny,
  raw: unknown,
  filePath: string,
  entityName: string,
): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const err = result.error as ZodError;
    throw new Error(`Invalid ${entityName} in ${filePath}: ${err.message}`);
  }
  return result.data as T;
}

function readJson(filePath: string): unknown {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch (e) {
    throw new Error(`Unreadable JSON in ${filePath}: ${(e as Error).message}`);
  }
}

function loadDir<T>(dir: string, schema: ZodTypeAny, entityName: string): T[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => parseOrThrow<T>(schema, readJson(join(dir, f)), join(dir, f), entityName));
}

function withPid<T>(rows: T[], pid: string): (T & { projectId: string })[] {
  return rows.map((r) => ({ projectId: pid, ...(r as object) }) as T & { projectId: string });
}

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

/** Load every registered project's docs/data. Registered-but-absent roots contribute nothing. */
export function loadAllData(base: string = companionRoot()): CockpitData {
  const projects: Project[] = [];
  const features: Feature[] = [];
  const stories: Story[] = [];
  const adrs: Adr[] = [];
  const openQuestions: OpenQuestion[] = [];
  const testPlans: TestPlan[] = [];

  for (const entry of readRegistry(base)) {
    const dataDir = join(resolve(base, entry.root), "docs", "data");
    if (!existsSync(dataDir)) continue; // graceful degrade — repo not cloned here

    const projectFile = join(dataDir, "project.json");
    const project = existsSync(projectFile)
      ? parseOrThrow<Project>(ProjectSchema, readJson(projectFile), projectFile, "Project")
      : null;
    if (project) projects.push(project);
    const pid = project?.id ?? entry.id;

    features.push(
      ...withPid(loadDir<Feature>(join(dataDir, "features"), FeatureSchema, "Feature"), pid),
    );
    stories.push(...withPid(loadDir<Story>(join(dataDir, "stories"), StorySchema, "Story"), pid));
    adrs.push(...withPid(loadDir<Adr>(join(dataDir, "adrs"), AdrSchema, "Adr"), pid));
    openQuestions.push(
      ...withPid(
        loadDir<OpenQuestion>(join(dataDir, "questions"), OpenQuestionSchema, "OpenQuestion"),
        pid,
      ),
    );
    testPlans.push(
      ...withPid(loadDir<TestPlan>(join(dataDir, "test-plans"), TestPlanSchema, "TestPlan"), pid),
    );
  }

  features.sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || byId(a, b));
  stories.sort(byId);
  adrs.sort(byId);
  openQuestions.sort(byId);

  // Per-project git snapshots (ADR-013): each project's release writes
  // docs/data/git-state.json in ITS OWN repo at its cycle boundaries.
  const gitStates: CockpitData["gitStates"] = {};
  let companionProjectId = "";
  for (const entry of readRegistry(base)) {
    const rootDir = resolve(base, entry.root);
    const dataDir = join(rootDir, "docs", "data");
    if (!existsSync(dataDir)) continue;
    const projectFile = join(dataDir, "project.json");
    const pid = existsSync(projectFile)
      ? ((readJson(projectFile) as { id?: string }).id ?? entry.id)
      : entry.id;
    if (entry.root === ".") companionProjectId = pid;
    const gitStateFile = join(dataDir, "git-state.json");
    if (existsSync(gitStateFile)) {
      const result = GitStateSchema.safeParse(readJson(gitStateFile));
      gitStates[pid] = result.success ? result.data : null;
    } else {
      gitStates[pid] = null;
    }
  }
  const gitState = companionProjectId ? (gitStates[companionProjectId] ?? null) : null;

  return {
    projects,
    features,
    stories,
    adrs,
    openQuestions,
    testPlans,
    gitState,
    gitStates,
    companionProjectId,
  };
}

/** Registered roots that exist on disk, with their resolved project ids. */
export function registeredRoots(base: string = companionRoot()): { pid: string; root: string }[] {
  const out: { pid: string; root: string }[] = [];
  for (const entry of readRegistry(base)) {
    const rootDir = resolve(base, entry.root);
    const dataDir = join(rootDir, "docs", "data");
    if (!existsSync(dataDir)) continue;
    const projectFile = join(dataDir, "project.json");
    const pid = existsSync(projectFile)
      ? ((JSON.parse(readFileSync(projectFile, "utf8")) as { id?: string }).id ?? entry.id)
      : entry.id;
    out.push({ pid, root: rootDir });
  }
  return out;
}
