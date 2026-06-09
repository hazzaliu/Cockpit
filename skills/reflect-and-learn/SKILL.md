---
name: reflect-and-learn
description: >
  End-of-cycle BMAD retrospective. Use ONCE at the Wrap step — after all of a feature/epic's
  stories are merged — to capture durable learnings (corrections, patterns, gaps) and propose where
  they should be recorded. Read-only and human-gated: it proposes, you approve, and approved
  project-level learnings are written to the project's OWN CLAUDE.md by the pm agent. Never edits the
  shared template (agents, skills, bmad-workflow). Do NOT use mid-cycle or during implementation.
disable-model-invocation: true
allowed-tools:
  - Read
  - Grep
  - Glob
---

# reflect-and-learn — end-of-cycle BMAD retrospective

## Purpose

Make the BMAD flow a little smarter after each completed cycle by capturing what was learned and
proposing where to record it durably — instead of letting it evaporate with the session. It captures
three kinds of knowledge:

1. **Corrections** — something an agent got wrong that a human overrode.
2. **Patterns** — an approach that worked well enough it should become the default.
3. **Gaps** — missing context, a missing agent responsibility, or a repeated task with no skill.

It is **read-only**. It produces a categorized proposal and stops at a human review gate. It writes
nothing itself; approved changes are applied by the agent that owns the target.

## When to run it

**Once per cycle, at the Wrap step** — after every story in a feature/epic is merged and `main` is
up to date. It is invoked explicitly (it does not auto-fire) and is opt-in: skip it for trivial
cycles. Do **not** run it per story, per phase transition, per QA verdict, or per correction —
batching the whole cycle into one retro is the point. Mid-cycle corrections are captured here as
input, not acted on while implementation is live (specs and CLAUDE.md are locked during a cycle).

## Boundary — what it may and may not touch

This skill ships from the shared `claude-agents` template and runs inside consuming projects. The
agents and skills a project sees are **symlinks back into that shared template**, so writing to them
would silently change the BMAD flow for *every* project.

- ✅ **May propose writes to the consuming project's own `CLAUDE.md`** — the project-authored region
  **above** the `@~/.claude/bmad/bmad-workflow.md` import line. These are applied by `pm`.
- ❌ **Must never edit** `~/.claude/bmad/**`, the symlinked `agents/*.md`, the `skills/*/SKILL.md`,
  or `bmad-workflow.md`. A learning that belongs upstream is an **Upstream candidate** — a
  recommendation for the human to apply deliberately to the `claude-agents` repo, never an auto-write.
- ❌ **Must never edit** locked planning artefacts under `docs/specs/`, or the Story HQ.

## Protocol

### Step 1 — Audit the cycle (read-only)

Gather, without writing anything:
- **Session corrections.** Scan the conversation for human overrides — signal phrases like
  *"no, use X" · "don't do Y" · "actually…" · "that's wrong" · "you missed" · "this broke" ·
  "use X not Y" · "revert that"*. Each is a candidate Correction.
- **Story HQ** (`docs/stories/story-hq.html`). Read each story's IMPL notes, QA verdicts/Fix
  Requests, Risk Notes, and Recommended Follow-ups — these already record what was hard, what QA
  caught, and what was deferred. (Resolved `but-for-real` BLOCK findings live here too.)
- **Project `CLAUDE.md`.** Read it so Step 4 can de-duplicate against rules that already exist.

### Step 2 — Categorize every learning

| Type | What it is | Proposed destination |
|------|------------|----------------------|
| **Convention** | How *this project* writes code (naming, patterns, a project-specific rule) | Project `CLAUDE.md` (pm writes) |
| **Workflow Fix** | A step *this project* should add/reorder in its own process | Project `CLAUDE.md` (pm writes) |
| **Upstream candidate** | A generic improvement to an agent, the BMAD workflow, or a skill | Recommendation only — human PRs it into `claude-agents` |
| **New Skill candidate** | A task repeated **3+ times** with no skill | Proposal only — human authors it into `claude-agents/skills/` |

When unsure whether a learning is project-specific or generic, default to **project `CLAUDE.md`** —
the template stays generic, and a project-local rule can be promoted upstream later.

### Step 3 — Write each learning as an actionable statement

```
### Learning [N]
**Type:** Convention | Workflow Fix | Upstream candidate | New Skill candidate
**Confidence:** High | Medium | Low
**Discovered via:** correction override | QA / but-for-real finding | follow-up | observed pattern
**Evidence:** story NNN, the QA Fix Request, or a quoted correction — something concrete
**Statement:** one imperative, specific sentence Claude can act on directly
**Destination:** exact file + section (or "Upstream candidate — claude-agents")
```

Good (specific, actionable): *"Validate auth in the service layer, not only middleware." ·
"Run the project test command before flipping a story to In Review."*
Bad (vague): *"Be more careful with auth." · "Tests should be better."*

### Step 4 — De-duplicate

Read the target sections first. If an identical rule exists → **skip**. If a weaker version exists →
propose **replacing** it with the stronger one. If several say the same thing → **merge** into one.

### Step 5 — Human review gate (mandatory; nothing is written before this)

Present the proposal and stop:

```
## reflect-and-learn — proposal

**Cycle:** <feature/epic>
**Learnings:** <N>   (Project CLAUDE.md: <n>  ·  Upstream candidates: <n>  ·  New skill: <n>)

| # | Type | Statement | Destination | Action |
|---|------|-----------|-------------|--------|
| 1 | Convention | … | Project CLAUDE.md › <section> | ADD |
| 2 | Workflow Fix | … | Project CLAUDE.md › <section> | REPLACE rule "…" |
| 3 | Upstream candidate | … | claude-agents › agents/qa.md | RECOMMEND (manual) |

Apply the project-CLAUDE.md changes? [all / pick / none]
```

### Step 6 — Apply approved changes (delegated, never by this skill)

- **Project `CLAUDE.md` changes** → hand the approved statements to the **`pm`** agent to write into
  the project's own `CLAUDE.md`, above the import line. pm never removes an existing rule; it adds,
  or replaces and tags the old one `<!-- superseded: <date> -->`.
- **Upstream candidates / new-skill proposals** → leave as written recommendations in the report for
  the human to apply to the `claude-agents` repo. Do not write them anywhere.

## Output (after pm has applied approved writes)

```
## reflect-and-learn — complete

**Cycle:** <name>   **Date:** <ISO date>

| Destination | Section | Action | Summary |
|-------------|---------|--------|---------|
| Project CLAUDE.md | <section> | ADDED (by pm) | … |

**Upstream candidates (manual, for the claude-agents repo):**
- agents/qa.md › … — <recommendation>

**New skill proposals:** <none | name + detected pattern>
```

## Anti-patterns

- ❌ Editing the shared template — agents, skills, or `bmad-workflow.md`. Project `CLAUDE.md` only.
- ❌ Auto-creating a new skill file. Propose it; the human authors it upstream.
- ❌ Writing any file from this skill. It proposes; `pm` applies project-CLAUDE.md changes.
- ❌ Running it mid-cycle, per story, or per correction — it is a single Wrap-step gate.
- ❌ Vague learnings. Every statement is specific enough to act on, with concrete evidence.
- ❌ Skipping the human review gate, or removing an existing rule rather than superseding it.

## Attribution

Adapted for the BMAD flow from the community `reflect-and-learn` retrospective skill. Reworked to be
read-only and human-gated, to write only to the consuming project's CLAUDE.md (via pm), and to treat
shared-template changes as upstream recommendations rather than auto-writes.
