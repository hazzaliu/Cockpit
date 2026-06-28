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
const projectMods = import.meta.glob("../../../docs/data/project.json", { eager: true });
const featureMods = import.meta.glob("../../../docs/data/features/*.json", { eager: true });
const storyMods = import.meta.glob("../../../docs/data/stories/*.json", { eager: true });
const adrMods = import.meta.glob("../../../docs/data/adrs/*.json", { eager: true });
const questionMods = import.meta.glob("../../../docs/data/questions/*.json", { eager: true });
const testPlanMods = import.meta.glob("../../../docs/data/test-plans/*.json", { eager: true });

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
