import React, { useState } from "react";
import {
  Check,
  Film,
  FolderKanban,
  Layers,
  LayoutDashboard,
  ListVideo,
  Palette,
  Pencil,
  RotateCcw,
  Scissors,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  ClipEditorModalSection,
  ClipLibraryPanel,
} from "./components/EditorAndLibraryPanels";
import { DiscoveryAndCaptionsPanel } from "./components/DiscoveryAndCaptionsPanel";
import { SourceInputPanel, SourceSelectionPayload } from "./components/SourceInputPanel";
import { StyleStudioPanel } from "./components/StyleStudioPanel";
import { verifyGeminiModels } from "./services/cliphausApi";
import {
  CliphausProvider,
  SUGGESTED_SERVER_MODELS,
  useCliphaus,
} from "./store/cliphausStore";
import { NavSection } from "./types/cliphaus";

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "clipper", label: "AI Clipper", icon: Scissors },
  { id: "copy-style", label: "Copy Style", icon: Layers },
  { id: "custom-style", label: "Custom Style", icon: Palette },
  { id: "projects", label: "My Projects", icon: FolderKanban },
  { id: "library", label: "Clip Library", icon: Film },
  { id: "queue", label: "Render Queue", icon: ListVideo },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function CliphausWorkspace() {
  const store = useCliphaus();
  const [section, setSection] = useState<NavSection>("dashboard");
  const [newTitle, setNewTitle] = useState("");
  const [newSource, setNewSource] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [activeSource, setActiveSource] = useState<SourceSelectionPayload | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [modelVerifyMsg, setModelVerifyMsg] = useState<string | null>(null);
  const [verifyingModels, setVerifyingModels] = useState(false);

  const counts = {
    projects: store.projects.length,
    clips: store.clips.length,
    activeOrQueued: store.jobs.filter((j) => j.status === "queued" || j.status === "rendering")
      .length,
    draftQueued: store.jobs.filter((j) => j.status === "draft_queued").length,
    failed: store.jobs.filter((j) => j.status === "failed" || j.status === "failed_logged").length,
  };

  const selectedProject =
    store.projects.find((p) => p.id === selectedProjectId) ?? store.projects[0] ?? null;

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const ref = activeSource?.sourceRef || newSource || "pending-upload";
    const created = store.createProject(
      newTitle || "Untitled Project",
      ref,
      activeSource ?? undefined
    );
    setSelectedProjectId(created.id);
    setNewTitle("");
    setNewSource("");
    setActiveSource(null);
    setSection("projects");
  };

  const handleVerifyAccountModels = async () => {
    setVerifyingModels(true);
    setModelVerifyMsg(null);
    const res = await verifyGeminiModels(store.settings.apiBaseUrl);
    setVerifyingModels(false);
    if (!res.ok) {
      store.updateSettings({ modelVerifiedForAccount: false });
      setModelVerifyMsg(res.error ?? "Verification failed.");
      return;
    }
    const found = res.models.includes(store.settings.geminiModel);
    store.updateSettings({
      verifiedModelsCache: res.models,
      modelVerifiedForAccount: found,
    });
    setModelVerifyMsg(
      found
        ? `Verified: ${store.settings.geminiModel} is available on your API account.`
        : `Fetched ${res.models.length} models; "${store.settings.geminiModel}" was not listed.`
    );
  };

  return (
    <div className="min-h-screen bg-[#101010] text-[#F2F2F2] flex flex-col md:flex-row">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 p-4 flex flex-col gap-5 shrink-0">
        <div>
          <div className="text-xl font-black tracking-tight text-[#B7FF39]">CLIPHAUS</div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#777777] mt-0.5">
            THE INTERNET. UNFILTERED.
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="flex md:flex-col gap-1 overflow-x-auto pb-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-[#B7FF39] text-[#101010]"
                    : "text-[#F2F2F2]/80 hover:bg-white/5 hover:text-[#F2F2F2]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 p-5 md:p-8 max-w-5xl space-y-6">
        <div className="rounded-lg border border-[#B7FF39]/30 bg-[#B7FF39]/5 px-4 py-3 text-xs text-[#F2F2F2]/90">
          <strong className="text-[#B7FF39]">CLIPHAUS Personal Workspace:</strong> All 10
          milestones are wired. Server-side Worker secrets (Gemini API key), R2/D1 bindings, and an
          external FFmpeg container are required for live cloud analysis and MP4 rendering.
        </div>

        <ClipEditorModalSection
          selectedClipId={editingClipId}
          onClose={() => setEditingClipId(null)}
          onOpenQueue={() => setSection("queue")}
        />

        {section === "dashboard" && (
          <div className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold">Dashboard</h1>
                <p className="text-sm text-[#777777]">
                  Personal clipping workspace (metadata in localStorage; cloud D1/R2 ready).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection("clipper")}
                className="px-4 py-2 rounded bg-[#B7FF39] text-[#101010] font-semibold text-sm hover:opacity-90"
              >
                New Project
              </button>
            </header>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                ["Projects", counts.projects],
                ["Verified Clips", counts.clips],
                ["Queued/Active", counts.activeOrQueued],
                ["Draft Logs", counts.draftQueued],
                ["Failed Jobs", counts.failed],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="border border-white/10 rounded-lg p-4 bg-white/[0.02]"
                >
                  <div className="text-xs uppercase tracking-wider text-[#777777]">{label}</div>
                  <div className="text-2xl font-bold mt-1">{value}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "clipper" && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold">AI Clipper</h1>
              <p className="text-sm text-[#777777]">
                Select a single reference URL or upload MP4/MOV/WebM directly.
              </p>
            </div>
            <form
              onSubmit={handleCreateProject}
              className="space-y-4 border border-white/10 rounded-lg p-5 bg-white/[0.02]"
            >
              <div>
                <label className="block text-xs uppercase text-[#777777] mb-1">Project Title</label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Podcast Episode 42"
                  className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
                />
              </div>
              <SourceInputPanel
                apiBaseUrl={store.settings.apiBaseUrl}
                projectTitle={newTitle}
                onSourceReady={(payload) => {
                  setActiveSource(payload);
                  setNewSource(payload.sourceRef);
                }}
              />
              <div>
                <label className="block text-xs uppercase text-[#777777] mb-1">
                  Fallback Source Reference Note
                </label>
                <input
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  placeholder="Validated URL or filename"
                  className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#B7FF39] text-[#101010] font-semibold text-sm"
              >
                Save Project & Continue
              </button>
            </form>
          </div>
        )}

        {section === "copy-style" && <StyleStudioPanel mode="copy" />}
        {section === "custom-style" && <StyleStudioPanel mode="custom" />}

        {section === "projects" && (
          <div className="space-y-5">
            <h1 className="text-2xl font-bold">My Projects</h1>
            {store.projects.length === 0 ? (
              <p className="text-sm text-[#777777]">No projects yet. Create one in AI Clipper.</p>
            ) : (
              <div className="space-y-2">
                {store.projects.map((proj) => {
                  const isEditing = editingId === proj.id;
                  const isSelected = selectedProject?.id === proj.id;
                  return (
                    <div
                      key={proj.id}
                      className={`flex flex-wrap items-center justify-between gap-3 border rounded-lg p-4 ${
                        isSelected
                          ? "border-[#B7FF39]/60 bg-[#B7FF39]/5"
                          : "border-white/10 bg-white/[0.02]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              className="bg-[#101010] border border-white/20 rounded px-2.5 py-1 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                store.renameProject(proj.id, editingTitle);
                                setEditingId(null);
                              }}
                              className="p-1.5 rounded bg-[#B7FF39] text-[#101010]"
                              aria-label="Save title"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded border border-white/15"
                              aria-label="Cancel rename"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="font-semibold truncate">{proj.title}</div>
                            <div className="text-xs text-[#777777] truncate">
                              {proj.sourceType} · {proj.urlAccessLevel} · {proj.sourceRef}
                            </div>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProjectId(proj.id)}
                          className="px-3 py-1.5 rounded border border-white/15 text-xs"
                        >
                          Discover Clips
                        </button>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(proj.id);
                              setEditingTitle(proj.title);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-white/15 text-xs"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Rename
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => store.deleteProject(proj.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-red-400/30 text-red-300 text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedProject && (
              <DiscoveryAndCaptionsPanel
                project={selectedProject}
                onSelectClipForEditor={(clipId) => setEditingClipId(clipId)}
              />
            )}
          </div>
        )}

        {section === "library" && <ClipLibraryPanel />}

        {section === "queue" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl font-bold">Render Queue</h1>
                <p className="text-xs text-[#777777]">
                  Concurrency cap: <strong>{store.settings.preferredConcurrencyCap}</strong> job(s).
                  Failed jobs are never counted as completed clips.
                </p>
              </div>
              <button
                type="button"
                onClick={() => store.dispatchNextQueuedJobs()}
                className="px-3 py-1.5 rounded bg-[#B7FF39] text-[#101010] text-xs font-semibold"
              >
                Dispatch Next Queued
              </button>
            </div>
            {store.jobs.length === 0 ? (
              <p className="text-sm text-[#777777]">No render jobs in queue.</p>
            ) : (
              <div className="space-y-2">
                {store.jobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 border border-white/10 rounded-lg p-4 bg-white/[0.02]"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold">{job.clipTitle}</div>
                      <div className="text-xs text-[#777777]">
                        Status: <strong>{job.status}</strong> · Stage: {job.stage} · {job.progress}%
                      </div>
                      {job.errorMessage && (
                        <div className="text-xs text-red-300">{job.errorMessage}</div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {(job.status === "failed" || job.status === "cancelled") && (
                        <button
                          type="button"
                          onClick={() => {
                            store.setJobRecordStatus(job.id, "queued", null);
                            store.dispatchNextQueuedJobs();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#B7FF39]/40 text-[#B7FF39] text-xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
                      {job.status !== "cancelled" && job.status !== "completed" && (
                        <button
                          type="button"
                          onClick={() => store.setJobRecordStatus(job.id, "cancelled")}
                          className="px-3 py-1.5 rounded border border-white/15 text-xs"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => store.removeJobRecord(job.id)}
                        className="px-3 py-1.5 rounded border border-red-400/30 text-red-300 text-xs"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === "settings" && (
          <div className="space-y-4 max-w-xl border border-white/10 rounded-lg p-5 bg-white/[0.02]">
            <h1 className="text-2xl font-bold">Settings</h1>
            <div>
              <label className="block text-xs uppercase text-[#777777] mb-1">
                Server-Side Gemini Model ID
              </label>
              <div className="flex gap-2">
                <input
                  list="gemini-model-suggestions"
                  value={store.settings.geminiModel}
                  onChange={(e) => store.updateSettings({ geminiModel: e.target.value })}
                  className="flex-1 bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={verifyingModels}
                  onClick={handleVerifyAccountModels}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#B7FF39] text-[#101010] text-xs font-semibold shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {verifyingModels ? "Checking..." : "Verify Account"}
                </button>
              </div>
              <datalist id="gemini-model-suggestions">
                {SUGGESTED_SERVER_MODELS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              {modelVerifyMsg && (
                <p className="text-xs text-[#B7FF39] mt-1.5">{modelVerifyMsg}</p>
              )}
            </div>
            <div>
              <label className="block text-xs uppercase text-[#777777] mb-1">
                Backend API Base URL
              </label>
              <input
                value={store.settings.apiBaseUrl}
                onChange={(e) => store.updateSettings({ apiBaseUrl: e.target.value })}
                className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-[#777777] mb-1">
                External FFmpeg Renderer Endpoint (Optional)
              </label>
              <input
                value={store.settings.rendererEndpointUrl}
                onChange={(e) => store.updateSettings({ rendererEndpointUrl: e.target.value })}
                placeholder="https://renderer.example.com/render"
                className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-[#777777] mb-1">
                Render Concurrency Cap (Default 1, Max 2)
              </label>
              <select
                value={store.settings.preferredConcurrencyCap}
                onChange={(e) =>
                  store.updateSettings({
                    preferredConcurrencyCap: Number(e.target.value) === 2 ? 2 : 1,
                  })
                }
                className="w-full bg-[#101010] border border-white/15 rounded px-3 py-2 text-sm"
              >
                <option value={1}>1 concurrent job (recommended)</option>
                <option value={2}>2 concurrent jobs (requires capable host)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={store.resetLocalState}
              className="px-3 py-2 rounded border border-red-400/40 text-red-300 text-xs"
            >
              Reset Local State
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <CliphausProvider>
      <CliphausWorkspace />
    </CliphausProvider>
  );
}
