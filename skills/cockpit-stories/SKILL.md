---
name: cockpit-stories
description: >
  Authoring reference for cockpit story files (docs/data/stories/<id>.json). Use whenever you
  create or update a story: pm writes the spec region, implementing agents (developer/ui-dev/dba)
  write the impl region + status, qa writes the qaReport region + verdict + status. Encodes which
  region each agent owns, the exact field shape, and how to validate. Preloaded reference — it does
  not introduce a new gate or override your agent contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
---

# cockpit-stories — story file authoring

## Purpose

A story is one file: `docs/data/stories/<id>.json`, `<id>` zero-padded (`"016"`, `"092"`). Three
agents write **disjoint regions** of it across the lifecycle. Hand-writing JSON drifts from the
schema; this reference pins the exact shape and tells you which region is yours. The schema is the
real contract — read it first.

**Canonical schema:** `~/.claude/bmad/cockpit/src/data/types.ts` (`Story` interface) and
`cockpit/src/data/schemas.ts` (`StorySchema`, the enum values). When this file and the schema
disagree, the schema wins.

## Region ownership — write only yours

> **Canonical ownership source:** `cockpit/src/data/ownership.ts` (the machine-readable
> manifest, ADR-010). The table below is a human-readable mirror — when they disagree, the
> manifest wins. After editing entity files, self-run the validator from `cockpit/`:
> `npm run validate:ownership -- --base main --agent <your-role> --project <project-id>` (omit `--project` for the companion repo) — a nonzero exit means you
> wrote outside your region; fix before handing off. Release re-runs the same check inside
> `npm run preflight` as the merge gate.

| Region / fields | Owner | When |
|---|---|---|
| `title`, `owner`, `epicSource`, `userStory`, `acceptanceCriteria`, `technicalNotes`, `dependencies`, `outOfScope`, `verificationPlan`, `adrRefs` | **pm** | Sharding / revision |
| `status` = `Draft` / `Approved` / `Blocked` | **pm** | Sharding & approval |
| `status` = `In Progress` / `In Review`, plus the `impl` block | **developer / ui-dev / dba** | Pick-up / completion |
| `qaReport`, `qa`, `qaNote`, and `status` = `Done` / `Blocked` | **qa** | Verification |
| `revisionLog` | **pm** | On revision |

Never edit a region you don't own. An implementing agent never rewrites the spec; qa never edits
`impl`; pm never writes `qaReport`.

## Field shape

> **Cross-links are intra-project by definition (ADR-012):** `adrRefs`, `dependencies`, and
> `relatedStoryIds` must reference entities in the SAME project — the cockpit resolves every
> lookup within the active project, and preflight's `refs` check fails the merge on a dangling
> or cross-project reference.

Enums (exact strings): `status` ∈ Draft · Approved · In Progress · In Review · Done · Blocked.
`qa` ∈ none · Approved · Needs Changes · Blocked. `owner` ∈ pm · architect · developer · ui-dev ·
dba · qa · release · code.

- `acceptanceCriteria`: `[{ "text": "..." }]`
- `verificationPlan`: `[{ "command": "...", "checks": "..." }]`
- `impl`: `{ "branch", "commit", "filesTouched": [], "notes": [], "verificationRun": [] }` — `notes`
  and `verificationRun` are arrays of strings; omit the whole block until work is done.
- `qaReport`: `{ "verdict", "confidence", "perAc": [{ "ac", "evidence" }], "fixRequests": [] }` —
  the field is `perAc`, not `perAcEvidence`.
- `revisionLog`: `[{ "date", "change", "reason" }]`
- **Never write `projectId`** — the loader injects it from the project descriptor. Entity files on
  disk carry no `projectId`.

## Worked example (a story mid-lifecycle, ready for QA)

```json
{
  "id": "042",
  "featureId": "feat-example",
  "title": "Add CSV export to the report view",
  "owner": "developer",
  "status": "In Review",
  "qa": "none",
  "qaNote": "—",
  "adrRefs": ["ADR-P2-001"],
  "epicSource": "ADR-P2-001",
  "userStory": "As an analyst, I want to export a report as CSV, so I can share it in a spreadsheet.",
  "acceptanceCriteria": [
    { "text": "An Export CSV button appears on the report toolbar." },
    { "text": "The CSV columns match the on-screen table headers in order." }
  ],
  "technicalNotes": "Reuse the existing serialiser in src/lib/csv.ts.",
  "dependencies": [],
  "outOfScope": "XLSX export.",
  "verificationPlan": [
    { "command": "npm run build", "checks": "Builds clean." }
  ],
  "impl": {
    "branch": "feat/example",
    "commit": "a1b2c3d",
    "filesTouched": ["src/routes/report.tsx", "src/lib/csv.ts"],
    "notes": ["Wired the toolbar button to the existing csv serialiser."],
    "verificationRun": ["npm run build → PASS", "npm run lint → 0 errors"]
  },
  "revisionLog": []
}
```

## Writing procedure

1. **Read the current file** (or, when pm creates a new story, copy the shape above). Never blind-write.
2. Edit **only your region**. Leave every other field exactly as found.
3. Keep enum strings exact — a typo (`"Wip"`, `"In-Review"`) fails schema validation on load.
4. Write the whole file back as valid JSON (2-space indent, trailing newline).

## Validate

The cockpit loader throws `Invalid Story in <file>: <reason>` on any schema violation. In a project,
confirm by loading it: `cd ~/.claude/bmad/cockpit && npm run dev` and open the Stories view — the
story must render without a load error. In the companion repo itself, `npm test` runs the full
zod-validation suite over every `docs/data` file.
