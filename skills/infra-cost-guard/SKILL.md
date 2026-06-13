---
name: infra-cost-guard
description: >
  Cost lens for build/test/deploy infrastructure. Use when designing or reviewing anything that
  runs automatically and repeatedly: CI workflows, build matrices, artifact uploads,
  preview/serverless deployments, scheduled jobs. Detects gross overuse of metered facilities
  before it is baked in.
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
---

# infra-cost-guard — infrastructure cost lens

## Core principle

Every recurring automated operation must (a) name its consumer and the cadence at which that
consumer actually consumes, (b) state unit cost × platform multiplier × expected frequency,
(c) scope its trigger to the consumption cadence — not the development cadence, and (d) have a
cap and a kill switch. If any of the four is missing, the design is not done.

## The six smells

### 1 — Cadence mismatch

**What it looks like:** An expensive operation fires on every push (development cadence) but is
only consumed once per release or phase boundary (release cadence).

**The rule:** The trigger must match the consumption cadence. Ask: "Who reads this output, and
how often?" If the answer is "at a phase smoke-check, maybe once a week," a per-push trigger is
wrong by construction.

**Cheap default:** Gate expensive jobs on `main` or version tags.

**Escape hatch:** `workflow_dispatch` for on-demand runs without changing the merge trigger.

**Concrete example:** An Electron installer build matrix running on every branch push costs
roughly 144 billed minutes per push (3 targets × 2 OS × ~24 min). The installers are only
opened for a GUI smoke-check at phase boundaries. Gate them on push-to-main or a manual
dispatch instead.

---

### 2 — Multiplier blindness

**What it looks like:** A CI cost estimate that adds minutes without applying platform
multipliers.

**The rule:** The multiplier math is written into the spec or PR, never hand-waved as "it's just
CI." Multipliers to name explicitly: macOS runners ×10, Windows runners ×2, GPU/large runners
per plan, serverless GB-seconds, egress charges.

**Cheap default:** Run the logic-heavy parts on a Linux runner; use macOS/Windows only for
platform-specific smoke tests, gated on main/tags.

**Escape hatch:** Self-hosted runners at ×0 for the multiplied cost; note the maintenance
overhead in the budget block.

**Concrete example:** A 10-minute job on a macOS runner costs the same as a 100-minute job on
Linux. A spec that says "10 minutes of CI per push" without noting the runner type is incomplete.

---

### 3 — Silent fan-out products

**What it looks like:** A matrix or multi-event workflow where the cost is stated per-leg
rather than as the product.

**The rule:** Compute the product, not the terms. Fan-out sources: matrix legs × trigger events
× active branches × preview-deploy-per-commit.

**Cheap default:** Collapse the matrix to the minimum needed per cadence (e.g., one OS on PR,
all OS on main/tag).

**Escape hatch:** Cancel-in-progress on redundant runs (`concurrency: group: ..., cancel-in-progress: true`).

**Concrete example:** A workflow with `2 OS × push + pull_request triggers × every branch` runs
twice on every commit (once for the push, once for the PR event) on every platform — four times
the apparent cost.

---

### 4 — Duplicate triggers

**What it looks like:** `push: branches: ['**']` and `pull_request:` both present on the same
workflow, causing every commit on an open PR to fire two runs.

**The rule:** Exactly one verification lane per commit. Choose PR-event runs for the standard
verification pass; restrict push-trigger runs to `main` (or tags/releases only).

**Cheap default:**
```yaml
on:
  pull_request:
  push:
    branches: [main]
```

**Escape hatch:** Use `paths:` filters when only a subset of files should trigger a job; combine
with `concurrency` cancellation.

**Concrete example:** A repo with 10 open feature branches running a 5-minute workflow on both
`push` and `pull_request` doubles the per-commit cost across all branches with no verification
benefit.

---

### 5 — Retention/storage leaks

**What it looks like:** Artifacts or logs uploaded with default retention (90 days on GitHub
Free, 400 days on paid plans) and no named consumer.

**The rule:** Every upload names a consumer and the minimum retention that serves it. If nobody
reads the artifact within 24 hours of the run, the retention window should be set to 1 day.
Upload only in the workflow that serves the named consumer.

**Cheap default:** `retention-days: 1` on all artifact uploads not targeting release consumers;
upload installers only on push-to-main or tags.

**Escape hatch:** A dedicated release workflow that re-runs on tag and uploads with extended
retention for distribution.

**Concrete example:** Per-push installer artifacts at the default 90-day retention across
several active branches will exhaust the 0.5 GB GitHub Free quota within days, queuing a
billing prompt the team will see as a surprise.

---

### 6 — Always-on for sometimes-needed

**What it looks like:** A serverless function invoked on every request where static/cached
output would suffice; a cron job polling an external API more frequently than the data can
change; compute allocated 24/7 for a task that runs at phase boundaries.

**The rule:** State why the compute must run at that frequency. If no answer exists, reduce the
cadence or replace with a webhook/event trigger.

**Cheap default:** Static generation or edge-cached responses for read-heavy paths; webhooks
instead of polling crons; scheduled jobs at the slowest cadence that meets the SLA.

**Escape hatch:** On-demand invocation (button, CI event, webhook) rather than any scheduled
cadence when the trigger is already human-initiated.

**Concrete example:** A cron running `gh api` every 5 minutes to detect a new release, when
GitHub's own release webhook would push the event at zero polling cost.

---

## The budget block

The architect embeds this section in `architecture.md` under the heading `## Cost & Capacity`.
The pass rule: estimated monthly usage must fit the included quota with ≥50% headroom, or the
overage must be explicitly accepted by the human before the architecture is approved.

```markdown
## Cost & Capacity

**Platform / plan:** <name, tier, billing cycle>
**Included quota:** <Actions minutes / storage / GB-egress / serverless invocations — whichever apply>

| Operation | Trigger | Est. min/units per run | Multiplier | Est. runs/month | Est. monthly cost |
|-----------|---------|------------------------|------------|-----------------|-------------------|
| <op>      | <event> | <N>                    | <×M>       | <R>             | <N × M × R>       |

**Total estimated monthly usage:** <sum>
**Quota headroom:** <included − estimated> (<percentage>)

**Configured caps / budget alerts:** <where and at what threshold>
**Kill switch:** <the one action that stops all spend — e.g., disable the workflow file, set a
spending limit to $0, delete the preview environment>
```

---

## Red flags to grep for

Quick audit list — each of these in a workflow or config file warrants an infra-cost-guard pass:

- `branches: ['**']` appearing in the same file as `pull_request:` — duplicate-trigger smell.
- `runs-on: macos` or `runs-on: windows` without an `if:` guard restricting to main/tags.
- `strategy: matrix` in a job whose `on:` includes a push-to-branch trigger.
- `uses: actions/upload-artifact` without `retention-days:`.
- `vercel.json` `functions` block with no explicit `maxDuration` or `memory` on hot paths (default maximums billed at max).
- `schedule:` cron entries more frequent than the data changes or the consumer reads.

---

## When invoked by whom

**`architect`** — produce the Cost & Capacity section as part of `architecture.md`. The
architecture is not ready for approval without it. Run this skill during the design phase,
before presenting options, so that cost is a first-class decision criterion alongside complexity
and risk.

**`review`** — apply the six smells to any diff that touches infra files:
`.github/workflows/**`, `vercel.json`, `electron-builder*`, `Dockerfile*`, `netlify.toml`,
`fly.toml`, `render.yaml`, and any cron/queue/schedule config. Flag violations as
high-confidence findings with the billed-cost math shown.

**`release`** — periodic spend check (Mode F): after pruning artifacts, also check Actions
minutes consumed vs included quota for the billing period using `gh api`; surface any operation
that is burning quota faster than its cadence justifies.

---

## Anti-patterns

- ❌ Hand-waving costs as negligible without the math. "It's just CI" is not an answer.
- ❌ "We'll cap it later." The cap belongs in the spec, not the post-mortem.
- ❌ Copying a workflow from another project without re-running the budget block. The
  multipliers, quota, and trigger cadence are project-specific.
- ❌ Treating CI job failures that look like billing rejections (job fails in <5 seconds,
  `runner_id` is 0, no steps executed) as code or workflow bugs. Read the check-run
  annotations verbatim first (`gh api .../check-runs/<job-id>/annotations`) before
  hypothesizing about the workflow file.
