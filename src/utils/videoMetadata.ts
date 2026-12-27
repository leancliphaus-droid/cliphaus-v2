import { VideoMetadataSummary } from "../types/cliphaus";
import { formatBytes } from "./sourceValidation";

export async function extractVideoMetadata(file: File): Promise<VideoMetadataSummary> {
  const base: VideoMetadataSummary = {
    fileName: file.name,
    mimeType: file.type || "video/mp4",
    sizeBytes: file.size,
    durationSec: null,
    width: null,
    height: null,
    thumbnailDataUrl: null,
    metadataNote: "Basic file metadata captured.",
  };

  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") {
    return {
      ...base,
      metadataNote: `${formatBytes(file.size)} · Browser media decoder unavailable in this environment.`,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Metadata timeout")), 6000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("Unable to decode video metadata in this browser."));
      };
    });

    const durationSec =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
    const width = video.videoWidth > 0 ? video.videoWidth : null;
    const height = video.videoHeight > 0 ? video.videoHeight : null;

    let thumbnailDataUrl: string | null = null;
    if (width && height) {
      try {
        const targetTime = durationSec ? Math.min(1, durationSec * 0.1) : 0;
        video.currentTime = targetTime;
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(() => resolve(), 2500);
          video.onseeked = () => {
            window.clearTimeout(timer);
            resolve();
          };
        });
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 360 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.75);
        }
      } catch {
        thumbnailDataUrl = null;
      }
    }

    return {
      ...base,
      durationSec,
      width,
      height,
      thumbnailDataUrl,
      metadataNote: thumbnailDataUrl
        ? "Duration, dimensions, and preview frame extracted."
        : "Metadata read; preview frame unavailable on this codec.",
    };
  } catch (err) {
    return {
      ...base,
      metadataNote:
        err instanceof Error
          ? err.message
          : "Metadata extraction not supported for this file.",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
