import { createFileRoute, Link } from "@tanstack/react-router";
import { features, stories } from "@/data/seed";
import { StatusBadge } from "@/components/status-badge";
import { useFeatureFilter } from "@/components/filter-context";
import { GitBranch, AlertTriangle, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — Cockpit" },
      { name: "description", content: "At-a-glance project health for the AI delivery workflow." },
    ],
  }),
  component: Overview,
});

// Mock local git state (would come from a git helper in real app)
const localBranches = [
  {
    name: "main",
    ahead: 0,
    behind: 0,
    lastCommit: "chore: bump deps",
    when: "2h ago",
    current: false,
  },
  {
    name: "feat/p2-auth-hardening",
    ahead: 4,
    behind: 1,
    lastCommit: "wip: refresh rotation",
    when: "20m ago",
    current: true,
  },
  {
    name: "feat/p2-billing-portal",
    ahead: 12,
    behind: 0,
    lastCommit: "feat: invoice list",
    when: "yesterday",
    current: false,
  },
  {
    name: "feat/p3-analytics-mvp",
    ahead: 0,
    behind: 3,
    lastCommit: "scaffold",
    when: "3d ago",
    current: false,
  },
];

const worktreeIssues = [
  {
    kind: "stray-commit" as const,
    label: "2 unpushed commits on feat/p2-auth-hardening",
    detail: "ahead of origin by 2 — push or open PR",
  },
  {
    kind: "uncommitted" as const,
    label: "Uncommitted changes in src/routes/tests.tsx",
    detail: "3 lines modified, no staged hunks",
  },
  {
    kind: "stale" as const,
    label: "feat/p3-analytics-mvp is 3 commits behind main",
    detail: "rebase before resuming work",
  },
];

function Overview() {
  const { feature, projectId } = useFeatureFilter();
  const projectFeatures = features.filter((f) => f.projectId === projectId);
  const fs = feature === "all" ? projectFeatures : projectFeatures.filter((f) => f.id === feature);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 lg:px-8">
      <header>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Mission control
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Where things stand across {fs.length} feature{fs.length === 1 ? "" : "s"}.
        </p>
      </header>

      {/* Feature phases */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Features
        </h2>
        <div className="grid gap-3">
          {fs.map((f) => {
            const fStories = stories.filter((s) => s.featureId === f.id);
            return (
              <Link
                key={f.id}
                to="/stories"
                hash={f.id}
                className="panel group flex items-start justify-between gap-4 p-4 transition-colors hover:bg-panel-2/60"
              >
                <div className="min-w-0">
                  <div className="font-medium group-hover:text-primary-glow">{f.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    <GitBranch className="size-3" />
                    {f.branch}
                    <span className="text-muted-foreground/60">·</span>
                    {fStories.length} stor{fStories.length === 1 ? "y" : "ies"}
                  </div>
                </div>
                <div className="shrink-0">
                  <StatusBadge kind="phase" value={f.phase} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Local branches + Worktree status */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <GitBranch className="size-4" />
            Local feature branches
          </h2>
          <ul className="divide-y divide-border">
            {localBranches.map((b) => (
              <li key={b.name} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-sm">{b.name}</span>
                    {b.current && (
                      <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary-glow">
                        current
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {b.lastCommit} · {b.when}
                  </div>
                </div>
                <div className="shrink-0 font-mono text-xs">
                  {b.ahead > 0 && <span className="text-status-green-fg">↑{b.ahead}</span>}
                  {b.ahead > 0 && b.behind > 0 && <span className="text-muted-foreground"> </span>}
                  {b.behind > 0 && <span className="text-status-amber-fg">↓{b.behind}</span>}
                  {b.ahead === 0 && b.behind === 0 && (
                    <span className="text-muted-foreground">in sync</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <AlertTriangle className="size-4" />
            Worktree status
          </h2>
          {worktreeIssues.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="size-4 text-status-green-fg" />
              Clean worktree — nothing needs attention.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {worktreeIssues.map((i, idx) => (
                <li key={idx} className="rounded-md border border-border bg-panel-2 p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-status-amber-fg" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{i.label}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{i.detail}</div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
