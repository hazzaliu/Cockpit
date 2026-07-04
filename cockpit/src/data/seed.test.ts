// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  ProjectSchema,
  FeatureSchema,
  StorySchema,
  AdrSchema,
  OpenQuestionSchema,
  TestPlanSchema,
} from "./schemas";

// Use import.meta.glob to load raw JSON files directly, matching seed.ts's approach.
// Each map key is the file path; value is the raw module (default export = the JSON object).
// Three glob blocks per entity: claude-agents (in-repo), budget-master-kilo, and family-hub
// (sibling repos). Keys are full paths so they are distinct across repos — safe to spread-merge.

// ── claude-agents ────────────────────────────────────────────────────────────
const ca_projectMods = import.meta.glob("../../../docs/data/project.json", { eager: true });
const ca_featureMods = import.meta.glob("../../../docs/data/features/*.json", { eager: true });
const ca_storyMods = import.meta.glob("../../../docs/data/stories/*.json", { eager: true });
const ca_adrMods = import.meta.glob("../../../docs/data/adrs/*.json", { eager: true });
const ca_questionMods = import.meta.glob("../../../docs/data/questions/*.json", { eager: true });
const ca_testPlanMods = import.meta.glob("../../../docs/data/test-plans/*.json", { eager: true });

// ── budget-master-kilo (sibling repo) ────────────────────────────────────────
const bm_projectMods = import.meta.glob("../../../../budget-master-kilo/docs/data/project.json", {
  eager: true,
});
const bm_featureMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/features/*.json",
  { eager: true },
);
const bm_storyMods = import.meta.glob("../../../../budget-master-kilo/docs/data/stories/*.json", {
  eager: true,
});
const bm_adrMods = import.meta.glob("../../../../budget-master-kilo/docs/data/adrs/*.json", {
  eager: true,
});
const bm_questionMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/questions/*.json",
  { eager: true },
);
const bm_testPlanMods = import.meta.glob(
  "../../../../budget-master-kilo/docs/data/test-plans/*.json",
  { eager: true },
);

// ── family-hub (sibling repo) ────────────────────────────────────────────────
const fh_projectMods = import.meta.glob("../../../../family-hub/docs/data/project.json", {
  eager: true,
});
const fh_featureMods = import.meta.glob("../../../../family-hub/docs/data/features/*.json", {
  eager: true,
});
const fh_storyMods = import.meta.glob("../../../../family-hub/docs/data/stories/*.json", {
  eager: true,
});
const fh_adrMods = import.meta.glob("../../../../family-hub/docs/data/adrs/*.json", {
  eager: true,
});
const fh_questionMods = import.meta.glob("../../../../family-hub/docs/data/questions/*.json", {
  eager: true,
});
const fh_testPlanMods = import.meta.glob("../../../../family-hub/docs/data/test-plans/*.json", {
  eager: true,
});

// Merged maps (file paths are globally unique across repos).
const projectMods = { ...ca_projectMods, ...bm_projectMods, ...fh_projectMods };
const featureMods = { ...ca_featureMods, ...bm_featureMods, ...fh_featureMods };
const storyMods = { ...ca_storyMods, ...bm_storyMods, ...fh_storyMods };
const adrMods = { ...ca_adrMods, ...bm_adrMods, ...fh_adrMods };
const questionMods = { ...ca_questionMods, ...bm_questionMods, ...fh_questionMods };
const testPlanMods = { ...ca_testPlanMods, ...bm_testPlanMods, ...fh_testPlanMods };

function rawFrom(mod: unknown): unknown {
  return (mod as { default?: unknown }).default ?? mod;
}

describe("seed data schema validation", () => {
  describe("project", () => {
    it("project.json is valid", () => {
      for (const [filePath, mod] of Object.entries(projectMods)) {
        const raw = rawFrom(mod);
        const result = ProjectSchema.safeParse(raw);
        expect(
          result.success,
          `Invalid project in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });

  describe("features", () => {
    it("all feature files are valid", () => {
      for (const [filePath, mod] of Object.entries(featureMods)) {
        const raw = rawFrom(mod);
        const result = FeatureSchema.safeParse(raw);
        expect(
          result.success,
          `Invalid Feature in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });

  describe("stories", () => {
    it("all story files are valid", () => {
      for (const [filePath, mod] of Object.entries(storyMods)) {
        const raw = rawFrom(mod);
        const result = StorySchema.safeParse(raw);
        expect(
          result.success,
          `Invalid Story in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });

  describe("adrs", () => {
    it("all ADR files are valid", () => {
      for (const [filePath, mod] of Object.entries(adrMods)) {
        const raw = rawFrom(mod);
        const result = AdrSchema.safeParse(raw);
        expect(
          result.success,
          `Invalid Adr in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });

  describe("questions", () => {
    it("all open question files are valid", () => {
      for (const [filePath, mod] of Object.entries(questionMods)) {
        const raw = rawFrom(mod);
        const result = OpenQuestionSchema.safeParse(raw);
        expect(
          result.success,
          `Invalid OpenQuestion in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });

  describe("test-plans", () => {
    it("all test plan files are valid", () => {
      for (const [filePath, mod] of Object.entries(testPlanMods)) {
        const raw = rawFrom(mod);
        const result = TestPlanSchema.safeParse(raw);
        expect(
          result.success,
          `Invalid TestPlan in ${filePath}: ${!result.success ? result.error.message : ""}`,
        ).toBe(true);
      }
    });
  });
});
