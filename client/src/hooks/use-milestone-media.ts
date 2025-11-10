import { useCallback, useEffect, useMemo, useState } from "react";

export interface MilestoneMediaItem {
  id: string;
  fileName: string;
  dataUrl: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export type MilestoneMediaMap = Record<string, MilestoneMediaItem[]>;

const STORAGE_PREFIX = "nivel_milestone_media";
const MAX_ITEMS_PER_MILESTONE = 6;

const createDefaultMediaMap = (): MilestoneMediaMap => ({});

const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `media-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const safeParseMedia = (value: string | null): MilestoneMediaMap | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as MilestoneMediaMap;
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch (error) {
    console.warn("[MilestoneMedia] Failed to parse stored media", error);
  }
  return null;
};

const serialiseMedia = (media: MilestoneMediaMap) => JSON.stringify(media);

export function useMilestoneMedia(projectId: number | null | undefined) {
  const storageKey = useMemo(() => {
    if (!projectId || Number.isNaN(projectId)) {
      return null;
    }
    return `${STORAGE_PREFIX}_${projectId}`;
  }, [projectId]);

  const [media, setMedia] = useState<MilestoneMediaMap>(() => createDefaultMediaMap());
  const [isPersisting, setIsPersisting] = useState(false);

  // Load persisted media
  useEffect(() => {
    if (!storageKey) {
      setMedia(createDefaultMediaMap());
      return;
    }
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return;
    }
    const stored = safeParseMedia(window.localStorage.getItem(storageKey));
    setMedia(stored ?? createDefaultMediaMap());
  }, [storageKey]);

  // Persist media to local storage
  useEffect(() => {
    if (!storageKey) return;
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return;
    }
    setIsPersisting(true);
    try {
      window.localStorage.setItem(storageKey, serialiseMedia(media));
    } catch (error) {
      console.warn("[MilestoneMedia] Failed to persist media", error);
    } finally {
      setIsPersisting(false);
    }
  }, [storageKey, media]);

  const addMedia = useCallback(
    async (milestoneId: string, file: File, uploadedBy?: string) => {
      const dataUrl = await fileToDataUrl(file);
      setMedia((prev) => {
        const previousItems = prev[milestoneId] ?? [];
        const nextItem: MilestoneMediaItem = {
          id: generateId(),
          fileName: file.name,
          dataUrl,
          uploadedAt: new Date().toISOString(),
          uploadedBy,
        };
        return {
          ...prev,
          [milestoneId]: [nextItem, ...previousItems].slice(0, MAX_ITEMS_PER_MILESTONE),
        };
      });
      return;
    },
    []
  );

  const removeMedia = useCallback((milestoneId: string, mediaId: string) => {
    setMedia((prev) => {
      const items = prev[milestoneId];
      if (!items) return prev;
      return {
        ...prev,
        [milestoneId]: items.filter((item) => item.id !== mediaId),
      };
    });
  }, []);

  const clearMedia = useCallback((milestoneId?: string) => {
    setMedia((prev) => {
      if (!milestoneId) {
        return createDefaultMediaMap();
      }
      const next = { ...prev };
      delete next[milestoneId];
      return next;
    });
  }, []);

  const getMediaForMilestone = useCallback(
    (milestoneId: string) => media[milestoneId] ?? [],
    [media]
  );

  return {
    media,
    isPersisting,
    addMedia,
    removeMedia,
    clearMedia,
    getMediaForMilestone,
  };
}

