# Cockpit adoption + companion-repo distribution — plan for review

Forward plan after adopting the Lovable prototype. Companion to `cockpit-reuse-plan.md` (the assessment).

## Locked decisions

| # | Decision | Choice |
|---|----------|--------|
| A | Distribution | **One shared app in the companion repo**; projects point their data at it |
| A-home | Companion clone location | **Projects sibling** — `~/Documents/Projects/claude-agents` |
| A-sync | Stay current | **SessionStart hook auto-pulls** the companion repo |
| A-push | Push upstream | **`release` agent mediates** (commit + push, conventional msg, no force) |
| B | Data format | **One JSON file per entity**, validated by zod |
| C | Runtime | **Local run** (`npm run dev` reads the project's data dir); deploy deferred |
| D | Paused Part A/B HTML work | **Discarded** (done); docs rewritten properly here |

---

## 1. Companion-repo distribution model

**Problem (today):** `install.sh` makes a *second* clone at `~/.claude/bmad` and symlinks agents/skills/bin from
it. Projects consume that second clone. Edits in the working clone don't reach projects until commit → push →
re-run install. The two drift silently → "I never know if the latest is present," and nothing knows about the
cockpit app or lets an assistant push back.

**Model (target): one clone, referenced live, auto-pulled, writable.**

- **Single canonical clone** at `~/Documents/Projects/claude-agents`. **No second clone.**
- `~/.claude/bmad` becomes a **symlink** to the canonical clone; `~/.claude/agents/*`, `~/.claude/skills/*`,
  `~/.claude/bin/*` symlink **into** it. Editing the template is then *immediately live* everywhere — no re-install.
- **SessionStart hook** runs `git -C ~/Documents/Projects/claude-agents pull --ff-only` so the latest agents /
  workflow / app are present every session, with zero effort.
- **Each project's `CLAUDE.md` gains a "Companion repo" section**: the path, "this is the live BMAD template +
  cockpit app," pull-on-start (hook), and the push affordance. This is what ends the manual "go look at that repo."
- **Pushing upstream is `release`-mediated and first-class** — replacing today's "never auto-write, only surface a
  recommendation." When any assistant improves the template, `release` commits + pushes it (conventional message,
  no force-push). The old reflect-and-learn "upstream recommendation" path becomes "hand to `release` to push."

---

## 2. Cockpit data model & multi-project contract

- **Data lives per project** under `docs/data/`, one JSON file per entity, zod-validated:
  - `docs/data/features.json` (or `features/<id>.json`)
  - `docs/data/stories/<id>.json`
  - `docs/data/adrs/<id>.json`  ← ADRs are now **canonical here**, retiring `docs/specs/decisions/*.md`
  - `docs/data/questions/<id>.json`
  - `docs/data/test-plans/<featureId>.json`
  - `docs/data/git-state.json`  ← **new**: feeds the Overview "Local feature branches" + "Worktree status" panels
- **Human input stays client-side** (localStorage `cockpit:oq`, `cockpit:tests`) — never written to data files by
  agents. Unchanged from the prototype.

> **As-built note (2026-06-28):** ADR-008 revised this consequence. Human input (question answers, test results) is now server-written to `docs/data/local/` (gitignored) via a TanStack Start server action, rather than staying in localStorage only. The gather-for-chat copy-paste bridge was replaced with a one-line trigger phrase. localStorage is still used for the active-project view preference. ADR-002's core decision (SPA + repo data files) is unchanged.
- **App lives in the companion repo** (e.g. `claude-agents/cockpit/`). One app, many projects.

### Multi-project — reconciled with Lovable's redesign

Lovable added the multi-project capability: a `Project` entity (`{id, name, slug, repo, description, accent}`), a
`projectId` FK on every entity, a searchable project switcher, an active-project badge, and per-project scoping of
every view (active project persisted in `localStorage` as `cockpit:projectId`). This is the right shape — with **one
correction** for our real (per-project-repo) data model:

- **`projects.json` registry** lives in the companion repo and maps each project → its **data directory** (the
  project's `docs/data/`) plus display metadata (`name`, `slug`, `repo`, `accent`). This *is* Lovable's `Project`
  entity, promoted to the registry. It supersedes the `COCKPIT_DATA_DIR` env idea — the registry is the switcher's
  source and the loader's source.
- **The loader aggregates across registered projects**, reading each project's `docs/data/` and **injecting
  `projectId` from the registry key**. So **entity files do NOT store `projectId`** — it's contextual (the directory
  the file came from). Lovable's seed stores `projectId` on every entity only because it's a single mock store;
  against real per-project repos, the loader supplies it. *Net effect: agents never write `projectId` — they just
  write entity files into their own project's `docs/data/`.*
- **Active project is a client-side view preference** (localStorage) — consistent with the "human input is
  client-side" principle; no agent writes it.

> **As-built note (2026-06-28):** Cross-repo aggregation is deferred. The loader currently reads only this repo's `docs/data/` via Vite's build-time `import.meta.glob`, which is repo-scoped. The single-project dogfood form (one `docs/data/project.json`) is built and working (story 011). A future runtime/server-side loader can swap in behind the same export interface without view changes. ADR-005 records this as an explicit, intentional deferral.

---

## 3. Ownership matrix — who writes what, when (the comprehensive review's spine)

Principle: **every field/region of every entity has exactly one owning agent and one workflow step where it's
written.** Human-input fields are owned by the human (client-side) and never by agents.

### Story (`docs/data/stories/<id>.json`)
| Region / field | Owner | When |
|---|---|---|
| Spec fields: title, owner, epicSource, userStory, acceptanceCriteria, technicalNotes, dependencies, outOfScope, verificationPlan, `adrRefs` | `pm` | Sharding (Mode B) / revision (Mode C) |
| `status` Draft / Approved / Blocked | `pm` | Sharding & approval |
| `status` In Progress / In Review | implementing agent (`developer` / `ui-dev` / `dba`) | Start / completion |
| `impl` (branch, commit, filesTouched, notes, verificationRun) | implementing agent | On completion |
| `qaReport` + `qa` verdict + `qaNote` + `status` Done/Draft/Blocked | `qa` | Verification |
| `revisionLog` | `pm` | On revision |

### Feature (`features.json`)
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
| Create: id, title, description, `status`=open, `raisedBy`, `relatedTo` | **any agent or main thread** | Whenever a blocking unknown/decision is the user's to make (the "log, don't guess" rule) |
| `humanAnswer`, `humanStatus` | **human (localStorage)** | In the browser — never an agent |
| `resolution` + `status`=resolved | main thread (coordinator) | On "parse answers", after routing each decision |

### Test plan (`docs/data/test-plans/<featureId>.json`)
| Field | Owner | When |
|---|---|---|
| Steps: label + instruction | `pm` | Sharding (one plan per feature) |
| `result`, `comment` per step | **human (localStorage)** | In the browser — never an agent |
| Processing fails/blocked (route to implementing agent / log OQ / re-open story) | main thread | On "process test results" |

### Git state (`docs/data/git-state.json`) — feeds the Overview panels
| Field | Owner | When |
|---|---|---|
| `localBranches` (name, ahead/behind, lastCommit, current) + `worktreeIssues` (stray/uncommitted/stale) | **`release`** | **At milestone start and end**, and on every push/merge (Mode A/B) and cycle-boundary check (Hard Rule 11) |

> This formalises your note 1: the Overview's "Local feature branches" and "Worktree status" panels are owned by
> `release`, refreshed at milestone boundaries (and on push/merge) by writing `git-state.json` from `git worktree
> list` / branch state. The app renders it; no agent other than `release` touches it.

### Project registry (`projects.json`, companion repo) — multi-project
| Field | Owner | When |
|---|---|---|
| Register a project (id, name, slug, repo, data path, accent) | **human / `release`** (companion-repo level) | When a project is onboarded to the cockpit |
| `projectId` on individual entities | **nobody — injected by the loader** from the registry/dir | At load time (not persisted in entity files) |

---

## 4. Cross-link formalisation (your note 3)

Rule: **one source-of-truth field per relationship, owned by one agent at one step; the app derives the inverse.**
No double-maintenance.

| Link | Source field (owner / step) | Inverse (derived by app) |
|---|---|---|
| Story → ADR | `story.adrRefs` — `pm` at sharding; `architect` adds the id when an ad-hoc ADR is raised mid-story | `adr.relatedStoryIds` |
| Open Question → spec/ADR/story | `question.relatedTo` — the agent that raises the OQ | — |
| OQ resolved-by ADR | `adr.relatedOqIds` — `architect`/coordinator when an ADR resolves the OQ | (or derive from `question.relatedTo`) |
| ADR supersede chain | `adr.supersedes` + `supersededBy` — `architect` writes both ends deliberately | — |
| Test plan → feature | `testPlan.featureId` — `pm` at sharding | failures route to stories by coordinator |

---

## 5. Sharded story map (for your review — owners & order)

> Features = branches (1:1), per our own model. Feature 1 is independent and fixes the daily pain — do it first.

**Feature 1 — Companion-repo distribution** `feat/companion-repo`
- 1.1 Rewrite `install.sh`: single canonical clone + symlink `~/.claude/bmad` into it; detect & repair an existing
  double-clone; idempotent. *(release/devops)*
- 1.2 SessionStart auto-pull hook in `settings.json` (via the `update-config` skill) + README note. *(release)*
- 1.3 `CLAUDE.template.md`: add "Companion repo" section (path, pull-on-start, push-via-release). *(pm)*
- 1.4 `bmad-workflow.md`: replace "upstream recommendation, never auto-write" with the `release`-mediated push flow;
  fix the "symlinked from the shared repo" preamble to the single-clone model. *(pm)*
- 1.5 `release` agent: new mode "push changes to the companion template repo." *(pm authors the spec; release behaviour)*
- 1.6 README rewrite for the new model. *(pm)*

**Feature 2 — Cockpit foundation** `feat/cockpit-foundation` (depends on F1)
- 2.1 Land `cockpit-prototype/` into the companion repo as `cockpit/`; `npm install && build && lint` green; align to
  our conventions (named exports, token-only, eslint/prettier). *(ui-dev)*
- 2.2 Strip Lovable cruft (`lovable-error-reporting.ts`, `error-capture.ts`, `error-page.ts`, the `__root.tsx` call,
  the `@lovable.dev/*` dev dep). *(ui-dev)*
- 2.2b Token/styling hardening in `top-bar.tsx`: per-project `accent` is applied via scattered inline `style={{}}`
  and a broken `hsl(var(--primary))` fallback (our tokens are hex). Drive the runtime accent through a single
  `--project-accent` CSS custom property on a wrapper and reference it via Tailwind; fix the fallback. *(ui-dev)*
- 2.3 zod schemas from `types.ts` + JSON-per-entity layout + a data loader replacing `seed.ts`. *(developer)*
- 2.4 `projects.json` registry + multi-project loader: read each registered project's `docs/data/`, **inject
  `projectId` from the registry** (drop the stored `projectId` from entity files). Wire the existing switcher /
  active-project context to the registry. *(developer)*
- 2.5 Dogfood: migrate this repo's own Story HQ content into `docs/data/` JSON. *(pm + architect for ADRs)*

**Feature 3 — BMAD integration / agent + workflow rewrite** `feat/cockpit-bmad` (depends on F2; **the big breaking change — hard gate**)
- 3.1 Encode the §3 ownership matrix + §4 cross-link rules into `bmad-workflow.md` (new "Cockpit data model &
  ownership" section). *(pm)*
- 3.2 `pm` rewrite: authors story/feature/test-plan JSON (retire the HTML skeleton); owns `docs/data/{stories,
  features,test-plans}`; sets story↔ADR + test↔feature links. *(pm)*
- 3.3 `architect` rewrite: authors ADR JSON (retire `docs/specs/decisions/*.md`); status/supersede/reconciliation;
  owns ADR source links. *(pm authors agent spec)*
- 3.4 implementing agents (`developer`/`ui-dev`/`dba`): write story `impl` + status in JSON; update atomic-write rules
  for per-entity files. *(pm authors agent specs)*
- 3.5 `qa` rewrite: writes `qaReport` + verdict + status in JSON. *(pm authors agent spec)*
- 3.6 `release`: owns `git-state.json`; writes it at milestone start/end + push/merge. *(pm authors agent spec)*
- 3.7 Open-questions + tests processing flow (coordinator on "parse answers" / "process test results"); the
  "log, don't guess" rule pointing at the questions data. *(pm)*
- 3.8 `CLAUDE.template.md` File Organisation: add `docs/data/`, retire `docs/stories/*.html` + `docs/specs/decisions/`. *(pm)*
- 3.9 Cutover/migration guidance for existing HTML-tracker projects (one-time `.html`/`.md` → JSON migration). *(pm)*

**Feature 4 — Multi-project app extension** `feat/cockpit-multiproject` (depends on F2/F3)
- 4.1 ✅ *Multi-project UI delivered by Lovable* (switcher, active-project badge, per-project scoping, persistence).
  Remaining: connect it to the real `projects.json` registry + loader (folded into 2.4). *(ui-dev)*
- 4.2 Wire the Overview "Local feature branches" + "Worktree status" panels to `git-state.json`. *(ui-dev)*

**Feature 5 — Polish & verify** `feat/cockpit-polish`
- 5.1 Overview real counts, global search, accessibility AA pass. *(ui-dev)*
- 5.2 Automated tests: zod schema validation + component smoke tests. *(developer)*
- 5.3 `reflect-and-learn` retro; finalise docs. *(main thread)*

---

## 6. Risks & cutover

- **F3 is a breaking change to the template** — every project's agents change how they read/write trackers. Plan a
  deliberate cutover: a one-time migration per project (`.html`/`.md` → `docs/data/*.json`), and decide whether to
  support both formats during a grace period or hard-switch.
- **Heavier than an HTML file** — needs `npm run dev`. Mitigate with a one-command launcher; deploy (C2) later if the
  friction bites.
- **App source must live outside `docs/`** (that dir is gitignored here); only per-project *data* sits under `docs/data/`.
- **Write-contention is reduced** vs today: one-file-per-entity means parallel agents editing different entities never
  collide — a real improvement over the single-HTML atomic-write dance.
