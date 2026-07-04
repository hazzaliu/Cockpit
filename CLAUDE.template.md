# <PROJECT NAME> — Project Conventions

> **How to use this template.** Copy this file to your project root as `CLAUDE.md`, then fill in the
> `<...>` placeholders and the sections marked _project specific, varies_. The prescriptive lines
> (TypeScript, npm, Tailwind/shadcn, Drizzle + Neon, Vercel, etc.) are shared across all our projects —
> keep them. The final line `@~/.claude/bmad/bmad-workflow.md` pulls in the shared BMAD workflow; leave
> it in place so workflow updates propagate automatically. Everything above that line is yours to edit.

This document is the source of truth for all agents working on this project.
Read it fully before writing any code.

<One-paragraph description of what this project is and does.>

## Technology Stack

- **Framework**: _project specific, varies_ — <e.g. TanStack Start, Next.js, Remix>
- **UI library**: _project specific, varies_ — <e.g. React 19>
- **Language**: TypeScript — always. Never create `.js` or `.jsx` files.
- **Build tool**: _project specific, varies_ — <e.g. Vite>
- **Package manager**: **npm** (`package-lock.json` is the committed lockfile). Do not use Bun, pnpm, or Yarn.
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui (Radix primitives), CVA for variants
- **Server state**: _project specific, varies_ — <e.g. TanStack Query>
- **Server code**: _project specific, varies_ — <e.g. TanStack Start server functions, Express, Hono>
- **Database**: Drizzle ORM + Neon Postgres. Migrations are versioned via drizzle-kit (`db:generate` + `db:migrate`) and owned solely by the `dba` agent — never `db:push`.
- **AI runtime** (optional): Anthropic Claude TS SDK — Sonnet for deep reasoning, Haiku for quick/cheap calls.
- **Auth** (optional): prefer Jose (email + password).
- **Charts**: Recharts + the `Sparkline` primitive
- **Animation**: _project specific, varies_ — if used, always honour `prefers-reduced-motion`.
- **Forms / validation**: react-hook-form + Zod
- **Icons**: `lucide-react`
- **Toasts**: `sonner`
- **Linting**: ESLint (flat config, `eslint.config.js`) with TypeScript + React Hooks plugins
- **Formatting**: Prettier
- **Deploy**: Vercel, preview deploys per branch

## File Organisation

Framework-specific directories (routes/pages/server entrypoints) _vary_ — document yours here. The
following are constant across our projects:

- `src/` — application source. Alias: `@/` resolves to `src/`.
- `src/components/ui/` — shadcn/ui primitives (generated/managed by the shadcn CLI; `components.json` configures it).
- `src/lib/` — utilities, types, data access. `*.server.ts` is server-only code.
- `src/lib/db/schema/` — Drizzle table schemas (one file per table + `index.ts` barrel). **Only the `dba` agent edits these.**
- `src/lib/db/` — DB client and idempotent seed (`seed.ts`).
- `drizzle/` — drizzle-kit migration output: generated SQL + `meta/_journal.json`. **Only the `dba` agent edits this; all other agents treat it as read-only.**
- `src/styles.css` — global styles + the Tailwind v4 `@theme` token block.
- `docs/specs/` — locked planning artefacts (`architecture.md`, `PRD.md`, etc.). Never modify during implementation. ADRs live in `docs/data/adrs/` — `docs/specs/decisions/` is retired.
- `docs/data/` — cockpit data directory (agent-authored, validated by zod). Subdirectories: `stories/`, `features/`, `adrs/`, `questions/`, `test-plans/`, `project.json`, `git-state.json`; `local/` (gitignored — app-exported human input, never committed).

## Design System

- Use shadcn/ui primitives from `src/components/ui/` and compose with `cn()` (`src/lib/utils.ts`).
- Variant-based styling uses `class-variance-authority` (`cva()`). Conditional classes use `clsx`/`cn`.
- All design tokens live in the `@theme` block in `src/styles.css`. Reference them via Tailwind utilities — avoid raw `style={{ ... }}` and avoid arbitrary values; add a token instead.
- Icons: import from `lucide-react`.

## API Conventions

- All endpoints and server functions return JSON.
- Success shape: the resource or collection directly.
- Error shape (everywhere): `{ ok: false, error: { code: string, message: string } }` — stable error codes, no raw stack traces.
- Server-only modules use the `.server.ts` suffix and must never be imported into client code.

## Code Style

### TypeScript

- Single quotes for strings in TS/TSX code.
- Double quotes for JSX attribute values (`className="nav"`).
- Functional components with explicit prop interfaces.
- Arrow functions for inline event handlers.
- **Named exports only — no default exports.**
- Trailing commas in multiline object literals and arrays.
- Never use `any`. Use `unknown` and narrow it.

### React Components (when using React)

- Component files use `.tsx`.
- Define prop interfaces explicitly.
- Use `cn()` / `clsx` for conditional Tailwind class composition.
- Use `class-variance-authority` for variant-based styles.

### Tailwind CSS

- Utility classes only. No inline styles.
- Avoid arbitrary values — add a token to the `@theme` block instead.
- Extract complex repeated styles into components, not `@apply`.

## Git Conventions

- Branch naming: `feature/short-description`, `fix/short-description`, `chore/short-description`
- Commit messages: conventional commits format (`feat:`, `fix:`, `chore:`).
- Never commit directly to `main`.
- One logical change per commit.
- **`release` deletes feature branches itself (remote and local) immediately after a clean merge.** This does not depend on the repo's GitHub "auto-delete branches on merge" setting — that's a per-repo toggle, not something to assume is configured everywhere.

## Development Scripts

Run with npm (`npm run <script>`):

- `npm install` — install dependencies (writes/uses `package-lock.json`)
- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run lint` — ESLint (`eslint .`)
- `npm run format` — Prettier (`prettier --write .`)

> DB scripts (`dba`-only): `db:generate` (drizzle-kit generate — author a migration from a schema change), `db:migrate` (drizzle-kit migrate — apply pending migrations), `db:seed` (idempotent seed). `db:push` is intentionally **not** used: schema changes ship as versioned migrations, not direct pushes.

## Testing

<Describe the project's test framework and conventions, or state "not yet configured".>

- Unit tests alongside source (`.test.ts` / `.test.tsx`).
- Prefer testing pure logic and server functions.
- "Verify before done" means: `npm run build` is green, `npm run lint` is clean, and the story's acceptance criteria pass.

## Story HQ — Phase Status

Phase tracking uses the `phase` field on `docs/data/features/<id>.json`. States: `Backlog` → `Scoping` → `In Progress` → `Done`. The cockpit renders this at `http://localhost:5173` (run `cd cockpit && npm run dev`).

- `pm` sets `Scoping` when sharding stories for a phase (writes the feature JSON).
- The first implementing agent to pick up a story sets `phase` to `In Progress` in the feature JSON.
- Saying **"let's plan the next phase"** (or equivalent) triggers the main thread to mark remaining open stories Done and advance the feature phase, then invoke `pm` to shard the next phase.
- QA sets `phase` to `Done` in the feature JSON when it approves the last story in a feature.

## Companion repo

The shared BMAD agent team lives in the canonical companion repo at
`~/Documents/Projects/claude-agents`. It is not a clone — it IS the authoritative source, and
`~/.claude/bmad` is a symlink into it.

- **Session start:** a `SessionStart` hook runs `git -C ~/Documents/Projects/claude-agents pull --ff-only` to keep the companion repo current before any session begins.
- **Pushing upstream changes:** if you identify improvements to agents, skills, or the workflow that should be shared across all projects, do NOT push them yourself. Route the change through the `release` agent (Mode G — Push template changes to companion repo), which commits with a conventional message and pushes to `origin main` of the companion repo. No silent or unattributed pushes.

## Migrating from HTML trackers to the cockpit

**Hard switch — no dual-format grace period.** When your project adopts the cockpit, convert all
legacy trackers in a single session. Once migration is complete, the HTML/markdown files are deleted
(via the `release` agent: `git rm`). Agents stop reading `story-hq.html` and `decisions/*.md`
immediately after cutover. No parallel maintenance of both formats.

### What pm migrates

**1. story-hq.html → docs/data/stories/\<id\>.json**
Invoke `pm`: _"migrate story-hq.html to docs/data/stories/"_. For each
`<!-- STORY:NNN START -->` … `<!-- STORY:NNN END -->` block, extract title, owner, status,
acceptanceCriteria, technicalNotes, dependencies, outOfScope, verificationPlan, and (if present)
the impl block and QA report. Write each story as `docs/data/stories/<id>.json` matching the Story
schema. Populate `featureId` from the feature the story belongs to.

**2. open-questions.html → docs/data/questions/\<id\>.json**
Invoke `pm`: _"migrate open-questions.html to docs/data/questions/"_. For each question card,
extract id, title, description, status, raisedBy, relatedTo, and (if resolved) the resolution.
Write each as `docs/data/questions/OQ-<NNN>.json` matching the OpenQuestion schema.

**3. Feature JSON** — for each milestone/feature, create `docs/data/features/<id>.json` with name,
branch, phase, goal, and adrRefs. pm owns this.

**4. Test plans** — migrate any manual-test steps from the story tracker into
`docs/data/test-plans/<featureId>.json`. pm owns this.

### What architect migrates

**docs/specs/decisions/\*.md → docs/data/adrs/\<id\>.json**
Invoke `architect`: _"migrate docs/specs/decisions/ to docs/data/adrs/"_. For each `.md` ADR, map
the prose sections to JSON fields: context, options (A/B/C with summary, pros, cons), chosen,
decision, consequences, status (Proposed/Accepted/Superseded), supersedes/supersededBy if
applicable. Write as `docs/data/adrs/<id>.json` matching the Adr schema. Once JSON is written, the
`release` agent runs `git rm docs/specs/decisions/*` to delete the originals.

### Verification

After migration, run `cd cockpit && npm run dev` and confirm all stories, decisions, questions, and
test plans appear correctly in the cockpit. Then invoke `release` to `git rm` the legacy
HTML/markdown files and commit the cutover. pm migrates stories, features, questions, and test
plans; architect migrates ADRs.

## BMAD Workflow

<!--
  Choose how this project consumes the shared BMAD team, then keep ONE import line below:

  A) Per-machine install (desktop only — install.sh symlinks into ~/.claude):
        @~/.claude/bmad/bmad-workflow.md

  B) Git submodule (works on desktop AND Claude Code on the web — recommended):
        Add claude-agents as a submodule at .bmad with a relative url (../claude-agents.git),
        symlink .claude/agents -> ../.bmad/agents and .claude/skills -> ../.bmad/skills,
        add .claude/setup.sh + a SessionStart hook to init the submodule, then use:
        @.bmad/bmad-workflow.md
        (Full recipe: README "Consuming via git submodule".)
-->
@~/.claude/bmad/bmad-workflow.md
