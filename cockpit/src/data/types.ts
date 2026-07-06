export type Phase = "Backlog" | "Scoping" | "In Progress" | "Done";
export type StoryStatus = "Draft" | "Approved" | "In Progress" | "In Review" | "Done" | "Blocked";
export type QaVerdict = "none" | "Approved" | "Needs Changes" | "Blocked";
export type AdrStatus = "Proposed" | "Accepted" | "Superseded";
export type OqStatus = "open" | "answered" | "resolved" | "parked";
export type StepResult = "pass" | "fail" | "blocked" | null;
export type Agent = "pm" | "architect" | "developer" | "ui-dev" | "dba" | "qa" | "release" | "code";

export interface Project {
  id: string;
  name: string;
  slug: string;
  repo: string;
  description: string;
  accent?: string;
}

export interface Feature {
  id: string;
  projectId: string;
  name: string;
  branch: string;
  phase: Phase;
  goal: string;
  adrRefs: string[];
  /** Display order within a project (F1, F2, …). */
  order?: number;
}

export interface Story {
  id: string;
  projectId: string;
  featureId: string;
  title: string;
  owner: Agent;
  status: StoryStatus;
  qa: QaVerdict;
  qaNote: string;
  adrRefs: string[];
  epicSource: string;
  userStory: string;
  acceptanceCriteria: { text: string }[];
  technicalNotes: string;
  dependencies: string[];
  outOfScope: string;
  verificationPlan: { command: string; checks: string }[];
  /**
   * Free-form implementation block. Keys vary wildly across stories and
   * projects (see schemas.ts: `impl: z.record(z.unknown())`). The renderer in
   * stories.tsx must tolerate any shape — do not assume canonical keys here.
   */
  impl?: Record<string, unknown>;
  qaReport?: {
    verdict: QaVerdict;
    confidence: string;
    perAc: { ac: string; evidence: string }[];
    fixRequests: string[];
  };
  revisionLog: { date: string; change: string; reason: string }[];
}

export interface Adr {
  id: string;
  projectId: string;
  title: string;
  status: AdrStatus;
  date: string;
  phase: string;
  context: string;
  options: {
    label: "A" | "B" | "C";
    summary: string;
    pros: string[];
    cons: string[];
  }[];
  chosen: "A" | "B" | "C";
  decision: string;
  consequences: string;
  costCapacity?: string;
  reconciliation?: {
    drift: { designed: string; built: string; resolution: string }[];
  };
  supersedes?: string;
  supersededBy?: string;
  relatedStoryIds: string[];
  relatedOqIds: string[];
}

export interface OpenQuestion {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: OqStatus;
  raisedBy: Agent | "coordinator";
  relatedTo: { label: string; href?: string }[];
  resolution?: string;
  humanAnswer?: string;
  humanStatus?: OqStatus;
}

export interface TestStep {
  label: string;
  instruction: string;
  result: StepResult;
  comment?: string;
}

export interface TestPlan {
  id: string;
  projectId: string;
  featureId: string;
  title: string;
  steps: TestStep[];
}
