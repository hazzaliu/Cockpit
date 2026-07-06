import { useMemo } from "react";
import { useCockpitData } from "./data-context";
import { useFeatureFilter } from "@/components/filter-context";
import type { Adr, Feature, Story } from "./types";

// ────────────────────────────────────────────────────────────────────────────
// Project-scoped view of the cockpit data (ADR-012, story 033).
//
// Entity ids are unique per project, not globally — two projects may both have
// an "ADR-001". Every lookup and detail render must therefore resolve within
// the ACTIVE project (from the filter context). Cross-project references are
// unsupported by design.
// ────────────────────────────────────────────────────────────────────────────
export function useProjectScope() {
  const data = useCockpitData();
  const { projectId } = useFeatureFilter();

  return useMemo(
    () => ({
      projectId,
      features: data.features.filter((f) => f.projectId === projectId),
      stories: data.stories.filter((s) => {
        const fids = data.featureIdsForProject(projectId);
        return fids.has(s.featureId) || s.projectId === projectId;
      }),
      adrs: data.adrs.filter((a) => a.projectId === projectId),
      openQuestions: data.openQuestions.filter((q) => q.projectId === projectId),
      testPlans: data.testPlans.filter((tp) => tp.projectId === projectId),
      featureById: (id: string): Feature | undefined => data.featureById(id, projectId),
      adrById: (id: string): Adr | undefined => data.adrById(id, projectId),
      storyById: (id: string): Story | undefined => data.storyById(id, projectId),
    }),
    [data, projectId],
  );
}
