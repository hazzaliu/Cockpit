#!/usr/bin/env bash
#
# Install / update the shared BMAD agent team.
#
#   - Clones (or pulls) this repo to ~/.claude/bmad
#   - Symlinks each agent into ~/.claude/agents/ (user scope = available in every project)
#   - Symlinks each bin/ script into ~/.claude/bin/ (helper scripts the agents call)
#   - Symlinks each skill into ~/.claude/skills/ (user scope = available in every project)
#
# Then, in any project that should use BMAD, add this line to its CLAUDE.md:
#
#       @~/.claude/bmad/bmad-workflow.md
#
# Re-run this script any time to pull the latest agents + workflow.

set -euo pipefail

REPO_URL="${BMAD_REPO_URL:-https://github.com/YarnMeister/claude-agents.git}"
DEST="${HOME}/.claude/bmad"
AGENTS_DIR="${HOME}/.claude/agents"
BIN_DIR="${HOME}/.claude/bin"
SKILLS_DIR="${HOME}/.claude/skills"

if [ -d "${DEST}/.git" ]; then
  echo "Updating existing BMAD clone at ${DEST}…"
  git -C "${DEST}" pull --ff-only
else
  echo "Cloning BMAD repo to ${DEST}…"
  git clone "${REPO_URL}" "${DEST}"
fi

mkdir -p "${AGENTS_DIR}"
echo "Linking agents into ${AGENTS_DIR}…"
for f in "${DEST}"/agents/*.md; do
  name="$(basename "${f}")"
  ln -sfn "${f}" "${AGENTS_DIR}/${name}"
  echo "  linked ${name}"
done

if compgen -G "${DEST}/bin/*.sh" > /dev/null; then
  mkdir -p "${BIN_DIR}"
  echo "Linking bin scripts into ${BIN_DIR}…"
  for f in "${DEST}"/bin/*.sh; do
    name="$(basename "${f}")"
    chmod +x "${f}"
    ln -sfn "${f}" "${BIN_DIR}/${name}"
    echo "  linked ${name}"
  done
fi

if compgen -G "${DEST}/skills/*/" > /dev/null; then
  mkdir -p "${SKILLS_DIR}"
  echo "Linking skills into ${SKILLS_DIR}…"
  for d in "${DEST}"/skills/*/; do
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
