---
name: cockpit-git-state
description: >
  Authoring reference for the cockpit git-state file (docs/data/git-state.json), owned exclusively
  by release. Use when writing git-state.json at a cycle boundary (Mode A push, Mode B merge, Mode D
  status — Hard Rule 11c). Encodes the exact shape that feeds the Overview panels. Preloaded
  reference — it does not override the release contract.
disable-model-invocation: true
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Bash
---

# cockpit-git-state — git-state file authoring

## Purpose

`docs/data/git-state.json` feeds the cockpit Overview's two panels — **Local feature branches** and
**Worktree status**. It is written **only by release**, at cycle boundaries (Hard Rule 11c): Mode A
(first push), Mode B (merge), and Mode D (status). No other agent ever creates, overwrites, or
edits this file.

**Canonical schema:** `cockpit/src/data/schemas.ts` (`GitStateSchema`). Schema wins.

## Field shape

- `generatedAt`: `"YYYY-MM-DD"` — the date you wrote it.
- `localBranches`: `[{ "name", "ahead", "behind", "lastCommit", "when", "current"? }]` — `ahead`/
  `behind` are integers (commits relative to upstream); `current: true` on the checked-out branch.
- `worktreeIssues`: `[{ "kind", "label", "detail" }]` — `kind` ∈ `"stray-commit"` · `"uncommitted"`
  · `"stale"`. An empty array renders the clean "nothing needs attention" state — write `[]` when
  the tree is clean, don't omit it.
- **Never write `projectId`** — the loader injects it.

## Worked example (clean tree)

```json
{
  "generatedAt": "2026-06-29",
  "localBranches": [
    { "name": "main", "ahead": 0, "behind": 0, "lastCommit": "Merge feat/csv-export", "when": "today", "current": true },
    { "name": "feat/csv-export", "ahead": 3, "behind": 0, "lastCommit": "wire export button", "when": "2h ago" }
  ],
  "worktreeIssues": []
}
```

## Writing procedure

1. Gather state from git — `git branch -vv` for branch ahead/behind and last commit, and
   `git worktree list --porcelain` for worktree issues.
2. Map each branch to a `localBranches` entry; flag dirty/stray/stale worktrees into
   `worktreeIssues` (empty array if clean).
3. Set `generatedAt` to today (passed to you by the coordinator — you cannot read the clock).
4. Write valid JSON (2-space indent, trailing newline) and commit it **before** the push/merge step,
   per Hard Rule 11c.

## Validate

The loader tolerates a missing file (panels show "no data yet") but throws on a malformed one.
Confirm via the Overview (`cd ~/.claude/bmad/cockpit && npm run dev`) — both panels must render. In
the companion repo, `npm test` runs the full suite.
