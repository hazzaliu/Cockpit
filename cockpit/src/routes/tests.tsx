import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useCockpitData } from "@/data/data-context";
import { useProjectScope } from "@/data/use-project-scope";
import { useLocalState } from "@/lib/use-local-state";
import { useFeatureFilter } from "@/components/filter-context";
import { StatusBadge } from "@/components/status-badge";
import { GatherDialog, useGather } from "@/components/gather-dialog";
import { saveHumanInput } from "@/server/save-human-input";
import { Button } from "@/components/ui/button";
import { ClipboardCopy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StepResult, TestPlan, TestStep } from "@/data/types";

export const Route = createFileRoute("/tests")({
  head: () => ({
    meta: [
      { title: "Tests — Cockpit" },
      { name: "description", content: "Manual test plans and results, grouped by feature." },
    ],
  }),
  component: TestsPage,
});

type LocalMap = Record<string, Record<number, { result: StepResult; comment?: string }>>;

function TestsPage() {
  const { testPlans, companionProjectId } = useCockpitData();
  const [local, setLocal] = useLocalState<LocalMap>("cockpit:tests", {});
  const { feature, projectId } = useFeatureFilter();
  const gather = useGather();

  // Debounced server-side save to docs/data/local/test-results.json (ADR-008)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistResults = useCallback(
    (data: LocalMap) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        // Tagged per project (story 035).
        saveHumanInput({
          data: {
            filename: `test-results.${projectId}.json`,
            content: { projectId, results: data },
          },
        }).catch(() => {
          /* silent — localStorage is the fallback */
        });
      }, 300);
    },
    [projectId],
  );

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      setTimeout(
        () =>
          document
            .getElementById(`plan-${hash}`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        80,
      );
    }
  }, []);

  const merged = useMemo(() => {
    return testPlans
      .filter((p) => p.projectId === projectId)
      .map((p) => ({
        ...p,
        steps: p.steps.map((s, i) => {
          const o = local[p.id]?.[i];
          return o ? { ...s, ...o } : s;
        }),
      }));
  }, [local, projectId, testPlans]);

  const visible = feature === "all" ? merged : merged.filter((p) => p.featureId === feature);

  const setStep = (planId: string, idx: number, patch: Partial<TestStep>) =>
    setLocal((prev) => {
      const next = {
        ...prev,
        [planId]: { ...prev[planId], [idx]: { ...prev[planId]?.[idx], ...patch } as never },
      };
      persistResults(next);
      return next;
    });

  const marked = merged.flatMap((p) =>
    p.steps
      .map((s, i) => ({ p, s, i }))
      .filter(({ s }) => s.result !== null || (s.comment && s.comment.trim())),
  );
  const total = merged.reduce((n, p) => n + p.steps.length, 0);

  const openGather = () =>
    gather.openWith({
      title: "Gather test results for chat",
      explainer:
        "Your results are saved to docs/data/local/. Copy this trigger and paste it in the coordinator chat.",
      trigger:
        projectId === companionProjectId
          ? "process test results"
          : `process test results (project: ${projectId})`,
      meter: `${marked.length} of ${total} marked`,
    });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 lg:px-8">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Tests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manual test plans. Mark each step and add notes; results are saved to local file.
          </p>
        </div>
        <Button onClick={openGather} className="gap-2">
          <ClipboardCopy className="size-4" />
          Gather test results for chat
        </Button>
      </header>

      {visible.map((plan) => (
        <Plan key={plan.id} plan={plan} onChange={(i, patch) => setStep(plan.id, i, patch)} />
      ))}

      {visible.length === 0 && (
        <div className="panel p-8 text-center text-sm text-muted-foreground">
          No test plans for this feature.
        </div>
      )}

      <GatherDialog open={gather.open} onOpenChange={gather.setOpen} payload={gather.payload} />
    </div>
  );
}

function Plan({
  plan,
  onChange,
}: {
  plan: TestPlan;
  onChange: (idx: number, patch: Partial<TestStep>) => void;
}) {
  const { featureById } = useProjectScope();
  const feat = featureById(plan.featureId);
  const counts = {
    pass: plan.steps.filter((s) => s.result === "pass").length,
    fail: plan.steps.filter((s) => s.result === "fail").length,
    blocked: plan.steps.filter((s) => s.result === "blocked").length,
    notRun: plan.steps.filter((s) => s.result === null).length,
  };
  return (
    <section id={`plan-${plan.id}`} className="panel overflow-hidden">
      <header className="border-b border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{plan.title}</h2>
            {feat && (
              <div className="mt-0.5 font-mono text-xs text-muted-foreground">{feat.branch}</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground">{plan.steps.length} steps</span>
            <span className="text-status-green-fg">{counts.pass} pass</span>
            <span className="text-status-red-fg">{counts.fail} fail</span>
            <span className="text-status-amber-fg">{counts.blocked} blocked</span>
            <span className="text-muted-foreground">{counts.notRun} not run</span>
          </div>
        </div>
      </header>

      <ol className="divide-y divide-border">
        {plan.steps.map((s, i) => (
          <Step key={i} idx={i} step={s} onChange={(patch) => onChange(i, patch)} />
        ))}
      </ol>
    </section>
  );
}

function Step({
  idx,
  step,
  onChange,
}: {
  idx: number;
  step: TestStep;
  onChange: (patch: Partial<TestStep>) => void;
}) {
  const tint =
    step.result === "pass"
      ? "bg-status-green/40"
      : step.result === "fail"
        ? "bg-status-red/40"
        : step.result === "blocked"
          ? "bg-status-amber/40"
          : "";
  return (
    <li className={cn("grid gap-3 p-4 transition-colors md:grid-cols-[1fr_280px]", tint)}>
      <div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xs text-muted-foreground">{idx + 1}.</span>
          <strong className="font-semibold">{step.label}</strong>
          {step.result && <StatusBadge kind="step" value={step.result} size="sm" />}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{step.instruction}</p>
      </div>
      <div className="human-block p-2.5">
        <div className="mb-1.5 flex items-center gap-1">
          {(["pass", "fail", "blocked"] as const).map((r) => {
            const sel = step.result === r;
            const cls =
              r === "pass"
                ? sel
                  ? "bg-status-green-fg text-background"
                  : "bg-panel-2 text-status-green-fg hover:bg-status-green"
                : r === "fail"
                  ? sel
                    ? "bg-status-red-fg text-background"
                    : "bg-panel-2 text-status-red-fg hover:bg-status-red"
                  : sel
                    ? "bg-status-amber-fg text-background"
                    : "bg-panel-2 text-status-amber-fg hover:bg-status-amber";
            return (
              <button
                key={r}
                onClick={() => onChange({ result: sel ? null : r })}
                className={cn(
                  "flex-1 rounded px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors",
                  cls,
                )}
              >
                {r}
              </button>
            );
          })}
        </div>
        <textarea
          rows={2}
          value={step.comment ?? ""}
          placeholder="Notes…"
          onChange={(e) => onChange({ comment: e.target.value })}
          className="w-full resize-y rounded bg-panel-2 p-1.5 text-xs outline-none placeholder:text-muted-foreground/60 focus:ring-1 focus:ring-ring"
        />
      </div>
    </li>
  );
}
