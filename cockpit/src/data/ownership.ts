// ────────────────────────────────────────────────────────────────────────────
// Region-ownership manifest (ADR-010, story 028).
//
// The machine-readable source of truth for WHO may write WHAT in the cockpit
// entity files. The prose tables in the cockpit-* skills mirror this manifest;
// when they disagree, this file wins (the same "schema wins" convention that
// governs entity shape).
//
// Consumed by scripts/validate-ownership.ts (agents self-run it after edits;
// release re-runs it inside `npm run preflight` as the merge hard gate) and
// kept drift-free against the Zod schemas by src/data/ownership.test.ts.
// ────────────────────────────────────────────────────────────────────────────

export type WriterRole =
  "pm" | "architect" | "developer" | "ui-dev" | "dba" | "qa" | "release" | "coordinator" | "human";

export const IMPLEMENTERS: WriterRole[] = ["developer", "ui-dev", "dba"];
const ANY_AGENT: WriterRole[] = [
  "pm",
  "architect",
  "developer",
  "ui-dev",
  "dba",
  "qa",
  "release",
  "coordinator",
];

/** from → to → roles allowed to perform that transition. Missing pair = illegal for everyone. */
export type TransitionMap = Record<string, Record<string, WriterRole[]>>;

export interface EntityOwnership {
  /** Path of the file relative to docs/data/ that this entity type matches. */
  pathPrefix: string;
  /** Top-level field → roles allowed to create or change it. */
  fields: Record<string, WriterRole[]>;
  /** Lifecycle field governed by a transition table instead of simple ownership. */
  transitions?: { field: string; map: TransitionMap; initial: Record<string, WriterRole[]> };
  createdBy: WriterRole[];
}

export const OWNERSHIP: Record<string, EntityOwnership> = {
  story: {
    pathPrefix: "stories/",
    createdBy: ["pm"],
    fields: {
      id: ["pm"],
      featureId: ["pm"],
      title: ["pm"],
      owner: ["pm"],
      epicSource: ["pm"],
      userStory: ["pm"],
      acceptanceCriteria: ["pm"],
      technicalNotes: ["pm"],
      dependencies: ["pm"],
      outOfScope: ["pm"],
      verificationPlan: ["pm"],
      adrRefs: ["pm"],
      revisionLog: ["pm"],
      impl: IMPLEMENTERS,
      qa: ["qa"],
      qaNote: ["qa"],
      qaReport: ["qa"],
    },
    transitions: {
      field: "status",
      initial: { Draft: ["pm"] },
      map: {
        Draft: { Approved: ["pm"], Blocked: ["pm"], Draft: ["pm"] },
        Approved: { "In Progress": IMPLEMENTERS, Draft: ["pm"], Blocked: ["pm"] },
        "In Progress": { "In Review": IMPLEMENTERS, Blocked: [...IMPLEMENTERS, "qa", "pm"] },
        "In Review": { Done: ["qa"], "In Progress": IMPLEMENTERS, Blocked: ["qa"] },
        Blocked: { Approved: ["pm"], "In Progress": IMPLEMENTERS, Draft: ["pm"] },
        Done: {},
      },
    },
  },
  feature: {
    pathPrefix: "features/",
    createdBy: ["pm"],
    fields: {
      id: ["pm"],
      name: ["pm"],
      branch: ["pm"],
      goal: ["pm"],
      adrRefs: ["pm"],
      order: ["pm"],
    },
    transitions: {
      field: "phase",
      initial: { Backlog: ["pm"], Scoping: ["pm"] },
      map: {
        Backlog: { Scoping: ["pm"] },
        Scoping: { "In Progress": IMPLEMENTERS, Backlog: ["pm"] },
        "In Progress": { Done: ["qa", "coordinator"] },
        Done: {},
      },
    },
  },
  adr: {
    pathPrefix: "adrs/",
    createdBy: ["architect"],
    fields: {
      id: ["architect"],
      title: ["architect"],
      date: ["architect"],
      phase: ["architect"],
      context: ["architect"],
      options: ["architect"],
      chosen: ["architect"],
      decision: ["architect"],
      consequences: ["architect"],
      costCapacity: ["architect"],
      reconciliation: ["architect"],
      supersedes: ["architect"],
      supersededBy: ["architect"],
      relatedStoryIds: ["architect"],
      relatedOqIds: ["architect"],
    },
    transitions: {
      field: "status",
      initial: { Proposed: ["architect"], Accepted: ["architect"] },
      map: {
        Proposed: { Accepted: ["architect"] },
        Accepted: { Superseded: ["architect"] },
        Superseded: {},
      },
    },
  },
  question: {
    pathPrefix: "questions/",
    createdBy: ANY_AGENT,
    fields: {
      id: ANY_AGENT,
      title: ANY_AGENT,
      description: ANY_AGENT,
      raisedBy: ANY_AGENT,
      relatedTo: ANY_AGENT,
      humanAnswer: ["human", "coordinator"],
      humanStatus: ["human", "coordinator"],
      resolution: ["coordinator"],
    },
    transitions: {
      field: "status",
      initial: { open: ANY_AGENT },
      map: {
        open: {
          answered: ["human", "coordinator"],
          resolved: ["coordinator"],
          parked: ["coordinator"],
        },
        answered: { resolved: ["coordinator"], open: ["coordinator"] },
        parked: { open: ["coordinator"], resolved: ["coordinator"] },
        resolved: {},
      },
    },
  },
  "test-plan": {
    pathPrefix: "test-plans/",
    createdBy: ["pm"],
    fields: {
      id: ["pm"],
      featureId: ["pm"],
      title: ["pm"],
      steps: ["pm", "architect"], // pm authors; architect may prune/extend instructions at phase end
    },
  },
  "git-state": {
    pathPrefix: "git-state.json",
    createdBy: ["release"],
    fields: {
      generatedAt: ["release"],
      localBranches: ["release"],
      worktreeIssues: ["release"],
    },
  },
};

/** Fields the loader injects at runtime — never on disk, never owned by anyone. */
export const INJECTED_FIELDS = ["projectId"];

export function entityTypeForPath(relPath: string): string | null {
  for (const [type, o] of Object.entries(OWNERSHIP)) {
    if (relPath === o.pathPrefix || relPath.startsWith(o.pathPrefix)) return type;
  }
  return null;
}
