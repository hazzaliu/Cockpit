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
| 2 | Ignored Build Step value | DONE | Configured via Vercel API PATCH: `commandForIgnoringBuildStep = "git diff HEAD^ HEAD --quiet -- cockpit/"`. Exits 0 to skip build when no cockpit/ files changed; exits 1 to trigger build when cockpit/ files changed. Visible in Vercel dashboard → bmad-cockpit → Settings → Git. |
| 3 | Protection Bypass for Automation secret set | DONE | Enabled via `vercel project protection enable bmad-cockpit --protection-bypass`. A bypass secret was auto-generated and stored in the Vercel project's `protectionBypass` settings. The secret VALUE is stored in Vercel — verify the bypass key name in the dashboard under Settings → Deployment Protection → Protection Bypass for Automation. Do NOT print the secret value here or anywhere. |
| 4 | Neon Marketplace integration installed | DONE | Provisioned via `vercel integration add neon --plan free_v3 --no-env-pull -m region=iad1 -m auth=false`. Resource `neon-canary-magnet` connected to `bmad-cockpit`. Integration installation: `icfg_LHYIl3bpPqLoqTazlvuW0iiJ`. Env vars auto-provisioned with `NEON_` prefix. |
| 5 | Neon autosuspend enabled | DONE (by plan) | The free_v3 Neon plan enforces scale-to-zero (autosuspend) after 5 minutes of idle. This is non-configurable on the free plan and is active by default. Cold start ~500ms–1.2s per ADR-AH-002 costCapacity. Manual verification: Neon Console → Project → Compute → check "Scale to zero" is active. |
| 6 | Neon branch auto-delete enabled | MANUAL REQUIRED | The Neon "auto-delete obsolete preview branches" setting must be enabled in the Neon Console: open the Neon Console from Vercel dashboard (Storage tab → Open in Neon Console) → Project Settings → Integrations → Vercel → enable "Auto-delete obsolete branches". Per ADR-AH-002 costCapacity: branches do NOT auto-prune on PR close unless this is on. |
| 7 | Neon spend alert set | MANUAL REQUIRED | Neon free_v3 plan has no billable compute (it is free). If/when upgraded to a paid plan, set a spend alert in the Neon Console (Project → Usage → Billing alerts). The `vercel integration resource create-threshold neon-canary-magnet` CLI command can also set a threshold once a billable plan is active. |
| 8 | Vercel spend limit set | MANUAL REQUIRED | Vercel Pro account (already active). Set a monthly spend limit of ~$25 with an 80% alert in the Vercel dashboard: Settings → Billing → Spend Management. This is a team-level billing setting (out of automated scope per story 029 outOfScope). The dashboard path is: vercel.com → YarnMeister team → Settings → Billing → Spend Management. |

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

## Items Requiring Manual Dashboard Steps

The following items cannot be fully automated via CLI and require manual steps:

- **Item 6 — Neon branch auto-delete**: Enable in Neon Console → Project Settings → Integrations → Vercel.
- **Item 7 — Neon spend alert**: Not applicable on the free plan; configure if/when upgraded.
- **Item 8 — Vercel spend limit**: Configure in Vercel dashboard → Settings → Billing → Spend Management.

These three items are tracked in story 029 and should be verified by the coordinator before the feature is marked Done.
