import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import React from "react";

// CrossLinkText imports TanStack Router's <Link>; mock it to a plain anchor so
// the component renders without a router in the test environment.
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement("a", props as object, children),
}));

import { ImplBlock } from "./impl-block";

/**
 * The five impl shapes actually present in the seed data. The renderer must
 * tolerate each one without throwing and lose no information.
 */
const shapes: Record<string, Record<string, unknown>> = {
  "094 — filesTouched+verificationRun (no notes/branch/commit)": {
    filesTouched: ["src/a.ts"],
    verificationRun: ["npm test → PASS"],
  },
  "075 — summary+filesTouched+notes (no verificationRun)": {
    summary: "Implemented the chart",
    filesTouched: ["src/chart.tsx"],
    notes: ["See #001 for context"],
  },
  "canonical — branch+commit+filesTouched+notes+verificationRun": {
    branch: "feat/x",
    commit: "abc1234",
    filesTouched: ["src/a.ts", "src/b.ts"],
    notes: ["Did the thing referencing ADR-P2-001"],
    verificationRun: ["npm run build → PASS"],
  },
  "011 — summary+acN+commit+booleans+misc strings (no array fields)": {
    summary: "Doc-only change",
    ac1: "satisfied",
    ac2: "satisfied",
    ac3: "satisfied",
    commit: "def5678",
    noCodeChanges: true,
    buildResult: "n/a",
    lintResult: "n/a",
    outOfScope: "none",
  },
  "027 — commit+branch+files(not filesTouched)+notes": {
    commit: "0009abc",
    branch: "fix/y",
    files: ["src/c.ts"],
    notes: ["Referenced OQ-12"],
  },
};

describe("ImplBlock — tolerates every free-form impl shape", () => {
  for (const [name, impl] of Object.entries(shapes)) {
    it(`renders shape: ${name}`, () => {
      expect(() => render(<ImplBlock impl={impl} />)).not.toThrow();
    });
  }

  it("renders an empty-ish object without throwing", () => {
    expect(() => render(<ImplBlock impl={{}} />)).not.toThrow();
  });

  it("renders 'files' (alias of filesTouched) as the files list", () => {
    const { container } = render(<ImplBlock impl={{ files: ["one.ts", "two.ts"] }} />);
    expect(container.textContent).toContain("2 files touched");
    expect(container.textContent).toContain("one.ts");
  });

  it("renders unknown keys generically — booleans, strings, nested objects", () => {
    const { container } = render(
      <ImplBlock
        impl={{
          noCodeChanges: true,
          buildResult: "pass",
          weird: { nested: 1 },
          weirdArr: [{ a: 1 }],
        }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("noCodeChanges");
    expect(text).toContain("true");
    expect(text).toContain("buildResult");
    expect(text).toContain("pass");
    expect(text).toContain("weird");
    expect(text).toContain('{"nested":1}');
    expect(text).toContain('{"a":1}');
  });
});
