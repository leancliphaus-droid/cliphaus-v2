export interface UploadAuthorizationResponse {
  uploadUrl: string;
  objectKey: string;
  method?: "PUT" | "POST";
  expiresInSec?: number;
}

export interface UploadController {
  promise: Promise<{ objectKey: string }>;
  cancel: () => void;
}

function normalizeBaseUrl(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/+$/, "");
}

export function startAuthorizedR2Upload(params: {
  apiBaseUrl: string;
  file: File;
  projectTitle: string;
  onProgress: (pct: number) => void;
}): UploadController {
  const { apiBaseUrl, file, projectTitle, onProgress } = params;
  const xhr = new XMLHttpRequest();
  let cancelled = false;

  const promise = new Promise<{ objectKey: string }>((resolve, reject) => {
    const endpoint = `${normalizeBaseUrl(apiBaseUrl)}/uploads/authorize`;

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || "video/mp4",
        sizeBytes: file.size,
        projectTitle,
      }),
    })
      .then(async (res) => {
        if (cancelled) {
          reject(new Error("Upload cancelled."));
          return;
        }
        if (!res.ok) {
          let detail = `Backend R2 upload endpoint returned HTTP ${res.status}.`;
          try {
            const data = (await res.json()) as { error?: string };
            if (data?.error) detail = data.error;
          } catch {
            // Keep default HTTP message
          }
          reject(new Error(`${detail} Direct cloud upload is not configured yet.`));
          return;
        }

        const auth = (await res.json()) as UploadAuthorizationResponse;
        if (!auth?.uploadUrl || !auth?.objectKey) {
          reject(new Error("Backend upload authorization response was incomplete."));
          return;
        }

        xhr.open(auth.method ?? "PUT", auth.uploadUrl, true);
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
          }
        };

        xhr.onload = () => {
          if (cancelled) {
            reject(new Error("Upload cancelled."));
            return;
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(100);
            resolve({ objectKey: auth.objectKey });
          } else {
            reject(new Error(`R2 upload failed (HTTP ${xhr.status}).`));
          }
        };

        xhr.onerror = () => {
          reject(new Error("Network error while uploading video to R2."));
        };

        xhr.onabort = () => {
          reject(new Error("Upload cancelled."));
        };

        xhr.send(file);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          reject(new Error("Upload cancelled."));
          return;
        }
        const message =
          err instanceof Error ? err.message : "Unable to reach backend upload service.";
        reject(
          new Error(
            `Cloud upload unavailable (${message}). No fake upload was recorded; verify your Cloudflare Worker + R2 binding.`
          )
        );
      });
  });

  return {
    promise,
    cancel: () => {
      cancelled = true;
      try {
        xhr.abort();
      } catch {
        // Ignore abort error before open
      }
    },
  };
}
