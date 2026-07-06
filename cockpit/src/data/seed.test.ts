// @vitest-environment node
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ProjectSchema,
  FeatureSchema,
  StorySchema,
  AdrSchema,
  OpenQuestionSchema,
  TestPlanSchema,
} from "./schemas";
import { loadAllData, readRegistry, companionRoot } from "./load-fs";

// Schema validation suite (story 031 preserves this AC): every entity file in
// every registered project must parse. File-by-file loops give a per-file
// failure message; loadAllData() asserts the whole pipeline.

const registry = readRegistry();
const roots = registry
  .map((e) => join(resolve(companionRoot(), e.root), "docs", "data"))
  .filter((d) => existsSync(d));

function filesIn(sub: string): string[] {
  return roots.flatMap((root) => {
    const dir = join(root, sub);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => join(dir, f));
  });
}

function checkAll(
  sub: string,
  schema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } },
) {
  for (const file of filesIn(sub)) {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    const result = schema.safeParse(raw);
    expect(result.success, `${file}: ${result.success ? "" : String(result.error)}`).toBe(true);
  }
}

describe("entity file schema validation (registry-driven)", () => {
  it("at least one registered project root exists", () => {
    expect(roots.length).toBeGreaterThan(0);
  });
  it("project.json files are valid", () => {
    for (const root of roots) {
      const p = join(root, "project.json");
      if (!existsSync(p)) continue;
      const result = ProjectSchema.safeParse(JSON.parse(readFileSync(p, "utf8")));
      expect(result.success, `${p}: ${result.success ? "" : String(result.error)}`).toBe(true);
    }
  });
  it("features are valid", () => checkAll("features", FeatureSchema));
  it("stories are valid", () => checkAll("stories", StorySchema));
  it("adrs are valid", () => checkAll("adrs", AdrSchema));
  it("questions are valid", () => checkAll("questions", OpenQuestionSchema));
  it("test plans are valid", () => checkAll("test-plans", TestPlanSchema));
});

describe("loadAllData()", () => {
  it("loads every registered project and injects projectId", () => {
    const data = loadAllData();
    expect(data.projects.length).toBeGreaterThan(0);
    expect(data.stories.length).toBeGreaterThan(0);
    expect(
      data.stories.every((s) => typeof s.projectId === "string" && s.projectId.length > 0),
    ).toBe(true);
    expect(data.features.every((f) => typeof f.projectId === "string")).toBe(true);
  });
  it("degrades gracefully for registered-but-absent roots", () => {
    // The registry lists budget-master-kilo, which is absent in most checkouts —
    // loading must still succeed regardless.
    expect(() => loadAllData()).not.toThrow();
  });
});
