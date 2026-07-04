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
// File-based data loader — multi-project, cross-repo edition.
//
// Each project self-describes via its own `docs/data/project.json`. Entity files
// (features/stories/adrs/questions/test-plans) live in sibling dirs and OMIT
// `projectId` — the loader injects it from the project descriptor.
//
// import.meta.glob patterns MUST be static string literals (Vite limitation).
// Two explicit blocks are required — one per project repo:
//   • claude-agents  →  ../../../docs/data/...         (in-repo, 3 levels up)
//   • budget-master  →  ../../../../budget-master-kilo/docs/data/...  (sibling repo, 4 levels up)
//
// A project whose globs return empty (e.g. sibling repo absent on another
// machine) contributes nothing and never throws. Malformed JSON still fails
// loudly with its file path (parseOrThrow).
//
// git-state.json is loaded per project (ADR-005 phase 2) and regenerated on
// every dev-server start by scripts/git-state.mjs (predev hook).
//
// Export surface is unchanged — all downstream routes import from this module.
// ────────────────────────────────────────────────────────────────────────────

// ── claude-agents globs ──────────────────────────────────────────────────────
const ca_projectMods = import.meta.glob("../../../docs/data/project.json", { eager: true });
const ca_featureMods = import.meta.glob("../../../docs/data/features/*.json", { eager: true });
const ca_storyMods = import.meta.glob("../../../docs/data/stories/*.json", { eager: true });
const ca_adrMods = import.meta.glob("../../../docs/data/adrs/*.json", { eager: true });
const ca_questionMods = import.meta.glob("../../../docs/data/questions/*.json", { eager: true });
const ca_testPlanMods = import.meta.glob("../../../docs/data/test-plans/*.json", { eager: true });
const ca_gitStateMods = import.meta.glob("../../../docs/data/git-state.json", { eager: true });

// ── budget-master-kilo globs (sibling repo) ───────────────────────────────────
const bm_projectMods = import.meta.glob("../../../../budget-master-kilo/docs/data/project.json", {
  eager: true,
});
const bm_featureMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/features/*.json",
  { eager: true },
);
const bm_storyMods = import.meta.glob("../../../../budget-master-kilo/docs/data/stories/*.json", {
  eager: true,
});
const bm_adrMods = import.meta.glob("../../../../budget-master-kilo/docs/data/adrs/*.json", {
  eager: true,
});
const bm_questionMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/questions/*.json",
  { eager: true },
);
const bm_testPlanMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/test-plans/*.json",
  { eager: true },
);
const bm_gitStateMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/git-state.json",
  { eager: true },
);

// ── family-hub globs (sibling repo) ──────────────────────────────────────────
const fh_projectMods = import.meta.glob("../../../../family-hub/docs/data/project.json", {
  eager: true,
});
const fh_featureMods = import.meta.glob("../../../../family-hub/docs/data/features/*.json", {
  eager: true,
});
const fh_storyMods = import.meta.glob("../../../../family-hub/docs/data/stories/*.json", {
  eager: true,
});
const fh_adrMods = import.meta.glob("../../../../family-hub/docs/data/adrs/*.json", {
  eager: true,
});
const fh_questionMods = import.meta.glob("../../../../family-hub/docs/data/questions/*.json", {
  eager: true,
});
const fh_testPlanMods = import.meta.glob("../../../../family-hub/docs/data/test-plans/*.json", {
  eager: true,
});
const fh_gitStateMods = import.meta.glob("../../../../family-hub/docs/data/git-state.json", {
  eager: true,
});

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

// Inject projectId into entity rows. Takes an explicit pid so each project
// injects its own id rather than a shared module-level constant.
function withPid<T>(rows: T[], pid: string): (T & { projectId: string })[] {
  return rows.map((r) => ({ projectId: pid, ...(r as object) }) as T & { projectId: string });
}

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

// ────────────────────────────────────────────────────────────────────────────
// Load each project. A graceful-degrade wrapper returns the empty array /
// null sentinel when a project's glob set is absent (sibling repo not cloned).
// ────────────────────────────────────────────────────────────────────────────

function loadProject(projectMods: Record<string, unknown>): Project | null {
  if (Object.keys(projectMods).length === 0) return null;
  return valsValidated<Project>(projectMods, ProjectSchema, "Project")[0] ?? null;
}

const caProject = loadProject(ca_projectMods);
const bmProject = loadProject(bm_projectMods);
const fhProject = loadProject(fh_projectMods);

const caPid = caProject?.id ?? "claude-agents";
const bmPid = bmProject?.id ?? "budget-master";
const fhPid = fhProject?.id ?? "family-hub";

// ────────────────────────────────────────────────────────────────────────────
// Exported collections — concatenate both projects, claude-agents first.
// ────────────────────────────────────────────────────────────────────────────

export const projects: Project[] = [
  ...(caProject ? [caProject] : []),
  ...(bmProject ? [bmProject] : []),
  ...(fhProject ? [fhProject] : []),
];

export const features: Feature[] = [
  ...withPid(valsValidated<Feature>(ca_featureMods, FeatureSchema, "Feature"), caPid),
  ...withPid(valsValidated<Feature>(bm_featureMods, FeatureSchema, "Feature"), bmPid),
  ...withPid(valsValidated<Feature>(fh_featureMods, FeatureSchema, "Feature"), fhPid),
].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || byId(a, b));

export const stories: Story[] = [
  ...withPid(valsValidated<Story>(ca_storyMods, StorySchema, "Story"), caPid),
  ...withPid(valsValidated<Story>(bm_storyMods, StorySchema, "Story"), bmPid),
  ...withPid(valsValidated<Story>(fh_storyMods, StorySchema, "Story"), fhPid),
].sort(byId);

export const adrs: Adr[] = [
  ...withPid(valsValidated<Adr>(ca_adrMods, AdrSchema, "Adr"), caPid),
  ...withPid(valsValidated<Adr>(bm_adrMods, AdrSchema, "Adr"), bmPid),
  ...withPid(valsValidated<Adr>(fh_adrMods, AdrSchema, "Adr"), fhPid),
].sort(byId);

export const openQuestions: OpenQuestion[] = [
  ...withPid(
    valsValidated<OpenQuestion>(ca_questionMods, OpenQuestionSchema, "OpenQuestion"),
    caPid,
  ),
  ...withPid(
    valsValidated<OpenQuestion>(bm_questionMods, OpenQuestionSchema, "OpenQuestion"),
    bmPid,
  ),
  ...withPid(
    valsValidated<OpenQuestion>(fh_questionMods, OpenQuestionSchema, "OpenQuestion"),
    fhPid,
  ),
].sort(byId);

export const testPlans: TestPlan[] = [
  ...withPid(valsValidated<TestPlan>(ca_testPlanMods, TestPlanSchema, "TestPlan"), caPid),
  ...withPid(valsValidated<TestPlan>(bm_testPlanMods, TestPlanSchema, "TestPlan"), bmPid),
  ...withPid(valsValidated<TestPlan>(fh_testPlanMods, TestPlanSchema, "TestPlan"), fhPid),
];

// Per-project git snapshots (ADR-005 phase 2, delivered). Regenerated on every
// `npm run dev` by scripts/git-state.mjs (predev hook); the release agent also
// refreshes its own project's file at cycle boundaries. Absent or invalid
// files resolve to null for that project.
function loadGitState(mods: Record<string, unknown>): GitState | null {
  const mod = Object.values(mods)[0] as { default?: unknown } | undefined;
  const raw = mod?.default ?? mod;
  if (!raw) return null;
  const result = GitStateSchema.safeParse(raw);
  return result.success ? result.data : null;
}

const gitStates: Record<string, GitState | null> = {
  [caPid]: loadGitState(ca_gitStateMods),
  [bmPid]: loadGitState(bm_gitStateMods),
  [fhPid]: loadGitState(fh_gitStateMods),
};

export function gitStateForProject(projectId: string): GitState | null {
  return gitStates[projectId] ?? null;
}

// Back-compat single-project export (claude-agents), kept for callers that
// predate per-project snapshots.
export const gitState: GitState | null = gitStates[caPid];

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
