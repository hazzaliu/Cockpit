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
| `install.sh` | one-time setup: creates the `~/.claude/bmad` symlink and all dependent symlinks | run once per machine |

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

| Skill | Owner | What it adds |
|-------|-------|--------------|
| `but-for-real` | `qa` | An adversarial five-lens pass that deepens QA's risk-based checks; findings fold into the existing QA report and verdict. |
| `reflect-and-learn` | main thread (Wrap step) | A once-per-cycle, human-gated retrospective. Reads the session's corrections + the Story HQ, proposes durable learnings, and (on approval) has `pm` write project-level ones into the project's `CLAUDE.md`. Generic improvements are surfaced as upstream recommendations — it never edits the shared template. |

### Fixed stack vs. per-project stack

The agents are **prescriptive** about parts of the stack that are constant across all projects,
and **forgiving** about parts that vary:

- **Prescriptive:** Vercel (deploy) · Neon Postgres + Drizzle ORM + drizzle-kit (DB, `dba`-owned, versioned migrations, never `db:push`) · npm · TypeScript · Tailwind v4 + shadcn/ui · react-hook-form + Zod · ESLint flat config + Prettier.
- **Forgiving (each project declares its own in `CLAUDE.md`):** frontend framework, UI library, build tool, server-state lib, backend server, animation lib.

## Setup (initial, desktop)

Clone the repo to its canonical location and run the installer:

```bash
git clone https://github.com/YarnMeister/claude-agents.git ~/Documents/Projects/claude-agents
~/Documents/Projects/claude-agents/install.sh
```

`install.sh` does three things:

1. Creates `~/.claude/bmad` as a **symlink** to `~/Documents/Projects/claude-agents` (not a second
   clone). If an old clone already exists at that path it is backed up automatically.
2. Symlinks every `agents/*.md` into `~/.claude/agents/` (user scope — available in every project).
3. Symlinks every `skills/*/` directory into `~/.claude/skills/`.

Re-running `install.sh` is idempotent — it is safe to run again at any time, but you should not
need to after the initial setup.

## Staying current (SessionStart hook)

After setup, add a `SessionStart` hook to `~/.claude/settings.json` so the companion repo
auto-pulls before every Claude Code session:

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "git -C ~/Documents/Projects/claude-agents pull --ff-only || true"
          }
        ]
      }
    ]
  }
}
```

This is the only update mechanism needed. You do **not** need to re-run `install.sh` to pick up
new agents or skills — the symlinks already point into the canonical repo, so a pull is enough.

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

## Enabling BMAD in a project

**New project:** copy the template and fill it in.

```bash
cp ~/.claude/bmad/CLAUDE.template.md ./CLAUDE.md
# edit the <...> placeholders and the "project specific, varies" lines
```

The template already contains the Companion repo section and the `@import` line. The key thing to
fill in is the project-specific stack and domain content above the import.

**Existing project** that already has a `CLAUDE.md`: add a Companion repo section and the import
line at the end:

```markdown
## Companion repo
The shared BMAD agent team lives at ~/Documents/Projects/claude-agents.
~/.claude/bmad is a symlink into it. Session start auto-pulls.

@~/.claude/bmad/bmad-workflow.md
```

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
