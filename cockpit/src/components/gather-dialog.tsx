import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/copy-to-clipboard";
import { toast } from "sonner";

export interface GatherPayload {
  /** Window title */
  title: string;
  /** One-line explainer with the trigger phrase */
  explainer: string;
  /** The trigger phrase to copy ("parse answers" / "process test results") */
  trigger: string;
  /** "N of M ..." meter text */
  meter: string;
}

export function GatherDialog({
  open,
  onOpenChange,
  payload,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  payload: GatherPayload | null;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!payload) return;
    const ok = await copyText(payload.trigger, null);
    if (ok) {
      setCopied(true);
      toast.success("Copied to clipboard", { description: payload.meter });
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Couldn't copy automatically", {
        description: "Select the text and press ⌘C / Ctrl+C.",
      });
    }
  };

  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{payload.title}</span>
            <span className="rounded-md bg-status-grey px-1.5 py-0.5 font-mono text-[10px] text-status-grey-fg">
              {payload.meter}
            </span>
          </DialogTitle>
          <DialogDescription>{payload.explainer}</DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-border bg-panel-2 px-4 py-3">
          <code className="select-all font-mono text-sm text-foreground">{payload.trigger}</code>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Answers are saved to <code className="font-mono">docs/data/local/</code>. Esc to close.
          </p>
          <Button onClick={handleCopy} className="gap-1.5">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied!" : "Copy"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** @deprecated — payload no longer uses a large markdown body. Kept for backward compat but unused. */
export function buildQuestionsMarkdown(
  qs: { id: string; title: string; humanStatus?: string; humanAnswer?: string }[],
) {
  const lines: string[] = ["# Open question answers", ""];
  for (const q of qs) {
    lines.push(`## ${q.id} — ${q.title}`);
    lines.push(`- Status: ${q.humanStatus ?? "open"}`);
    lines.push(`- Answer: ${q.humanAnswer?.trim() || "_(no answer yet)_"}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function useGather() {
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<GatherPayload | null>(null);
  const openWith = (p: GatherPayload) => {
    setPayload(p);
    setOpen(true);
  };
  return useMemo(() => ({ open, setOpen, payload, openWith }), [open, payload]);
}
