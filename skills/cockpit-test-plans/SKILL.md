---
name: cockpit-test-plans
description: >
  Authoring reference for cockpit test-plan files (docs/data/test-plans/<featureId>.json), owned by
  pm. Use when seeding or revising a feature's manual test plan. Encodes the exact step shape and
  the agent-vs-human boundary (pm writes step text; result/comment are human-only). Preloaded
  reference — it does not override the pm contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
---

# cockpit-test-plans — test-plan file authoring

## Purpose

One manual test plan per feature: `docs/data/test-plans/<featureId>.json`. pm seeds it at sharding
with **high-level, user-facing smoke steps** — flows a human walks to confirm the feature works
end-to-end, not per-AC technical checks. The architect prunes/adds step descriptions at phase-end
reconciliation.

**Canonical schema:** `~/.claude/bmad/cockpit/src/data/types.ts` (`TestPlan`, `TestStep`) and
`cockpit/src/data/schemas.ts` (`TestPlanSchema`). Schema wins.

## The agent-vs-human boundary

pm writes the step **`label` and `instruction` only**. The `result` (pass/fail/blocked) and
`comment` are **human input** entered in the cockpit and server-written to `docs/data/local/` — an
agent never authors or edits them. Author each step with `result: null` and no `comment`; the human
fills those in via the Tests view.

## Field shape

- `id`: a stable plan id, e.g. `"tp-<featureId>"`.
- `featureId`: the feature this plan belongs to (matches a `docs/data/features/<id>.json`).
- `title`: e.g. `"Manual Test Plan — <Feature name>"`.
- `steps`: `[{ "label", "instruction", "result": null, "comment"? }]` — `label` is a short bold
  lead-in; `instruction` is what to do + the expected result. `result` ∈ `"pass"` · `"fail"` ·
  `"blocked"` · `null`. Author with `null`.
- **Never write `projectId`** — the loader injects it.

## Worked example

```json
{
  "id": "tp-feat-example",
  "featureId": "feat-example",
  "title": "Manual Test Plan — CSV Export",
  "steps": [
    {
      "label": "Export button visible",
      "instruction": "Open the report view. Confirm an Export CSV button appears on the toolbar.",
      "result": null
    },
    {
      "label": "CSV matches table",
      "instruction": "Click Export CSV and open the file. Confirm columns match the on-screen headers in order.",
      "result": null
    }
  ]
}
```

## Writing procedure

1. Seed one plan per feature at sharding. Steps are user-facing ("open the app and do X"), not
   `npm run` checks.
2. Author every step with `result: null` and no `comment` — those are the human's to set.
3. At phase-end, the architect edits step **descriptions** to match what shipped (prune cut steps,
   add emerged ones) — never touching result/comment.
4. Write valid JSON (2-space indent, trailing newline).

## Validate

The loader throws `Invalid TestPlan in <file>: <reason>` on a schema violation. Confirm via the
Tests view (`cd ~/.claude/bmad/cockpit && npm run dev`). In the companion repo, `npm test` runs the
full suite.
