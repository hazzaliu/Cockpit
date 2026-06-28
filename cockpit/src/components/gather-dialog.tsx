import { useEffect, useMemo, useRef, useState } from "react";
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
  /** Pre-built markdown body */
  body: string;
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
  const [text, setText] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (payload) setText(payload.body);
  }, [payload]);

  // pre-select on open
  useEffect(() => {
    if (open && taRef.current) {
      const t = setTimeout(() => {
        taRef.current?.focus();
        taRef.current?.select();
      }, 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  const handleCopy = async () => {
    const ok = await copyText(text, taRef.current);
    if (ok) {
      toast.success("Copied to clipboard", { description: payload?.meter });
      setShowHint(false);
    } else {
      setShowHint(true);
      taRef.current?.focus();
      taRef.current?.select();
      toast.error("Couldn't copy automatically", {
        description: "Press ⌘C / Ctrl+C — the text is already selected.",
      });
    }
  };

  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{payload.title}</span>
            <span className="rounded-md bg-status-grey px-1.5 py-0.5 font-mono text-[10px] text-status-grey-fg">
              {payload.meter}
            </span>
          </DialogTitle>
          <DialogDescription>{payload.explainer}</DialogDescription>
        </DialogHeader>

        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="font-mono h-[340px] w-full resize-y rounded-md border border-border bg-panel-2 p-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
          spellCheck={false}
        />

        {showHint ? (
          <p className="rounded-md bg-status-amber px-2 py-1.5 text-xs text-status-amber-fg">
            Auto-copy was blocked. The text is selected — press <kbd className="font-mono">⌘C</kbd>{" "}
            /<kbd className="font-mono"> Ctrl+C</kbd> to copy.
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Text is pre-selected and editable. Esc to close.
          </p>
          <Button onClick={handleCopy} className="gap-1.5">
            {showHint ? <Check className="size-4" /> : <Copy className="size-4" />}
            {showHint ? "Try copy again" : "Copy"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Build the markdown body for the Open-Questions gather flow. */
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
