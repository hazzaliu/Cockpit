import { createFileRoute, Link } from "@tanstack/react-router";
import { useCockpitData } from "@/data/data-context";
import { collectFlags, effectiveQuestionStatus } from "@/data/flags";
import { StatusBadge } from "@/components/status-badge";
import { useFeatureFilter } from "@/components/filter-context";
import { cn } from "@/lib/utils";
import {
  GitBranch,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  HelpCircle,
  XCircle,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — Cockpit" },
      { name: "description", content: "At-a-glance project health for the AI delivery workflow." },
    ],
  }),
  component: Overview,
});

function Overview() {
  const {
    featureIdsForProject,
    features,
    gitStates,
    liveByProject,
    openQuestions,
    stories,
    testPlans,
    adrs,
  } = useCockpitData();
  const { feature, projectId } = useFeatureFilter();
  const projectFeatures = features.filter((f) => f.projectId === projectId);
  const fs = feature === "all" ? projectFeatures : projectFeatures.filter((f) => f.id === feature);

  // Git snapshot + live metadata for the SELECTED project (ADR-013): each
  // project's release writes its own snapshot; panels never show another
  // project's repo. Absent snapshot → empty panels + a "No git snapshot" flag.
  const gitState = gitStates[projectId] ?? null;
  const live = liveByProject[projectId] ?? null;
  const branches = gitState?.localBranches ?? [];
  const issues = gitState?.worktreeIssues ?? [];

  // Counts strip — derived live from the loaded arrays (never hardcoded).
  const fids = featureIdsForProject(projectId);
  const projectStories = stories.filter((s) => fids.has(s.featureId));
  const totalStories = projectStories.length;
  const storiesInReview = projectStories.filter((s) => s.status === "In Review").length;
  const projectQuestions = openQuestions.filter((q) => q.projectId === projectId);
  const openQuestionCount = projectQuestions.filter(
    (q) => effectiveQuestionStatus(q) === "open",
  ).length;
  const failingSteps = testPlans
    .filter((tp) => tp.projectId === projectId)
    .flatMap((tp) => tp.steps)
    .filter((s) => s.result === "fail").length;

  const counts = [
    { label: "Stories", value: totalStories, icon: ClipboardList, tone: "text-foreground" },
    { label: "In review", value: storiesInReview, icon: Eye, tone: "text-status-purple-fg" },
    {
      label: "Open questions",
      value: openQuestionCount,
      icon: HelpCircle,
      tone: "text-status-amber-fg",
    },
    { label: "Failing test steps", value: failingSteps, icon: XCircle, tone: "text-status-red-fg" },
  ];

  // Forgotten-ritual + freshness flags (ADR-011, story 030) — "the dashboard nags".
  // Scoped to the SELECTED project (story 035) — another project's nagging
  // never bleeds into this one's Overview.
  const flags = collectFlags({
    features: projectFeatures,
    adrs: adrs.filter((a) => a.projectId === projectId),
    questions: projectQuestions,
    stories: projectStories,
    gitState,
    live,
  });
  const staleFlags = flags.filter((f) => f.kind === "stale-git-state");
  const ritualFlags = flags.filter((f) => f.kind !== "stale-git-state");

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 lg:px-8">
      {staleFlags.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-status-amber-fg/40 bg-status-amber-fg/10 px-4 py-3"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-amber-fg" />
          <div className="text-sm">
            <span className="font-medium text-status-amber-fg">{staleFlags[0].label}.</span>{" "}
            <span className="text-muted-foreground">{staleFlags[0].detail}</span>
          </div>
        </div>
      )}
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

      {/* Counts strip — live from loaded data */}
      <section aria-label="Project counts" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {counts.map((c) => (
          <div key={c.label} className="panel flex items-center gap-3 p-4">
            <c.icon className={cn("size-5 shrink-0", c.tone)} aria-hidden />
            <div className="min-w-0">
              <div className={cn("text-2xl font-semibold tabular-nums leading-none", c.tone)}>
                {c.value}
              </div>
              <div className="mt-1 truncate text-xs uppercase tracking-wider text-muted-foreground">
                {c.label}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Forgotten-ritual flags (story 030) — renders nothing when clean */}
      {ritualFlags.length > 0 && (
        <section aria-label="Workflow flags" className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Needs attention
          </h2>
          <div className="grid gap-2">
            {ritualFlags.map((f, i) => (
              <Link
                key={`${f.kind}-${i}`}
                to={f.href}
                className="panel group flex items-start gap-3 p-3 transition-colors hover:bg-panel-2/60"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-status-amber-fg"
                  aria-hidden
                />
                <div className="min-w-0 text-sm">
                  <span className="font-medium group-hover:text-primary-glow">{f.label}</span>{" "}
                  <span className="text-muted-foreground">{f.detail}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
            {branches.map((b) => (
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
          {issues.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="size-4 text-status-green-fg" />
              Clean worktree — nothing needs attention.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {issues.map((i, idx) => (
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
