import type { Adr, Feature, OpenQuestion, Project, Story, TestPlan } from "./types";
import {
  AdrSchema,
  FeatureSchema,
  GitStateSchema,
  OpenQuestionSchema,
  ProjectSchema,
  StorySchema,
  TestPlanSchema,
  type GitState,
} from "./schemas";
import type { ZodTypeAny, ZodError } from "zod";

// ────────────────────────────────────────────────────────────────────────────
// File-based data loader (replaces the former hardcoded seed).
//
// The cockpit reads its data from the repo's `docs/data/` tree, NOT from this
// module. Each project self-describes via `docs/data/project.json`; entity files
// (features/stories/adrs/questions/test-plans) live in sibling dirs and OMIT
// `projectId` — the loader injects it from the project descriptor. This is the
// dogfood form (a single in-repo project: claude-agents).
//
// Multi-project across repos (story 011, ADR-005) swaps these in-repo globs for a
// registry-driven fs loader that aggregates each project's `docs/data/` dir and
// injects `projectId` per dir — behind this exact same export interface, so no
// view changes. The export names here are the stable contract every route imports.
// ────────────────────────────────────────────────────────────────────────────

const projectMods = import.meta.glob("../../../docs/data/project.json", { eager: true });
const featureMods = import.meta.glob("../../../docs/data/features/*.json", { eager: true });
const storyMods = import.meta.glob("../../../docs/data/stories/*.json", { eager: true });
const adrMods = import.meta.glob("../../../docs/data/adrs/*.json", { eager: true });
const questionMods = import.meta.glob("../../../docs/data/questions/*.json", { eager: true });
const testPlanMods = import.meta.glob("../../../docs/data/test-plans/*.json", { eager: true });
const gitStateMods = import.meta.glob("../../../docs/data/git-state.json", { eager: true });

// ────────────────────────────────────────────────────────────────────────────
// Validation helper — parses with a zod schema and throws with file path on
// failure so invalid data is never silently swallowed.
// ────────────────────────────────────────────────────────────────────────────

function parseOrThrow<T>(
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

function valsValidated<T>(
  mods: Record<string, unknown>,
  schema: ZodTypeAny,
  entityName: string,
): T[] {
  return Object.entries(mods).map(([filePath, m]) => {
    const raw = (m as { default?: unknown }).default ?? m;
    return parseOrThrow<T>(schema, raw, filePath, entityName);
  });
}

const project = valsValidated<Project>(projectMods, ProjectSchema, "Project")[0];
const PID = project?.id ?? "unknown";

// Inject projectId (entity files are project-agnostic on disk).
function withPid<T>(rows: T[]): (T & { projectId: string })[] {
  return rows.map((r) => ({ projectId: PID, ...(r as object) }) as T & { projectId: string });
}

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

export const projects: Project[] = project ? [project] : [];

export const features: Feature[] = withPid(
  valsValidated<Feature>(featureMods, FeatureSchema, "Feature"),
).sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || byId(a, b));

export const stories: Story[] = withPid(valsValidated<Story>(storyMods, StorySchema, "Story")).sort(
  byId,
);

export const adrs: Adr[] = withPid(valsValidated<Adr>(adrMods, AdrSchema, "Adr")).sort(byId);

export const openQuestions: OpenQuestion[] = withPid(
  valsValidated<OpenQuestion>(questionMods, OpenQuestionSchema, "OpenQuestion"),
).sort(byId);

export const testPlans: TestPlan[] = withPid(
  valsValidated<TestPlan>(testPlanMods, TestPlanSchema, "TestPlan"),
);

// Single-object git snapshot written by the release agent. Absent or invalid
// files resolve to null (panels fall back to empty arrays) rather than throwing.
export const gitState: GitState | null = (() => {
  const mod = Object.values(gitStateMods)[0] as { default?: unknown } | undefined;
  const raw = mod?.default ?? mod;
  if (!raw) return null;
  const result = GitStateSchema.safeParse(raw);
  return result.success ? result.data : null;
})();

// ────────────────────────────────────────────────────────────────────────────
// Helpers (unchanged interface)
// ────────────────────────────────────────────────────────────────────────────
export function featureById(id: string) {
  return features.find((f) => f.id === id);
}
export function adrById(id: string) {
  return adrs.find((a) => a.id === id);
}
export function storyById(id: string) {
  return stories.find((s) => s.id === id);
}
export function projectById(id: string) {
  return projects.find((p) => p.id === id);
}
export function featureIdsForProject(projectId: string): Set<string> {
  return new Set(features.filter((f) => f.projectId === projectId).map((f) => f.id));
}
