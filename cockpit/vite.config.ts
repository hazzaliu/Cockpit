import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
// nitro/vite wires the server-build pipeline (TanStack Start delegates to it).
// preset: 'vercel' tells nitro to output .vercel/output/functions/ instead of
// the default dist/server/ — required for Vercel Functions (story 030, AC2–AC3).
// Without an explicit preset, auto-detection is unreliable for this pre-release
// nitro version (3.0.260603-beta) and produces no Vercel Function output.
import { nitro } from "nitro/vite";

export default defineConfig({
  plugins: [
    // TanStack Start bundles file-based router generation + the nitro server build.
    // Redirect the bundled server entry to src/server.ts (our SSR error wrapper);
    // nitro/vite builds from this.
    tanstackStart({
      server: { entry: "server" },
    }),
    // Vercel preset: emit .vercel/output/functions/ for serverless Function routing.
    nitro({ preset: "vercel" }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  server: {
    // The cockpit reads data from two repos: the in-repo claude-agents docs/data tree and
    // the sibling budget-master-kilo repo. Both live under the ~/Documents/Projects parent.
    // Allow Vite to resolve/serve files from that common parent so cross-repo globs work.
    fs: { allow: ["../.."] },
  },
});
