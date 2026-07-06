import { Link, useRouterState } from "@tanstack/react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  ClipboardList,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Scale,
  TestTube2,
} from "lucide-react";
import { useCockpitData } from "@/data/data-context";
import { useFeatureFilter } from "@/components/filter-context";

export function AppSidebar() {
  const { featureIdsForProject, openQuestions, stories, testPlans } = useCockpitData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { projectId } = useFeatureFilter();
  const fids = featureIdsForProject(projectId);

  const projectStories = stories.filter((s) => fids.has(s.featureId));
  const projectOqs = openQuestions.filter((q) => q.projectId === projectId);
  const projectPlans = testPlans.filter((p) => p.projectId === projectId);

  const items = [
    { title: "Overview", url: "/", icon: LayoutDashboard, count: null as number | null },
    {
      title: "Stories",
      url: "/stories",
      icon: ClipboardList,
      count: projectStories.filter((s) => s.status === "In Review").length,
    },
    { title: "Decisions", url: "/decisions", icon: Scale, count: null },
    {
      title: "Open Questions",
      url: "/questions",
      icon: HelpCircle,
      count: projectOqs.filter((q) => (q.humanStatus ?? q.status) === "open").length,
    },
    {
      title: "Tests",
      url: "/tests",
      icon: TestTube2,
      count: projectPlans.reduce(
        (n, p) => n + p.steps.filter((s) => s.result === "fail").length,
        0,
      ),
    },
  ] as const;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <GitBranch className="size-4" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-semibold tracking-tight">Cockpit</div>
            <div className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Multi-project
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active =
                  item.url === "/"
                    ? pathname === "/"
                    : pathname === item.url || pathname.startsWith(item.url + "/");
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                      <Link
                        to={item.url}
                        aria-current={active ? "page" : undefined}
                        className="flex items-center gap-2"
                      >
                        <item.icon className="size-4" />
                        <span className="flex-1 truncate">{item.title}</span>
                        {item.count ? (
                          <span className="ml-auto rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] text-primary-glow group-data-[collapsible=icon]:hidden">
                            {item.count}
                          </span>
                        ) : null}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
