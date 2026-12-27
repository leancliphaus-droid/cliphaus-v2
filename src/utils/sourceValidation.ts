import { SourcePlatform, UrlValidationResult } from "../types/cliphaus";

export const SUPPORTED_UPLOAD_EXTENSIONS = [".mp4", ".mov", ".webm"] as const;
export const SUPPORTED_UPLOAD_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

// Practical personal-use cap; large files can be adjusted with backend multipart rules.
export const MAX_UPLOAD_SIZE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

const PLATFORM_HOSTS: Record<SourcePlatform, string[]> = {
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
  facebook: ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.watch"],
  tiktok: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com"],
};

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^\[::1\]$/,
  /^\[fc/i,
  /^\[fd/i,
  /^\[fe80:/i,
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 100 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "Unknown";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function validatePlatformUrl(
  rawInput: string,
  expectedPlatform: SourcePlatform
): UrlValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: "Enter a URL to validate.",
      errorMessage: "URL is required for reference validation.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: "Invalid URL format.",
      errorMessage: "Enter a valid https:// URL.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: "Only HTTPS URLs are accepted.",
      errorMessage: "Blocked non-HTTPS or local/private scheme.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: "Credentials in URLs are not allowed.",
      errorMessage: "Remove username/password segments from the URL.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOST_PATTERNS.some((rx) => rx.test(host))) {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: "Private or local network host blocked.",
      errorMessage: "SSRF protection blocked this host.",
    };
  }

  const allowedHosts = PLATFORM_HOSTS[expectedPlatform];
  const matchesPlatform = allowedHosts.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );

  if (!matchesPlatform) {
    return {
      isValidFormat: false,
      platform: expectedPlatform,
      normalizedUrl: null,
      accessLevel: "invalid",
      summary: `URL host does not match ${expectedPlatform}.`,
      errorMessage: `Expected an authorized ${expectedPlatform} URL, not ${host}.`,
    };
  }

  return {
    isValidFormat: true,
    platform: expectedPlatform,
    normalizedUrl: parsed.toString(),
    accessLevel: "reference_only",
    summary:
      "Reference-only URL validated. Entering a public URL does NOT grant CLIPHAUS media download or DRM-bypass access. Use Direct File Upload for media you own.",
  };
}

export function validateVideoFile(file: File): { ok: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  const extOk = SUPPORTED_UPLOAD_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const mimeOk =
    !file.type ||
    (SUPPORTED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase());

  if (!extOk || !mimeOk) {
    return {
      ok: false,
      error: `Unsupported file type (${file.type || "unknown"}). Select an MP4, MOV, or WebM video.`,
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: "Selected file is empty (0 bytes)." };
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      ok: false,
      error: `File exceeds the ${formatBytes(MAX_UPLOAD_SIZE_BYTES)} personal upload limit.`,
    };
  }

  return { ok: true };
}
