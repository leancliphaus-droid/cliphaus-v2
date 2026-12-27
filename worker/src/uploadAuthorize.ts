export interface AuthorizeUploadBody {
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  projectTitle?: string;
}

const ALLOWED_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const MAX_BYTES = 2 * 1024 * 1024 * 1024;

export function isSafePublicUrl(rawUrl: string): { ok: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "HTTPS required." };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.|0\.0\.0\.0)/.test(host)
  ) {
    return { ok: false, reason: "Private/local address blocked (SSRF protection)." };
  }
  return { ok: true };
}

export function validateUploadRequest(body: AuthorizeUploadBody): {
  ok: boolean;
  error?: string;
  sanitizedKey?: string;
} {
  const fileName = (body.fileName ?? "").trim();
  const mimeType = (body.mimeType ?? "").toLowerCase().trim();
  const sizeBytes = Number(body.sizeBytes ?? 0);

  if (!fileName || fileName.length > 180) {
    return { ok: false, error: "Invalid file name." };
  }
  if (!ALLOWED_MIMES.has(mimeType)) {
    return { ok: false, error: "Unsupported video MIME type." };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_BYTES) {
    return { ok: false, error: "File size out of allowed range." };
  }

  const safeBase = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const objectKey = `uploads/${Date.now()}_${safeBase}`;
  return { ok: true, sanitizedKey: objectKey };
}
