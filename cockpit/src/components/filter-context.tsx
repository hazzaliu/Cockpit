import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useCockpitData } from "@/data/data-context";

type FilterValue = "all" | string;

interface Ctx {
  projectId: string;
  setProjectId: (v: string) => void;
  feature: FilterValue;
  setFeature: (v: FilterValue) => void;
}

const FilterCtx = createContext<Ctx>({
  projectId: "",
  setProjectId: () => {},
  feature: "all",
  setFeature: () => {},
});

const STORAGE_KEY = "cockpit:projectId";

export function FilterProvider({ children }: { children: ReactNode }) {
  const { projects } = useCockpitData();
  const [projectId, setProjectIdState] = useState<string>(() => {
    if (typeof window === "undefined") return projects[0]?.id ?? "";
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw && projects.some((p) => p.id === raw)) return raw;
    } catch {
      /* ignore */
    }
    return projects[0]?.id ?? "";
  });
  const [feature, setFeature] = useState<FilterValue>("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, projectId);
    } catch {
      /* ignore */
    }
  }, [projectId]);

  const setProjectId = (v: string) => {
    setProjectIdState(v);
    setFeature("all"); // reset feature filter on project change
  };

  const value = useMemo(
    () => ({ projectId, setProjectId, feature, setFeature }),
    [projectId, feature],
  );

  return <FilterCtx.Provider value={value}>{children}</FilterCtx.Provider>;
}

export function useFeatureFilter() {
  return useContext(FilterCtx);
}

export function useProject() {
  const { projectId, setProjectId } = useContext(FilterCtx);
  return { projectId, setProjectId };
}
