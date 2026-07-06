---
name: cockpit-features
description: >
  Authoring reference for cockpit feature files (docs/data/features/<id>.json). Use when pm creates
  a feature at sharding, or when the phase field transitions (implementing agent → In Progress, qa
  or main thread → Done). Encodes the exact shape and the 1-feature-1-branch rule. Preloaded
  reference — it does not override an agent contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
---

# cockpit-features — feature file authoring

## Purpose

Each feature is one file: `docs/data/features/<id>.json`. A feature maps **1:1 to a git branch**
and is the grouping unit for stories (every story's `featureId` points at one). pm authors it at
sharding; the `phase` field then transitions as work progresses.

**Canonical schema:** `~/.claude/bmad/cockpit/src/data/types.ts` (`Feature`) and
`cockpit/src/data/schemas.ts` (`FeatureSchema`). Schema wins.

## Field & phase ownership

> **Canonical ownership source:** `cockpit/src/data/ownership.ts` (the machine-readable
> manifest, ADR-010). The table below is a human-readable mirror — when they disagree, the
> manifest wins. After editing entity files, self-run the validator from `cockpit/`:
> `npm run validate:ownership -- --base main --agent <your-role> --project <project-id>` (omit `--project` for the companion repo) — a nonzero exit means you
> wrote outside your region; fix before handing off. Release re-runs the same check inside
> `npm run preflight` as the merge gate.

| Field | Owner | When |
|---|---|---|
| `id`, `name`, `branch`, `goal`, `adrRefs`, `order`, `phase` = `Scoping` | **pm** | Feature created at sharding |
| `phase` = `In Progress` | **implementing agent** (developer / ui-dev / dba) | First story in the feature is picked up |
| `phase` = `Done` | **qa** (auto, on last story) or **main thread** (explicit transition) | Phase close |

The phase-transition rules live in `bmad-workflow.md` (Phase Status Protocol). This skill is the
shape reference for the file those transitions write to. A phase update is a **single-field edit** —
change `phase`, leave everything else untouched.

## Field shape

Enums: `phase` ∈ Backlog · Scoping · In Progress · Done.

- `id`: a stable slug, e.g. `"feat-csv-export"`.
- `branch`: the single feature branch, e.g. `"feat/csv-export"`. One feature ↔ one branch; no
  per-story branches.
- `goal`: one-line statement of what the feature delivers.
- `adrRefs`: ADR ids this feature was scoped from.
- `order`: 1-based display order within the project.
- **Never write `projectId`** — the loader injects it.

## Worked example

```json
{
  "id": "feat-csv-export",
  "name": "CSV Export",
  "branch": "feat/csv-export",
  "phase": "In Progress",
  "goal": "Let analysts export any report view as CSV.",
  "adrRefs": ["ADR-P2-001"],
  "order": 3
}
```

## Writing procedure

1. **pm at sharding:** create the file with `phase: "Scoping"`, a real `goal`, the `branch`, and
   `adrRefs`. Every story you shard into this feature sets its `featureId` to this `id`.
2. **Phase transition:** edit only the `phase` field, per the Phase Status Protocol in
   `bmad-workflow.md`. Don't rewrite `goal`/`branch` during a transition.
3. Write valid JSON (2-space indent, trailing newline).

## Validate

The loader throws `Invalid Feature in <file>: <reason>` on a schema violation. Confirm via the
Overview / Stories views (`cd ~/.claude/bmad/cockpit && npm run dev`) — the feature and its stories
must group correctly. In the companion repo, `npm test` runs the full suite.
