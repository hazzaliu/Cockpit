import { cn } from "@/lib/utils";
import type {
  AdrStatus,
  OqStatus,
  Phase,
  QaVerdict,
  StepResult,
  StoryStatus,
} from "@/data/types";
import {
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock,
  Eye,
  FileEdit,
  HelpCircle,
  MinusCircle,
  Pause,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Tone =
  | "green"
  | "red"
  | "amber"
  | "blue"
  | "purple"
  | "grey";

const toneClass: Record<Tone, string> = {
  green: "bg-status-green text-status-green-fg",
  red: "bg-status-red text-status-red-fg",
  amber: "bg-status-amber text-status-amber-fg",
  blue: "bg-status-blue text-status-blue-fg",
  purple: "bg-status-purple text-status-purple-fg",
  grey: "bg-status-grey text-status-grey-fg",
};

type BadgeSpec = { tone: Tone; icon: LucideIcon; label: string };

const storySpec: Record<StoryStatus, BadgeSpec> = {
  Draft: { tone: "grey", icon: FileEdit, label: "Draft" },
  Approved: { tone: "blue", icon: CheckCircle2, label: "Approved" },
  "In Progress": { tone: "amber", icon: Clock, label: "In Progress" },
  "In Review": { tone: "purple", icon: Eye, label: "In Review" },
  Done: { tone: "green", icon: CheckCircle2, label: "Done" },
  Blocked: { tone: "red", icon: XCircle, label: "Blocked" },
};

const qaSpec: Record<QaVerdict, BadgeSpec> = {
  none: { tone: "grey", icon: MinusCircle, label: "—" },
  Approved: { tone: "green", icon: ShieldCheck, label: "Approved" },
  "Needs Changes": { tone: "red", icon: ShieldAlert, label: "Needs Changes" },
  Blocked: { tone: "amber", icon: ShieldQuestion, label: "Blocked" },
};

const phaseSpec: Record<Phase, BadgeSpec> = {
  Backlog: { tone: "grey", icon: CircleDashed, label: "Backlog" },
  Scoping: { tone: "amber", icon: CircleDot, label: "Scoping" },
  "In Progress": { tone: "green", icon: Sparkles, label: "In Progress" },
  Done: { tone: "blue", icon: CheckCircle2, label: "Done" },
};

const adrSpec: Record<AdrStatus, BadgeSpec> = {
  Proposed: { tone: "amber", icon: HelpCircle, label: "Proposed" },
  Accepted: { tone: "green", icon: CheckCircle2, label: "Accepted" },
  Superseded: { tone: "grey", icon: MinusCircle, label: "Superseded" },
};

const oqSpec: Record<OqStatus, BadgeSpec> = {
  open: { tone: "amber", icon: HelpCircle, label: "Open" },
  answered: { tone: "blue", icon: FileEdit, label: "Answered" },
  resolved: { tone: "green", icon: CheckCircle2, label: "Resolved" },
  parked: { tone: "grey", icon: Pause, label: "Parked" },
};

const stepSpec: Record<NonNullable<StepResult> | "not-run", BadgeSpec> = {
  pass: { tone: "green", icon: CheckCircle2, label: "Pass" },
  fail: { tone: "red", icon: XCircle, label: "Fail" },
  blocked: { tone: "amber", icon: ShieldAlert, label: "Blocked" },
  "not-run": { tone: "grey", icon: MinusCircle, label: "Not run" },
};

type Props =
  | { kind: "story"; value: StoryStatus }
  | { kind: "qa"; value: QaVerdict }
  | { kind: "phase"; value: Phase }
  | { kind: "adr"; value: AdrStatus }
  | { kind: "oq"; value: OqStatus }
  | { kind: "step"; value: StepResult };

export function StatusBadge(props: Props & { className?: string; size?: "sm" | "md" }) {
  let spec: BadgeSpec;
  switch (props.kind) {
    case "story":
      spec = storySpec[props.value];
      break;
    case "qa":
      spec = qaSpec[props.value];
      break;
    case "phase":
      spec = phaseSpec[props.value];
      break;
    case "adr":
      spec = adrSpec[props.value];
      break;
    case "oq":
      spec = oqSpec[props.value];
      break;
    case "step":
      spec = stepSpec[props.value ?? "not-run"];
      break;
  }
  const Icon = spec.icon;
  const size = props.size ?? "md";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium",
        size === "sm" ? "min-w-[100px] px-2.5 py-1 text-xs" : "min-w-[120px] px-3 py-1.5 text-sm",
        toneClass[spec.tone],
        props.className,
      )}
    >
      <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden />
      {spec.label}
    </span>
  );
}
