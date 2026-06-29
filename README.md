# claude-agents

The canonical BMAD (Breakthrough Method of Agile AI-driven Development) companion repo. Specialist
subagents, shared skills, a generic workflow document, and a starter project template all live here.
Edit once; every project picks up the change on the next session.

## What's here

| File / Dir | Purpose | How a project consumes it |
|------------|---------|---------------------------|
| `agents/*.md` | 11 BMAD specialist subagents | symlinked into `~/.claude/agents/` (user scope) |
| `skills/<name>/SKILL.md` | central reusable skills, each owned by one agent | symlinked into `~/.claude/skills/` (user scope); preloaded by the owning agent's `skills:` frontmatter |
| `bmad-workflow.md` | the generic BMAD workflow that governs the main thread | `@import`-ed by the project's `CLAUDE.md` |
| `CLAUDE.template.md` | starter `CLAUDE.md` for a new project | copied + filled in |
| `cockpit/` | the shared project management SPA (TanStack Start + React + Tailwind v4 + shadcn) | run once with `npm run dev` from inside this repo; each project points its `docs/data/` at it |
| `install.sh` | removed — setup is a one-time manual symlink step (see below) | — |

### The agents

`pm` · `architect` · `developer` · `ui-dev` · `dba` · `qa` · `release` · `code` · `ask` · `debug` · `review`

### The skills

Central skills live in `skills/<name>/SKILL.md` and are symlinked into `~/.claude/skills/`. A skill
is wired into the flow one of two ways:

- **Preloaded into an owning agent** via that agent's `skills:` frontmatter, which injects the skill
  content at startup (e.g. `but-for-real` → `qa`). This matters because BMAD agents run on
  restricted `tools:` allowlists that don't include the `Skill` tool — preloading injects the skill
  without loosening an agent's tool scope.
- **Invoked from the main thread at a workflow gate**, referenced from `bmad-workflow.md` (e.g.
  `reflect-and-learn` at the Wrap step). The main thread has the `Skill` tool by default.

Both kinds set `disable-model-invocation: true`, so a skill only runs where it's deliberately wired
in — never auto-firing in an unrelated context.

| Skill | Owner(s) | What it adds |
|-------|----------|--------------|
| `but-for-real` | `qa` | An adversarial five-lens pass that deepens QA's risk-based checks; findings fold into the existing QA report and verdict. |
| `reflect-and-learn` | main thread (Wrap step) | A once-per-cycle, human-gated retrospective. Reads the session's corrections + the Story HQ, proposes durable learnings, and (on approval) has `pm` write project-level ones into the project's `CLAUDE.md`. Generic improvements are surfaced as upstream recommendations — it never edits the shared template. |
| `cockpit-stories` | `pm`, `developer`, `ui-dev`, `dba`, `qa` | Authoring reference for `docs/data/stories/<id>.json`. Each agent writes only its region (pm → spec; implementing agents → impl + status; qa → qaReport + verdict). Exact shape + worked example + validate step. |
| `cockpit-decisions` | `architect` | Authoring reference for `docs/data/adrs/<id>.json` — field shape, the immutability rule (Accepted ADRs are superseded, never edited), and the supersede/cross-link convention. |
| `cockpit-test-plans` | `pm` | Authoring reference for `docs/data/test-plans/<featureId>.json` — step shape and the agent-vs-human boundary (pm writes step text; result/comment are human-only). |
| `cockpit-questions` | `pm`, `architect`, `qa` (+ main thread) | Authoring reference for `docs/data/questions/<id>.json` — the "log, don't guess" rule, field shape, and the agent-vs-human boundary (agents write the question + resolution; the answer is human-only). |
| `cockpit-features` | `pm`, `qa` | Authoring reference for `docs/data/features/<id>.json` — field shape, the 1-feature-1-branch rule, and the phase-transition ownership. |
| `cockpit-git-state` | `release` | Authoring reference for `docs/data/git-state.json` — the exact shape that feeds the Overview panels, written only by release at cycle boundaries (Hard Rule 11c). |

The six `cockpit-*` skills are **preloaded reference** (the cockpit JSON schemas are the real
contract — they live in `cockpit/src/data/schemas.ts` and are enforced by zod + the cockpit test
suite; the skills carry the writing procedure, the region ownership, and a worked example, and
never restate the schema so they can't drift from it). They exist for one reason: keep agent-written
JSON consistent with the schema, since hand-written JSON drifts.

### Fixed stack vs. per-project stack

The agents are **prescriptive** about parts of the stack that are constant across all projects,
and **forgiving** about parts that vary:

- **Prescriptive:** Vercel (deploy) · Neon Postgres + Drizzle ORM + drizzle-kit (DB, `dba`-owned, versioned migrations, never `db:push`) · npm · TypeScript · Tailwind v4 + shadcn/ui · react-hook-form + Zod · ESLint flat config + Prettier.
- **Forgiving (each project declares its own in `CLAUDE.md`):** frontend framework, UI library, build tool, server-state lib, backend server, animation lib.

## Setup (initial, desktop)

Clone the repo to its canonical location, then wire the three symlinks manually:

```bash
# 1. Clone once — this is the canonical location
git clone https://github.com/YarnMeister/claude-agents.git ~/Documents/Projects/claude-agents

# 2. Point ~/.claude/bmad at the clone (not a second copy)
ln -sfn ~/Documents/Projects/claude-agents ~/.claude/bmad

# 3. Wire agents and skills into user scope
mkdir -p ~/.claude/agents ~/.claude/skills
for f in ~/Documents/Projects/claude-agents/agents/*.md; do
  ln -sfn "$f" ~/.claude/agents/"$(basename "$f")"
done
for d in ~/Documents/Projects/claude-agents/skills/*/; do
  ln -sfn "$d" ~/.claude/skills/"$(basename "$d")"
done

# 4. Install cockpit dependencies (one-time)
cd ~/Documents/Projects/claude-agents/cockpit && npm install
```

That's it — `~/.claude/bmad` is a symlink into the live clone, so every `git pull` immediately propagates to every project with no re-install.

## Staying current (SessionStart hook)

Add a `SessionStart` hook to `~/.claude/settings.json` so the companion repo auto-pulls before every Claude Code session:

```json
{
  "hooks": {
    "SessionStart": [
      { "type": "command", "command": "git -C ~/Documents/Projects/claude-agents pull --ff-only || true" }
    ]
  }
}
```

Because the symlinks point directly into the live clone, a pull instantly propagates new agents, skills, and workflow changes to every project — no reinstall, no restart.

## Pushing template improvements

If you identify an improvement to an agent, skill, or workflow that should be shared across all
projects, route it through the `release` agent — **do not push directly from the working copy**.

```
# in the main Claude Code thread
/release   # then ask for Mode G — Push template changes to companion repo
```

Mode G stages your changes in `~/Documents/Projects/claude-agents`, commits with a conventional
message, and pushes to `origin main`. No force-push, ever. Changes are available to all projects
on their next `SessionStart` pull.

## Project management cockpit

Every project that runs on BMAD gets a **live SPA** that replaces the old hand-authored HTML trackers. It lives here in `cockpit/` and is shared across all projects — you only maintain one copy.

The cockpit renders five views from JSON data files the agents write:

| View | What it shows |
|------|---------------|
| **Overview** | Feature phases, local branch state, worktree issues (from `git-state.json`) |
| **Stories** | Delivery board grouped by feature; expandable rows with spec + impl + QA report |
| **Decisions** | Full ADR register — options A/B/C, chosen, supersede chains, reconciliation |
| **Open Questions** | Blocking unknowns agents park; human answers trigger "parse answers" flow |
| **Tests** | Manual test plans; Pass/Fail/Blocked per step triggers "process test results" flow |

**Data lives per-project** under `docs/data/` in each project repo. Agents write JSON there; the cockpit reads it. Human input (question answers, test results) goes to `docs/data/local/` (gitignored — never committed).

### Starting the cockpit for a project

```bash
cd ~/Documents/Projects/claude-agents/cockpit
npm run dev
# → opens on http://localhost:3000
# → reads your project's docs/data/ automatically
```

The cockpit is hardwired to read `../docs/data/` relative to its own location — i.e. this repo's `docs/data/`. For other projects you will point it at their data directory (multi-project support is built in; see `docs/data/project.json`).

## Enabling BMAD in a project

**New project:** copy the template, fill it in, and create the data scaffold.

```bash
# 1. Copy the template
cp ~/.claude/bmad/CLAUDE.template.md ./CLAUDE.md
# edit the <...> placeholders and the "project specific, varies" lines

# 2. Scaffold the cockpit data directory
mkdir -p docs/data/{stories,features,adrs,questions,test-plans,local}

# 3. Create docs/data/project.json (the cockpit's project descriptor)
cat > docs/data/project.json << 'EOF'
{
  "id": "my-project",
  "name": "My Project",
  "slug": "my-project",
  "repo": "owner/my-project",
  "description": "One-line description",
  "accent": "#ff7a18"
}
EOF

# 4. Add docs/data/local/ to .gitignore (human input — never committed)
echo "docs/data/local/" >> .gitignore

# 5. Start the cockpit
cd ~/Documents/Projects/claude-agents/cockpit && npm run dev
```

**Existing project** that already has a `CLAUDE.md`: add a Companion repo section and the import
line at the end:

```markdown
## Companion repo
The shared BMAD agent team lives at ~/Documents/Projects/claude-agents.
~/.claude/bmad is a symlink into it. Session start auto-pulls.

@~/.claude/bmad/bmad-workflow.md
```

## Migrating an existing project to the cockpit

A project that predates the cockpit tracks work in `docs/stories/story-map.html` (or
`story-hq.html`) and authors ADRs as `docs/specs/decisions/*.md`. Migration is a **one-time hard
switch** — per ADR-009 there is no dual-format grace period. Once migrated, the old files are
deleted and agents author JSON under `docs/data/` from the next session on.

This is the agent-executable playbook. Most of the bulk work (mapping N stories and ADRs to JSON)
is delegated to the `pm` and `architect` agents — you review the output, not the process. Run it on
a `chore/cockpit-migration` branch.

**Phase 1 — Prerequisites.** Pull the companion repo so the migration agents have the JSON-aware
specs (`git -C ~/Documents/Projects/claude-agents pull --ff-only`). Commit or stash any in-flight
work — the migration must start from a clean tree. Branch: `git checkout -b chore/cockpit-migration`.

**Phase 2 — Scaffold `docs/data/`.**

```bash
mkdir -p docs/data/{stories,features,adrs,questions,test-plans,local}
echo "docs/data/local/" >> .gitignore
# Create docs/data/project.json: { id, name, slug, repo, description, accent }
```

**Phase 3 — Migrate ADRs (delegate to `architect`).** For each `docs/specs/decisions/*.md`, the
architect writes `docs/data/adrs/<id>.json` per the `Adr` type in
`~/.claude/bmad/cockpit/src/data/types.ts`: `id` from the filename (`ADR-P0-001-core-spa.md` →
`"ADR-P0-001"`), `title` from the H1, `status` `"Accepted"` unless superseded, reconstruct
`options` A/B/C from the Options section (single option A if the original only recorded the chosen
path), `relatedStoryIds`/`relatedOqIds` left `[]` for later backfill. Do **not** delete the `.md`
source yet.

**Phase 4 — Migrate stories + features (delegate to `pm`).**
- Each `<!-- FEATURE: feat/slug START -->` section → `docs/data/features/<slug>.json` (`id`, `name`,
  `branch`, `phase`, `goal: ""`, `adrRefs: []`, `order`).
- Each `<!-- STORY:NNN START -->` block → `docs/data/stories/NNN.json` per the `Story` type. Map the
  status/QA badge classes to the enum values (`status-done` → `"Done"`, `status-in-review` →
  `"In Review"`, etc.); pull spec fields from the expanded detail; populate `impl`/`qaReport` only
  where those regions have content; `revisionLog: []`, `adrRefs: []`. Work in batches of ~20,
  committing each batch. Do **not** delete `story-map.html` yet.

**Parallelising a large story set.** Do it in two passes. (1) One `pm` pass establishes the shared
contract — `project.json` and **all** `docs/data/features/<slug>.json` (every feature id the stories
will reference) — and fixes the fidelity boundary. (2) Then fan out multiple `pm` agents in
parallel, each owning a **disjoint** story-id range and referencing the already-frozen feature ids.
Disjoint ranges + a frozen feature set = no collisions and no inconsistently-invented features. Keep
bulk-history fidelity light (title + one-paragraph summary in `userStory`) and reserve full
spec/impl/qa reconstruction for active/recent stories.

**Backlog/notes are NOT open questions.** A freeform backlog or notes file (e.g.
`docs/stories/backlog.md`) is parked TODOs, not blocking unknowns. Do **not** migrate it into
`docs/data/questions/` (per `cockpit-questions`). Either drop it from the migration or hand the items
to the user to triage; only create a question for a genuine, current blocking decision.

**Phase 5 — Update `CLAUDE.md`.** In the File Organisation section, replace the
`docs/stories/story-map.html` and `docs/specs/decisions/` lines with the `docs/data/` tree (the
five entity dirs + `git-state.json` + gitignored `local/`). Ensure the Companion repo section and a
Cockpit section are present (copy from `CLAUDE.template.md`).

**Phase 6 — Verify before deleting.** Run the cockpit's schema-validation suite against the new
data, then eyeball every view:

> **Schema-valid ≠ renders.** `npm test` validates JSON against the zod schemas; it does **not**
> prove the views render. The cockpit renders data **client-side**, so `curl`/SSR returns only the
> app shell and will NOT surface a render crash. You MUST drive a real browser: open the Stories
> view and **expand a story** that has an `impl`/`qaReport` block (one per project), and open an ADR.
> A free-form field like `impl` can be perfectly schema-valid yet crash a view that assumes a fixed
> shape — this exact gap once shipped a Stories-page crash that the schema suite passed clean.

```bash
cd ~/Documents/Projects/claude-agents/cockpit && npm test   # 0 schema errors
npm run dev                                                 # check all 5 views render
```

Story count must match the old HTML; expand a Done story and confirm its impl + QA regions render;
open an ADR and confirm options A/B/C show. The Overview git panels showing "no data yet" is
expected — `release` writes `git-state.json` next session.

**Phase 7 — Hard switch (only after Phase 6 passes).**

```bash
git rm docs/stories/story-map.html
git rm -r docs/specs/decisions/
git commit -m "chore(migration): retire HTML trackers — cockpit JSON is canonical"
```

**Phase 8 — Merge + initialise.** Merge `chore/cockpit-migration` to `main` and push. On the first
session after migration, ask `release` to run Mode D (writes the initial `git-state.json`) and `pm`
to backfill the blank feature `goal` fields and `adrRefs` from the PRD/ADRs.

> **Multiple projects:** each is independent — run Phases 1–8 in each repo. The cockpit itself is
> shared (one copy in the companion repo); registering a project is just adding its
> `docs/data/project.json`. Migrate the most active project first; for completed/archived projects,
> migration is optional (the old HTML is a sufficient frozen archive). Brand-new projects skip
> migration entirely — they start on the JSON model from day one (see *Enabling BMAD in a project*).

## Consuming via git submodule (desktop and Claude Code on the web)

The per-machine symlink setup above only exists where `install.sh` has been run. **Ephemeral cloud
containers (Claude Code on the web / mobile) never run it**, so `~/.claude/bmad` and the agent
symlinks are absent there. To make the team available in those environments, vendor this repo into
the project as a **git submodule** with project-scope `.claude/` symlinks:

```bash
# in the consuming project, at its repo root
git submodule add ../claude-agents.git .bmad      # relative url — see note below
mkdir -p .claude
ln -s ../.bmad/agents .claude/agents              # project-scope agents
ln -s ../.bmad/skills .claude/skills              # project-scope skills
```

Point the project's `CLAUDE.md` at the submodule (project-relative, resolves in any checkout):

```markdown
@.bmad/bmad-workflow.md
```

**Use a relative submodule url** (`../claude-agents.git`). Git resolves it against the
superproject's own remote, so it works whether the project is cloned over plain `github.com` or
through an authenticated proxy — no hard-coded host, no separate credentials.

**Claude Code on the web does not auto-initialize submodules**, so add a tiny init script and wire
it as the environment's Setup script and as a `SessionStart` hook:

```bash
# .claude/setup.sh  (idempotent)
#!/usr/bin/env bash
set -euo pipefail
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ -f .gitmodules ] && git submodule update --init --recursive
```

```json
{ "hooks": { "SessionStart": [ { "hooks": [ { "type": "command", "command": "bash .claude/setup.sh" } ] } ] } }
```

**To update the pinned submodule:**

```bash
git submodule update --remote .bmad && git commit -m "chore: bump BMAD agents"
```

## Managing project-specific `CLAUDE.md` content

```
project/CLAUDE.md
├── project-specific content        ← authored & owned by the project
│   (stack details, file layout,    ← never touched by updates here
│    domain rules, design tokens…)
│
└── @~/.claude/bmad/bmad-workflow.md ← shared, generic, updated centrally
```

- **Project-specific facts live in the project's own `CLAUDE.md`** (above the import line): the
  actual framework/server choice, real file paths, domain model, naming, design tokens, anything
  unique to that app.
- **Shared workflow + agents are referenced, not copied** — so an update here never overwrites a
  project's local content, and a project can never accidentally drift the shared workflow.
- The agents defer tool/path specifics to the project's `CLAUDE.md` ("read CLAUDE.md first"), so
  the same generic agents behave correctly whatever the project's framework, as long as it sits on
  the fixed Vercel + Neon/Drizzle core.
