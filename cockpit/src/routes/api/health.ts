import { createFileRoute } from "@tanstack/react-router";

// Story 030: Vercel Function proof-of-concept health endpoint.
// Returns a hardcoded JSON response — no DB dependency.
// The "status" field satisfies AC1's body-contains check.
// Retrigger commit: confirms fixed ignore command (story 030 root-dir path gotcha).
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        return Response.json({
          ok: true,
          status: "healthy",
          service: "bmad-cockpit",
          storyRef: "030",
        });
      },
    },
  },
});
