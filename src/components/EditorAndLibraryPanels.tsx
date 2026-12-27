import React, { useMemo, useState } from "react";
import { Play, Redo2, Trash2, Undo2 } from "lucide-react";
import { submitRenderJobToBackend } from "../services/cliphausApi";
import { useCliphaus } from "../store/cliphausStore";
import { EditorConfig } from "../types/cliphaus";
import { formatBytes } from "../utils/sourceValidation";

export const ClipEditorModalSection: React.FC<{
  selectedClipId: string | null;
  onClose: () => void;
  onOpenQueue: () => void;
}> = ({ selectedClipId, onClose, onOpenQueue }) => {
  const store = useCliphaus();
  const clip = store.suggestedClips.find((c) => c.id === selectedClipId) ?? null;
  const [undoStack, setUndoStack] = useState<EditorConfig[]>([]);
  const [redoStack, setRedoStack] = useState<EditorConfig[]>([]);

  if (!clip) return null;
  const project = store.projects.find((p) => p.id === clip.projectId);

  const applyEdit = (patch: Partial<EditorConfig>) => {
    setUndoStack((prev) => [...prev.slice(-19), clip.editor]);
    setRedoStack([]);
    store.updateClipEditor(clip.id, patch);
  };

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, clip.editor]);
    store.updateClipEditor(clip.id, prev);
  };

  const handleRedo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, clip.editor]);
    store.updateClipEditor(clip.id, next);
  };

  const handleQueueRealRender = async () => {
    const job = store.enqueueRenderJob(clip.projectId, clip.title, clip.id);
    store.dispatchNextQueuedJobs();
    onOpenQueue();

    const resp = await submitRenderJobToBackend({
      apiBaseUrl: store.settings.apiBaseUrl,
      rendererEndpointUrl: store.settings.rendererEndpointUrl,
      jobId: job.id,
      projectId: clip.projectId,
      clipTitle: clip.title,
      sourceR2Key: project?.r2ObjectKey ?? null,
      editor: clip.editor,
      concurrencyCap: store.settings.preferredConcurrencyCap,
    });

    if (resp.ok && resp.outputR2Key && resp.verifiedMp4) {
      store.completeRenderJob(job.id, resp.outputR2Key, 0, true);
    } else {
      store.failRenderJob(
        job.id,
        resp.error ?? "Renderer not configured; no fake MP4 was created."
      );
    }
  };

  return (
    <div className="border border-[#B7FF39]/40 rounded-lg p-4 bg-[#101010] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Milestone 7 Editor — {clip.title}</h2>
          <p className="text-xs text-[#777777]">
            Shared 9:16 preview & export config (trim, crop, zoom, transition, audio).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="p-2 rounded border border-white/15 disabled:opacity-35"
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="p-2 rounded border border-white/15 disabled:opacity-35"
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-white/20 text-xs">
            Close
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-3">
          <label className="block space-y-1">
            <span>Trim Start ({clip.editor.trimStartSec}s)</span>
            <input
              type="range"
              min={0}
              max={Math.max(10, clip.endSec - 1)}
              step={0.5}
              value={clip.editor.trimStartSec}
              onChange={(e) => applyEdit({ trimStartSec: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block space-y-1">
            <span>Trim End ({clip.editor.trimEndSec}s)</span>
            <input
              type="range"
              min={clip.editor.trimStartSec + 1}
              max={Math.max(60, clip.endSec + 30)}
              step={0.5}
              value={clip.editor.trimEndSec}
              onChange={(e) => applyEdit({ trimEndSec: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block space-y-1">
            <span>Zoom ({clip.editor.zoomScale.toFixed(2)}x)</span>
            <input
              type="range"
              min={1}
              max={1.8}
              step={0.05}
              value={clip.editor.zoomScale}
              onChange={(e) => applyEdit({ zoomScale: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <div className="flex gap-2">
            <select
              value={clip.editor.transition}
              onChange={(e) =>
                applyEdit({ transition: e.target.value as EditorConfig["transition"] })
              }
              className="bg-white/5 border border-white/15 rounded px-2.5 py-1.5"
            >
              <option value="cut">Cut</option>
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="none">None</option>
            </select>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={clip.editor.muted}
                onChange={(e) => applyEdit({ muted: e.target.checked })}
              />
              Mute Audio
            </label>
          </div>
          <button
            type="button"
            onClick={handleQueueRealRender}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#B7FF39] text-[#101010] font-semibold"
          >
            <Play className="w-4 h-4" />
            Queue 1080×1920 Render
          </button>
        </div>

        <div className="flex items-center justify-center rounded border border-white/10 bg-white/[0.02] p-4">
          <div className="w-44 aspect-[9/16] rounded border border-[#B7FF39]/40 bg-[#101010] overflow-hidden relative flex items-end p-3">
            <div
              style={{ transform: `scale(${clip.editor.zoomScale})` }}
              className="w-full text-center text-[11px] font-bold text-[#F2F2F2] transition-transform"
            >
              {clip.suggestedCaption || clip.title}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClipLibraryPanel: React.FC = () => {
  const store = useCliphaus();
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "title">("newest");

  const totalBytes = useMemo(
    () => store.clips.reduce((acc, c) => acc + (c.sizeBytes || 0), 0),
    [store.clips]
  );

  const filtered = useMemo(() => {
    return store.clips
      .filter((c) => (projectFilter === "all" ? true : c.projectId === projectFilter))
      .filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) =>
        sortBy === "title"
          ? a.title.localeCompare(b.title)
          : b.createdAt.localeCompare(a.createdAt)
      );
  }, [store.clips, projectFilter, query, sortBy]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Clip Library</h1>
          <p className="text-xs text-[#777777]">
            Verified R2 output metadata only (no video binaries stored in localStorage). Used:{" "}
            {formatBytes(totalBytes)} / {formatBytes(store.settings.storageQuotaBytes)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search clips..."
          className="bg-[#101010] border border-white/15 rounded px-3 py-1.5 text-sm"
        />
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="bg-[#101010] border border-white/15 rounded px-3 py-1.5 text-sm"
        >
          <option value="all">All Projects</option>
          {store.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "newest" | "title")}
          className="bg-[#101010] border border-white/15 rounded px-3 py-1.5 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-[#777777]">
          No verified completed clips yet. Failed renders are never added to Clip Library.
        </p>
      ) : (
        <div className="space-y-2">
          {filtered.map((clip) => (
            <div
              key={clip.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-white/10 rounded-lg p-3.5 bg-white/[0.02]"
            >
              <div>
                <div className="font-semibold text-sm">{clip.title}</div>
                <div className="text-xs text-[#777777]">
                  {clip.resolution} · {clip.storageLocation} · R2: {clip.r2ObjectKey || "n/a"} ·{" "}
                  {formatBytes(clip.sizeBytes || 0)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => store.deleteLibraryClip(clip.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-red-400/30 text-red-300 text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
