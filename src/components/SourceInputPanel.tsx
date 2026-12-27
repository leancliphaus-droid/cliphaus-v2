import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Link2,
  RotateCcw,
  ShieldAlert,
  Upload,
  XCircle,
} from "lucide-react";
import { startAuthorizedR2Upload, UploadController } from "../services/r2UploadService";
import {
  SourceKind,
  SourcePlatform,
  UrlValidationResult,
  VideoMetadataSummary,
} from "../types/cliphaus";
import {
  formatBytes,
  formatDuration,
  MAX_UPLOAD_SIZE_BYTES,
  validatePlatformUrl,
  validateVideoFile,
} from "../utils/sourceValidation";
import { extractVideoMetadata } from "../utils/videoMetadata";

export interface SourceSelectionPayload {
  kind: SourceKind;
  platform: SourcePlatform | null;
  sourceRef: string;
  urlAccessLevel: "reference_only" | "direct_upload" | "none";
  r2ObjectKey: string | null;
  uploadState:
    | "empty"
    | "validating"
    | "uploading"
    | "processing"
    | "completed"
    | "failed"
    | "cancelled";
  durationSec: number;
  width: number | null;
  height: number | null;
}

interface SourceInputPanelProps {
  apiBaseUrl: string;
  projectTitle: string;
  onSourceReady: (payload: SourceSelectionPayload) => void;
}

const PLATFORM_OPTIONS: { id: SourcePlatform; label: string; helper: string }[] = [
  { id: "youtube", label: "YouTube", helper: "Authorized reference URL only" },
  { id: "facebook", label: "Facebook", helper: "Authorized reference URL only" },
  { id: "tiktok", label: "TikTok", helper: "Authorized reference URL only" },
];

export const SourceInputPanel: React.FC<SourceInputPanelProps> = ({
  apiBaseUrl,
  projectTitle,
  onSourceReady,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadControllerRef = useRef<UploadController | null>(null);

  const [selectedPlatform, setSelectedPlatform] = useState<SourcePlatform | null>("youtube");
  const [urlInput, setUrlInput] = useState("");
  const [urlResult, setUrlResult] = useState<UrlValidationResult | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadataSummary | null>(null);
  const [uploadState, setUploadState] = useState<
    "empty" | "validating" | "uploading" | "processing" | "completed" | "failed" | "cancelled"
  >("empty");
  const [progress, setProgress] = useState(0);
  const [r2ObjectKey, setR2ObjectKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      uploadControllerRef.current?.cancel();
    };
  }, []);

  const handleSelectPlatform = (platform: SourcePlatform) => {
    setSelectedPlatform(platform);
    setErrorMessage(null);
    if (urlInput.trim()) {
      setUrlResult(validatePlatformUrl(urlInput, platform));
    }
  };

  const handleValidateUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlatform) return;
    const res = validatePlatformUrl(urlInput, selectedPlatform);
    setUrlResult(res);
    if (res.isValidFormat && res.normalizedUrl) {
      setErrorMessage(null);
      onSourceReady({
        kind: selectedPlatform,
        platform: selectedPlatform,
        sourceRef: res.normalizedUrl,
        urlAccessLevel: "reference_only",
        r2ObjectKey: null,
        uploadState: "completed",
        durationSec: 0,
        width: null,
        height: null,
      });
    } else {
      setErrorMessage(res.errorMessage ?? "Invalid URL.");
    }
  };

  const beginUpload = async (file: File) => {
    uploadControllerRef.current?.cancel();
    setSelectedFile(file);
    setR2ObjectKey(null);
    setErrorMessage(null);
    setProgress(0);
    setUploadState("validating");

    const fileCheck = validateVideoFile(file);
    if (!fileCheck.ok) {
      setUploadState("failed");
      setErrorMessage(fileCheck.error ?? "Invalid file.");
      return;
    }

    const meta = await extractVideoMetadata(file);
    setMetadata(meta);

    setUploadState("uploading");
    const controller = startAuthorizedR2Upload({
      apiBaseUrl,
      file,
      projectTitle: projectTitle || file.name,
      onProgress: (pct) => {
        setProgress(pct);
        if (pct >= 99) setUploadState("processing");
      },
    });
    uploadControllerRef.current = controller;

    try {
      const result = await controller.promise;
      setR2ObjectKey(result.objectKey);
      setProgress(100);
      setUploadState("completed");
      onSourceReady({
        kind: "upload",
        platform: null,
        sourceRef: file.name,
        urlAccessLevel: "direct_upload",
        r2ObjectKey: result.objectKey,
        uploadState: "completed",
        durationSec: meta.durationSec ? Math.round(meta.durationSec) : 0,
        width: meta.width,
        height: meta.height,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      if (msg.toLowerCase().includes("cancelled")) {
        setUploadState("cancelled");
        setErrorMessage("Upload cancelled before completion.");
      } else {
        setUploadState("failed");
        setErrorMessage(msg);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void beginUpload(file);
  };

  const handleCancelUpload = () => {
    uploadControllerRef.current?.cancel();
    setUploadState("cancelled");
    setErrorMessage("Upload cancelled.");
  };

  const handleRetryUpload = () => {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }
    void beginUpload(selectedFile);
  };

  return (
    <div className="space-y-5">
      <div className="border border-white/10 rounded-lg p-4 bg-white/[0.02] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#B7FF39]">
            Method A — Platform Reference URL (Single Select)
          </h2>
          <span className="text-[11px] text-[#777777]">No DRM/bypass</span>
        </div>

        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Video Platform">
          {PLATFORM_OPTIONS.map((opt) => {
            const active = selectedPlatform === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectPlatform(opt.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded border text-left text-sm transition ${
                  active
                    ? "border-[#B7FF39] bg-[#B7FF39]/10 text-[#F2F2F2]"
                    : "border-white/10 bg-[#101010] text-[#F2F2F2]/75 hover:border-white/25"
                }`}
              >
                <span className="font-semibold">{opt.label}</span>
                <span className="text-xs text-[#777777]">{opt.helper}</span>
              </button>
            );
          })}
        </div>

        {selectedPlatform && (
          <form onSubmit={handleValidateUrl} className="space-y-2.5 pt-1">
            <label className="block text-xs uppercase text-[#777777]">
              {selectedPlatform.toUpperCase()} URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={`https://www.${selectedPlatform}.com/...`}
                  className="w-full bg-[#101010] border border-white/15 rounded pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-white/10 hover:bg-white/15 text-sm font-medium shrink-0"
              >
                Validate URL
              </button>
            </div>
          </form>
        )}

        {urlResult && (
          <div
            className={`rounded p-3 text-xs border flex items-start gap-2 ${
              urlResult.isValidFormat
                ? "border-[#B7FF39]/35 bg-[#B7FF39]/5 text-[#F2F2F2]"
                : "border-red-400/40 bg-red-500/10 text-red-200"
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B7FF39]" />
            <div>
              <div className="font-semibold">
                {urlResult.isValidFormat ? "Reference Only — Media Not Downloaded" : "URL Rejected"}
              </div>
              <div className="text-[#F2F2F2]/80 mt-0.5">{urlResult.summary}</div>
            </div>
          </div>
        )}
      </div>

      <div className="border border-white/10 rounded-lg p-4 bg-white/[0.02] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#B7FF39]">
            Method B — Direct File Upload (Fallback & Primary Media)
          </h2>
          <span className="text-[11px] text-[#777777]">
            MP4 · MOV · WebM · Max {formatBytes(MAX_UPLOAD_SIZE_BYTES)}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#B7FF39] text-[#101010] font-semibold text-sm hover:opacity-90"
          >
            <Upload className="w-4 h-4" />
            Choose Video File
          </button>

          {(uploadState === "uploading" || uploadState === "processing") && (
            <button
              type="button"
              onClick={handleCancelUpload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-white/20 text-xs hover:bg-white/10"
            >
              <XCircle className="w-4 h-4" />
              Cancel Upload
            </button>
          )}

          {(uploadState === "failed" || uploadState === "cancelled") && selectedFile && (
            <button
              type="button"
              onClick={handleRetryUpload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#B7FF39]/40 text-[#B7FF39] text-xs hover:bg-[#B7FF39]/10"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Upload
            </button>
          )}
        </div>

        <div className="text-xs text-[#777777]">
          State: <strong className="text-[#F2F2F2] uppercase">{uploadState}</strong>
          {uploadState === "uploading" || uploadState === "processing" ? ` · ${progress}%` : ""}
        </div>

        {(uploadState === "uploading" || uploadState === "processing") && (
          <div className="w-full h-2 rounded bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#B7FF39] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {metadata && (
          <div className="rounded border border-white/10 bg-[#101010] p-3 flex gap-3 items-start">
            {metadata.thumbnailDataUrl ? (
              <img
                src={metadata.thumbnailDataUrl}
                alt={`Preview thumbnail for ${metadata.fileName}`}
                className="w-20 h-20 object-cover rounded border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded border border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                <Film className="w-6 h-6 text-[#777777]" />
              </div>
            )}
            <div className="min-w-0 text-xs space-y-1">
              <div className="font-semibold text-[#F2F2F2] truncate">{metadata.fileName}</div>
              <div className="text-[#777777]">
                Size: {formatBytes(metadata.sizeBytes)} · Duration:{" "}
                {formatDuration(metadata.durationSec)} · Resolution:{" "}
                {metadata.width && metadata.height
                  ? `${metadata.width}x${metadata.height}`
                  : "Unknown"}
              </div>
              <div className="text-[#777777]">{metadata.metadataNote}</div>
              {r2ObjectKey && (
                <div className="text-[#B7FF39] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  R2 Key: {r2ObjectKey}
                </div>
              )}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="rounded border border-red-400/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
