import { cn } from "@/lib/utils";
import type { Agent } from "@/data/types";

const tone: Record<string, string> = {
  pm: "bg-status-blue text-status-blue-fg",
  architect: "bg-status-purple text-status-purple-fg",
  developer: "bg-status-green text-status-green-fg",
  "ui-dev": "bg-status-amber text-status-amber-fg",
  dba: "bg-status-grey text-status-grey-fg",
  qa: "bg-status-red text-status-red-fg",
  release: "bg-status-blue text-status-blue-fg",
  code: "bg-status-grey text-status-grey-fg",
  coordinator: "bg-primary/15 text-primary-glow",
};

export function AgentChip({
  agent,
  className,
}: {
  agent: Agent | "coordinator";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider",
        tone[agent] ?? "bg-status-grey text-status-grey-fg",
        className,
      )}
    >
      {agent}
    </span>
  );
}
