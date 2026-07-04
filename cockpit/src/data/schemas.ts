import { z } from "zod";

// ────────────────────────────────────────────────────────────────────────────
// Enum schemas (mirror the union types in types.ts)
// ────────────────────────────────────────────────────────────────────────────

export const PhaseSchema = z.enum(["Backlog", "Scoping", "In Progress", "Done"]);

export const StoryStatusSchema = z.enum([
  "Draft",
  "Approved",
  "In Progress",
  "In Review",
  "Done",
  "Blocked",
]);

export const QaVerdictSchema = z.enum(["none", "Approved", "Needs Changes", "Blocked"]);

export const AdrStatusSchema = z.enum(["Proposed", "Accepted", "Superseded"]);

export const OqStatusSchema = z.enum(["open", "answered", "resolved", "parked"]);

export const StepResultSchema = z.enum(["pass", "fail", "blocked"]).nullable();

export const AgentSchema = z.enum([
  "pm",
  "architect",
  "developer",
  "ui-dev",
  "dba",
  "qa",
  "release",
  "code",
]);

// ────────────────────────────────────────────────────────────────────────────
// Entity schemas
// ────────────────────────────────────────────────────────────────────────────

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  repo: z.string(),
  description: z.string(),
  accent: z.string().optional(),
});

export const FeatureSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(), // may be injected by the loader
  name: z.string(),
  branch: z.string(),
  phase: PhaseSchema,
  goal: z.string(),
  adrRefs: z.array(z.string()),
  order: z.number().optional(),
});

export const StorySchema = z.object({
  id: z.string(),
  featureId: z.string(),
  projectId: z.string().optional(), // may be injected by the loader
  title: z.string(),
  owner: AgentSchema,
  status: StoryStatusSchema,
  qa: QaVerdictSchema,
  qaNote: z.string(),
  adrRefs: z.array(z.string()),
  epicSource: z.string(),
  userStory: z.string(),
  acceptanceCriteria: z.array(z.object({ text: z.string() })),
  technicalNotes: z.string(),
  dependencies: z.array(z.string()),
  outOfScope: z.string(),
  verificationPlan: z.array(z.object({ command: z.string(), checks: z.string() })),
  impl: z.record(z.unknown()).optional(),
  qaReport: z
    .object({
      verdict: QaVerdictSchema,
      confidence: z.string(),
      perAc: z.array(z.object({ ac: z.string(), evidence: z.string() })),
      fixRequests: z.array(z.string()),
    })
    .optional(),
  revisionLog: z.array(z.object({ date: z.string(), change: z.string(), reason: z.string() })),
});

export const AdrOptionSchema = z.object({
  label: z.enum(["A", "B", "C"]),
  summary: z.string(),
  pros: z.array(z.string()),
  cons: z.array(z.string()),
});

export const AdrSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(), // may be injected by the loader
  title: z.string(),
  status: AdrStatusSchema,
  date: z.string(),
  phase: z.string(),
  context: z.string(),
  options: z.array(AdrOptionSchema),
  chosen: z.enum(["A", "B", "C"]),
  decision: z.string(),
  consequences: z.string(),
  costCapacity: z.string().optional(),
  reconciliation: z
    .object({
      // Optional header fields present in fuller reconciliation blocks
      date: z.string().optional(),
      summary: z.string().optional(),
      masterSpecEdits: z.string().optional(),
      supersededBy: z.string().nullable().optional(),
      refinedBy: z.array(z.string()).optional(),
      drift: z.array(
        z.object({
          // "aspect" is optional (some drift items omit it)
          aspect: z.string().optional(),
          designed: z.string(),
          // "built" and "asBuilt" are both in use across ADR files
          built: z.string().optional(),
          asBuilt: z.string().optional(),
          resolution: z.string(),
        }),
      ),
    })
    .optional(),
  supersedes: z.string().optional(),
  supersededBy: z.string().optional(),
  relatedStoryIds: z.array(z.string()),
  relatedOqIds: z.array(z.string()),
});

export const OpenQuestionSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(), // may be injected by the loader
  title: z.string(),
  description: z.string(),
  status: OqStatusSchema,
  raisedBy: z.union([AgentSchema, z.literal("coordinator")]),
  relatedTo: z.array(z.object({ label: z.string(), href: z.string().optional() })),
  resolution: z.string().optional(),
  humanAnswer: z.string().optional(),
  humanStatus: OqStatusSchema.optional(),
});

export const TestStepSchema = z.object({
  label: z.string(),
  instruction: z.string(),
  result: StepResultSchema,
  comment: z.string().optional(),
});

export const TestPlanSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(), // may be injected by the loader
  featureId: z.string(),
  title: z.string(),
  steps: z.array(TestStepSchema),
});

// ────────────────────────────────────────────────────────────────────────────
// Git state — a single object snapshot written by the release agent into
// docs/data/git-state.json (not a collection like the entity files above).
// ────────────────────────────────────────────────────────────────────────────

export const GitStateSchema = z.object({
  generatedAt: z.string(),
  // false when `git fetch` failed during the predev refresh (offline) — remote
  // data reflects the last successful fetch. Absent in legacy snapshots.
  fetchOk: z.boolean().optional(),
  localBranches: z.array(
    z.object({
      name: z.string(),
      ahead: z.number(),
      behind: z.number(),
      lastCommit: z.string(),
      when: z.string(),
      current: z.boolean().optional(),
      // merged into main but still exists → stale, flagged in the Overview
      merged: z.boolean().optional(),
    }),
  ),
  // Remote branches other than main (e.g. "origin/feat/x"). Absent in legacy
  // snapshots written before the predev refresh script existed.
  remoteBranches: z
    .array(
      z.object({
        name: z.string(),
        lastCommit: z.string(),
        when: z.string(),
        merged: z.boolean().optional(),
      }),
    )
    .optional(),
  worktreeIssues: z.array(
    z.object({
      kind: z.enum(["stray-commit", "uncommitted", "stale", "worktree", "branch-mismatch"]),
      label: z.string(),
      detail: z.string(),
    }),
  ),
});

export type GitState = z.infer<typeof GitStateSchema>;
