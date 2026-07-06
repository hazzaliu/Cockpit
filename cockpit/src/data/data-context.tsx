import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Adr, Feature, OpenQuestion, Project, Story, TestPlan } from "./types";
import type { GitState } from "./schemas";
import type { LiveGit } from "./git-live-core";

// ────────────────────────────────────────────────────────────────────────────
// Client-safe cockpit data context (ADR-011, story 031).
//
// All entity data is loaded server-side (src/data/load-fs.ts via the
// loadCockpitData server fn) in the root route's loader and provided here.
// Components consume it through useCockpitData() instead of module-scope
// imports — the app therefore always reflects what is on disk at request
// time, and adding a project is a registry entry, not a source edit.
// ────────────────────────────────────────────────────────────────────────────

export interface CockpitData {
  projects: Project[];
  features: Feature[];
  stories: Story[];
  adrs: Adr[];
  openQuestions: OpenQuestion[];
  testPlans: TestPlan[];
  /** Companion-repo snapshot — equals gitStates[companionProjectId] (compat accessor). */
  gitState: GitState | null;
  /** Per-project release-written snapshots, keyed by projectId (ADR-013). */
  gitStates: Record<string, GitState | null>;
  /** The project whose registry root is "." — the companion repo itself. */
  companionProjectId: string;
}

export interface CockpitCtx extends CockpitData {
  /** Live git metadata for the companion repo; null when not a git checkout. */
  live: LiveGit | null;
  /** Per-project live git metadata, keyed by projectId (ADR-013). */
  liveByProject: Record<string, LiveGit | null>;
  /** Lookups are project-scoped (ADR-012): pass the active projectId from the
   *  filter context. Omitting it searches all projects — legacy behavior kept
   *  only for non-ambiguous contexts; prefer useProjectScope(). */
  featureById: (id: string, projectId?: string) => Feature | undefined;
  adrById: (id: string, projectId?: string) => Adr | undefined;
  storyById: (id: string, projectId?: string) => Story | undefined;
  projectById: (id: string) => Project | undefined;
  featureIdsForProject: (projectId: string) => Set<string>;
}

const DataCtx = createContext<CockpitCtx | null>(null);

export function DataProvider({
  data,
  live = null,
  liveByProject = {},
  children,
}: {
  data: CockpitData;
  live?: LiveGit | null;
  liveByProject?: Record<string, LiveGit | null>;
  children: ReactNode;
}) {
  const value = useMemo<CockpitCtx>(
    () => ({
      ...data,
      live,
      liveByProject,
      featureById: (id, projectId) =>
        data.features.find((f) => f.id === id && (!projectId || f.projectId === projectId)),
      adrById: (id, projectId) =>
        data.adrs.find((a) => a.id === id && (!projectId || a.projectId === projectId)),
      storyById: (id, projectId) =>
        data.stories.find((s) => s.id === id && (!projectId || s.projectId === projectId)),
      projectById: (id) => data.projects.find((p) => p.id === id),
      featureIdsForProject: (projectId) =>
        new Set(data.features.filter((f) => f.projectId === projectId).map((f) => f.id)),
    }),
    [data, live, liveByProject],
  );
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useCockpitData(): CockpitCtx {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error("useCockpitData must be used inside <DataProvider>");
  return ctx;
}
