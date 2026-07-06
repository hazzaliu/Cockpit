// ────────────────────────────────────────────────────────────────────────────
// Ownership-diff engine (ADR-010, story 028). Shared by:
//   • scripts/validate-ownership.ts  (agents self-run after edits — advisory)
//   • scripts/preflight.ts           (release merge gate — hard stop)
//
// Compares entity JSON under docs/data/ against a git base ref, classifies
// every changed top-level field, and checks it against the ownership manifest
// (src/data/ownership.ts).
//
// Two modes:
//   strict (agent given)  — every changed field must belong to that agent's
//                           regions; transitions must be legal FOR that agent.
//   audit  (no agent)     — flags illegal transitions (no from→to entry for
//                           anyone), unknown fields, and injected fields
//                           written to disk. Used by the merge gate, where the
//                           acting agent per historical change is unknown.
// ────────────────────────────────────────────────────────────────────────────
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  OWNERSHIP,
  INJECTED_FIELDS,
  entityTypeForPath,
  type WriterRole,
} from "../src/data/ownership";

export interface Violation {
  file: string;
  field: string;
  message: string;
}

function git(repoRoot: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function gitShow(repoRoot: string, ref: string, relPath: string): unknown | null {
  try {
    return JSON.parse(git(repoRoot, ["show", `${ref}:${relPath}`]));
  } catch {
    return null; // didn't exist at base ref
  }
}

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Cumulative branch diffs squash multi-commit lifecycles, so legality for a
 *  squashed diff means REACHABILITY through the transition graph, not a
 *  direct edge. */
function reachable(
  map: Record<string, Record<string, unknown>>,
  from: string,
  to: string,
): boolean {
  if (from === to) return true;
  const seen = new Set<string>([from]);
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of Object.keys(map[cur] ?? {})) {
      if (next === to) return true;
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

/** All entity files under docs/data/ changed (or added) vs the base ref, incl. uncommitted + untracked. */
export function changedEntityFiles(repoRoot: string, baseRef: string): string[] {
  const tracked = git(repoRoot, ["diff", "--name-only", baseRef, "--", "docs/data"]);
  const untracked = git(repoRoot, ["ls-files", "--others", "--exclude-standard", "docs/data"]);
  return [...new Set([...tracked.split("\n"), ...untracked.split("\n")])]
    .filter((f) => f.endsWith(".json"))
    .filter((f) => !f.startsWith("docs/data/local/"))
    .filter((f) => f !== "docs/data/project.json" && f !== "docs/data/projects-registry.json")
    .sort();
}

export function checkFile(
  repoRoot: string,
  baseRef: string,
  relPath: string,
  agent: WriterRole | null,
): Violation[] {
  const violations: Violation[] = [];
  const dataRel = relPath.replace(/^docs\/data\//, "");
  const type = entityTypeForPath(dataRel);
  if (!type) return []; // not an ownership-governed path
  const spec = OWNERSHIP[type];

  const absPath = join(repoRoot, relPath);
  if (!existsSync(absPath)) {
    violations.push({
      file: relPath,
      field: "(file)",
      message: "Entity file deleted — entity files are append/update only.",
    });
    return violations;
  }
  const next = JSON.parse(readFileSync(absPath, "utf8")) as Record<string, unknown>;
  const prev = gitShow(repoRoot, baseRef, relPath) as Record<string, unknown> | null;

  const isCreation = prev === null;
  if (isCreation && agent && !spec.createdBy.includes(agent)) {
    violations.push({
      file: relPath,
      field: "(creation)",
      message: `Created by "${agent}" but ${type} files are created by: ${spec.createdBy.join(", ")}.`,
    });
  }

  const fields = new Set([...Object.keys(prev ?? {}), ...Object.keys(next)]);
  for (const field of fields) {
    const before = prev?.[field];
    const after = next[field];
    if (!isCreation && eq(before, after)) continue;

    if (INJECTED_FIELDS.includes(field)) {
      violations.push({
        file: relPath,
        field,
        message: `"${field}" is loader-injected and must never be written to disk.`,
      });
      continue;
    }

    if (spec.transitions && field === spec.transitions.field) {
      const from = isCreation ? null : String(before);
      const to = String(after);
      if (from === null) {
        // Newly created vs base: legal if "to" is a legal initial value OR is
        // reachable from one — a cumulative branch diff squashes the lifecycle
        // (created Draft → … → In Review shows as created at In Review).
        const initials = Object.keys(spec.transitions.initial);
        const direct = spec.transitions.initial[to];
        const viaPath = initials.some((i) => reachable(spec.transitions!.map, i, to));
        if (!direct && !viaPath) {
          violations.push({
            file: relPath,
            field,
            message: `Illegal initial ${field} "${to}" — not a legal starting value (${initials.join(", ")}) nor reachable from one.`,
          });
        } else if (agent && direct && !direct.includes(agent)) {
          violations.push({
            file: relPath,
            field,
            message: `Initial ${field} "${to}" may be set by ${direct.join(", ")}, not "${agent}".`,
          });
        }
      } else if (from !== to) {
        const direct = spec.transitions.map[from]?.[to];
        if (direct) {
          if (agent && !direct.includes(agent)) {
            violations.push({
              file: relPath,
              field,
              message: `Transition "${from}" → "${to}" is owned by ${direct.join(", ")}, not "${agent}".`,
            });
          }
        } else if (!reachable(spec.transitions.map, from, to)) {
          violations.push({
            file: relPath,
            field,
            message: `Illegal transition ${field}: "${from}" → "${to}" (no legal path exists).`,
          });
        }
        // No direct edge but a path exists: a legal squashed multi-commit walk.
        // Per-agent attribution is enforced on per-edit runs (--base HEAD).
      }
      continue;
    }

    const owners = spec.fields[field];
    if (!owners) {
      violations.push({
        file: relPath,
        field,
        message: `Unknown field "${field}" — not in the ownership manifest (schema drift?).`,
      });
      continue;
    }
    if (
      agent &&
      !owners.includes(agent) &&
      !(isCreation && spec.createdBy.includes(agent) && field !== "qaReport" && field !== "impl")
    ) {
      // On creation the creator writes its own regions; cross-region fields still checked.
      violations.push({
        file: relPath,
        field,
        message: `Field "${field}" is owned by ${owners.join(", ")}, not "${agent}".`,
      });
    }
  }
  return violations;
}

export function runOwnershipCheck(
  repoRoot: string,
  baseRef: string,
  agent: WriterRole | null,
): { files: string[]; violations: Violation[] } {
  const files = changedEntityFiles(repoRoot, baseRef);
  const violations = files.flatMap((f) => checkFile(repoRoot, baseRef, f, agent));
  return { files, violations };
}
