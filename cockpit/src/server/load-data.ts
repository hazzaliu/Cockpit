import { createServerFn } from "@tanstack/react-start";
import { loadAllData, registeredRoots } from "@/data/load-fs";
import { liveGitMeta, type LiveGit } from "@/data/git-live-core";
import type { CockpitData } from "@/data/data-context";

export interface CockpitPayload {
  data: CockpitData;
  live: LiveGit | null;
  liveByProject: Record<string, LiveGit | null>;
}

// The story `impl` block is typed Record<string, unknown> by design (free-form),
// which TanStack Start's serializability checker rejects at the type level even
// though the runtime value is plain JSON. The payload crosses the wire as JSON,
// so we cast through a JSON-safe alias here and back at the single call site
// (__root.tsx loader).
type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

// Loads all registered projects' entity data from disk at request time
// (ADR-011, story 031) plus per-project live git metadata for freshness flags
// (ADR-013, story 034). Non-checkouts contribute null — no false staleness.
export const loadCockpitData = createServerFn({ method: "GET" }).handler(
  async (): Promise<Json> => {
    const data = loadAllData();
    const liveByProject: Record<string, LiveGit | null> = {};
    for (const { pid, root } of registeredRoots()) {
      try {
        liveByProject[pid] = liveGitMeta(root);
      } catch {
        liveByProject[pid] = null;
      }
    }
    const live = data.companionProjectId ? (liveByProject[data.companionProjectId] ?? null) : null;
    return { data, live, liveByProject } as unknown as Json;
  },
);
