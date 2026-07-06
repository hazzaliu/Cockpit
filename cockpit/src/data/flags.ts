// ────────────────────────────────────────────────────────────────────────────
// Staleness / forgotten-ritual flag rules (ADR-011, story 030).
//
// Pure functions over loaded entities + live git metadata. The dashboard
// renders whatever these return — "the dashboard nags" so nobody has to
// remember. Client-safe: no node imports.
// ────────────────────────────────────────────────────────────────────────────
import type { Adr, Feature, OpenQuestion, Story } from "./types";
import type { GitState } from "./schemas";
import type { LiveGit } from "./git-live-core";

export interface Flag {
  kind: "stale-git-state" | "unreconciled-adr" | "unresolved-answer" | "awaiting-qa";
  label: string;
  detail: string;
  /** Route path the flag links to. */
  href: string;
}

/** Snapshot is stale when live HEAD isn't the recorded tip of the current branch,
 *  or a live branch has commits newer than the snapshot's generatedAt. */
export function gitStateStale(snapshot: GitState | null, live: LiveGit): Flag | null {
  if (!snapshot) {
    return {
      kind: "stale-git-state",
      label: "No git snapshot",
      detail: "git-state.json is missing or invalid — release writes it at cycle boundaries.",
      href: "/",
    };
  }
  // NOTE: snapshot lastCommit holds a human-readable message (not a sha) and
  // "when" is relative text — only branch names, current-branch, and
  // generatedAt are reliable comparison signals.
  const recordedCurrent = snapshot.localBranches.find((b) => b.current);
  if (recordedCurrent && recordedCurrent.name !== live.currentBranch) {
    return {
      kind: "stale-git-state",
      label: "Git snapshot is stale",
      detail: `Snapshot has ${recordedCurrent.name} checked out, but the repo is now on ${live.currentBranch}. Release should rewrite git-state.json.`,
      href: "/",
    };
  }
  // generatedAt may be date-only; treat it as end-of-day so same-day commits
  // after the snapshot don't false-positive.
  const snapTime =
    snapshot.generatedAt.length <= 10
      ? Date.parse(`${snapshot.generatedAt}T23:59:59Z`)
      : Date.parse(snapshot.generatedAt);
  const newer = live.branches.filter((b) => Date.parse(b.whenIso) > snapTime);
  if (Number.isFinite(snapTime) && newer.length > 0) {
    return {
      kind: "stale-git-state",
      label: "Git snapshot is stale",
      detail: `Branch ${newer[0].name} has commits newer than the snapshot (${snapshot.generatedAt}).`,
      href: "/",
    };
  }
  const liveNames = new Set(live.branches.map((b) => b.name));
  const missing = live.branches.filter(
    (b) => !snapshot.localBranches.some((s) => s.name === b.name),
  );
  const gone = snapshot.localBranches.filter((s) => !liveNames.has(s.name));
  if (missing.length > 0 || gone.length > 0) {
    return {
      kind: "stale-git-state",
      label: "Git snapshot is stale",
      detail:
        missing.length > 0
          ? `Branch ${missing[0].name} exists but is not in the snapshot.`
          : `Snapshot lists ${gone[0].name}, which no longer exists.`,
      href: "/",
    };
  }
  return null;
}

/** Done features whose referenced Accepted ADRs have no reconciliation block. */
export function unreconciledDoneFeatures(features: Feature[], adrs: Adr[]): Flag[] {
  const adrById = new Map(adrs.map((a) => [a.id, a]));
  const flags: Flag[] = [];
  for (const f of features) {
    if (f.phase !== "Done") continue;
    const missing = f.adrRefs.filter((id) => {
      const adr = adrById.get(id);
      return adr && adr.status === "Accepted" && !adr.reconciliation;
    });
    if (missing.length > 0) {
      flags.push({
        kind: "unreconciled-adr",
        label: `${f.name}: reconciliation missing`,
        detail: `Feature is Done but ${missing.join(", ")} ha${missing.length === 1 ? "s" : "ve"} no reconciliation block — the architect's phase-end pass looks skipped.`,
        href: "/decisions",
      });
    }
  }
  return flags;
}

/** The single source of truth for a question's effective state — the human's
 *  in-browser status wins over the committed one. Used by BOTH the Overview
 *  count strip and the flag rules so they can never disagree (story 035). */
export function effectiveQuestionStatus(q: OpenQuestion): OpenQuestion["status"] {
  return q.humanStatus ?? q.status;
}

/** Questions a human already answered that no one formalized. */
export function unresolvedAnswers(questions: OpenQuestion[]): Flag[] {
  return questions
    .filter((q) => q.status === "open" && (q.humanAnswer?.trim() || q.humanStatus === "answered"))
    .map((q) => ({
      kind: "unresolved-answer" as const,
      label: `${q.id} answered but still open`,
      detail: `A human answer exists but the coordinator hasn't formalized a resolution ("parse answers").`,
      href: "/questions",
    }));
}

/** Stories sitting in review with no QA verdict. */
export function awaitingQa(stories: Story[]): Flag[] {
  return stories
    .filter((s) => s.status === "In Review" && s.qa === "none")
    .map((s) => ({
      kind: "awaiting-qa" as const,
      label: `Story ${s.id} awaits QA`,
      detail: `"${s.title}" is In Review with no verdict.`,
      href: "/stories",
    }));
}

export function collectFlags(args: {
  features: Feature[];
  adrs: Adr[];
  questions: OpenQuestion[];
  stories: Story[];
  gitState: GitState | null;
  live: LiveGit | null;
}): Flag[] {
  const flags: Flag[] = [];
  if (args.live) {
    const stale = gitStateStale(args.gitState, args.live);
    if (stale) flags.push(stale);
  }
  flags.push(...unreconciledDoneFeatures(args.features, args.adrs));
  flags.push(...unresolvedAnswers(args.questions));
  flags.push(...awaitingQa(args.stories));
  return flags;
}
