import { useCallback, useEffect, useMemo, useState } from "react";

type StakeholderSectionKey =
  | "health"
  | "executiveSummary"
  | "milestones"
  | "alerts"
  | "auditTrail";

export type StakeholderSectionVisibility = Record<StakeholderSectionKey, boolean>;

export interface StakeholderChangeLogEntry {
  id: string;
  timestamp: string;
  userName: string;
  section: StakeholderSectionKey | "share";
  action: "show" | "hide" | "shared";
  message: string;
}

interface StakeholderPreferencesState {
  sections: StakeholderSectionVisibility;
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
  changeLog: StakeholderChangeLogEntry[];
}

const createDefaultSections = (): StakeholderSectionVisibility => ({
  health: true,
  executiveSummary: true,
  milestones: true,
  alerts: true,
  auditTrail: true,
});

const createDefaultState = (): StakeholderPreferencesState => ({
  sections: createDefaultSections(),
  changeLog: [],
});

const STORAGE_PREFIX = "nivel_stakeholder_prefs";
const MAX_CHANGE_LOG_ENTRIES = 50;

const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const safeParsePreferences = (value: string | null): StakeholderPreferencesState | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    // Provide backward compatibility / defaults for missing keys
    return {
      sections: {
        ...createDefaultSections(),
        ...(parsed.sections ?? {}),
      },
      lastUpdatedBy: parsed.lastUpdatedBy,
      lastUpdatedAt: parsed.lastUpdatedAt,
      changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
    };
  } catch (error) {
    console.warn("[StakeholderPreferences] Failed to parse stored preferences", error);
    return null;
  }
};

const serialisePreferences = (state: StakeholderPreferencesState) => JSON.stringify(state);

export function useStakeholderPreferences(projectId: number | null | undefined) {
  const storageKey = useMemo(() => {
    if (!projectId || Number.isNaN(projectId)) {
      return null;
    }
    return `${STORAGE_PREFIX}_${projectId}`;
  }, [projectId]);

  const [state, setState] = useState<StakeholderPreferencesState>(() => createDefaultState());

  // Load persisted preferences
  useEffect(() => {
    if (!storageKey) {
      setState(createDefaultState());
      return;
    }

    if (typeof window === "undefined" || !("localStorage" in window)) {
      return;
    }

    const stored = safeParsePreferences(window.localStorage.getItem(storageKey));
    if (stored) {
      setState(stored);
    } else {
      setState(createDefaultState());
    }
  }, [storageKey]);

  // Persist preferences
  useEffect(() => {
    if (!storageKey) return;
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return;
    }
    window.localStorage.setItem(storageKey, serialisePreferences(state));
  }, [storageKey, state]);

  const recordChange = useCallback(
    (entry: Omit<StakeholderChangeLogEntry, "id" | "timestamp">) => {
      setState((prev) => {
        const nextEntry: StakeholderChangeLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          ...entry,
        };
        const updatedLog = [nextEntry, ...prev.changeLog].slice(0, MAX_CHANGE_LOG_ENTRIES);
        return {
          ...prev,
          changeLog: updatedLog,
          lastUpdatedAt: nextEntry.timestamp,
          lastUpdatedBy: entry.userName,
        };
      });
    },
    []
  );

  const toggleSection = useCallback(
    (section: StakeholderSectionKey, enabled: boolean, userName: string) => {
      setState((prev) => {
        const updatedSections: StakeholderSectionVisibility = {
          ...prev.sections,
          [section]: enabled,
        };
        return {
          ...prev,
          sections: updatedSections,
          lastUpdatedBy: userName,
          lastUpdatedAt: new Date().toISOString(),
        };
      });
      recordChange({
        section,
        action: enabled ? "show" : "hide",
        userName,
        message: `${enabled ? "Enabled" : "Hidden"} ${section} for stakeholders`,
      });
    },
    [recordChange]
  );

  const resetPreferences = useCallback(
    (userName: string) => {
      setState({
        ...createDefaultState(),
        changeLog: [],
        lastUpdatedBy: userName,
        lastUpdatedAt: new Date().toISOString(),
      });
      recordChange({
        section: "health",
        action: "show",
        userName,
        message: "Reset stakeholder visibility to defaults",
      });
    },
    [recordChange]
  );

  const recordShareEvent = useCallback(
    (userName: string, message?: string) => {
      recordChange({
        section: "share",
        action: "shared",
        userName,
        message: message ?? "Shared stakeholder dashboard",
      });
    },
    [recordChange]
  );

  return {
    sections: state.sections,
    lastUpdatedBy: state.lastUpdatedBy,
    lastUpdatedAt: state.lastUpdatedAt,
    changeLog: state.changeLog,
    toggleSection,
    resetPreferences,
    recordShareEvent,
  };
}

