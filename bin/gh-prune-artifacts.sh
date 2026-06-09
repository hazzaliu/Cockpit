#!/usr/bin/env bash
# gh-prune-artifacts.sh — Reclaim GitHub Actions storage by deleting OLD build artifacts.
#
# Deletes artifacts older than a cutoff (default: 1 day). It touches ARTIFACTS ONLY —
# never workflow runs, never logs, never code — so CI history stays intact. Idempotent
# and safe to run any time. The most recent <cutoff> of builds is always kept as evidence.
#
# Usage:
#   gh-prune-artifacts.sh [--dry-run] [--days N] [--repo owner/name]
#
#   --dry-run        List what WOULD be deleted; delete nothing.
#   --days N         Delete artifacts older than N days (default: 1).
#   --repo owner/name  Target repo (default: the gh repo of the current directory).
#
# Requires: gh (authenticated), jq, awk, xargs.
set -euo pipefail
export GH_NO_UPDATE_NOTIFIER=1   # silence gh's upgrade banner

DRY_RUN=0
DAYS=1
REPO=""

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --days)    DAYS="${2:?--days needs a number}"; shift 2 ;;
    --repo)    REPO="${2:?--repo needs owner/name}"; shift 2 ;;
    -h|--help) awk 'NR==1{next} /^#/{sub(/^# ?/,""); print; next} {exit}' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

command -v gh  >/dev/null 2>&1 || { echo "error: gh CLI not found" >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "error: gh is not authenticated (run: gh auth login)" >&2; exit 1; }

if [ -z "$REPO" ]; then
  REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)" \
    || { echo "error: not inside a GitHub repo — pass --repo owner/name" >&2; exit 1; }
fi

CUTOFF_SECONDS=$(( DAYS * 86400 ))

usage_line() {
  gh api --paginate "repos/$REPO/actions/artifacts" --jq '.artifacts[].size_in_bytes' 2>/dev/null \
    | awk '{n++; s+=$1} END {printf "  %d artifacts, %.2f GB\n", n+0, (s+0)/1024/1024/1024}'
}

echo "Repo: $REPO   |   pruning artifacts older than $DAYS day(s)"
echo "Before:"; usage_line

# Collect IDs of artifacts older than the cutoff (flat one-per-line stream; pagination-safe).
IDS="$(gh api --paginate "repos/$REPO/actions/artifacts" \
        --jq ".artifacts[] | select(.created_at < (now - $CUTOFF_SECONDS | todate)) | .id")"

COUNT="$(printf '%s' "$IDS" | grep -c . || true)"
echo "Eligible (older than $DAYS day): $COUNT"

if [ "$COUNT" -eq 0 ]; then
  echo "Nothing to prune."
  exit 0
fi

if [ "$DRY_RUN" -eq 1 ]; then
  echo "[dry-run] would delete these artifact IDs:"
  printf '%s\n' "$IDS" | sed 's/^/  /'
  exit 0
fi

printf '%s\n' "$IDS" \
  | xargs -I ARTIFACT_ID -P 4 gh api --silent -X DELETE "repos/$REPO/actions/artifacts/ARTIFACT_ID"

echo "After:"; usage_line
echo "Done."
