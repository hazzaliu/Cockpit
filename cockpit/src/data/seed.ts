// ────────────────────────────────────────────────────────────────────────────
// DEPRECATED (story 031, ADR-011) — this module is intentionally empty.
//
// Entity data is no longer baked into the bundle via import.meta.glob. It is
// loaded server-side at request time by src/data/load-fs.ts (registry-driven,
// docs/data/projects-registry.json) and delivered to components through
// <DataProvider> / useCockpitData() (src/data/data-context.tsx).
//
// This file exists only because the change was authored in an environment
// that could not delete files. Delete it freely.
// ────────────────────────────────────────────────────────────────────────────
export {};
