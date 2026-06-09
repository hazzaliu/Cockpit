---
name: but-for-real
description: >
  QA's adversarial lens pass. Use during story verification — inside the qa agent's risk-based
  checks, after work has been mapped to acceptance criteria — to attack the implementation as a
  hostile reviewer and surface edge cases, integration mismatches, and weak tests that AC-only
  checking misses. Findings feed the existing QA report and verdict; this skill does not introduce
  a separate verdict. Not for active development or mid-task use.
disable-model-invocation: true
allowed-tools:
  - Read
  - Grep
  - Bash
  - Glob
---

# but-for-real — QA's adversarial lens pass

## Purpose

Self-review by the author shares the author's blind spots, so it drifts toward rubber-stamping.
This skill is a forcing function that makes the verifier **drop the author's mental model and attack
the work as an adversary** — "but for real though, did you actually check that?" — before a verdict
is reached.

It is **not** a parallel review stage and **not** a new gate. It is a method the `qa` agent applies
*inside its existing workflow* (the risk-based extra checks step). Its findings flow into QA's normal
report regions and feed QA's normal verdict (`APPROVED` / `NEEDS CHANGES` / `BLOCKED`). It never
overrides the AC contract: the acceptance criteria remain the checklist, and a finding outside AC is
a Recommended Follow-up unless it's a real defect, secret, or unsafe migration.

## When to run it

- After mapping the diff to each AC, before writing the verdict — as the substance of QA's
  "risk-based extra checks".
- Once per story verification cycle. Not mid-implementation, not per-commit.

## Protocol

### Step 1 — Cold read
State, in your own reasoning: *"I am not the author. I am an adversary trying to find what is
broken."* Read every changed file end to end as if seeing it new, without leaning on the story's
technical notes or the developer's implementation notes.

### Step 2 — Five hostile lenses

Run all five. Report each finding with **evidence** (a `file:line`, a call site, a command and its
output) — the same evidence bar as the rest of QA. A lens that surfaces nothing is a valid result
**only if you can say what you checked and why it holds**; never invent a finding to fill a lens, and
never wave a lens through with "looks clean". Skip a lens explicitly (with the reason) when it does
not apply to this diff — e.g. no security surface in a pure copy change.

**🔴 Saboteur — "what input breaks this?"**
- Null / undefined / empty inputs unguarded; empty arrays/maps where iteration is assumed.
- Numeric boundaries (0, -1, max, max+1).
- Network/IO calls that can time out, 429, or 503 — is failure handled?
- Runs twice / concurrently — idempotency, re-entrancy, second-call behaviour.
- Dependency (DB, external service) unavailable.

**🟠 Integration Skeptic — "what do callers actually expect?"**
- Type/shape mismatches against the **actual call sites** (read them, don't assume).
- Caller destructures something this won't always return.
- Implicit auth/session assumptions.
- Side effects on shared state, events, or webhooks — are downstream consumers ready?

**🟡 Time Traveller — "will this be legible in six months?"**
- Magic numbers / hardcoded values with no explanation.
- Knowledge buried in names (`data2`, `tmpFix`).
- Functions doing more than one thing; non-obvious logic with no comment.
- `TODO` / `FIXME` / `HACK` left without a reference.

**🔵 Security Auditor — "where are the trust boundaries?"**
(Reinforces, does not replace, QA's standing secrets/migration gate.)
- User-controlled input reaching SQL, shell, or file paths.
- Secrets/keys/tokens hardcoded or logged.
- Authorization enforced at the API layer but not the service layer.
- Sensitive fields returned that should be omitted; endpoints missing auth.

**🟣 Test Auditor — "do the tests test, or just pass?"**
- Assertions on implementation detail rather than observable behaviour.
- Happy path covered, error/edge paths not.
- Mocks that hide real failure modes.
- No test for the edge cases surfaced by lenses 1–4.
- Test descriptions that don't match what they assert.

### Step 3 — Classify

| Severity | Meaning | Effect on QA verdict |
|----------|---------|----------------------|
| 🔴 **BLOCK** | Production bug, security issue, or data loss | Verdict cannot be `APPROVED`; becomes a Fix Request (`NEEDS CHANGES`), or `BLOCKED` for a secret/unsafe migration/spec ambiguity. |
| 🟡 **WARN** | Likely to bite under real load or edge conditions | Surface in Risk Notes; fix, or record as explicitly accepted. Does not by itself block a story whose ACs all pass. |
| 🔵 **NOTE** | Smell, naming, thin coverage outside AC | Recommended Follow-up. |

## Output — folds into QA's existing report

Do **not** emit a standalone verdict. Produce a findings table and route each row into the QA report
regions the `qa` agent already writes (`docs/stories/story-hq.html`): BLOCK rows → Fix Request and the
relevant AC; WARN rows → Risk Notes; NOTE rows → Recommended Follow-ups.

```
### Adversarial lens findings

| # | Lens | Severity | File:Line | Issue | Suggested fix |
|---|------|----------|-----------|-------|---------------|
| 1 | Saboteur | 🔴 BLOCK | path:line | empty-array path throws | guard before iterate |
| 2 | Test Auditor | 🟡 WARN | path | error path untested | add failing-case test |

Lenses with no finding: <list, each with a one-line reason it holds or N/A>
```

The QA agent then sets its verdict as usual: any unresolved 🔴 ⇒ not `APPROVED`.

## Anti-patterns

- ❌ Skipping a lens because "the code looks clean" — say what you checked instead.
- ❌ Inventing a finding to avoid an empty lens. Evidence or nothing.
- ❌ Downgrading a real 🔴 to 🔵 to keep the story moving.
- ❌ Running this mid-task — it's a verification-time pass, not a development aid.
- ❌ Letting the author dismiss their own 🔴 finding without a fix or an accepted-risk decision.
- ❌ Using lens findings to override the AC contract — out-of-AC defects are follow-ups unless they're
  a real bug, secret, or unsafe migration.

## Attribution

Adapted for the BMAD QA flow from the community `but-for-real` adversarial-review skill (Josh Pigford)
and the adversarial-persona review pattern. Reworked so it serves the existing evidence-driven QA
verdict rather than imposing a parallel gate.
