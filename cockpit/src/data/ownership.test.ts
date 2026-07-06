// @vitest-environment node
// Drift guard (ADR-010, story 028): the ownership manifest and the Zod entity
// schemas must describe the same fields. Renaming or adding a schema field
// without updating the manifest (or vice versa) fails this suite.
import { describe, it, expect } from "vitest";
import { OWNERSHIP, INJECTED_FIELDS } from "./ownership";
import {
  StorySchema,
  FeatureSchema,
  AdrSchema,
  OpenQuestionSchema,
  TestPlanSchema,
  GitStateSchema,
  StoryStatusSchema,
  PhaseSchema,
  AdrStatusSchema,
  OqStatusSchema,
} from "./schemas";
import type { ZodObject, ZodRawShape, ZodEnum } from "zod";

const cases: {
  type: string;
  schema: ZodObject<ZodRawShape>;
  statusEnum?: ZodEnum<[string, ...string[]]>;
}[] = [
  {
    type: "story",
    schema: StorySchema as unknown as ZodObject<ZodRawShape>,
    statusEnum: StoryStatusSchema,
  },
  {
    type: "feature",
    schema: FeatureSchema as unknown as ZodObject<ZodRawShape>,
    statusEnum: PhaseSchema,
  },
  {
    type: "adr",
    schema: AdrSchema as unknown as ZodObject<ZodRawShape>,
    statusEnum: AdrStatusSchema,
  },
  {
    type: "question",
    schema: OpenQuestionSchema as unknown as ZodObject<ZodRawShape>,
    statusEnum: OqStatusSchema,
  },
  { type: "test-plan", schema: TestPlanSchema as unknown as ZodObject<ZodRawShape> },
  { type: "git-state", schema: GitStateSchema as unknown as ZodObject<ZodRawShape> },
];

describe("ownership manifest ↔ schema drift", () => {
  for (const { type, schema, statusEnum } of cases) {
    const spec = OWNERSHIP[type];
    const schemaFields = Object.keys(schema.shape).filter((f) => !INJECTED_FIELDS.includes(f));
    const manifestFields = [
      ...Object.keys(spec.fields),
      ...(spec.transitions ? [spec.transitions.field] : []),
    ];

    it(`${type}: every manifest field exists in the schema`, () => {
      for (const f of manifestFields) {
        expect(schemaFields, `manifest field "${f}" missing from ${type} schema`).toContain(f);
      }
    });

    it(`${type}: every schema field is covered by the manifest`, () => {
      for (const f of schemaFields) {
        expect(manifestFields, `schema field "${f}" not covered by ${type} manifest`).toContain(f);
      }
    });

    if (statusEnum && spec.transitions) {
      it(`${type}: transition states are valid enum values`, () => {
        const valid = statusEnum.options as readonly string[];
        const states = new Set<string>([
          ...Object.keys(spec.transitions!.map),
          ...Object.values(spec.transitions!.map).flatMap((m) => Object.keys(m)),
          ...Object.keys(spec.transitions!.initial),
        ]);
        for (const s of states) {
          expect(valid, `"${s}" is not a valid ${type} lifecycle value`).toContain(s);
        }
      });
    }
  }
});
