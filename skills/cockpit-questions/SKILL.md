---
name: cockpit-questions
description: >
  Authoring reference for cockpit open-question files (docs/data/questions/<id>.json). Use when an
  agent logs a blocking unknown ("log, don't guess") or when the coordinator records a resolution
  after "parse answers". Encodes the exact shape and the agent-vs-human boundary (agents write the
  question + resolution; the answer is human-only). Preloaded reference — it does not override an
  agent contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
---

# cockpit-questions — open-question file authoring

## Purpose

Each blocking unknown the human must decide is one file: `docs/data/questions/<id>.json`. This is
the home of the **"log, don't guess"** rule — when you hit a decision that's the user's to make,
you create an open question with `status: "open"` and **stop**, rather than guessing.

## What is NOT an open question

An open question is a **blocking unknown the human must decide now** — not a parked TODO, a backlog
item, a future enhancement, or a freeform note. Do **not** create questions from a project's backlog
or notes file (e.g. `docs/stories/backlog.md`), and do not use questions to track deferred work. If
it isn't blocking a current decision, it doesn't belong here. When in doubt, leave it out and hand
it to the user to triage — a cockpit full of non-questions is worse than an empty one.

**Canonical schema:** `~/.claude/bmad/cockpit/src/data/types.ts` (`OpenQuestion`) and
`cockpit/src/data/schemas.ts` (`OpenQuestionSchema`). Schema wins.

## The agent-vs-human boundary

| Field | Owner | When |
|---|---|---|
| `id`, `title`, `description`, `status` = `open`, `raisedBy`, `relatedTo` | **any agent / coordinator** | When a blocking unknown is logged |
| `humanAnswer`, `humanStatus` | **human only** (cockpit → `docs/data/local/`) | In the browser — never an agent |
| `resolution`, `status` = `resolved` | **coordinator (main thread)** | On "parse answers", after routing the decision |

An agent never writes `humanAnswer`/`humanStatus`. The coordinator writes `resolution` only after
the human has answered and the decision has been routed.

## Field shape

Enums: `status` ∈ open · answered · resolved · parked. `raisedBy` ∈ any agent name or `coordinator`.

- `id`: `"OQ-001"`, sequential.
- `relatedTo`: `[{ "label", "href"? }]` — points at the spec section / ADR / story the question
  bears on (e.g. `{ "label": "ADR-P2-001" }`). This is the source-of-truth cross-link.
- `resolution` (optional): the coordinator's formalised outcome, written when resolved.
- **Never write `projectId`** — the loader injects it.

## Worked example (as logged by an agent — open, unanswered)

```json
{
  "id": "OQ-007",
  "title": "Should export include archived rows?",
  "description": "The report view hides archived rows by default. The CSV export spec (ADR-P2-001) does not say whether export should include them. This changes the serialiser call.",
  "status": "open",
  "raisedBy": "developer",
  "relatedTo": [{ "label": "ADR-P2-001" }, { "label": "story-042", "href": "/stories" }]
}
```

After "parse answers", the coordinator adds (the human having answered in the browser):

```json
  "resolution": "Export the currently-visible rows only; archived rows are excluded. Matches the on-screen table.",
  "status": "resolved"
```

## Writing procedure

1. **Logging (any agent):** create the file with `status: "open"`, a clear `description` of the
   decision and why it blocks you, and `relatedTo` links. Then STOP — do not guess past it.
2. **Resolving (coordinator only):** after the human answers and you've routed the decision, add
   `resolution` and set `status: "resolved"`. Only the formalised outcome is committed — raw human
   input stays in `docs/data/local/`.
3. Write valid JSON (2-space indent, trailing newline).

## Validate

The loader throws `Invalid OpenQuestion in <file>: <reason>` on a schema violation. Confirm via the
Open Questions view (`cd ~/.claude/bmad/cockpit && npm run dev`). In the companion repo, `npm test`
runs the full suite.
