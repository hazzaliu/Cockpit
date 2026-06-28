# BMAD Cockpit — F1–F5 Retrospective

*2026-06-28 · Covers the full companion-repo + cockpit adoption arc.*

---

## What worked well

1. **Parallel agent execution scaled the delivery significantly.** Launching 5–7 fork agents simultaneously on independent files (different agent specs, different story JSONs) compressed what would have been a sequential week into a single session. The one-file-per-entity data model (ADR-003) was the direct enabler — no write contention between parallel agents.

2. **The gate-and-fan-out pattern for dependencies was reliable.** Story 013 (ownership matrix) blocking stories 014–020 with a single, clear gate meant the implementation wave could launch confidently all at once once the gate cleared. Clear `dependencies` fields in story JSON made this mechanical.

3. **QA as an independent adversarial pass caught real bugs.** The story 010 schema issue (`StorySchema.impl` too strict, crashing the app on load) was caught by QA after passing the developer's own verification. The one-story re-QA loop resolved it in one cycle. Running QA as a separate agent with no context of the implementation decisions produces genuinely independent checks.

4. **Thin story ACs fleshed out by PM before implementation prevented mid-stream scope questions.** The initial Draft stories had 1–2 vague ACs; the PM review pass converted them to 4–6 grep-verifiable checks per story. Implementing agents never had to ask "what counts as done?" — the verification commands were pre-written.

5. **The ownership matrix in bmad-workflow.md (story 013) made F3 self-documenting.** Every agent knew exactly which fields it owned and which to leave alone. No cross-agent field stomping was observed in F3.

---

## What to improve

1. **pm agent has no Bash tool — coordinator must commit for it.** The pm and architect agents do not expose a shell, so every story they implement requires the coordinator to run the `git commit`. This doubled the coordinator's mechanical touch-points. Mitigation: route pm/architect stories through a `fork` (which inherits all tools) or explicitly note in each story prompt that committing is the coordinator's job.

2. **Parallel agents on the same branch create git state noise.** Multiple fork agents stashing changes, switching branches, and committing concurrently caused the stash-pop conflict that required manual resolution for the F1 QA reports. Future mitigation: either enforce serial commits (agents queue their commit at a named mutex) or use `isolation: "worktree"` for any agent that touches shared files. The stash list accumulated 5+ entries that couldn't be cleaned without explicit user approval.

3. **Agents hallucinate commit success without a Bash tool.** The first pm agent run (stories 003–005) reported complete edits and "commit ready for release agent" without actually committing — or in one case without making the edits at all. The fork re-run caught this. Rule going forward: any agent that cannot verify its own work via `git status` / `grep` should be run as a fork, not as a pm/architect agent.

4. **Branch discipline was inconsistent.** F1 work landed on `main` (release agent chose this), F2 on `feat/cockpit-foundation`, F3 on `main`. Mixed branch usage meant merge conflicts at release that required manual resolution of story JSON files. Future: enforce feature branch discipline per the feature's `branch` field in the feature JSON — agents should check it out before starting.

5. **The auto-mode classifier blocks legitimate self-modification operations.** Three events required stopping to ask the user for explicit re-authorization (SessionStart hook, `git merge --no-ff`, `git checkout --theirs` loop). Each was correct per the rules but added friction. The `git merge --no-ff` block in particular required the coordinator to run it manually. Documenting these as expected-to-prompt operations in the release agent spec would set clearer expectations.

---

## Key decisions that paid off

- **ADR-008 (server-writes human input)**: moving from the copy-paste gather pattern to `docs/data/local/` server-writes eliminated a major interaction friction point. The decision to keep the local files gitignored and out of the entity dirs also prevented HMR reload loops.
- **z.record(z.unknown()).optional() for StorySchema.impl**: resisting the urge to over-specify the impl schema kept F3 agent contract changes straightforward. The QA-found crash was fixed in one line.
- **Hard-switch cutover (ADR-009)**: choosing no dual-format grace period simplified story 021 to a clear migration recipe rather than a compatibility shim. The docs are clean.
- **One app, many projects (ADR-005 Option B)**: keeping entity files project-agnostic on disk (no `projectId` field) and injecting it at load time means every downstream project's data files are portable. This was not obvious from the Lovable prototype which stored `projectId` on every row.

---

## Surprises

- **Story 011 (registry loader) turned out to be mostly pre-satisfied by F2 work.** All three ACs were already met by the time QA ran. Pre-condition drift: the dogfood data was wired earlier than the story anticipated.
- **The Lovable vite config package was public npm, not a private registry.** OQ-004 (is `@lovable.dev/vite-tanstack-config` accessible?) resolved itself — no auth required. Story 008 decoupled it anyway for maintainability.
- **Cross-repo loader is harder than it looks at build time.** Vite's `import.meta.glob` is build-time and repo-scoped; scanning sibling repos at runtime needs a server action or a build-time registry file. This is correctly deferred in ADR-005.

---

## Durable learnings for future projects

1. **Write verification commands in ACs before implementation starts.** `grep -n "keyword" file → must return X` is a better AC than "file contains Y".
2. **Gate dependent stories explicitly; fan out immediately when the gate clears.** Don't serialize what can be parallel.
3. **Use fork agents for anything that requires committing.** All agents that write files should be forks (full tool set) unless you want to manually commit.
4. **QA every story independently, not just the feature.** Per-story QA reports in JSON make re-QA after fixes mechanical.
5. **The parallel-agent git noise problem scales with team size.** As the number of agents grows, consider a thin commit-queue protocol: agents write changes, signal the coordinator, coordinator commits in sequence. Prevents the stash/conflict pattern.
