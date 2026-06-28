import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { features, stories, testPlans } from "@/data/seed";
import { useFeatureFilter } from "@/components/filter-context";
import { StatusBadge } from "@/components/status-badge";
import { refLink, CrossLinkText } from "@/components/cross-link";
import type { QaVerdict, Story, StoryStatus } from "@/data/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronRight, GitBranch, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/stories")({
  head: () => ({
    meta: [
      { title: "Stories — Cockpit" },
      {
        name: "description",
        content: "The delivery board for AI-agent stories, grouped by feature.",
      },
    ],
  }),
  component: StoriesPage,
});

const STATUS_OPTS: (StoryStatus | "all")[] = [
  "all",
  "Draft",
  "Approved",
  "In Progress",
  "In Review",
  "Done",
  "Blocked",
];
const QA_OPTS: (QaVerdict | "all")[] = ["all", "none", "Approved", "Needs Changes", "Blocked"];

function StoriesPage() {
  const { feature, projectId } = useFeatureFilter();
  const [statusF, setStatusF] = useState<string>("all");
  const [qaF, setQaF] = useState<string>("all");
  const [ownerF, setOwnerF] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const router = useRouter();

  // Open story from hash on load
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      setExpanded((p) => new Set(p).add(hash));
      setTimeout(() => {
        document
          .getElementById(`story-${hash}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, []);

  const projectFeatures = useMemo(
    () => features.filter((f) => f.projectId === projectId),
    [projectId],
  );
  const projectFeatureIds = useMemo(
    () => new Set(projectFeatures.map((f) => f.id)),
    [projectFeatures],
  );
  const projectStories = useMemo(
    () => stories.filter((s) => projectFeatureIds.has(s.featureId)),
    [projectFeatureIds],
  );

  const owners = useMemo(
    () => Array.from(new Set(projectStories.map((s) => s.owner))),
    [projectStories],
  );

  const visibleFeatures =
    feature === "all" ? projectFeatures : projectFeatures.filter((f) => f.id === feature);

  const filtered = projectStories.filter((s) => {
    if (feature !== "all" && s.featureId !== feature) return false;
    if (statusF !== "all" && s.status !== statusF) return false;
    if (qaF !== "all" && s.qa !== qaF) return false;
    if (ownerF !== "all" && s.owner !== ownerF) return false;
    return true;
  });

  const toggle = (id: string) =>
    setExpanded((p) => {
      const n = new Set(p);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      router.navigate({ to: "/stories", hash: n.has(id) ? id : undefined, replace: true });
      return n;
    });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-8">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Stories</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Delivery board, grouped by feature. Click a row to expand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Status"
            value={statusF}
            onChange={setStatusF}
            options={STATUS_OPTS}
          />
          <FilterSelect label="QA" value={qaF} onChange={setQaF} options={QA_OPTS} />
          <FilterSelect
            label="Owner"
            value={ownerF}
            onChange={setOwnerF}
            options={["all", ...owners]}
          />
        </div>
      </header>

      {visibleFeatures.map((f) => {
        const fStories = filtered.filter((s) => s.featureId === f.id);
        if (fStories.length === 0) return null;
        const plan = testPlans.find((p) => p.featureId === f.id);
        return (
          <section key={f.id} id={f.id} className="panel overflow-hidden scroll-mt-20">
            <header className="flex items-start justify-between gap-4 border-b border-border p-4">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold">{f.name}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-panel-2 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                    <GitBranch className="size-3" />
                    {f.branch}
                  </span>
                  {plan && (
                    <Link
                      to="/tests"
                      hash={plan.id}
                      className="inline-flex items-center gap-1 rounded bg-panel-2 px-2 py-0.5 font-mono text-[11px] text-primary-glow hover:underline"
                    >
                      <FlaskConical className="size-3" />
                      Test steps
                    </Link>
                  )}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{f.goal}</p>
              </div>
              <div className="shrink-0">
                <StatusBadge kind="phase" value={f.phase} />
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-panel-2 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-12 px-3 py-2 text-left font-medium">#</th>
                    <th className="px-3 py-2 text-left font-medium">Story</th>
                    <th className="w-24 px-3 py-2 text-left font-medium">Owner</th>
                    <th className="w-32 px-3 py-2 text-left font-medium">Status</th>
                    <th className="w-36 px-3 py-2 text-left font-medium">QA</th>
                    <th className="px-3 py-2 text-left font-medium">QA Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {fStories.map((s) => {
                    const open = expanded.has(s.id);
                    return <Row key={s.id} story={s} open={open} onToggle={() => toggle(s.id)} />;
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {filtered.length === 0 && (
        <div className="panel p-8 text-center text-sm text-muted-foreground">
          No stories match the current filters.
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 w-[140px] bg-panel">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o === "all" ? "All" : o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Row({ story, open, onToggle }: { story: Story; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr
        id={`story-${story.id}`}
        className={cn(
          "border-t border-border transition-colors hover:bg-panel-2/60",
          open && "bg-panel-2/60",
        )}
      >
        <td className="px-3 py-2.5 align-top">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} story ${story.id}`}
            className="flex items-center gap-1.5 rounded-sm font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            {story.id}
          </button>
        </td>
        <td className="px-3 py-2.5 align-top">
          <div className="font-medium">{story.title}</div>
          {story.adrRefs.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {story.adrRefs.map((id) => (
                <span key={id}>{refLink(id)}</span>
              ))}
            </div>
          )}
        </td>
        <td className="px-3 py-2.5 align-top">
          <span className="inline-flex items-center rounded-md bg-panel-2 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {story.owner}
          </span>
        </td>
        <td className="px-3 py-2.5 align-top">
          <StatusBadge kind="story" value={story.status} size="sm" />
        </td>
        <td className="px-3 py-2.5 align-top">
          <span className="font-mono text-xs text-muted-foreground">
            {story.qa === "none" ? "—" : story.qa}
          </span>
        </td>
        <td className="px-3 py-2.5 align-top text-xs text-muted-foreground">{story.qaNote}</td>
      </tr>
      {open && (
        <tr className="border-t border-border bg-panel-2/30">
          <td colSpan={6} className="p-5">
            <StoryDetail story={story} />
          </td>
        </tr>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h4>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function StoryDetail({ story }: { story: Story }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-5">
        <Section title="Epic / Source">
          <p className="text-muted-foreground">{story.epicSource}</p>
        </Section>
        <Section title="User Story">
          <p>{story.userStory}</p>
        </Section>
        <Section title="Acceptance Criteria">
          <ul className="space-y-1.5">
            {story.acceptanceCriteria.map((ac, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 inline-block size-3.5 shrink-0 rounded border border-border bg-panel" />
                <code className="font-mono text-xs">{ac.text}</code>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Technical Notes">
          <p className="text-muted-foreground">{story.technicalNotes || "—"}</p>
        </Section>
        <Section title="Dependencies">
          {story.dependencies.length === 0 ? (
            <p className="text-muted-foreground">None</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {story.dependencies.map((id) => (
                <span key={id}>{refLink(id)}</span>
              ))}
            </div>
          )}
        </Section>
        <Section title="Out of Scope">
          <p className="text-muted-foreground">{story.outOfScope || "—"}</p>
        </Section>
      </div>

      <div className="space-y-5">
        <Section title="Verification Plan">
          {story.verificationPlan.length === 0 ? (
            <p className="text-muted-foreground">—</p>
          ) : (
            <ul className="space-y-1.5">
              {story.verificationPlan.map((v, i) => (
                <li key={i} className="rounded-md border border-border bg-panel p-2">
                  <code className="font-mono text-xs text-primary-glow">{v.command}</code>
                  <div className="mt-1 text-xs text-muted-foreground">{v.checks}</div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {story.impl && (
          <Section title="Implementation">
            <div className="space-y-2 rounded-md border border-border bg-panel p-3">
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                <span className="text-muted-foreground">branch</span>
                <code className="font-mono">{story.impl.branch}</code>
                <span className="text-muted-foreground">commit</span>
                <code className="font-mono">{story.impl.commit}</code>
              </div>
              <details>
                <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                  {story.impl.filesTouched.length} files touched
                </summary>
                <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-muted-foreground">
                  {story.impl.filesTouched.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </details>
              <div>
                <div className="text-xs text-muted-foreground">Notes</div>
                <ul className="mt-1 list-disc pl-4 text-xs">
                  {story.impl.notes.map((n, i) => (
                    <li key={i}>
                      <CrossLinkText>{n}</CrossLinkText>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Verification run</div>
                <ul className="mt-1 space-y-0.5 font-mono text-[11px]">
                  {story.impl.verificationRun.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>
        )}

        {story.qaReport && (
          <Section title="QA Report">
            <div className="space-y-2 rounded-md border border-border bg-panel p-3">
              <div className="flex items-center gap-2">
                <StatusBadge kind="qa" value={story.qaReport.verdict} size="sm" />
                <span className="text-xs text-muted-foreground">
                  confidence: {story.qaReport.confidence}
                </span>
              </div>
              <ul className="space-y-1.5">
                {story.qaReport.perAc.map((ac, i) => (
                  <li key={i} className="text-xs">
                    <div className="font-medium">{ac.ac}</div>
                    <div className="text-muted-foreground">
                      <CrossLinkText>{ac.evidence}</CrossLinkText>
                    </div>
                  </li>
                ))}
              </ul>
              {story.qaReport.fixRequests.length > 0 && (
                <div>
                  <div className="text-xs text-muted-foreground">Fix requests</div>
                  <ul className="mt-1 list-disc pl-4 text-xs text-status-red-fg">
                    {story.qaReport.fixRequests.map((r, i) => (
                      <li key={i}>
                        <CrossLinkText>{r}</CrossLinkText>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Section>
        )}

        {story.revisionLog.length > 0 && (
          <Section title="Revision Log">
            <ul className="space-y-1.5">
              {story.revisionLog.map((r, i) => (
                <li key={i} className="text-xs">
                  <span className="font-mono text-muted-foreground">{r.date}</span> — {r.change}{" "}
                  <span className="text-muted-foreground">({r.reason})</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
  );
}
