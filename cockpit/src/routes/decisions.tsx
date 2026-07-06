import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useCockpitData } from "@/data/data-context";
import type { Adr } from "@/data/types";
import { StatusBadge } from "@/components/status-badge";
import { useFeatureFilter } from "@/components/filter-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/decisions")({
  head: () => ({
    meta: [
      { title: "Decisions — Cockpit" },
      {
        name: "description",
        content: "ADR register: architecture decisions, options considered, supersede chains.",
      },
    ],
  }),
  component: DecisionsLayout,
});

function DecisionsLayout() {
  const { adrs } = useCockpitData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { projectId } = useFeatureFilter();
  const projectAdrs = adrs.filter((a) => a.projectId === projectId);
  const isIndex = pathname === "/decisions" || pathname === "/decisions/";
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Decisions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Architecture Decision Records. Accepted ADRs are immutable — a change spawns a new ADR.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={cn("space-y-1", !isIndex && "hidden lg:block")}>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Index ({projectAdrs.length})
          </div>
          {projectAdrs.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
              No decisions recorded for this project yet.
            </div>
          ) : (
            projectAdrs.map((a) => (
              <IndexRow key={a.id} adr={a} active={pathname === `/decisions/${a.id}`} />
            ))
          )}
        </aside>
        <div className={cn(isIndex && "hidden lg:block")}>
          {isIndex ? <EmptyHint /> : <Outlet />}
        </div>
      </div>
    </div>
  );
}

function IndexRow({ adr, active }: { adr: Adr; active: boolean }) {
  return (
    <Link
      to="/decisions/$adrId"
      params={{ adrId: adr.id }}
      className={cn(
        "block rounded-md border border-transparent px-2 py-2 text-sm transition-colors hover:border-border hover:bg-panel-2",
        active && "border-border bg-panel-2",
        adr.status === "Superseded" && "opacity-60",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-primary-glow">{adr.id}</span>
        <StatusBadge kind="adr" value={adr.status} size="sm" />
      </div>
      <div className="mt-1 line-clamp-2 text-sm">{adr.title}</div>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
        <span>{adr.phase}</span>
        <span>{adr.date}</span>
      </div>
    </Link>
  );
}

function EmptyHint() {
  return (
    <div className="panel hidden h-full place-items-center p-12 text-center text-sm text-muted-foreground lg:grid">
      Pick an ADR from the index to read its context, options and consequences.
    </div>
  );
}
