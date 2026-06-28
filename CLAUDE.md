# claude-agents — Shared BMAD Team (template repo)

This repo is **not a project**. It is the central, reusable source of truth for a generic BMAD
(Breakthrough Method of Agile AI-driven Development) team that is consumed by other projects.

## What's here

- `agents/*.md` — the BMAD specialist subagents (generic; tool specifics deferred to each project's CLAUDE.md). These are symlinked into `~/.claude/agents/` so they're available in every project.
- `skills/<name>/SKILL.md` — central, reusable skills symlinked into `~/.claude/skills/` (user scope = every project). A skill is wired in either by **preloading into an owning agent** via that agent's `skills:` frontmatter (e.g. `but-for-real` → `qa`, so a restricted-tools agent can use it without exposing the `Skill` tool), or by being **invoked from the main thread at a workflow gate** referenced in `bmad-workflow.md` (e.g. `reflect-and-learn` at Wrap). All skills set `disable-model-invocation: true` so they only run where deliberately wired in. Adapt skills to the BMAD flow rather than importing community skills verbatim: strip foreign vocabulary (Coordinator/SM/sprint), never let a skill override an agent's existing contract or write to the shared template, and keep them generic.
- `bmad-workflow.md` — the generic BMAD workflow that governs the main chat thread. Downstream projects pull this in via `@~/.claude/bmad/bmad-workflow.md` in their own `CLAUDE.md`.
- `CLAUDE.template.md` — the starter a new project copies to its root as `CLAUDE.md` and fills in.
- `install.sh` — clones/updates this repo to `~/.claude/bmad` and (re)creates the agent **and skill** symlinks. Desktop only — ephemeral cloud containers (Claude Code on the web) never run it.
- `README.md` — full setup + update instructions, including **consuming this repo as a git submodule** (the only approach that also reaches Claude Code on the web/mobile).

## Prescriptive vs. forgiving stack

These agents assume a **fixed** core stack — **Vercel** (deploy), **Neon Postgres + Drizzle ORM**
(DB, dba-owned, versioned migrations, never `db:push`), **npm**, **TypeScript**, **Tailwind v4 +
shadcn**. The **frontend framework and backend server vary per project** and are described in each
project's own `CLAUDE.md`, not here.

## Cockpit

Project management UI lives in `cockpit/`. Start it with:

```
cd cockpit && npm run dev
```

Data files are in `docs/data/`. The cockpit reads JSON from there; agents write JSON there. Human input goes to `docs/data/local/` (gitignored). The cockpit is the canonical home for stories, ADRs, open questions, test plans, and git state — do not write to the old HTML trackers.

## Editing rules

- Keep `agents/*.md`, `skills/*/SKILL.md`, and `bmad-workflow.md` **generic**. No project names, domain models, routes, or one-off facts — those live downstream. A change here propagates to every project on its next session.
- After editing, commit and push. Consuming projects pick up changes on their next session once their `~/.claude/bmad` clone is pulled (or `install.sh` is re-run). If `~/.claude/bmad` is symlinked to a working clone, changes are live immediately.
