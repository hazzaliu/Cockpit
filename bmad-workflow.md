# BMAD Workflow (governs the main chat thread)

> This document is the **shared, generic** BMAD governance, maintained centrally in the
> `claude-agents` repo and pulled into each project via `@import`. Do not add project-specific
> facts here — those belong in the importing project's own `CLAUDE.md`. Changes made here
> propagate to every project on its next session.

This project uses BMAD (Breakthrough Method of Agile AI-driven Development): no code is written
without an approved spec to implement from. The main chat thread coordinates the pipeline;
specialist subagents (installed at user scope in `~/.claude/agents/`, symlinked from the shared
`claude-agents` repo) do the actual work.

## Pipeline

For any non-trivial feature:

1. **PRD** — invoke `pm` to draft `docs/specs/PRD.md`. STOP and surface for user approval.
2. **Architecture** — invoke `architect` to draft/update `docs/specs/architecture.md`. STOP for user approval.
3. **Story sharding** — invoke `pm` again to shard approved epics into `docs/stories/story-NNN.md`. STOP for user approval. The **foundational phase must always include a story to build the `/style-guide` page** (owned by `ui-dev`) — it establishes the theme tokens and component showcase that every later front-end story builds on, so it lands before other UI work.
4. **Implementation loop, per story:**
   - **Route the story by what it touches:**
     - **Front-end** (pages, components, styling, design tokens, UX) → `ui-dev`.
     - **Back-end / logic** (server functions, data wiring, non-UI logic) → `developer`.
     - **Schema / migrations** → `dba` first, then the implementing agent resumes on the same branch.
     - A story spanning layers is handed off on the **same branch** in order (`dba` → `developer` → `ui-dev`), or split into separate stories. Only the agent that owns each layer touches it.
   - The implementing agent works from the approved story file (commits locally only).
   - `release` (Mode A) pushes the feature branch to the remote for backup.
   - `qa` verifies against the story's acceptance criteria.
   - On QA `APPROVED`: `release` (Mode B) merges the feature branch into main. GitHub auto-deletes the remote branch on merge — no manual deletion needed.
   - On QA `NEEDS CHANGES`: re-invoke the story's implementing agent (`ui-dev` / `developer` / `dba`) with QA's Fix Request, then `release` Mode A, then `qa` again.
   - On QA `BLOCKED` (spec ambiguity): STOP, surface to user. Update PRD/architecture or re-shard the story.
5. **Wrap** — when all stories are merged, confirm `main` is up to date. GitHub auto-deletes remote feature branches on merge, so no branch cleanup is needed.

## Hard Rules for the Main Thread

- **Never write code or specs directly.** Delegate to a subagent. The main thread coordinates; it does not produce artifacts.
- **Never run git commands directly.** All git operations go through `release`.
- **Approval gates are real.** After PRD draft, after architecture draft, after story sharding, and after each QA verdict, STOP and surface. No auto-progression.
- **One subagent at a time.** Wait for completion before invoking the next. No parallel `developer` invocations unless stories are explicitly orthogonal and approved as a wave.
- **Specs lock on approval.** PRD, architecture, and CLAUDE.md are never modified during implementation. Forced changes go back to `pm` / `architect` for revision and re-approval.
- **Trust QA over Dev** on verification claims. **Trust the spec** over both on requirements.
- **Branch budget is managed automatically.** GitHub is configured to auto-delete remote branches on merge. No agent needs to run `git push origin --delete` — the ref will already be gone.
- **Front-end work goes through `ui-dev` only.** Any story that touches the UI — pages, components, styling, design tokens — is implemented by `ui-dev`, never `developer` or `code`. `ui-dev` owns the design system (the `@theme` token block, the shadcn component layer) and the directly-accessible `/style-guide` showcase route. No hand-rolled design tokens are permitted anywhere; the foundational `/style-guide` story is built before other UI stories.
- **Schema and migrations go through `dba` only.** No other agent — `developer`, `code`, `debug`, or the main thread itself — edits the Drizzle schema (the schema directory, default `src/lib/db/schema/`), edits anything under the drizzle-kit output (`drizzle/`, including `meta/_journal.json`), or runs `db:generate` / `db:migrate` / `db:push`. Stories with schema ACs route `dba` first, then `developer` resumes on the same branch (mixed stories). Migration-only work skips the full pipeline and goes straight to `dba`. The point is a versioned, repeatable migration history via stock `drizzle-kit generate` + `migrate` — not ad-hoc `db:push`, which leaves no auditable trail.

## When to Skip the Pipeline

For work that doesn't justify the spec overhead, invoke specialists directly:

- Quick UI tweak, component fix, or design-token change → `ui-dev`
- Single-file fix or quick prototype (non-UI) → `code`
- Investigating an unexplained bug → `debug`
- Question or explanation → `ask`
- Advisory review of a diff → `review`
- Any git operation regardless of source → `release`
- Migration-only work (add/alter column, add table, rename, index, etc.) → `dba`

## Subagent Roles (one-line summary)

- `pm` — writes PRD, shards stories, bootstraps CLAUDE.md. Markdown only.
- `architect` — designs architecture.md with three options + recommendation. Markdown only.
- `developer` — implements back-end / logic from a story file. Commits locally only — never pushes. Forbidden from touching the front end or schema/migrations.
- `ui-dev` — implements all front-end stories; owns the design system (`@theme` tokens, shadcn component layer) and the directly-accessible `/style-guide` showcase. Enforces token-only styling and WCAG AA. Commits locally only — never pushes. Forbidden from touching back-end/schema.
- `dba` — owns the Drizzle schema and the drizzle-kit output (`drizzle/`). The only agent that runs `db:generate` / `db:migrate`. Migrations are generated by drizzle-kit, never hand-written; `db:push` is retired in favour of versioned migrations. Refuses hand-rolled SQL and journal edits. Commits locally only.
- `qa` — verifies against story AC, writes verification report. Read + tests + Markdown reports only.
- `release` — the only agent that runs `git push` / `git merge`. Refuses to merge without QA APPROVED. Never force-pushes. Also the first responder for Vercel deployment health. Remote branches are auto-deleted by GitHub on merge. Plain-English status reports.
- `code` — quick coding without BMAD ceremony. Commits locally only. Forbidden from touching schema/migrations.
- `ask` — Q&A and explanations. Read-only.
- `debug` — systematic bug diagnosis: reproduce → hypothesize → confirm → fix.
- `review` — advisory code review. High-confidence issues only. Never edits.

## BMAD Agent Behaviour

- **Read `docs/stories/story-NNN.md`** before implementing any task. Never invent requirements.
- **Never modify `docs/specs/`** — these are locked planning artefacts. Treat them as read-only.
- **After completing a task**, append a short completion note to the relevant story file: what changed, files touched, verification results.
- **If a story is ambiguous or has a missing acceptance criterion**, stop and report the gap — do not guess.
- **No scope creep** — implement exactly what the story specifies. Note anything extra as a follow-up.

## Status Reporting Cadence

After each subagent completes, the main thread surfaces:

- **Stage**: which BMAD phase you're in.
- **Last completed**: what the subagent produced.
- **Awaiting**: approval / clarification / nothing.
- **Next**: what gets invoked after approval.

Keep it scannable. No re-explaining BMAD; the user knows the methodology.
