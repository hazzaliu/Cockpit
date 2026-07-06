import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import React from "react";
import { FilterProvider } from "@/components/filter-context";
import { DataProvider } from "@/data/data-context";
import { loadAllData } from "@/data/load-fs";

// ─── Mock TanStack Router ────────────────────────────────────────────────────
// Route components call createFileRoute at module load time. We mock the router
// modules to no-ops so imports succeed without a full router setup.
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (_path: string) => (options: { component?: React.ComponentType }) => ({
    options,
    useRouteContext: () => ({}),
  }),
  Link: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    children?: React.ReactNode;
    to?: string;
    hash?: string;
    params?: unknown;
  }) => React.createElement("a", props, children),
  Outlet: () => React.createElement("div", { "data-testid": "outlet" }),
  useRouter: () => ({ navigate: vi.fn() }),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => unknown }) =>
    select({ location: { pathname: "/decisions" } }),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain: { validator: () => unknown; handler: (fn?: unknown) => unknown } = {
      validator: () => chain,
      handler: () => vi.fn(),
    };
    return chain;
  },
}));

// Mock the server functions to avoid fs calls in tests
vi.mock("@/server/save-human-input", () => ({
  saveHumanInput: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/server/load-data", () => ({
  loadCockpitData: vi.fn(),
}));

// ─── Import route modules AFTER mocks ────────────────────────────────────────
import { Route as IndexRoute } from "./index";
import { Route as StoriesRoute } from "./stories";
import { Route as DecisionsRoute } from "./decisions";
import { Route as QuestionsRoute } from "./questions";
import { Route as TestsRoute } from "./tests";

// Helper: wrap a component in DataProvider (real data from disk) + FilterProvider
const cockpitData = loadAllData();
function renderWithProviders(Component: React.ComponentType) {
  return render(
    React.createElement(
      DataProvider,
      { data: cockpitData, live: null, children: null } as never,
      React.createElement(FilterProvider, null, React.createElement(Component)),
    ),
  );
}

// Helper: get the component from a route (TanStack Router stores it in options.component)
function getComponent(route: {
  options?: { component?: React.ComponentType };
}): React.ComponentType {
  const comp = route.options?.component;
  if (!comp) throw new Error("Route has no component");
  return comp;
}

describe("route smoke tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Overview (/) renders without throwing", () => {
    const Component = getComponent(IndexRoute as never);
    const { container } = renderWithProviders(Component);
    expect(container.firstChild).not.toBeNull();
  });

  it("StoriesPage (/stories) renders without throwing", () => {
    const Component = getComponent(StoriesRoute as never);
    const { container } = renderWithProviders(Component);
    expect(container.firstChild).not.toBeNull();
  });

  it("DecisionsLayout (/decisions) renders without throwing", () => {
    const Component = getComponent(DecisionsRoute as never);
    const { container } = renderWithProviders(Component);
    expect(container.firstChild).not.toBeNull();
  });

  it("QuestionsPage (/questions) renders without throwing", () => {
    const Component = getComponent(QuestionsRoute as never);
    const { container } = renderWithProviders(Component);
    expect(container.firstChild).not.toBeNull();
  });

  it("TestsPage (/tests) renders without throwing", () => {
    const Component = getComponent(TestsRoute as never);
    const { container } = renderWithProviders(Component);
    expect(container.firstChild).not.toBeNull();
  });
});
