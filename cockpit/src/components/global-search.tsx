import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useCockpitData } from "@/data/data-context";
import { useFeatureFilter } from "@/components/filter-context";
import { ClipboardList, HelpCircle, Scale, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const MIN_CHARS = 3;

type Hit = {
  key: string;
  type: "Story" | "ADR" | "Open Question";
  id: string;
  title: string;
  icon: LucideIcon;
  go: () => void;
};

/**
 * Global client-side search over the loaded stories, ADRs and open questions.
 * Reuses the cmdk Command primitives in a Cmd/Ctrl+K dialog. Filters by id and
 * title (case-insensitive includes) once 3+ characters are typed.
 */
export function GlobalSearch() {
  const { adrs, openQuestions, stories } = useCockpitData();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { projectId } = useFeatureFilter();

  // Cmd/Ctrl+K toggles the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const trimmed = query.trim().toLowerCase();
  const active = trimmed.length >= MIN_CHARS;

  const hits = useMemo<Hit[]>(() => {
    if (!active) return [];
    const match = (id: string, title: string) =>
      id.toLowerCase().includes(trimmed) || title.toLowerCase().includes(trimmed);

    const close = () => setOpen(false);

    const storyHits: Hit[] = stories
      .filter((s) => match(s.id, s.title))
      .map((s) => ({
        key: `story-${s.id}`,
        type: "Story",
        id: s.id,
        title: s.title,
        icon: ClipboardList,
        go: () => {
          close();
          navigate({ to: "/stories", hash: s.id });
        },
      }));

    const adrHits: Hit[] = adrs
      .filter((a) => match(a.id, a.title))
      .map((a) => ({
        key: `adr-${a.id}`,
        type: "ADR",
        id: a.id,
        title: a.title,
        icon: Scale,
        go: () => {
          close();
          navigate({ to: "/decisions/$adrId", params: { adrId: a.id } });
        },
      }));

    const oqHits: Hit[] = openQuestions
      .filter((q) => q.projectId === projectId && match(q.id, q.title))
      .map((q) => ({
        key: `oq-${q.id}`,
        type: "Open Question",
        id: q.id,
        title: q.title,
        icon: HelpCircle,
        go: () => {
          close();
          navigate({ to: "/questions", hash: q.id });
        },
      }));

    return [...storyHits, ...adrHits, ...oqHits];
  }, [active, trimmed, navigate, projectId, adrs, openQuestions, stories]);

  return (
    <>
      <button
        type="button"
        aria-label="Search stories, decisions and questions"
        onClick={() => setOpen(true)}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-panel text-muted-foreground hover:bg-panel-2 hover:text-foreground md:w-[200px] md:justify-start md:gap-2 md:px-2.5"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden flex-1 text-left text-sm md:inline">Search…</span>
        <kbd className="hidden rounded border border-border bg-panel-2 px-1.5 font-mono text-[10px] text-muted-foreground md:inline">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen} commandProps={{ shouldFilter: false }}>
        {/* cmdk's built-in filtering is disabled so we control matching + the
            3-char threshold; results are pre-filtered above. */}
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search stories, decisions, questions…"
        />
        <CommandList>
          {!active ? (
            <CommandEmpty>Type at least {MIN_CHARS} characters to search.</CommandEmpty>
          ) : hits.length === 0 ? (
            <CommandEmpty>No results for “{query.trim()}”.</CommandEmpty>
          ) : (
            <CommandGroup heading={`${hits.length} result${hits.length === 1 ? "" : "s"}`}>
              {hits.map((h) => (
                <CommandItem key={h.key} value={`${h.type} ${h.id} ${h.title}`} onSelect={h.go}>
                  <h.icon className="text-muted-foreground" aria-hidden />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {h.type}
                  </span>
                  <span className="font-mono text-xs text-primary-glow">{h.id}</span>
                  <span className="min-w-0 flex-1 truncate">{h.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
