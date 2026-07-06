import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCockpitData } from "@/data/data-context";
import { StatusBadge } from "@/components/status-badge";
import { AgentChip } from "@/components/agent-chip";
import { useLocalState } from "@/lib/use-local-state";
import { GatherDialog, useGather } from "@/components/gather-dialog";
import { saveHumanInput } from "@/server/save-human-input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardCopy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFeatureFilter } from "@/components/filter-context";
import type { OpenQuestion, OqStatus } from "@/data/types";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/questions")({
  head: () => ({
    meta: [
      { title: "Open Questions — Cockpit" },
      {
        name: "description",
        content: "Decision log where agents park blocking unknowns for the coordinator to answer.",
      },
    ],
  }),
  component: QuestionsPage,
});

type LocalMap = Record<string, { humanAnswer?: string; humanStatus?: OqStatus }>;

function QuestionsPage() {
  const { openQuestions, companionProjectId } = useCockpitData();
  const [local, setLocal] = useLocalState<LocalMap>("cockpit:oq", {});
  const [tab, setTab] = useState<OqStatus | "all">("all");
  const gather = useGather();
  const { projectId } = useFeatureFilter();

  // Debounced server-side save to docs/data/local/answers.json (ADR-008)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistAnswers = useCallback(
    (data: LocalMap) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        // Tagged per project (story 035): the filename and payload both carry
        // the projectId so the coordinator can route answers unambiguously.
        saveHumanInput({
          data: {
            filename: `answers.${projectId}.json`,
            content: { projectId, answers: data },
          },
        }).catch(() => {
          /* silent — localStorage is the fallback */
        });
      }, 300);
    },
    [projectId],
  );

  const merged: OpenQuestion[] = useMemo(
    () =>
      openQuestions
        .filter((q) => q.projectId === projectId)
        .map((q) => ({
          ...q,
          humanAnswer: local[q.id]?.humanAnswer,
          humanStatus: local[q.id]?.humanStatus,
        })),
    [local, projectId, openQuestions],
  );

  // scroll to hash
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      setTimeout(
        () =>
          document
            .getElementById(`q-${hash}`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        80,
      );
    }
  }, []);

  const filter = (s: OqStatus): OpenQuestion[] =>
    merged.filter((q) => (q.humanStatus ?? q.status) === s);

  const visible =
    tab === "all" ? merged : merged.filter((q) => (q.humanStatus ?? q.status) === tab);

  const counts = {
    all: merged.length,
    open: filter("open").length,
    answered: filter("answered").length,
    resolved: filter("resolved").length,
    parked: filter("parked").length,
  };

  const answered = merged.filter((q) => (q.humanAnswer && q.humanAnswer.trim()) || q.humanStatus);
  const openGather = () =>
    gather.openWith({
      title: "Gather answers for chat",
      explainer:
        "Your answers are saved to docs/data/local/. Copy this trigger and paste it in the coordinator chat.",
      trigger:
        projectId === companionProjectId
          ? "parse answers"
          : `parse answers (project: ${projectId})`,
      meter: `${answered.length} of ${merged.length} answered`,
    });

  const update = (id: string, patch: { humanAnswer?: string; humanStatus?: OqStatus }) => {
    setLocal((prev) => {
      const next = { ...prev, [id]: { ...prev[id], ...patch } };
      persistAnswers(next);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 lg:px-8">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Open Questions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Agents raise. You answer. Then copy the trigger to the coordinator chat.
          </p>
        </div>
        <Button onClick={openGather} className="gap-2">
          <ClipboardCopy className="size-4" />
          Gather answers for chat
        </Button>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as OqStatus | "all")}>
        <TabsList className="bg-panel">
          {(["all", "open", "answered", "resolved", "parked"] as const).map((k) => (
            <TabsTrigger key={k} value={k} className="gap-1.5 capitalize">
              {k}
              <span className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {counts[k]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((q) => (
          <QCard key={q.id} q={q} onChange={update} />
        ))}
      </div>

      {visible.length === 0 && (
        <div className="panel p-8 text-center text-sm text-muted-foreground">
          Nothing here in this state.
        </div>
      )}

      <GatherDialog open={gather.open} onOpenChange={gather.setOpen} payload={gather.payload} />
    </div>
  );
}

function QCard({
  q,
  onChange,
}: {
  q: OpenQuestion;
  onChange: (id: string, patch: { humanAnswer?: string; humanStatus?: OqStatus }) => void;
}) {
  const effective: OqStatus = q.humanStatus ?? q.status;
  const resolved = effective === "resolved";
  const parked = effective === "parked";

  return (
    <article
      id={`q-${q.id}`}
      className={cn(
        "panel flex flex-col gap-3 p-4 transition-opacity",
        (resolved || parked) && "opacity-70",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-primary-glow">{q.id}</span>
            <StatusBadge kind="oq" value={effective} size="sm" />
          </div>
          <h3 className="mt-1.5 font-medium leading-snug">{q.title}</h3>
        </div>
        <div className="shrink-0 text-right text-[10px] uppercase tracking-wider text-muted-foreground">
          Raised by
          <div className="mt-0.5">
            <AgentChip agent={q.raisedBy} />
          </div>
        </div>
      </header>

      <p className="text-sm text-muted-foreground">{q.description}</p>

      {q.relatedTo.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Related:</span>
          {q.relatedTo.map((r, i) =>
            r.href ? (
              <Link key={i} to={r.href} className="font-mono text-primary-glow hover:underline">
                {r.label}
              </Link>
            ) : (
              <span key={i} className="font-mono">
                {r.label}
              </span>
            ),
          )}
        </div>
      )}

      {q.resolution && (
        <div className="rounded-md border border-border bg-panel-2 p-3 text-sm">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-status-green-fg">
            Resolution (agent-authored)
          </div>
          {q.resolution}
        </div>
      )}

      {/* Human input */}
      <div className="human-block mt-1 p-3">
        <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider">
          <span className="text-primary-glow">Your answer</span>
          <div className="flex items-center gap-1">
            {(["open", "answered", "parked"] as const).map((s) => {
              const sel = effective === s;
              return (
                <button
                  key={s}
                  onClick={() => onChange(q.id, { humanStatus: s })}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10px] capitalize transition-colors",
                    sel
                      ? "bg-primary text-primary-foreground"
                      : "bg-panel-2 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
        <textarea
          value={q.humanAnswer ?? ""}
          placeholder="Type your answer. Saved to local file."
          disabled={resolved}
          onChange={(e) => {
            const text = e.target.value;
            onChange(q.id, {
              humanAnswer: text,
              humanStatus:
                text.trim() && (q.humanStatus ?? q.status) === "open" ? "answered" : q.humanStatus,
            });
          }}
          rows={3}
          className="w-full resize-y rounded bg-panel-2 p-2 text-sm outline-none placeholder:text-muted-foreground/60 focus:ring-1 focus:ring-ring disabled:opacity-60"
        />
      </div>
    </article>
  );
}
