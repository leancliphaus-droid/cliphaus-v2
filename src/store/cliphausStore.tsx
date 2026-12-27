import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { SourceSelectionPayload } from "../components/SourceInputPanel";
import {
  AppSettings,
  ClipProject,
  EditorConfig,
  GeneratedClip,
  JobStatus,
  RenderJobRecord,
  StyleProfile,
  SuggestedClip,
  TranscriptSegment,
} from "../types/cliphaus";

const STORAGE_KEY = "cliphaus_complete_state_v1";

export const SUGGESTED_SERVER_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3-flash-preview",
] as const;

export const DEFAULT_EDITOR_CONFIG: EditorConfig = {
  trimStartSec: 0,
  trimEndSec: 30,
  cropX: 0,
  cropY: 0,
  zoomScale: 1.0,
  transition: "cut",
  audioGain: 1.0,
  muted: false,
  overlayText: "",
  styleId: "style-default-hook",
  aspectRatio: "9:16",
};

export interface CliphausState {
  projects: ClipProject[];
  suggestedClips: SuggestedClip[];
  clips: GeneratedClip[];
  jobs: RenderJobRecord[];
  styles: StyleProfile[];
  settings: AppSettings;
}

const DEFAULT_STATE: CliphausState = {
  projects: [],
  suggestedClips: [],
  clips: [],
  jobs: [],
  styles: [
    {
      id: "style-default-hook",
      name: "Raw Hook Bold",
      origin: "custom",
      fontFamily: "Inter",
      fontSizePx: 54,
      fontWeight: 800,
      textColor: "#F2F2F2",
      highlightColor: "#B7FF39",
      position: "bottom",
      backgroundStyle: "box",
      outlinePx: 2,
      animation: "pop",
      transitionStyle: "cut",
      wordHighlighting: true,
      zoomIntensity: "subtle",
      aspectRatio: "9:16",
      commonTraits: ["9:16 vertical safe zone", "High-contrast Acid Lime highlight"],
      oneOffTraits: [],
      consistencyScore: 1,
    },
  ],
  settings: {
    geminiModel: "gemini-2.5-flash",
    modelVerifiedForAccount: false,
    verifiedModelsCache: [],
    preferredConcurrencyCap: 1,
    apiBaseUrl: "/api",
    rendererEndpointUrl: "",
    autoVerifyMp4: true,
    storageQuotaBytes: 10 * 1024 * 1024 * 1024, // 10 GB personal budget display
  },
};

interface CliphausContextValue extends CliphausState {
  createProject: (
    title: string,
    sourceRef: string,
    sourceMeta?: Partial<SourceSelectionPayload>
  ) => ClipProject;
  renameProject: (id: string, title: string) => void;
  deleteProject: (id: string) => void;
  updateTranscript: (projectId: string, segments: TranscriptSegment[], note?: string) => void;
  addSuggestedClips: (projectId: string, items: SuggestedClip[]) => void;
  setSuggestedClipStatus: (clipId: string, status: SuggestedClip["status"]) => void;
  updateSuggestedClip: (clipId: string, patch: Partial<SuggestedClip>) => void;
  updateClipEditor: (clipId: string, patch: Partial<EditorConfig>) => void;
  recordDraftRenderJob: (projectId: string, clipTitle: string, clipId?: string) => RenderJobRecord;
  enqueueRenderJob: (projectId: string, clipTitle: string, clipId?: string) => RenderJobRecord;
  dispatchNextQueuedJobs: () => void;
  completeRenderJob: (jobId: string, outputR2Key: string, outputBytes: number, verifiedMp4: boolean) => void;
  failRenderJob: (jobId: string, errorMessage: string) => void;
  setJobRecordStatus: (id: string, status: JobStatus, errorMessage?: string | null) => void;
  removeJobRecord: (id: string) => void;
  deleteLibraryClip: (clipId: string) => void;
  saveStyle: (style: StyleProfile) => void;
  deleteStyle: (styleId: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetLocalState: () => void;
}

const CliphausContext = createContext<CliphausContextValue | null>(null);

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}`;
}

function sanitizeModelId(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_STATE.settings.geminiModel;
  const trimmed = value.trim().slice(0, 80);
  return /^[a-zA-Z0-9._-]+$/.test(trimmed) ? trimmed : DEFAULT_STATE.settings.geminiModel;
}

function loadState(): CliphausState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CliphausState>;
    const model = sanitizeModelId(parsed.settings?.geminiModel);
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      suggestedClips: Array.isArray(parsed.suggestedClips) ? parsed.suggestedClips : [],
      clips: Array.isArray(parsed.clips) ? parsed.clips : [],
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      styles:
        Array.isArray(parsed.styles) && parsed.styles.length > 0
          ? parsed.styles
          : DEFAULT_STATE.styles,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings ?? {}),
        geminiModel: model,
        preferredConcurrencyCap: parsed.settings?.preferredConcurrencyCap === 2 ? 2 : 1,
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export const CliphausProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CliphausState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors; video blobs are never stored here
    }
  }, [state]);

  const createProject = (
    title: string,
    sourceRef: string,
    sourceMeta?: Partial<SourceSelectionPayload>
  ): ClipProject => {
    const now = new Date().toISOString();
    const project: ClipProject = {
      id: createId("proj"),
      title: title.trim() || "Untitled Project",
      sourceType: sourceMeta?.kind ?? "upload",
      sourceRef: sourceRef.trim() || "no-source-yet",
      platform: sourceMeta?.platform ?? null,
      urlAccessLevel: sourceMeta?.urlAccessLevel ?? "none",
      r2ObjectKey: sourceMeta?.r2ObjectKey ?? null,
      uploadState: sourceMeta?.uploadState ?? "empty",
      durationSec: sourceMeta?.durationSec ?? 0,
      width: sourceMeta?.width ?? null,
      height: sourceMeta?.height ?? null,
      analysisMode: "automatic",
      status: sourceMeta?.uploadState === "completed" ? "source_ready" : "draft",
      transcript: [],
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, projects: [project, ...prev.projects] }));
    return project;
  };

  const renameProject = (id: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id ? { ...p, title: clean, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const deleteProject = (id: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
      suggestedClips: prev.suggestedClips.filter((c) => c.projectId !== id),
      clips: prev.clips.filter((c) => c.projectId !== id),
      jobs: prev.jobs.filter((j) => j.projectId !== id),
    }));
  };

  const updateTranscript = (projectId: string, segments: TranscriptSegment[], note?: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, transcript: segments, transcriptNote: note, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
  };

  const addSuggestedClips = (projectId: string, items: SuggestedClip[]) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, status: "analyzed", updatedAt: new Date().toISOString() } : p
      ),
      suggestedClips: [
        ...items,
        ...prev.suggestedClips.filter((c) => c.projectId !== projectId),
      ],
    }));
  };

  const setSuggestedClipStatus = (clipId: string, status: SuggestedClip["status"]) => {
    setState((prev) => ({
      ...prev,
      suggestedClips: prev.suggestedClips.map((c) => (c.id === clipId ? { ...c, status } : c)),
    }));
  };

  const updateSuggestedClip = (clipId: string, patch: Partial<SuggestedClip>) => {
    setState((prev) => ({
      ...prev,
      suggestedClips: prev.suggestedClips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
    }));
  };

  const updateClipEditor = (clipId: string, patch: Partial<EditorConfig>) => {
    setState((prev) => ({
      ...prev,
      suggestedClips: prev.suggestedClips.map((c) =>
        c.id === clipId ? { ...c, editor: { ...c.editor, ...patch } } : c
      ),
    }));
  };

  const recordDraftRenderJob = (projectId: string, clipTitle: string, clipId?: string): RenderJobRecord => {
    const now = new Date().toISOString();
    const job: RenderJobRecord = {
      id: createId("job"),
      projectId,
      clipId,
      clipTitle: clipTitle.trim() || "Draft Clip Record",
      status: "draft_queued",
      stage: "draft_record",
      progress: 0,
      concurrencyCap: state.settings.preferredConcurrencyCap,
      note: "Logged locally. Use Enqueue Render when external FFmpeg worker is attached.",
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, jobs: [job, ...prev.jobs] }));
    return job;
  };

  const enqueueRenderJob = (projectId: string, clipTitle: string, clipId?: string): RenderJobRecord => {
    const now = new Date().toISOString();
    const job: RenderJobRecord = {
      id: createId("job"),
      projectId,
      clipId,
      clipTitle: clipTitle.trim() || "Vertical Clip Export",
      status: "queued",
      stage: "waiting_in_queue",
      progress: 0,
      concurrencyCap: state.settings.preferredConcurrencyCap,
      note: "Queued for external FFmpeg renderer.",
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, jobs: [job, ...prev.jobs] }));
    return job;
  };

  const dispatchNextQueuedJobs = () => {
    setState((prev) => {
      const cap = prev.settings.preferredConcurrencyCap;
      const active = prev.jobs.filter((j) => j.status === "rendering").length;
      let slots = Math.max(0, cap - active);
      if (slots === 0) return prev;
      const nextJobs = prev.jobs.map((j) => {
        if (slots > 0 && j.status === "queued") {
          slots -= 1;
          return {
            ...j,
            status: "rendering" as const,
            stage: "dispatching_to_ffmpeg",
            updatedAt: new Date().toISOString(),
          };
        }
        return j;
      });
      return { ...prev, jobs: nextJobs };
    });
  };

  const completeRenderJob = (
    jobId: string,
    outputR2Key: string,
    outputBytes: number,
    verifiedMp4: boolean
  ) => {
    setState((prev) => {
      const target = prev.jobs.find((j) => j.id === jobId);
      if (!target || !verifiedMp4) {
        return {
          ...prev,
          jobs: prev.jobs.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "failed",
                  stage: "verification_failed",
                  errorMessage: "Output MP4 failed verification; not counted as completed clip.",
                  updatedAt: new Date().toISOString(),
                }
              : j
          ),
        };
      }
      const clip: GeneratedClip = {
        id: createId("clip"),
        projectId: target.projectId,
        title: target.clipTitle,
        startSec: 0,
        endSec: 30,
        resolution: "1080x1920",
        storageLocation: "cloud",
        r2ObjectKey: outputR2Key,
        sizeBytes: outputBytes,
        verifiedMp4: true,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        clips: [clip, ...prev.clips],
        jobs: prev.jobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: "completed",
                stage: "verified_complete",
                progress: 100,
                outputR2Key,
                outputBytes,
                verifiedMp4: true,
                errorMessage: null,
                updatedAt: new Date().toISOString(),
              }
            : j
        ),
      };
    });
  };

  const failRenderJob = (jobId: string, errorMessage: string) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: "failed",
              stage: "failed",
              errorMessage,
              verifiedMp4: false,
              updatedAt: new Date().toISOString(),
            }
          : j
      ),
    }));
  };

  const setJobRecordStatus = (id: string, status: JobStatus, errorMessage?: string | null) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === id
          ? {
              ...j,
              status,
              errorMessage: errorMessage !== undefined ? errorMessage : j.errorMessage,
              updatedAt: new Date().toISOString(),
            }
          : j
      ),
    }));
  };

  const removeJobRecord = (id: string) => {
    setState((prev) => ({ ...prev, jobs: prev.jobs.filter((j) => j.id !== id) }));
  };

  const deleteLibraryClip = (clipId: string) => {
    setState((prev) => ({ ...prev, clips: prev.clips.filter((c) => c.id !== clipId) }));
  };

  const saveStyle = (style: StyleProfile) => {
    setState((prev) => {
      const exists = prev.styles.some((s) => s.id === style.id);
      return {
        ...prev,
        styles: exists
          ? prev.styles.map((s) => (s.id === style.id ? style : s))
          : [style, ...prev.styles],
      };
    });
  };

  const deleteStyle = (styleId: string) => {
    setState((prev) => ({
      ...prev,
      styles: prev.styles.filter((s) => s.id !== styleId),
    }));
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => {
      const nextModel =
        patch.geminiModel !== undefined
          ? sanitizeModelId(patch.geminiModel)
          : prev.settings.geminiModel;
      const modelChanged = nextModel !== prev.settings.geminiModel;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
          geminiModel: nextModel,
          modelVerifiedForAccount:
            patch.modelVerifiedForAccount !== undefined
              ? patch.modelVerifiedForAccount
              : modelChanged
                ? false
                : prev.settings.modelVerifiedForAccount,
        },
      };
    });
  };

  const resetLocalState = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setState(DEFAULT_STATE);
  };

  const value = useMemo(
    () => ({
      ...state,
      createProject,
      renameProject,
      deleteProject,
      updateTranscript,
      addSuggestedClips,
      setSuggestedClipStatus,
      updateSuggestedClip,
      updateClipEditor,
      recordDraftRenderJob,
      enqueueRenderJob,
      dispatchNextQueuedJobs,
      completeRenderJob,
      failRenderJob,
      setJobRecordStatus,
      removeJobRecord,
      deleteLibraryClip,
      saveStyle,
      deleteStyle,
      updateSettings,
      resetLocalState,
    }),
    [state]
  );

  return <CliphausContext.Provider value={value}>{children}</CliphausContext.Provider>;
};

export function useCliphaus(): CliphausContextValue {
  const ctx = useContext(CliphausContext);
  if (!ctx) throw new Error("useCliphaus must be used inside CliphausProvider");
  return ctx;
}
