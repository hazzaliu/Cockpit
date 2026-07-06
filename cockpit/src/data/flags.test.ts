// @vitest-environment node
import { describe, it, expect } from "vitest";
import { gitStateStale, unreconciledDoneFeatures, unresolvedAnswers, awaitingQa } from "./flags";
import type { Adr, Feature, OpenQuestion, Story } from "./types";
import type { GitState } from "./schemas";
import type { LiveGit } from "./git-live-core";

const live = (over: Partial<LiveGit> = {}): LiveGit => ({
  generatedAt: "2026-07-06T12:00:00Z",
  headShort: "abc1234",
  currentBranch: "main",
  branches: [
    { name: "main", lastCommit: "abc1234", whenIso: "2026-07-06T10:00:00Z", current: true },
  ],
  ...over,
});

const snapshot = (over: Partial<GitState> = {}): GitState => ({
  generatedAt: "2026-07-06T11:00:00Z",
  localBranches: [
    { name: "main", ahead: 0, behind: 0, lastCommit: "abc1234", when: "today", current: true },
  ],
  worktreeIssues: [],
  ...over,
});

describe("gitStateStale", () => {
  it("null when snapshot matches live", () => {
    expect(gitStateStale(snapshot(), live())).toBeNull();
  });
  it("flags a missing snapshot", () => {
    expect(gitStateStale(null, live())?.kind).toBe("stale-git-state");
  });
  it("flags the repo sitting on a branch the snapshot doesn't have checked out", () => {
    const f = gitStateStale(snapshot(), live({ currentBranch: "feat/other" }));
    expect(f?.label).toMatch(/stale/i);
  });
  it("tolerates same-day commits when generatedAt is date-only", () => {
    const f = gitStateStale(
      snapshot({ generatedAt: "2026-07-06" }),
      live({
        branches: [
          { name: "main", lastCommit: "abc1234", whenIso: "2026-07-06T22:00:00Z", current: true },
        ],
      }),
    );
    expect(f).toBeNull();
  });
  it("flags commits newer than generatedAt", () => {
    const f = gitStateStale(
      snapshot({ generatedAt: "2026-07-01T00:00:00Z" }),
      live({
        branches: [
          { name: "main", lastCommit: "abc1234", whenIso: "2026-07-05T00:00:00Z", current: true },
        ],
      }),
    );
    expect(f).not.toBeNull();
  });
  it("flags branches missing from the snapshot", () => {
    const f = gitStateStale(
      snapshot(),
      live({
        branches: [
          { name: "main", lastCommit: "abc1234", whenIso: "2026-07-06T10:00:00Z", current: true },
          {
            name: "feat/new",
            lastCommit: "eee1111",
            whenIso: "2026-07-06T09:00:00Z",
            current: false,
          },
        ],
      }),
    );
    expect(f?.detail).toContain("feat/new");
  });
});

const feature = (over: Partial<Feature>): Feature => ({
  id: "f-x",
  projectId: "p1",
  name: "X",
  branch: "feat/x",
  phase: "Done",
  goal: "",
  adrRefs: ["ADR-001"],
  ...over,
});
const adr = (over: Partial<Adr>): Adr =>
  ({
    id: "ADR-001",
    projectId: "p1",
    title: "t",
    status: "Accepted",
    date: "2026-01-01",
    phase: "p",
    context: "",
    options: [],
    chosen: "A",
    decision: "",
    consequences: "",
    relatedStoryIds: [],
    relatedOqIds: [],
    ...over,
  }) as Adr;

describe("unreconciledDoneFeatures", () => {
  it("flags a Done feature whose Accepted ADR lacks reconciliation", () => {
    expect(unreconciledDoneFeatures([feature({})], [adr({})])).toHaveLength(1);
  });
  it("clean when the ADR has a reconciliation block", () => {
    expect(
      unreconciledDoneFeatures([feature({})], [adr({ reconciliation: { drift: [] } })]),
    ).toHaveLength(0);
  });
  it("ignores features not Done and ADRs not Accepted", () => {
    expect(unreconciledDoneFeatures([feature({ phase: "In Progress" })], [adr({})])).toHaveLength(
      0,
    );
    expect(unreconciledDoneFeatures([feature({})], [adr({ status: "Proposed" })])).toHaveLength(0);
  });
});

const oq = (over: Partial<OpenQuestion>): OpenQuestion =>
  ({
    id: "OQ-001",
    projectId: "p1",
    title: "t",
    description: "",
    status: "open",
    raisedBy: "pm",
    relatedTo: [],
    ...over,
  }) as OpenQuestion;

describe("unresolvedAnswers", () => {
  it("flags open questions with a human answer", () => {
    expect(unresolvedAnswers([oq({ humanAnswer: "yes, do it" })])).toHaveLength(1);
  });
  it("clean when resolved or unanswered", () => {
    expect(unresolvedAnswers([oq({})])).toHaveLength(0);
    expect(unresolvedAnswers([oq({ status: "resolved", humanAnswer: "done" })])).toHaveLength(0);
  });
});

const story = (over: Partial<Story>): Story =>
  ({
    id: "042",
    projectId: "p1",
    featureId: "f-x",
    title: "t",
    owner: "developer",
    status: "In Review",
    qa: "none",
    qaNote: "",
    adrRefs: [],
    epicSource: "",
    userStory: "",
    acceptanceCriteria: [],
    technicalNotes: "",
    dependencies: [],
    outOfScope: "",
    verificationPlan: [],
    revisionLog: [],
    ...over,
  }) as Story;

describe("awaitingQa", () => {
  it("flags In Review stories with no verdict", () => {
    expect(awaitingQa([story({})])).toHaveLength(1);
  });
  it("clean once QA has ruled or story moved on", () => {
    expect(awaitingQa([story({ qa: "Approved" })])).toHaveLength(0);
    expect(awaitingQa([story({ status: "Done", qa: "Approved" })])).toHaveLength(0);
  });
});
