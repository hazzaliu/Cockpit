# Infrastructure Checklist — Vercel + Neon Setup (Story 029)

Provisioned: 2026-07-05  
Vercel project: `bmad-cockpit` (yarnmeister team)  
Neon resource: `neon-canary-magnet` (free_v3 plan, region: iad1)  
ADR ref: ADR-AH-002

**SECRET HANDLING REMINDER**: This file must never contain connection strings,
passwords, API keys, or secret values of any kind. Variable NAMES are OK;
VALUES are never OK.

---

## Checklist

| # | Item | Status | Notes |
|---|------|--------|-------|
| 1 | Vercel Auth enabled | DONE | SSO deployment protection enabled via `vercel project protection enable bmad-cockpit --sso`. Setting: `prod_deployment_urls_and_all_previews`. All deployments (production + previews) require an active Vercel session. Unauthenticated requests receive HTTP 302 to Vercel login. |
| 2 | Ignored Build Step value | DONE — CORRECTED 2026-07-05 | **Correct command (as of story 030 fix):** `git diff HEAD^ HEAD --quiet -- .`. Visible in Vercel dashboard → bmad-cockpit → Settings → Build and Deployment → Ignored Build Step. **Root-Directory-relative path gotcha (story 030 root cause):** Vercel runs the ignore command from WITHIN the Root Directory (`cockpit`). The original command `git diff HEAD^ HEAD --quiet -- cockpit/` was set before this was understood: when run from inside `cockpit/`, the path `cockpit/` resolves to `cockpit/cockpit/` (nonexistent), the diff is always empty, always exits 0, and every build — including genuine cockpit-touching commits — was Canceled/Ignored. Fix: use `.` (current directory) instead of `cockpit/`. **Fix applied 2026-07-05 by the user via Vercel dashboard** (Settings → Build and Deployment → Ignored Build Step). Agents are permission-blocked from PATCH-ing shared Vercel project settings — do not re-attempt a `vercel api PATCH` for this; any future correction must go through the user or a dashboard action. |
| 3 | Protection Bypass for Automation secret set | DONE + ROTATED | Enabled via `vercel project protection enable bmad-cockpit --protection-bypass`. A bypass secret was auto-generated in Vercel's `protectionBypass` settings. **Rotation confirmed 2026-07-05** by the user in Vercel dashboard (Settings → Deployment Protection → Protection Bypass for Automation → generate new secret) after the initial value was briefly visible in shell output during setup. The current secret VALUE is held in Vercel only — do NOT print it here or anywhere. Use the rotated value for health-check curl calls in story 030. |
| 4 | Neon Marketplace integration installed | DONE | Provisioned via `vercel integration add neon --plan free_v3 --no-env-pull -m region=iad1 -m auth=false`. Resource `neon-canary-magnet` connected to `bmad-cockpit`. Integration installation: `icfg_LHYIl3bpPqLoqTazlvuW0iiJ`. Env vars auto-provisioned with `NEON_` prefix. |
| 5 | Neon autosuspend enabled | DONE (by plan) | The free_v3 Neon plan enforces scale-to-zero (autosuspend) after 5 minutes of idle. This is non-configurable on the free plan and is active by default. Cold start ~500ms–1.2s per ADR-AH-002 costCapacity. Manual verification: Neon Console → Project → Compute → check "Scale to zero" is active. |
| 6 | Neon preview-deployment DB branching | DISABLED (correct v1 state) | **The legacy "Auto-delete obsolete branches" setting does NOT exist for Marketplace-native Neon resources** — it is a legacy Vercel-Neon integration UI path only and must not be searched for. For Marketplace-native resources, preview-deployment DB branching is opt-in and is currently DISABLED (the default). This is the correct v1 state: each Vercel preview deploy shares the main Neon branch rather than getting its own DB branch. Human-verifiable: Vercel dashboard → Storage → neon-canary-magnet → Connect Project → Advanced Options → Deployments Configuration → confirm preview branching is not enabled. **Rule**: if preview branch DB branching is ever enabled in a future change, an explicit cleanup mechanism (Vercel deployment retention policy or API-based PR-close branch deletion) MUST ship in that same change — not deferred. |
| 7 | Neon spend alert set | N/A (free_v3 plan) | The free_v3 Neon plan enforces a **hard quota stop** — no overage billing is possible because compute simply pauses when the free allotment is exhausted. No configurable spend alert exists for this plan tier, and none is needed: the plan's hard stop IS the cost guardrail. Recorded rationale: if/when upgraded to a paid plan, configure a spend alert in Neon Console (Project → Usage → Billing alerts) or via `vercel integration resource create-threshold neon-canary-magnet`. |
| 8 | Vercel Spend Management | DONE (notifications-only, $50) | **User-confirmed 2026-07-05.** Vercel Spend Management is set to notifications-only at $50: alerts fire at 50%, 75%, and 100% of the $50 threshold; nothing pauses automatically. This is a user-owned billing toggle in YarnMeister team Settings → Billing → Spend Management and cannot be verified via CLI — user confirmation is accepted as evidence per revised AC5. |

---

## Verification Commands

Run these from the repo root after provisioning to confirm env var names (not values):

```sh
# Confirm NEON_DATABASE_URL and BMAD_PROJECT_API_KEY are present (names only)
vercel env ls production --cwd cockpit/ 2>&1 | grep -E 'NEON_DATABASE_URL|BMAD_PROJECT_API_KEY'
```

Secret-hygiene check: run `grep -rn` against this file looking for Postgres connection
string prefixes and Neon hostnames. The check should return no matches — this file
contains no secret values. See story 029 AC6 for the exact command.

---

## Human-Verifiable Items (Dashboard Only)

The following items cannot be confirmed via CLI and require dashboard verification:

- **Item 6 — Neon preview-deployment DB branching DISABLED**: Verify in Vercel dashboard → Storage → neon-canary-magnet → Connect Project → Advanced Options → Deployments Configuration → confirm preview branching is not enabled.
- **Item 7 — Neon spend alert N/A**: Confirmed by plan — free_v3 hard quota stop is the guardrail. No action required on free_v3; revisit on paid plan upgrade.
- **Item 8 — Vercel Spend Management**: User-confirmed at $50 notifications-only. No further action required.

All eight checklist items are now resolved per revised AC5 (story 029 revision 2, 2026-07-05).

---

## Story 030 Verification Notes (2026-07-05)

Docs-only commit verification (pinned check b): this line was added to confirm that
a commit touching ONLY docs/ triggers the ignore command `git diff HEAD^ HEAD --quiet -- .`
(run from within the Root Directory `cockpit`). A docs-only change leaves the diff quiet
→ exit 0 → build Canceled/Ignored. Expected result: this commit's Vercel deployment
is Canceled.
