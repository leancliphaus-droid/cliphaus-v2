import React, { useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { useCliphaus } from "../store/cliphausStore";
import { StyleProfile, StyleReferenceInput } from "../types/cliphaus";
import { consolidateReferenceStyles } from "../utils/styleConsolidator";

export const StyleStudioPanel: React.FC<{ mode: "copy" | "custom" }> = ({ mode }) => {
  const store = useCliphaus();
  const [name, setName] = useState(mode === "copy" ? "Creator Copy Profile" : "Custom 9:16 Preset");
  const [refs, setRefs] = useState<StyleReferenceInput[]>([
    {
      id: "ref_1",
      label: "Reference 1",
      sourceType: "upload",
      accessible: true,
      fontFamily: "Inter",
      fontSizePx: 54,
      fontWeight: 800,
      textColor: "#F2F2F2",
      highlightColor: "#B7FF39",
      position: "bottom",
      backgroundStyle: "box",
      outlinePx: 2,
      wordHighlighting: true,
      animation: "pop",
      zoomFrequency: "medium",
      zoomIntensity: "subtle",
      transitionStyle: "cut",
      pace: "fast",
      framing: "tight_face",
      soundDesignNote: "Crisp voiceover + subtle whoosh",
    },
  ]);

  const [customStyle, setCustomStyle] = useState<StyleProfile>({
    id: "",
    name: "Custom Vertical Style",
    origin: "custom",
    fontFamily: "Inter",
    fontSizePx: 52,
    fontWeight: 700,
    textColor: "#F2F2F2",
    highlightColor: "#B7FF39",
    position: "bottom",
    backgroundStyle: "box",
    outlinePx: 2,
    animation: "fade",
    transitionStyle: "fade",
    wordHighlighting: true,
    zoomIntensity: "subtle",
    aspectRatio: "9:16",
  });

  const addRefSlot = () => {
    if (refs.length >= 5) return;
    setRefs((prev) => [
      ...prev,
      {
        ...prev[0],
        id: `ref_${prev.length + 1}`,
        label: `Reference ${prev.length + 1}`,
      },
    ]);
  };

  const consolidated = consolidateReferenceStyles(name, refs);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">
          {mode === "copy" ? "Copy Style (Up to 5 References)" : "Custom Style Builder"}
        </h1>
        <p className="text-sm text-[#777777]">
          {mode === "copy"
            ? "Separates repeated traits from one-off outliers; inaccessible references are never faked."
            : "Manual 9:16 caption, highlight, zoom, and transition controls with live preview."}
        </p>
      </div>

      {mode === "copy" ? (
        <div className="space-y-4 border border-white/10 rounded-lg p-4 bg-white/[0.02]">
          <div className="flex flex-wrap gap-2 items-center">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 min-w-[200px] bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={refs.length >= 5}
              onClick={addRefSlot}
              className="px-3 py-2 rounded border border-white/20 text-xs disabled:opacity-40"
            >
              Add Reference ({refs.length}/5)
            </button>
            <button
              type="button"
              onClick={() => store.saveStyle(consolidated.profile)}
              className="px-4 py-2 rounded bg-[#B7FF39] text-[#101010] text-xs font-semibold"
            >
              Save Consolidated Profile
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {refs.map((r, i) => (
              <div key={r.id} className="border border-white/10 rounded p-3 bg-[#101010] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{r.label}</span>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={r.accessible}
                      onChange={(e) =>
                        setRefs((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, accessible: e.target.checked } : item
                          )
                        )
                      }
                    />
                    Accessible media
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={r.position}
                    onChange={(e) =>
                      setRefs((prev) =>
                        prev.map((item, idx) =>
                          idx === i
                            ? { ...item, position: e.target.value as StyleReferenceInput["position"] }
                            : item
                        )
                      )
                    }
                    className="bg-white/5 border border-white/10 rounded px-2 py-1"
                  >
                    <option value="top">Top</option>
                    <option value="center">Center</option>
                    <option value="bottom">Bottom</option>
                  </select>
                  <select
                    value={r.zoomIntensity}
                    onChange={(e) =>
                      setRefs((prev) =>
                        prev.map((item, idx) =>
                          idx === i
                            ? {
                                ...item,
                                zoomIntensity: e.target.value as StyleReferenceInput["zoomIntensity"],
                              }
                            : item
                        )
                      )
                    }
                    className="bg-white/5 border border-white/10 rounded px-2 py-1"
                  >
                    <option value="none">Zoom: None</option>
                    <option value="subtle">Zoom: Subtle</option>
                    <option value="dynamic">Zoom: Dynamic</option>
                  </select>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded border border-white/10 bg-[#101010] p-3 text-xs space-y-1">
            <div>
              Consistency score: <strong>{Math.round(consolidated.consistencyScore * 100)}%</strong>{" "}
              ({consolidated.accessibleCount}/{consolidated.totalCount} accessible)
            </div>
            <div>Common traits: {consolidated.commonTraits.join(" · ") || "None yet"}</div>
            <div className="text-[#777777]">
              One-off traits: {consolidated.oneOffTraits.join(" · ") || "None"}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-white/10 rounded-lg p-4 bg-white/[0.02] space-y-3 text-xs">
            <input
              value={customStyle.name}
              onChange={(e) => setCustomStyle({ ...customStyle, name: e.target.value })}
              className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[#777777]">Font Size ({customStyle.fontSizePx}px)</span>
                <input
                  type="range"
                  min={28}
                  max={84}
                  value={customStyle.fontSizePx}
                  onChange={(e) =>
                    setCustomStyle({ ...customStyle, fontSizePx: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#777777]">Position</span>
                <select
                  value={customStyle.position}
                  onChange={(e) =>
                    setCustomStyle({
                      ...customStyle,
                      position: e.target.value as StyleProfile["position"],
                    })
                  }
                  className="w-full bg-[#101010] border border-white/15 rounded px-2 py-1.5"
                >
                  <option value="top">Top</option>
                  <option value="center">Center</option>
                  <option value="bottom">Bottom</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                store.saveStyle({
                  ...customStyle,
                  id: customStyle.id || `style_custom_${Date.now().toString(36)}`,
                })
              }
              className="px-4 py-2 rounded bg-[#B7FF39] text-[#101010] font-semibold"
            >
              Save Custom Preset
            </button>
          </div>

          <div className="border border-white/10 rounded-lg p-4 bg-[#101010] flex items-center justify-center">
            <div className="w-44 aspect-[9/16] rounded border border-white/20 bg-white/[0.03] relative flex flex-col justify-between p-3">
              <span className="text-[10px] text-[#777777] uppercase">9:16 Live Preview</span>
              <div
                style={{
                  color: customStyle.textColor,
                  fontSize: `${Math.max(12, Math.round(customStyle.fontSizePx / 3))}px`,
                }}
                className={`font-bold text-center ${
                  customStyle.position === "top"
                    ? "order-first"
                    : customStyle.position === "center"
                      ? "my-auto"
                      : "mt-auto"
                }`}
              >
                THE <span style={{ color: customStyle.highlightColor }}>INTERNET.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-xs uppercase tracking-wider text-[#777777]">Saved Style Profiles</h2>
        {store.styles.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between border border-white/10 rounded p-3 bg-white/[0.02] text-xs"
          >
            <div>
              <strong>{s.name}</strong> · {s.origin} · {s.position} · {s.zoomIntensity}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  store.saveStyle({
                    ...s,
                    id: `${s.id}_copy_${Date.now().toString(36).slice(-4)}`,
                    name: `${s.name} (Copy)`,
                  })
                }
                className="p-1.5 rounded border border-white/15"
                aria-label="Duplicate style"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {s.id !== "style-default-hook" && (
                <button
                  type="button"
                  onClick={() => store.deleteStyle(s.id)}
                  className="p-1.5 rounded border border-red-400/30 text-red-300"
                  aria-label="Delete style"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
