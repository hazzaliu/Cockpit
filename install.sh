#!/usr/bin/env bash
#
# Install / update the shared BMAD agent team.
#
# This script makes ~/.claude/bmad a symlink to the canonical BMAD companion repo,
# then symlinks agents, bin scripts, and skills from it into user directories.
#
# Usage:
#   ./install.sh                    # Symlink to the repo containing this script
#   BMAD_REPO=/path/to/repo ./install.sh  # Symlink to a custom path (non-standard)
#
# Then, in any project that should use BMAD, add this line to its CLAUDE.md:
#
#       @~/.claude/bmad/bmad-workflow.md
#
# Re-run this script any time to ensure symlinks are in place.

set -euo pipefail

# Determine the canonical repo path from this script's location.
# If BMAD_REPO is set, use that; otherwise derive it from the script's directory.
if [ -z "${BMAD_REPO:-}" ]; then
  BMAD_REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

DEST="${HOME}/.claude/bmad"
AGENTS_DIR="${HOME}/.claude/agents"
BIN_DIR="${HOME}/.claude/bin"
SKILLS_DIR="${HOME}/.claude/skills"

echo "BMAD canonical repo: ${BMAD_REPO}"
echo

# Check if ~/.claude/bmad exists as a directory (old second clone).
# If so, back it up and replace it with a symlink to the canonical repo.
if [ -d "${DEST}" ] && [ ! -L "${DEST}" ]; then
  echo "Detected existing clone at ${DEST} (not a symlink)."
  BACKUP="${DEST}.bak.$(date +%s)"
  echo "  Backing up to ${BACKUP}…"
  mv "${DEST}" "${BACKUP}"
  echo "  Done."
fi

# Create the symlink from ~/.claude/bmad to the canonical repo.
if [ -L "${DEST}" ]; then
  # Symlink exists; update it in case the repo path changed.
  echo "Updating symlink ${DEST}…"
  ln -sfn "${BMAD_REPO}" "${DEST}"
else
  # Symlink does not exist; create it.
  echo "Creating symlink ${DEST} → ${BMAD_REPO}…"
  mkdir -p "$(dirname "${DEST}")"
  ln -sfn "${BMAD_REPO}" "${DEST}"
fi

echo "Done. ~/.claude/bmad is now a symlink to ${BMAD_REPO}."
echo

# Symlink agents into ~/.claude/agents/
mkdir -p "${AGENTS_DIR}"
echo "Linking agents into ${AGENTS_DIR}…"
for f in "${BMAD_REPO}"/agents/*.md; do
  name="$(basename "${f}")"
  ln -sfn "${f}" "${AGENTS_DIR}/${name}"
  echo "  linked ${name}"
done

# Symlink bin scripts into ~/.claude/bin/ (if any exist).
if compgen -G "${BMAD_REPO}/bin/*.sh" > /dev/null; then
  mkdir -p "${BIN_DIR}"
  echo "Linking bin scripts into ${BIN_DIR}…"
  for f in "${BMAD_REPO}"/bin/*.sh; do
    name="$(basename "${f}")"
    chmod +x "${f}"
    ln -sfn "${f}" "${BIN_DIR}/${name}"
    echo "  linked ${name}"
  done
fi

# Symlink skills into ~/.claude/skills/ (if any exist).
if compgen -G "${BMAD_REPO}/skills/*/" > /dev/null; then
  mkdir -p "${SKILLS_DIR}"
  echo "Linking skills into ${SKILLS_DIR}…"
  for d in "${BMAD_REPO}"/skills/*/; do
    name="$(basename "${d}")"
    ln -sfn "${d%/}" "${SKILLS_DIR}/${name}"
    echo "  linked ${name}"
  done
fi

echo
echo "Done. To use BMAD in a project, add this line to its CLAUDE.md:"
echo
echo "    @~/.claude/bmad/bmad-workflow.md"
echo
echo "(or copy CLAUDE.template.md to the project root as CLAUDE.md and fill it in.)"
