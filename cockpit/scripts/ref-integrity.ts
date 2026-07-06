// ────────────────────────────────────────────────────────────────────────────
// Referential-integrity check (ADR-012, story 033). Cross-links are
// intra-project BY DEFINITION: every adrRefs, dependencies, and
// relatedStoryIds entry must resolve to an existing entity in the SAME
// project. Runs inside preflight (check 4) and standalone via preflight-all.
// ────────────────────────────────────────────────────────────────────────────
import type { CockpitData } from "../src/data/data-context";

export interface RefViolation {
  project: string;
  entity: string;
  field: string;
  ref: string;
}

export function checkRefIntegrity(data: CockpitData): RefViolation[] {
  const byProject = new Map<
    string,
    { adrs: Set<string>; stories: Set<string>; features: Set<string> }
  >();
  const scope = (pid: string) => {
    let s = byProject.get(pid);
    if (!s) {
      s = { adrs: new Set(), stories: new Set(), features: new Set() };
      byProject.set(pid, s);
    }
    return s;
  };
  for (const a of data.adrs) scope(a.projectId!).adrs.add(a.id);
  for (const s of data.stories) scope(s.projectId).stories.add(s.id);
  for (const f of data.features) scope(f.projectId!).features.add(f.id);

  const out: RefViolation[] = [];
  for (const s of data.stories) {
    const P = scope(s.projectId);
    for (const r of s.adrRefs)
      if (!P.adrs.has(r))
        out.push({ project: s.projectId, entity: `story ${s.id}`, field: "adrRefs", ref: r });
    for (const r of s.dependencies)
      if (!P.stories.has(r))
        out.push({ project: s.projectId, entity: `story ${s.id}`, field: "dependencies", ref: r });
    if (!P.features.has(s.featureId))
      out.push({
        project: s.projectId,
        entity: `story ${s.id}`,
        field: "featureId",
        ref: s.featureId,
      });
  }
  for (const a of data.adrs) {
    const P = scope(a.projectId!);
    for (const r of a.relatedStoryIds)
      if (!P.stories.has(r))
        out.push({
          project: a.projectId!,
          entity: `adr ${a.id}`,
          field: "relatedStoryIds",
          ref: r,
        });
  }
  for (const f of data.features) {
    const P = scope(f.projectId!);
    for (const r of f.adrRefs)
      if (!P.adrs.has(r))
        out.push({ project: f.projectId!, entity: `feature ${f.id}`, field: "adrRefs", ref: r });
  }
  return out;
}
