import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { adrById, stories } from "@/data/seed";
import type { Adr } from "@/data/types";
import { StatusBadge } from "@/components/status-badge";
import { refLink } from "@/components/cross-link";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/decisions/$adrId")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.adrId} — Decisions` },
      { name: "description", content: `Architecture Decision Record ${params.adrId}` },
    ],
  }),
  loader: ({ params }) => {
    const adr = adrById(params.adrId);
    if (!adr) throw notFound();
    return { adr };
  },
  component: AdrDetail,
  notFoundComponent: () => (
    <div className="panel p-8 text-center text-sm text-muted-foreground">
      ADR not found.
    </div>
  ),
});

function AdrDetail() {
  const { adr } = Route.useLoaderData() as { adr: Adr };
  const accepted = adr.status === "Accepted";
  const supRelated = stories.filter((s) => adr.relatedStoryIds.includes(s.id));

  return (
    <article className="panel space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-primary-glow">{adr.id}</span>
            <StatusBadge kind="adr" value={adr.status} size="sm" />
            <span className="font-mono text-xs text-muted-foreground">
              {adr.phase} · {adr.date}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">{adr.title}</h2>
        </div>
        {accepted ? (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() =>
              toast("Accepted ADRs are immutable", {
                description:
                  "Open a new ADR that supersedes this one to change the decision.",
                icon: <Lock className="size-4" />,
              })
            }
          >
            <Lock className="size-3.5" />
            Supersede with new ADR
          </Button>
        ) : null}
      </header>

      {(adr.supersedes || adr.supersededBy) && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-panel-2 p-3 text-sm">
          {adr.supersedes && (
            <span className="text-muted-foreground">
              Supersedes {refLink(adr.supersedes)}
            </span>
          )}
          {adr.supersededBy && (
            <span className="text-status-amber-fg">
              Superseded by {refLink(adr.supersededBy)}
            </span>
          )}
        </div>
      )}

      <Block title="Context">
        <p className="text-sm leading-relaxed">{adr.context}</p>
      </Block>

      <Block title="Options considered">
        <div className="grid gap-3 md:grid-cols-3">
          {adr.options.map((o) => {
            const chosen = o.label === adr.chosen;
            return (
              <div
                key={o.label}
                className={cn(
                  "rounded-md border bg-panel-2 p-3",
                  chosen
                    ? "border-primary ring-1 ring-primary/40"
                    : "border-border",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">
                    Option {o.label}
                  </span>
                  {chosen && (
                    <span className="inline-flex items-center gap-1 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary-glow">
                      <Check className="size-3" />
                      Chosen
                    </span>
                  )}
                </div>
                <div className="mt-1 text-sm font-medium">{o.summary}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="mb-1 uppercase tracking-wider text-status-green-fg">
                      Pros
                    </div>
                    <ul className="space-y-0.5 text-muted-foreground">
                      {o.pros.map((p, i) => (
                        <li key={i}>+ {p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1 uppercase tracking-wider text-status-red-fg">
                      Cons
                    </div>
                    <ul className="space-y-0.5 text-muted-foreground">
                      {o.cons.map((p, i) => (
                        <li key={i}>− {p}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Block>

      <Block title="Decision & rationale">
        <p className="text-sm leading-relaxed">{adr.decision}</p>
      </Block>

      <Block title="Consequences">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {adr.consequences}
        </p>
      </Block>

      {adr.costCapacity && (
        <Block title="Cost & Capacity">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {adr.costCapacity}
          </p>
        </Block>
      )}

      {adr.reconciliation && (
        <Block title="Reconciliation (design-said vs as-built)">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-xs">
              <thead className="bg-panel-2 text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-left font-medium">Designed</th>
                  <th className="px-2 py-1.5 text-left font-medium">Built</th>
                  <th className="px-2 py-1.5 text-left font-medium">Resolution</th>
                </tr>
              </thead>
              <tbody>
                {adr.reconciliation.drift.map((d, i) => (
                  <tr key={i} className="border-t border-border align-top">
                    <td className="px-2 py-1.5">{d.designed}</td>
                    <td className="px-2 py-1.5">{d.built}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{d.resolution}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}

      <Block title="Related">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
              Stories implementing this
            </div>
            {supRelated.length === 0 ? (
              <p className="text-xs text-muted-foreground">None yet.</p>
            ) : (
              <ul className="space-y-1">
                {supRelated.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-sm">
                    <Link
                      to="/stories"
                      hash={s.id}
                      className="font-mono text-xs text-primary-glow hover:underline"
                    >
                      #{s.id}
                    </Link>
                    <span className="truncate">{s.title}</span>
                    <StatusBadge kind="story" value={s.status} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <div className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
              Open questions resolved
            </div>
            {adr.relatedOqIds.length === 0 ? (
              <p className="text-xs text-muted-foreground">None.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {adr.relatedOqIds.map((id) => (
                  <li key={id}>{refLink(id)}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Block>
    </article>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}
