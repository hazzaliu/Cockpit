// Node-only helper shared by the live-git server fn (story 030) and the
// preflight freshness check (story 029). Never import from client components.
import { execFileSync } from "node:child_process";

export interface LiveBranch {
  name: string;
  lastCommit: string; // short sha
  whenIso: string;
  current: boolean;
}

export interface LiveGit {
  generatedAt: string;
  headShort: string;
  currentBranch: string;
  branches: LiveBranch[];
}

function git(repoRoot: string, args: string[]): string {
  return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

export function liveGitMeta(repoRoot: string): LiveGit {
  const headShort = git(repoRoot, ["rev-parse", "--short", "HEAD"]);
  const currentBranch = git(repoRoot, ["branch", "--show-current"]) || "(detached)";
  const raw = git(repoRoot, [
    "for-each-ref",
    "--format=%(refname:short)|%(objectname:short)|%(committerdate:iso-strict)",
    "refs/heads",
  ]);
  const branches: LiveBranch[] = raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, lastCommit, whenIso] = line.split("|");
      return { name, lastCommit, whenIso, current: name === currentBranch };
    });
  return { generatedAt: new Date().toISOString(), headShort, currentBranch, branches };
}
