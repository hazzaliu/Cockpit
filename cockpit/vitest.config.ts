import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Separate Vitest config that does NOT include the TanStack Start plugin
// (which requires a full Nitro server context incompatible with Vitest's Vite server).
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
  },
  server: {
    // Allow Vitest to resolve files from the parent docs/data directory
    fs: { allow: [".."] },
  },
});
