---
name: cockpit-decisions
description: >
  Authoring reference for cockpit ADR files (docs/data/adrs/<id>.json), owned by the architect. Use
  when creating an ADR, marking one Accepted, superseding one, or writing phase-end reconciliation.
  Encodes the exact field shape, the immutability rule, and the supersede/cross-link convention.
  Preloaded reference — it does not override the architect contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
---

# cockpit-decisions — ADR file authoring

## Purpose

Each architecture decision is one file: `docs/data/adrs/<id>.json`. The cockpit's Decisions view is
the **canonical home** for ADRs (ADR-004) — there is no `docs/specs/decisions/*.md` anymore. The
architect is the sole author. This reference pins the shape; the schema is the contract.

**Canonical schema:** `~/.claude/bmad/cockpit/src/data/types.ts` (`Adr` interface) and
`cockpit/src/data/schemas.ts` (`AdrSchema`). Schema wins on any disagreement.

## Immutability — the load-bearing rule

> **Canonical ownership source:** `cockpit/src/data/ownership.ts` (ADR-010) — `architect`
> owns every ADR region; status moves only Proposed → Accepted → Superseded. After editing,
> self-run `npm run validate:ownership -- --base main --agent architect --project <project-id>` (omit `--project` for the companion repo) from `cockpit/`.
> Release re-runs the same check inside `npm run preflight` at merge time.

An **Accepted ADR is never edited.** A changed decision spawns a **new** ADR that supersedes the
old one. The only edits ever made to an Accepted ADR are:
- setting `supersededBy` when a successor replaces it (and `status` → `Superseded`), and
- appending the `reconciliation` block at phase-end.

Both ends of a supersede chain are written deliberately: the new ADR gets `supersedes`, the old one
gets `supersededBy`.

## Field shape

> **Cross-links are intra-project by definition (ADR-012):** `adrRefs`, `dependencies`, and
> `relatedStoryIds` must reference entities in the SAME project — the cockpit resolves every
> lookup within the active project, and preflight's `refs` check fails the merge on a dangling
> or cross-project reference.

Enums: `status` ∈ Proposed · Accepted · Superseded. `chosen` ∈ "A" · "B" · "C".

- `id`: `"ADR-001"`, `"ADR-P2-001"`, or ad-hoc `"ADR-AH-003"`.
- `options`: `[{ "label": "A"|"B"|"C", "summary", "pros": [], "cons": [] }]` — record the real
  alternatives. If only the chosen path was ever recorded, a single option A is acceptable.
- `chosen`: the selected option's label.
- `context`, `decision`, `consequences`: prose strings.
- `costCapacity` (optional): present only when the decision introduces recurring/metered operations.
- `reconciliation` (optional, phase-end): `{ "drift": [{ "designed", "built", "resolution" }] }`.
- `supersedes` / `supersededBy` (optional): ADR ids.
- `relatedStoryIds`, `relatedOqIds`: arrays of ids. These are the **source-of-truth** cross-links
  the app derives inverses from — set them when you know them; pm/coordinator may backfill.
- **Never write `projectId`** — the loader injects it.

## Worked example

```json
{
  "id": "ADR-P2-001",
  "title": "Export format: CSV first, XLSX deferred",
  "status": "Accepted",
  "date": "2026-06-29",
  "phase": "Reporting",
  "context": "Analysts need to move report data into spreadsheets. Two viable formats.",
  "options": [
    { "label": "A", "summary": "CSV via the existing serialiser", "pros": ["Zero new deps", "Trivial"], "cons": ["No formatting/formulas"] },
    { "label": "B", "summary": "XLSX via a new library", "pros": ["Rich formatting"], "cons": ["Heavy dep", "More surface"] }
  ],
  "chosen": "A",
  "decision": "Ship CSV now using src/lib/csv.ts; revisit XLSX only on demand.",
  "consequences": "Export is a thin wrapper over the existing serialiser. XLSX is out of scope until a request lands.",
  "relatedStoryIds": ["042"],
  "relatedOqIds": []
}
```

## Writing procedure

1. **New ADR** → write a fresh file with the shape above; `status` starts `Proposed`, moves to
   `Accepted` at the approval gate.
2. **Supersede** → create the new ADR with `supersedes: "<old-id>"`; edit the old one to set
   `supersededBy` and `status: "Superseded"`. Do not otherwise touch the old body.
3. **Reconciliation** (phase-end) → append the `reconciliation.drift` array to the relevant
   Accepted ADR(s). This is the one content edit permitted on an Accepted ADR.
4. Write valid JSON (2-space indent, trailing newline).

## Validate

The loader throws `Invalid Adr in <file>: <reason>` on a schema violation. Confirm by opening the
Decisions view (`cd ~/.claude/bmad/cockpit && npm run dev`) — the ADR must render its options and
chosen marker. In the companion repo, `npm test` runs the full validation suite.
