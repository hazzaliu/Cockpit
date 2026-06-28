import { createServerFn } from "@tanstack/react-start";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

// Writes human input to docs/data/local/<filename>.json (gitignored, never committed).
// Human input (draft answers, test results) lives outside the globbed entity dirs so it
// does NOT trigger an HMR reload of the entity-file glob (ADR-008).
export const saveHumanInput = createServerFn({ method: "POST" })
  .validator((data: { filename: string; content: unknown }) => data)
  .handler(async ({ data }) => {
    const dir = join(process.cwd(), "..", "docs", "data", "local");
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, data.filename), JSON.stringify(data.content, null, 2));
  });
