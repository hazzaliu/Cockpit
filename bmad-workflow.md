# BMAD Workflow (governs the main chat thread)

> This document is the **shared, generic** BMAD governance, maintained centrally in the
> `claude-agents` repo and pulled into each project via `@import`. Do not add project-specific
> facts here — those belong in the importing project's own `CLAUDE.md`. Changes made here
> propagate to every project on its next session.

This project uses BMAD (Breakthrough Method of Agile AI-driven Development): no code is written
without an approved spec to implement from. The main chat thread coordinates the pipeline;
specialist subagents (installed at user scope in `~/.claude/agents/`, resolved from the canonical
companion repo at `~/Documents/Projects/claude-agents` via a `~/.claude/bmad` symlink) do the
actual work.

## Pipeline

For any non-trivial feature:

1. **PRD** — invoke `pm` to draft `docs/specs/PRD.md`. STOP and surface for user approval.
2. **Architecture**
   - **2a. Phase-start ADR (before each phase's stories are sharded).** Invoke `architect` to produce the phase's ADR(s) in `docs/data/adrs/` — one JSON file per major decision (id format: `ADR-NNN`; Option A/B/C → Chosen). A phase ADR introducing recurring/metered operations includes a `costCapacity` field (produced with the `infra-cost-guard` skill); this is the cost gate, now per phase. The ADR set is the canonical architecture record — there is no separate master spec file. STOP for user approval of the phase ADR(s).
3. **Story sharding** — invoke `pm` again to shard from the approved phase ADR(s) into cockpit data files: one `docs/data/stories/<id>.json` per story, one `docs/data/features/<featureId>.json` per feature, and one `docs/data/test-plans/<featureId>.json` per feature. Each story records the relevant ADR id(s) in its `adrRefs` field so the decision is traceable. Each feature JSON names the single feature branch that ALL its stories are committed to (work is tracked and branched at the feature level, 1 feature ↔ 1 branch); there are no per-story branches. STOP for user approval. The **foundational phase must always include a story to build the `/style-guide` page** (owned by `ui-dev`) — it establishes the theme tokens and component showcase that every later front-end story builds on, so it lands before other UI work.
   - When creating a feature's test plan, `pm` authors `docs/data/test-plans/<featureId>.json` with a list of **high-level, user-facing smoke steps** derived from the phase ADR / PRD — flows a human walks through to confirm the feature works end-to-end. Steps are user-facing ("open the app and do X"), not per-AC technical checks. `result` and `comment` fields are owned by the human (entered in the cockpit browser); `pm` never authors those fields.
4. **Implementation loop, per story:**
   - **Route the story by what it touches:**
     - **Front-end** (pages, components, styling, design tokens, UX) → `ui-dev`.
     - **Back-end / logic** (server functions, data wiring, non-UI logic) → `developer`.
     - **Schema / migrations** → `dba` first, then the implementing agent resumes on the same branch.
     - A story spanning layers is handed off on the **same branch** in order (`dba` → `developer` → `ui-dev`), or split into separate stories. Only the agent that owns each layer touches it.
   - The implementing agent works from the approved story (its `docs/data/stories/<id>.json` file) and commits locally only.
   - `release` (Mode A) pushes the feature branch to the remote for backup. This is a backup push only — it does not deploy anything.
   - `qa` verifies against the story's acceptance criteria.
   - On QA `APPROVED` **and explicit user consent**: `release` (Mode B) merges the feature branch into main. No feature branch merges to main without the user's explicit go-ahead for that specific merge — the user is the release gate. The user gives that go-ahead to the main thread; the **coordinator relays it to `release`, and a relayed authorization is valid consent** — `release` only ever hears the user through the coordinator, so it must not demand the user instruct it directly. (Template/bootstrap work done directly on the companion repo, outside the story pipeline, has no QA badges by design — there a relayed user authorization alone is sufficient for `release` to merge.) `release` deletes the feature branch itself, remote and local, immediately after the merge — no separate cleanup step is needed here.
   - **Deployment model is project-defined — check the importing project's `CLAUDE.md`.** The default assumption is that merging to `main` triggers the production deploy and there is no preview environment unless `CLAUDE.md` documents one. Do not wait for, poll for, or attempt to create a preview deployment unless the project explicitly has one. Deploy verification (per `release` Mode B) runs against whatever environment the merge produced — production, by default.
   - On QA `NEEDS CHANGES`: re-invoke the story's implementing agent (`ui-dev` / `developer` / `dba`) with QA's Fix Request, then `release` Mode A, then `qa` again.
   - On QA `BLOCKED` (spec ambiguity): STOP, surface to user. Update PRD/architecture or re-shard the story.
   - **On a mid-phase design question or forced pivot** (a decision not covered by the approved phase ADR): STOP, invoke `architect` to write an **ad hoc ADR** (`docs/data/adrs/<id>.json`), surface for approval, then resume. No implementing agent makes a silent architectural decision.
5. **Wrap** — when all stories are merged, invoke `architect` to run **phase-end reconciliation**: fill the `reconciliation.drift` array of the phase ADR(s) with the design-said-vs-as-built drift entries and resolutions. This is the authoritative record of what diverged and why. Then confirm `main` is up to date — the feature's branches were already deleted by `release` as each one merged (Mode B), so no cleanup step remains here. **Optionally run the `reflect-and-learn` retrospective** (once per cycle, never mid-cycle): it reads the session's corrections and the cockpit story data, then proposes durable learnings and stops at a human review gate. Approved **project-level** learnings are written to *this project's own* `CLAUDE.md` by `pm`; generic improvements to an agent, this workflow, or a skill are pushed to the `claude-agents` companion repo via `release` (Mode G — Push template changes to companion repo): `release` stages the changed template files, commits with a conventional message, and pushes to `origin main` of `~/Documents/Projects/claude-agents`. No template change is ever written or pushed silently — the change must be intentional and described before `release` acts.
   - `architect` also reconciles the **test-plan** steps in `docs/data/test-plans/<featureId>.json` against what actually shipped — pruning step descriptions for cut/changed features, adding steps for emerged ones. This is part of the same reconciliation commit. `architect` never touches `result` or `comment` fields (those are human-owned).

## Hard Rules for the Main Thread

- **Never write code or specs directly.** Delegate to a subagent. The main thread coordinates; it does not produce artifacts.
- **Never run git commands directly.** All git operations go through `release`.
- **Ask before every remote `main` push — that ask is the release gate.** The main thread MUST surface an explicit "push to main?" confirmation to the user and receive a clear nod *before* `release` pushes (or merges to) `main` on the remote. The user never pushes manually; on the nod, `release` performs the push. This conversational confirmation is the safety control — so it is non-negotiable: no main push without first asking, every time.
- **Approval gates are real.** After PRD draft, after architecture draft, after story sharding, and after each QA verdict, STOP and surface. No auto-progression.
- **One subagent at a time.** Wait for completion before invoking the next. No parallel `developer` invocations unless stories are explicitly orthogonal and approved as a wave.
- **Specs lock on approval.** PRD, architecture, and CLAUDE.md are never modified during implementation. Forced changes go back to `pm` / `architect` for revision and re-approval.
- **Trust QA over Dev** on verification claims. **Trust the spec** over both on requirements.
- **Branch cleanup is `release`'s job, not GitHub's.** `release` deletes each feature branch itself — remote and local — immediately after merging it (Mode B, Hard Rule 5). This must never depend on a repo's "auto-delete branches on merge" setting: that's a per-repo GitHub toggle, not something this template can assume is configured, and relying on it is exactly what produced stale branches across projects that didn't have it set.
- **Front-end work goes through `ui-dev` only.** Any story that touches the UI — pages, components, styling, design tokens — is implemented by `ui-dev`, never `developer` or `code`. `ui-dev` owns the design system (the `@theme` token block, the shadcn component layer) and the directly-accessible `/style-guide` showcase route. No hand-rolled design tokens are permitted anywhere; the foundational `/style-guide` story is built before other UI stories.
- **Every planning round opens with a branch-hygiene check.** Before invoking `architect` or `pm` to plan a new round of stories, the coordinator reads the project's `docs/data/git-state.json` (the data behind the cockpit Overview's Feature-branches and Worktree panels — regenerated on every cockpit `npm run dev` by its predev hook) and calls out, in plain English: any branch (local or remote) marked `merged: true` that still exists, any `worktreeIssues` entry, and any unmerged branch no non-Done feature declares. Stale merged branches are cleaned up via `release` (Mode C) and real anomalies resolved **before** new stories are sharded — new work must never be planned on top of a fumbled branch state. If the snapshot is missing or clearly stale (old `generatedAt`), ask `release` for a Mode D status instead of skipping the check.
- **Story↔branch mapping is verified at both ends of every cycle.** Every active feature branch must match the `branch` field in its `docs/data/features/<featureId>.json`. At the **start** of a cycle, `pm` audits the feature JSONs so every non-Done feature has a `branch` field declared. At the **end**, before any push or merge, `release` runs `git worktree list` to confirm all worktrees are clean and free of crash-leftover (locked/stray) worktrees, and confirms the branch in play matches the `branch` field in `docs/data/features/<featureId>.json`. Either agent STOPS and surfaces a mismatch rather than proceeding.
- **Shared cockpit conventions win over a stale project `CLAUDE.md`.** The `docs/data/` file locations, formats, and ownership rules — defined in this document and each agent's contract — are centrally maintained in the `claude-agents` template and always take precedence over a project's own `CLAUDE.md` when the two disagree (e.g. a `CLAUDE.md` still pointing at a retired path like `docs/specs/decisions/*.md` or `docs/stories/story-hq.html`). Any agent that notices such a conflict follows the current shared contract, not the stale text, and flags the conflict for `pm` to correct in that project's `CLAUDE.md` (Mode D) — it must never silently write to or perpetuate an old convention just because the project's own docs still describe it.
- **Schema and migrations go through `dba` only.** No other agent — `developer`, `code`, `debug`, or the main thread itself — edits the Drizzle schema (the schema directory, default `src/lib/db/schema/`), edits anything under the drizzle-kit output (`drizzle/`, including `meta/_journal.json`), or runs `db:generate` / `db:migrate` / `db:push`. Stories with schema ACs route `dba` first, then `developer` resumes on the same branch (mixed stories). Migration-only work skips the full pipeline and goes straight to `dba`. The point is a versioned, repeatable migration history via stock `drizzle-kit generate` + `migrate` — not ad-hoc `db:push`, which leaves no auditable trail.

## Phase Status Protocol

Every feature's phase is tracked in its `docs/data/features/<featureId>.json` as the `"phase"` field: `"Backlog"` / `"Scoping"` / `"In Progress"` / `"Done"`.

| Value | Set by | When |
|---|---|---|
| `"Scoping"` | `pm` | PM creates the feature JSON during story sharding |
| `"In Progress"` | Implementing agent | Agent picks up the first story while phase is still `"Scoping"` — set in the same commit as the story's `"In Progress"` write |
| `"Done"` | Main thread (explicit) or QA (auto) | See below |

**Phase transition trigger (main thread).** When the user says anything equivalent to "let's plan/implement/start the next phase", "phase N is done", "move on to phase X":

1. Identify the currently active (non-Done) feature.
2. Set every story in that feature that is not already `"Done"` to `"status": "Done"` in its story JSON, and set the feature JSON `"phase": "Done"`.
3a. **If planning** (stories don't yet exist for the next phase): invoke `pm` to shard stories — `pm` creates the new feature JSON with `"phase": "Scoping"`.
3b. **If implementing** (story JSONs already exist for the next phase): proceed directly to the implementation loop — `pm` is not re-invoked.

**QA auto-close.** When QA approves a story and every other story in the same feature already carries `"status": "Done"`, QA writes `"phase": "Done"` to the feature JSON in the same commit.

**Preceding-phase auto-close.** When an implementing agent writes a story's `"In Progress"` status, it checks the immediately preceding feature. If all stories there are `"Done"` and the feature phase is not yet `"Done"`, the agent writes that update in the same commit.

## When to Skip the Pipeline

For work that doesn't justify the spec overhead, invoke specialists directly:

- Quick UI tweak, component fix, or design-token change → `ui-dev`
- Single-file fix or quick prototype (non-UI) → `code`
- Investigating an unexplained bug → `debug`
- Question or explanation → `ask`
- Advisory review of a diff → `review`
- Any git operation regardless of source → `release`
- Migration-only work (add/alter column, add table, rename, index, etc.) → `dba`
- Standalone design question, mini-spike, or sidebar decision → `architect`, producing an **ad hoc ADR** (`docs/data/adrs/<id>.json`)

## Subagent Roles (one-line summary)

- `pm` — writes PRD, shards stories into `docs/data/{stories,features,test-plans}` JSON, bootstraps CLAUDE.md.
- `architect` — produces numbered ADRs (`docs/data/adrs/<id>.json`). Three options + recommendation per ADR. Adds `reconciliation.drift` at phase-end. The ADR set is the architecture record.
- `developer` — implements back-end / logic from a story file. Commits locally only — never pushes. Forbidden from touching the front end or schema/migrations.
- `ui-dev` — implements all front-end stories; owns the design system (`@theme` tokens, shadcn component layer) and the directly-accessible `/style-guide` showcase. Enforces token-only styling and WCAG AA. Commits locally only — never pushes. Forbidden from touching back-end/schema.
- `dba` — owns the Drizzle schema and the drizzle-kit output (`drizzle/`). The only agent that runs `db:generate` / `db:migrate`. Migrations are generated by drizzle-kit, never hand-written; `db:push` is retired in favour of versioned migrations. Refuses hand-rolled SQL and journal edits. Commits locally only.
- `qa` — verifies against story AC, writes `qaReport` + `qa` verdict + `status` to `docs/data/stories/<id>.json`. Read + tests only; never edits source.
- `release` — the only agent that runs `git push` / `git merge`. Refuses to merge without QA APPROVED. Never force-pushes. Deletes the feature branch itself (remote + local) immediately after a clean merge — does not rely on repo-level auto-delete settings. Also the first responder for Vercel deployment health and periodic spend checks (Mode F, using the `infra-cost-guard` skill). Plain-English status reports.
- `code` — quick coding without BMAD ceremony. Commits locally only. Forbidden from touching schema/migrations.
- `ask` — Q&A and explanations. Read-only.
- `debug` — systematic bug diagnosis: reproduce → hypothesize → confirm → fix.
- `review` — advisory code review. High-confidence issues only. Never edits.

## Cockpit data model & ownership

The cockpit app reads from `docs/data/` — structured JSON files that agents author. Every field/region of every entity has exactly one owning agent and one workflow step where it is written. Human-input fields are owned by the human (via the browser) and never by agents.

### Story (`docs/data/stories/<id>.json`)

| Region / field | Owner | When |
|---|---|---|
| Spec fields: title, owner, epicSource, userStory, acceptanceCriteria, technicalNotes, dependencies, outOfScope, verificationPlan, `adrRefs` | `pm` | Sharding (Mode B) / revision (Mode C) |
| `status` Draft / Approved / Blocked | `pm` | Sharding & approval |
| `status` In Progress / In Review | implementing agent (`developer` / `ui-dev` / `dba`) | Start / completion |
| `impl` (branch, commit, filesTouched, notes, verificationRun) | implementing agent | On completion |
| `qaReport` + `qa` verdict + `qaNote` + `status` Done/Draft/Blocked | `qa` | Verification |
| `revisionLog` | `pm` | On revision |

### Feature (`docs/data/features/<id>.json`)

| Field | Owner | When |
|---|---|---|
| name, branch, goal, `adrRefs`, `phase`=Scoping | `pm` | Section creation at sharding |
| `phase` In Progress | implementing agent | First story picked up |
| `phase` Done | main thread (explicit) or `qa` (auto on last story) | Phase transition |

### ADR (`docs/data/adrs/<id>.json`) — app is canonical

| Field | Owner | When |
|---|---|---|
| All authoring fields (context, options A/B/C, chosen, decision, consequences, costCapacity) | `architect` | Phase-start ADR / ad-hoc ADR |
| `status` Proposed → Accepted | `architect` | At approval gate |
| `status` Superseded + `supersededBy` / new ADR `supersedes` | `architect` | When a new ADR replaces it (append-only; never edit an Accepted ADR's body) |
| `reconciliation` drift table | `architect` | Phase-end reconciliation |

### Open Question (`docs/data/questions/<id>.json`)

| Field | Owner | When |
|---|---|---|
| Create: id, title, description, `status`=open, `raisedBy`, `relatedTo` | **any agent or main thread** | Whenever a blocking unknown is the user's to make — the "log, don't guess" rule: create the question file and stop rather than inventing an answer |
| `humanAnswer`, `humanStatus` | **human (browser)** | In the cockpit — never an agent |
| `resolution` + `status`=resolved | main thread (coordinator) | On "parse answers", after routing each decision |

### Test plan (`docs/data/test-plans/<featureId>.json`)

| Field | Owner | When |
|---|---|---|
| Steps: label + instruction | `pm` | Sharding (one plan per feature) |
| `result`, `comment` per step | **human (browser)** | In the cockpit — never an agent |
| Processing fails/blocked | main thread | On "process test results" — route to implementing agent / log OQ / re-open story |

### Git state (`docs/data/git-state.json`) — feeds the Overview panels

| Field | Owner | When |
|---|---|---|
| `localBranches` (name, ahead/behind, lastCommit, current) + `worktreeIssues` (stray/uncommitted/stale) | **`release`** | At milestone start and end, and on every push/merge (Mode A/B) and cycle-boundary check (Hard Rule 11) |

No agent other than `release` writes `docs/data/git-state.json`.

### Cross-link formalisation

Rule: **one source-of-truth field per relationship, owned by one agent at one step; the app derives the inverse.** No double-maintenance.

| Link | Source field (owner / step) | Inverse (derived by app) |
|---|---|---|
| Story → ADR | `story.adrRefs` — `pm` at sharding; `architect` adds the id when an ad-hoc ADR is raised mid-story | `adr.relatedStoryIds` |
| Open Question → spec/ADR/story | `question.relatedTo` — the agent that raises the OQ | — |
| OQ resolved-by ADR | `adr.relatedOqIds` — `architect`/coordinator when an ADR resolves the OQ | (or derive from `question.relatedTo`) |
| ADR supersede chain | `adr.supersedes` + `supersededBy` — `architect` writes both ends deliberately | — |
| Test plan → feature | `testPlan.featureId` — `pm` at sharding | failures route to stories by coordinator |

## BMAD Agent Behaviour

- **Read your story from `docs/data/stories/<id>.json`** before implementing any task. Never invent requirements.
- **Preceding-phase auto-close (implementing agents).** When you write a story's `In Progress` status, check the immediately preceding feature section. If every story there carries `status-done` and the phase badge is not yet `phase-done`, include that badge update (`phase-done`) in the same atomic write — not a separate edit.
- **ADRs are append-only once Accepted.** A superseded decision gets a new ADR (with `supersedes` pointing to the old id), never an edit to the original. `architect` is the sole owner of `docs/data/adrs/`.
- **After completing a task**, write your completion note into the `impl` field of your story's `docs/data/stories/<id>.json`: what changed, files touched, verification results.
- **If a story is ambiguous or has a missing acceptance criterion**, stop and report the gap — do not guess.
- **No scope creep** — implement exactly what the story specifies. Note anything extra as a follow-up.

## Cockpit triggers

The cockpit app (running locally via `npm run dev`) writes human input to `docs/data/local/` — a gitignored directory outside the agent-authored entity dirs. Agents read from this path; they never wait for a pasted payload.

### "parse answers"

When the coordinator receives the trigger phrase **"parse answers"**:

1. Read `docs/data/local/answers.json` (written by the cockpit when the user exports answers).
2. For each entry, either route the decision to the appropriate agent (e.g. hand a spec ambiguity to `architect`) or resolve it directly in the main thread.
3. For each resolved question, write `resolution` + `"status": "resolved"` to `docs/data/questions/<id>.json`. Set `"status": "parked"` for any question the user explicitly deferred.

The human does not paste the answers — the coordinator reads the file.

### "process test results"

When the coordinator receives the trigger phrase **"process test results"**:

1. Read `docs/data/local/test-results.json` (written by the cockpit when the user exports results).
2. For each failed or blocked step, identify the owning story via the test plan's `featureId` and the step description, then re-invoke the relevant implementing agent (`developer` / `ui-dev` / `dba`) with the failure details.
3. If a failure is ambiguous or requires a user decision, create a new `docs/data/questions/<id>.json` with `"status": "open"` — do not guess.
4. Re-open the story to `In Progress` in its JSON if the fix requires implementation changes.

### Log, don't guess

Any agent that hits a blocking unknown or a decision that belongs to the user **must** create `docs/data/questions/<id>.json` with at minimum: `id`, `title`, `description`, `"status": "open"`, `raisedBy`, and `relatedTo`. Then stop and report. Never continue with an assumption. This is the replacement for the old `[QUESTION]` HTML marker pattern — the question becomes a first-class entity the cockpit surfaces to the human.

## Status Reporting Cadence

After each subagent completes, the main thread surfaces:

- **Stage**: which BMAD phase you're in.
- **Last completed**: what the subagent produced.
- **Awaiting**: approval / clarification / nothing.
- **Next**: what gets invoked after approval.

Keep it scannable. No re-explaining BMAD; the user knows the methodology.
