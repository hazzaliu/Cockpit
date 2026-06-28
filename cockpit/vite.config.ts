import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

export default defineConfig({
  plugins: [
    // TanStack Start bundles file-based router generation + the nitro server build.
    // Redirect the bundled server entry to src/server.ts (our SSR error wrapper);
    // nitro/vite builds from this.
    tanstackStart({
      server: { entry: "server" },
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  server: {
    // The cockpit reads its dataset from the repo's ../docs/data tree (one level above
    // this app root). Allow Vite to resolve/serve those files for the import.meta.glob loader.
    fs: { allow: [".."] },
  },
});
