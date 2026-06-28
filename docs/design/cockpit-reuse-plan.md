# Cockpit prototype — reuse assessment & plan

## TL;DR

The Lovable output is **much better than a throwaway design reference** — it's idiomatic, well-structured
code on *exactly our prescriptive stack* (TanStack Start + React 19 + Vite + Tailwind v4 + shadcn + zod),
faithfully implementing the spec including the hard parts (file://-safe copy, the shared gather bridge,
ADR immutability, cross-links, hash deep-linking, the human-input-vs-agent-content split).

**Recommendation: revise the earlier "rebuild from reference" call to "adopt-and-harden."** Keep the
prototype as the foundation; spend the effort on the parts Lovable couldn't know — the data layer and the
BMAD integration — not on re-implementing UI we already have.

I reviewed the **source**, not a running build — I haven't run `npm install`/`build` yet. First step is to
confirm it builds clean.

---

## What landed (strengths — keep as-is)

- **Stack = our stack.** TanStack Start, React 19, Vite, Tailwind v4 `@theme`, shadcn/Radix, zod,
  react-hook-form, lucide, sonner. Token-only styling, no hand-rolled values — passes our `ui-dev` rules.
- **Data model is verbatim our spec** (`src/data/types.ts`) — all five entities, exact enums.
- **The shared "gather" bridge** (`gather-dialog.tsx` + `copy-to-clipboard.ts`): one reusable dialog,
  pre-selected editable markdown, the execCommand → clipboard → manual-hint cascade, per-view trigger
  phrases ("parse answers", "process test results"). This is the trickiest spec requirement and it's done right.
- **Human input is client-side + visually distinct** (`useLocalState`, the `human-block` utility,
  localStorage keys `cockpit:oq` / `cockpit:tests`). Matches the "agents never author human input" rule.
- **All views are complete and faithful:** Stories (feature sections, full expandable detail, filters,
  cross-linked ADR refs), Decisions (options A/B/C with chosen, supersede chain both ways, cost & capacity,
  reconciliation drift table, related stories/OQs, **immutability affordance** for Accepted ADRs),
  Open Questions (status auto-bump, resolution block, filters+counts), Tests (Pass/Fail/Blocked tint,
  comments, per-plan summary, grouped gather), Overview dashboard.
- **Clean of pollution** — seed data is generic/dogfood-themed (Worktree Hooks, Agent Mailbox, Cockpit UI);
  no family-hub or other project names; sensible generic localStorage prefixes.
- **Cross-links resolve** (`cross-link.tsx` `refLink`/`CrossLinkText`) and deep-link via URL hash.

## Gaps — the real work is here, not in the UI

> **As-built note (2026-06-28):** All six gaps below were resolved across F2–F5. Summary: (1) seed.ts now loads from `docs/data/` via `import.meta.glob` + zod validation (story 010); (2) all agent contracts rewritten for JSON authoring (F3, stories 013–021); (3) distribution resolved as single canonical clone + symlink (F1, ADR-001); (4) Lovable cruft stripped (story 008); (5) Vitest schema + smoke tests added (story 025); (6) runtime confirmed as local `npm run dev` (ADR-006, story 007).

1. **Data is static mock.** Every view imports from `src/data/seed.ts`. There is no loading from, or
   writing to, real files. **This is the central gap** — see Phase 2.
2. **No BMAD integration.** Nothing yet connects the app to how agents actually work. Today agents author
   `story-map.html` / `open-questions.html` markup and ADR `.md` files. Adopting this app means agents
   instead read/write **data files**, which rewrites several agent contracts + the workflow doc — see Phase 3.
3. **Distribution is undecided.** This is the template repo; trackers are currently per-project local
   artefacts. How does a React app reach every downstream project and stay updated? — see Decision A.
4. **Lovable cruft to strip:** `src/lib/lovable-error-reporting.ts`, `error-capture.ts`, `error-page.ts`,
   the `reportLovableError` call in `__root.tsx`, and the `@lovable.dev/vite-tanstack-config` dev dep.
5. **No automated tests, no lint/build verification yet.**
6. **SSR/runtime model unconfirmed.** It's TanStack Start with a Nitro server (`server.ts`/`start.ts`).
   Fine for `npm run dev` reading local files; needs a decision if we ever deploy it (Decision C).

---

## Decisions I need from you (these gate the plan)

**Decision A — Where does the cockpit live / how is it distributed?**
- **A1 (recommended): one shared app in `claude-agents`** that points at the active project's data
  directory. Mirrors how agents/skills already propagate (`install.sh`, `~/.claude/bmad`); the app is
  maintained once, every project gets fixes for free. Each project only carries its **data files**.
- A2: per-project copy of the app + its data (self-contained, Vercel-deployable per project, but the app
  code is duplicated everywhere and updates don't propagate).
- A3: hybrid — source central, projects hold a thin pointer + data.

**Decision B — Data file format & how agents edit it.**
- **B1 (recommended): one JSON file per entity** (`docs/data/stories/066.json`, `adrs/ADR-P2-001.json`,
  `questions/OQ-001.json`, `features.json`, `test-plans/<feature>.json`), validated by **zod** schemas
  derived from `types.ts`. Clean for the app to load + validate; agents write structured JSON; diffs are
  reviewable. Replaces the comment-marker/atomic-write HTML conventions.
- B2: Markdown + frontmatter (nicer prose diffs, but the structured arrays — options, per-AC evidence —
  are awkward in MD and need parsing).
- B3: a single aggregate JSON per type (fewer files, but more write-contention between agents).

**Decision C — Runtime: local-only vs deployed.**
- **C1 (recommended for v1): run locally** (`npm run dev` in the project, or a launcher) reading the repo's
  data files via TanStack loaders. No hosting, mirrors today's "open the file" flow but far richer.
- C2: also deploy to Vercel per project (build-time reads committed data) — defer to a later phase.

**Decision D — Disposition of the paused Part A/B work** (open-questions template + interactive
manual-tests in `story-map.html`). If we adopt the cockpit, these are **superseded**. Recommend: shelve
the HTML edits (don't commit), keep the `bmad-workflow.md` / `CLAUDE.template.md` wording changes only if
they still read correctly against the app, otherwise revert.

---

## Proposed phased plan (for your review)

**Phase 0 — Decisions & smoke test (½ day).** Confirm Decisions A–D. Run `npm install && npm run build &&
npm run lint` to verify the prototype is sound; fix anything broken. Land it in the repo at an agreed path.

**Phase 1 — De-Lovable & conventions pass (½ day).** Strip the error-reporting/cruft files + dep; align
`package.json`, eslint/prettier, and `components.json` to our template conventions; confirm token-only
styling and named-exports rules; commit a clean baseline.

**Phase 2 — Data layer (the keystone, ~2 days).** Define zod schemas from `types.ts`; pick the file layout
(Decision B); write a loader that reads data files (TanStack route loaders / a `@/data` provider) and
replace `seed.ts`; **migrate this repo's own Story HQ + ADR content into data files as the dogfood dataset**
so we're testing against real content; keep `useLocalState` for human input unchanged.

**Phase 3 — BMAD integration (the largest, ~3–4 days).** Rewrite the agent contracts and workflow so the
data files become the source of truth: `pm` writes story/feature JSON (not HTML), `architect` writes ADR
JSON (not `.md`, since the app is now canonical — Decision from earlier), `qa` writes the QA region of a
story's JSON, implementing agents write the IMPL region; update `bmad-workflow.md`, `CLAUDE.template.md`,
`agents/*.md`, and the "atomic write" rules to match. Wire `install.sh` + a launcher per Decision A.
Define/confirm the gather trigger phrases as the coordinator's processing entry points.

**Phase 4 — Polish & verify (~1–2 days).** Overview wired to real counts; global search; accessibility
(AA) pass; a small automated test suite (schema validation + key component smoke tests); optional Vercel
deploy story (Decision C2). Retrospective: fold learnings back into the template.

> Phases 0–2 prove the concept on real data with low risk. Phase 3 is the big commit — it changes how every
> downstream project's agents work — so we gate hard on your approval before starting it.

---

## Open risks / things to watch

- **Phase 3 is a breaking change to the BMAD template.** Existing projects with HTML trackers would need a
  one-time migration (or a grace period where both are supported). Worth a deliberate cutover plan.
- **Write-contention**: with one-file-per-entity (B1), parallel agents editing different entities won't
  collide — a real improvement over today's single-HTML atomic-write dance. Aggregate files (B3) reintroduce it.
- **The app is heavier than an HTML file** (npm install, a dev server). For a quick glance that's friction;
  a built-static or a tiny launcher mitigates it.
- **`docs/` is gitignored in this template repo** — the app *source* must live outside `docs/`; only
  per-project *data* sits under a (project-tracked) data dir.
