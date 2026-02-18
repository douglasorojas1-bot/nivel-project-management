import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { STORAGE_KEYS } from "@/lib/constants";

type ProjectSummary = {
  id: number;
};

const HEARTBEAT_INTERVAL_MS = 60_000;

const parseProjectId = (value: string | null): number | null => {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const readStoredProjectId = (): number | null => {
  if (typeof window === "undefined") return null;
  const selected = parseProjectId(
    window.localStorage.getItem(STORAGE_KEYS.SELECTED_PROJECT_ID),
  );
  if (selected) return selected;
  return parseProjectId(window.localStorage.getItem("currentProjectId"));
};

const writeStoredProjectId = (projectId: number): void => {
  if (typeof window === "undefined") return;
  const next = String(projectId);
  window.localStorage.setItem(STORAGE_KEYS.SELECTED_PROJECT_ID, next);
  // Keep the legacy key synced while old codepaths still exist.
  window.localStorage.setItem("currentProjectId", next);
};

const clearStoredProjectIds = (): void => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
  window.localStorage.removeItem("currentProjectId");
};

export function useProjectPermissionHeartbeat(enabled: boolean): void {
  const queryClient = useQueryClient();

  const { data: projects } = useQuery<ProjectSummary[]>({
    queryKey: ["project-permission-heartbeat", "projects"],
    enabled,
    staleTime: HEARTBEAT_INTERVAL_MS / 2,
    refetchInterval: HEARTBEAT_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async () => {
      const response = await fetch("/api/projects?limit=200", {
        credentials: "include",
      });
      if (response.status === 401) return [];
      if (!response.ok) {
        throw new Error(
          `Project permission heartbeat failed (${response.status})`,
        );
      }
      const payload = await response.json();
      return Array.isArray(payload) ? payload : [];
    },
  });

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !projects) return;

    const storedProjectId = readStoredProjectId();
    if (!storedProjectId) return;

    const allowedProjectIds = new Set(
      projects
        .map((project) => Number(project?.id))
        .filter((id) => Number.isFinite(id) && id > 0),
    );

    if (allowedProjectIds.has(storedProjectId)) {
      return;
    }

    const fallbackProjectId = projects[0]?.id;
    if (fallbackProjectId && Number.isFinite(fallbackProjectId)) {
      writeStoredProjectId(fallbackProjectId);
    } else {
      clearStoredProjectIds();
    }

    window.localStorage.removeItem(`project-${storedProjectId}-dashboard-v2`);
    window.localStorage.removeItem(`tasks-project-${storedProjectId}-v2`);

    queryClient.invalidateQueries({
      predicate: (query) => {
        const key = JSON.stringify(query.queryKey);
        return key.includes(`/${storedProjectId}`);
      },
    });

    window.dispatchEvent(
      new CustomEvent("project-permission-heartbeat", {
        detail: {
          revokedProjectId: storedProjectId,
          fallbackProjectId:
            fallbackProjectId && Number.isFinite(fallbackProjectId)
              ? fallbackProjectId
              : null,
        },
      }),
    );

    const destination =
      fallbackProjectId && Number.isFinite(fallbackProjectId)
        ? `/project/${fallbackProjectId}`
        : "/projects";

    if (window.location.pathname !== destination) {
      window.location.assign(destination);
    }
  }, [enabled, projects, queryClient]);
}
