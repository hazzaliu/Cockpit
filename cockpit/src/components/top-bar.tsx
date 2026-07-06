import { useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useFeatureFilter } from "@/components/filter-context";
import { useCockpitData } from "@/data/data-context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, ChevronsUpDown, FolderGit2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlobalSearch } from "@/components/global-search";

export function TopBar() {
  const { features, projects } = useCockpitData();
  const { projectId, setProjectId, feature, setFeature } = useFeatureFilter();
  const [open, setOpen] = useState(false);
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const projectFeatures = features.filter((f) => f.projectId === projectId);

  return (
    <header
      className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-3 backdrop-blur"
      style={{ "--project-accent": project?.accent ?? "#ff7a18" } as React.CSSProperties}
    >
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
      <Separator orientation="vertical" className="h-6" />

      {/* Project switcher */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Switch project"
            className="flex h-9 min-w-[220px] items-center gap-2 rounded-md border border-border bg-panel px-2.5 text-left text-sm hover:bg-panel-2"
          >
            <FolderGit2 className="size-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium leading-tight">{project?.name}</div>
              <div className="truncate font-mono text-[10px] leading-tight text-muted-foreground">
                {project?.repo}
              </div>
            </div>
            <ChevronsUpDown className="size-3.5 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[320px] p-0">
          <Command>
            <CommandInput placeholder="Search projects…" />
            <CommandList>
              <CommandEmpty>No projects.</CommandEmpty>
              <CommandGroup heading="All projects">
                {projects.map((p) => {
                  const active = p.id === projectId;
                  return (
                    <CommandItem
                      key={p.id}
                      value={`${p.name} ${p.repo} ${p.slug}`}
                      onSelect={() => {
                        setProjectId(p.id);
                        setOpen(false);
                      }}
                      className="gap-2"
                    >
                      <span
                        className="inline-block size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: p.accent ?? "var(--muted-foreground)" }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{p.name}</div>
                        <div className="truncate font-mono text-[10px] text-muted-foreground">
                          {p.repo}
                        </div>
                      </div>
                      <Check className={cn("size-4", active ? "opacity-100" : "opacity-0")} />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Feature filter (within project) */}
      <div className="hidden items-center gap-2 md:flex">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">Feature</span>
        <Select value={feature} onValueChange={setFeature}>
          <SelectTrigger className="h-8 w-[200px] bg-panel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All features</SelectItem>
            {projectFeatures.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {f.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Global search (right group) */}
      <div className="ml-auto">
        <GlobalSearch />
      </div>

      {/* Bold current-project badge (right-aligned) */}
      <div className="flex items-center">
        <div
          className="flex items-center gap-2 rounded-md border-2 border-[var(--project-accent)] bg-[color-mix(in_oklch,var(--project-accent)_15%,transparent)] px-3 py-1.5"
          aria-label={`Currently viewing project ${project?.name}`}
          title={`Currently viewing project ${project?.name}`}
        >
          <span className="inline-block size-2.5 rounded-full bg-[var(--project-accent)]" />
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Project
          </span>
          <span className="text-sm font-bold tracking-tight">{project?.name}</span>
        </div>
      </div>
    </header>
  );
}
