# claude-agents

A reusable **BMAD** (Breakthrough Method of Agile AI-driven Development) team for Claude Code —
a set of specialist subagents plus a shared workflow document — maintained centrally here and
imported into all my projects. Edit it once; every project picks up the change.

## What you get

| File | Purpose | How a project consumes it |
|------|---------|---------------------------|
| `agents/*.md` | 11 BMAD specialist subagents | symlinked into `~/.claude/agents/` (user scope) |
| `skills/<name>/SKILL.md` | central reusable skills, each owned by one agent | symlinked into `~/.claude/skills/` (user scope); preloaded by the owning agent's `skills:` frontmatter |
| `bmad-workflow.md` | the generic BMAD workflow that governs the main thread | `@import`-ed by the project's `CLAUDE.md` |
| `CLAUDE.template.md` | starter `CLAUDE.md` for a new project | copied + filled in |
| `install.sh` | clone/update + symlink helper | run once per machine, re-run to update |

### The agents

`pm` · `architect` · `developer` · `ui-dev` · `dba` · `qa` · `release` · `code` · `ask` · `debug` · `review`

### The skills

Central skills live in `skills/<name>/SKILL.md` and are symlinked into `~/.claude/skills/` (every
project). A skill is wired into the flow one of two ways:

- **Preloaded into an owning agent** via that agent's `skills:` frontmatter, which injects the skill
  content at startup (e.g. `but-for-real` → `qa`). This matters because the BMAD agents run on
  restricted `tools:` allowlists that don't include the `Skill` tool — preloading injects the skill
  without loosening an agent's tool scope.
- **Invoked from the main thread at a workflow gate**, referenced from `bmad-workflow.md` (e.g.
  `reflect-and-learn` at the Wrap step). The main thread has the `Skill` tool by default.

Both kinds set `disable-model-invocation: true`, so a skill only runs where it's deliberately wired
in — never auto-firing in some unrelated context.

Community skills are **adapted, not imported verbatim**: foreign vocabulary (Coordinator/SM/sprint,
parallel verdict systems, project-specific status files) is stripped, and no skill is allowed to
override an agent's existing contract — e.g. a review skill feeds QA's `APPROVED`/`NEEDS CHANGES`/
`BLOCKED` verdict and the AC checklist rather than replacing them.

| Skill | Owner | What it adds |
|-------|-------|--------------|
| `but-for-real` | `qa` | An adversarial five-lens pass (Saboteur, Integration Skeptic, Time Traveller, Security Auditor, Test Auditor) that deepens QA's risk-based checks; findings fold into the existing QA report and verdict. |
| `reflect-and-learn` | main thread (Wrap step) | A once-per-cycle, human-gated retrospective. Reads the session's corrections + the Story HQ, proposes durable learnings, and (on approval) has `pm` write project-level ones into the project's own `CLAUDE.md`. Generic improvements are surfaced as upstream recommendations — it never edits the shared template. |

### Fixed stack vs. per-project stack

The agents are **prescriptive** about the parts of the stack that are constant across all my projects,
and **forgiving** about the parts that vary:

- **Prescriptive (baked into the agents + template):** Vercel (deploy) · Neon Postgres + Drizzle ORM + drizzle-kit (DB, `dba`-owned, versioned migrations, never `db:push`) · npm · TypeScript · Tailwind v4 + shadcn/ui · react-hook-form + Zod · ESLint flat config + Prettier.
- **Forgiving (each project declares its own in `CLAUDE.md`):** frontend framework, UI library, build tool, server-state lib, backend server, animation lib.

## One-time setup (per machine)

```bash
git clone https://github.com/YarnMeister/claude-agents.git ~/.claude/bmad
~/.claude/bmad/install.sh
```

`install.sh` clones (or pulls) this repo to `~/.claude/bmad`, symlinks every agent into
`~/.claude/agents/`, and symlinks every skill into `~/.claude/skills/`, making the whole BMAD team
available in **every** project on your machine.

> **Tip — live editing.** If you also keep a working clone elsewhere (e.g. `~/Documents/Projects/claude-agents`)
> and want your edits to be live without a push/pull round-trip, point the consumed path at it:
> ```bash
> rm -rf ~/.claude/bmad && ln -s ~/Documents/Projects/claude-agents ~/.claude/bmad
> ~/.claude/bmad/install.sh   # re-link agents from the working clone
> ```

## Enabling BMAD in a project

**New project:** copy the template and fill it in.

```bash
cp ~/.claude/bmad/CLAUDE.template.md ./CLAUDE.md
# edit the <...> placeholders and the "project specific, varies" lines
```

**Existing project** that already has a `CLAUDE.md`: just add the import line at the **end** of it:

```markdown
@~/.claude/bmad/bmad-workflow.md
```

That single line pulls the shared workflow into the project's context at every session launch.

## How updates propagate (the whole point)

`@import` is re-expanded **every time a Claude Code session starts** — it is not pinned or cached
across sessions. So the update story is just:

1. Edit an agent or `bmad-workflow.md` **here**, commit, push.
2. On each consuming machine: `~/.claude/bmad/install.sh` (a `git pull` + re-link).
3. Next session in any project sees the new agents and skills (via symlink) and the new workflow (via `@import`).

If `~/.claude/bmad` is symlinked to your working clone (see the tip above), step 2 is unnecessary —
changes are live on the next session immediately.

## Managing project-specific `CLAUDE.md` content

This is the key separation that makes the template reusable:

```
project/CLAUDE.md
├── project-specific content        ← authored & owned by the project
│   (stack details, file layout,    ← never touched by updates here
│    domain rules, design tokens…)
│
└── @~/.claude/bmad/bmad-workflow.md ← shared, generic, updated centrally
```

- **Project-specific facts live in the project's own `CLAUDE.md`** (above the import line): the actual framework/server choice, real file paths, domain model, naming, design tokens, anything unique to that app.
- **Shared workflow + agents are referenced, not copied** — so an update here never overwrites a project's local content, and a project can never accidentally drift the shared workflow.
- The agents are written to **defer tool/path specifics to the project's `CLAUDE.md`** ("read CLAUDE.md first"), so the same generic `dba`/`developer`/`release` behave correctly whatever the project's framework is, as long as it sits on the fixed Vercel + Neon/Drizzle core.

## Why not a plugin?

A Claude Code plugin can ship agents, but (a) it can't contribute always-in-context instructions —
the BMAD workflow would become an on-demand skill rather than always governing the main thread — and
(b) plugin installs pin to a commit, so updates aren't the live per-session refresh we want here. The
clone + symlink + `@import` approach gives true "latest on every session" behaviour. (A plugin would
be the better choice if this were distributed to a wider team that wants versioned, pinned releases.)
