import React, { useState } from "react";
import { Sparkles, Check, X, Scissors } from "lucide-react";
import { requestGeminiClipDiscovery } from "../services/cliphausApi";
import { useCliphaus, DEFAULT_EDITOR_CONFIG } from "../store/cliphausStore";
import { AnalysisMode, ClipProject, SuggestedClip } from "../types/cliphaus";
import { clampTimestamps, synthesizeSegmentsFromClips } from "../utils/clipValidation";

interface Props {
  project: ClipProject;
  onSelectClipForEditor: (clipId: string) => void;
}

export const DiscoveryAndCaptionsPanel: React.FC<Props> = ({ project, onSelectClipForEditor }) => {
  const store = useCliphaus();
  const [mode, setMode] = useState<AnalysisMode>(project.analysisMode || "automatic");
  const [transcriptHint, setTranscriptHint] = useState(
    project.transcript.map((s) => s.text).join(" ")
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState("");
  const [manualStart, setManualStart] = useState(0);
  const [manualEnd, setManualEnd] = useState(30);

  const clips = store.suggestedClips.filter((c) => c.projectId === project.id);

  const handleRunDiscovery = async () => {
    setLoading(true);
    setError(null);
    const resp = await requestGeminiClipDiscovery({
      apiBaseUrl: store.settings.apiBaseUrl,
      model: store.settings.geminiModel,
      projectId: project.id,
      projectTitle: project.title,
      sourceRef: project.sourceRef,
      r2ObjectKey: project.r2ObjectKey,
      durationSec: project.durationSec,
      mode,
      transcriptHint,
    });
    setLoading(false);

    if (!resp.ok) {
      setError(resp.error ?? "Discovery failed.");
      return;
    }

    const normalized: SuggestedClip[] = resp.clips.map((c, idx) => {
      const clamped = clampTimestamps(
        Number(c.startSec ?? idx * 15),
        Number(c.endSec ?? idx * 15 + 25),
        project.durationSec || 120
      );
      return {
        id: c.id || `sug_${project.id}_${idx}`,
        projectId: project.id,
        title: c.title || `Moment ${idx + 1}`,
        category: c.category || "best_overall",
        startSec: clamped.startSec,
        endSec: clamped.endSec,
        hook: c.hook || "",
        description: c.description || "",
        reason: c.reason || "Identified by Gemini analysis.",
        confidence: Math.max(0, Math.min(1, Number(c.confidence ?? 0.5))),
        suggestedCaption: c.suggestedCaption || c.title || "",
        status: "suggested",
        editor: {
          ...DEFAULT_EDITOR_CONFIG,
          trimStartSec: clamped.startSec,
          trimEndSec: clamped.endSec,
          overlayText: c.hook || "",
          styleId: store.styles[0]?.id ?? "style-default-hook",
        },
      };
    });

    store.addSuggestedClips(project.id, normalized);
    store.updateTranscript(
      project.id,
      synthesizeSegmentsFromClips(normalized),
      "Estimated segments from discovery output; word-level timing requires verified ASR."
    );
  };

  const handleAddManualClip = () => {
    const clamped = clampTimestamps(manualStart, manualEnd, project.durationSec || 300);
    const clip: SuggestedClip = {
      id: `man_${Date.now().toString(36)}`,
      projectId: project.id,
      title: manualTitle.trim() || `Manual Clip (${clamped.startSec}s–${clamped.endSec}s)`,
      category: "best_overall",
      startSec: clamped.startSec,
      endSec: clamped.endSec,
      hook: "Manual selection",
      description: "User-defined clip boundaries.",
      reason: "Manual mode selection.",
      confidence: 1,
      suggestedCaption: manualTitle.trim() || "",
      status: "selected",
      editor: {
        ...DEFAULT_EDITOR_CONFIG,
        trimStartSec: clamped.startSec,
        trimEndSec: clamped.endSec,
        styleId: store.styles[0]?.id ?? "style-default-hook",
      },
    };
    store.addSuggestedClips(project.id, [clip, ...clips]);
    setManualTitle("");
  };

  return (
    <div className="space-y-4 border border-white/10 rounded-lg p-4 bg-white/[0.02]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#B7FF39]">
            Milestones 3–5 · Discovery & Transcript
          </h3>
          <p className="text-xs text-[#777777]">
            Server-side Gemini model: <strong className="text-[#F2F2F2]">{store.settings.geminiModel}</strong>
          </p>
        </div>
        <div className="flex gap-1.5">
          {(["automatic", "manual", "hybrid"] as AnalysisMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 rounded text-xs capitalize border ${
                mode === m
                  ? "border-[#B7FF39] bg-[#B7FF39]/15 text-[#B7FF39]"
                  : "border-white/15 text-[#777777]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={transcriptHint}
        onChange={(e) => setTranscriptHint(e.target.value)}
        placeholder="Optional transcript/notes to guide Gemini analysis (no invented timestamps)..."
        rows={2}
        className="w-full bg-[#101010] border border-white/15 rounded p-2.5 text-xs"
      />

      <div className="flex flex-wrap gap-2">
        {mode !== "manual" && (
          <button
            type="button"
            disabled={loading}
            onClick={handleRunDiscovery}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#B7FF39] text-[#101010] text-xs font-semibold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? "Analyzing via Gemini..." : "Run AI Clip Discovery"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
        <input
          value={manualTitle}
          onChange={(e) => setManualTitle(e.target.value)}
          placeholder="Manual clip title"
          className="bg-[#101010] border border-white/15 rounded px-2.5 py-1.5 text-xs sm:col-span-2"
        />
        <input
          type="number"
          value={manualStart}
          onChange={(e) => setManualStart(Number(e.target.value))}
          placeholder="Start s"
          className="bg-[#101010] border border-white/15 rounded px-2.5 py-1.5 text-xs"
        />
        <div className="flex gap-1.5">
          <input
            type="number"
            value={manualEnd}
            onChange={(e) => setManualEnd(Number(e.target.value))}
            placeholder="End s"
            className="w-full bg-[#101010] border border-white/15 rounded px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleAddManualClip}
            className="px-3 py-1.5 rounded border border-white/20 text-xs shrink-0"
          >
            Add
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-red-400/40 bg-red-500/10 p-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {project.transcriptNote && (
        <div className="text-[11px] text-[#777777]">{project.transcriptNote}</div>
      )}

      <div className="space-y-2">
        {clips.map((clip) => (
          <div
            key={clip.id}
            className="rounded border border-white/10 bg-[#101010] p-3 flex flex-wrap items-start justify-between gap-3"
          >
            <div className="space-y-1 min-w-0 flex-1">
              <div className="text-sm font-semibold">{clip.title}</div>
              <div className="text-[11px] text-[#777777]">
                {clip.startSec}s–{clip.endSec}s · {clip.category} · Confidence{" "}
                {Math.round(clip.confidence * 100)}% · Status: {clip.status}
              </div>
              {clip.hook && <div className="text-xs text-[#B7FF39]">Hook: {clip.hook}</div>}
              <input
                value={clip.suggestedCaption}
                onChange={(e) =>
                  store.updateSuggestedClip(clip.id, { suggestedCaption: e.target.value })
                }
                placeholder="Edit caption text"
                className="w-full bg-white/[0.03] border border-white/10 rounded px-2 py-1 text-xs mt-1"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => store.setSuggestedClipStatus(clip.id, "selected")}
                className="p-2 rounded border border-[#B7FF39]/40 text-[#B7FF39]"
                aria-label="Select clip"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => store.setSuggestedClipStatus(clip.id, "rejected")}
                className="p-2 rounded border border-red-400/30 text-red-300"
                aria-label="Reject clip"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSelectClipForEditor(clip.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 text-xs"
              >
                <Scissors className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
