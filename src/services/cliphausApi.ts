import { AnalysisMode, EditorConfig, SuggestedClip } from "../types/cliphaus";

export interface ModelDiscoveryResult {
  ok: boolean;
  models: string[];
  error?: string;
}

export interface ClipAnalysisResponse {
  ok: boolean;
  modelUsed: string;
  clips: SuggestedClip[];
  warning?: string;
  error?: string;
}

function base(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/+$/, "");
}

export async function verifyGeminiModels(apiBaseUrl: string): Promise<ModelDiscoveryResult> {
  try {
    const res = await fetch(`${base(apiBaseUrl)}/models`, { method: "GET" });
    const data = (await res.json()) as { models?: string[]; error?: string };
    if (!res.ok) {
      return {
        ok: false,
        models: [],
        error: data?.error ?? `Model discovery failed (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      models: Array.isArray(data.models) ? data.models : [],
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error:
        err instanceof Error
          ? `Backend /api/models unreachable: ${err.message}`
          : "Backend /api/models unreachable.",
    };
  }
}

export async function requestGeminiClipDiscovery(params: {
  apiBaseUrl: string;
  model: string;
  projectId: string;
  projectTitle: string;
  sourceRef: string;
  r2ObjectKey: string | null;
  durationSec: number;
  mode: AnalysisMode;
  transcriptHint: string;
}): Promise<ClipAnalysisResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${base(params.apiBaseUrl)}/analyze-clips`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    const data = (await res.json()) as Partial<ClipAnalysisResponse>;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        modelUsed: params.model,
        clips: [],
        error: data?.error ?? `Clip analysis failed (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      modelUsed: data.modelUsed ?? params.model,
      clips: Array.isArray(data.clips) ? data.clips : [],
      warning: data.warning,
    };
  } catch (err) {
    return {
      ok: false,
      modelUsed: params.model,
      clips: [],
      error:
        err instanceof Error
          ? `Analysis request error: ${err.message}`
          : "Analysis request timed out or failed.",
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function submitRenderJobToBackend(params: {
  apiBaseUrl: string;
  rendererEndpointUrl: string;
  jobId: string;
  projectId: string;
  clipTitle: string;
  sourceR2Key: string | null;
  editor: EditorConfig;
  concurrencyCap: 1 | 2;
}): Promise<{ ok: boolean; outputR2Key?: string; verifiedMp4?: boolean; error?: string }> {
  const target = params.rendererEndpointUrl.trim() || `${base(params.apiBaseUrl)}/render-jobs`;
  try {
    const res = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      outputR2Key?: string;
      verifiedMp4?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error:
          data?.error ??
          `Rendering worker unavailable (HTTP ${res.status}). Deploy the Docker FFmpeg renderer before claiming MP4 output.`,
      };
    }
    return {
      ok: true,
      outputR2Key: data.outputR2Key,
      verifiedMp4: Boolean(data.verifiedMp4),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Renderer unreachable (${err.message}). No fake MP4 was created.`
          : "Renderer unreachable. No fake MP4 was created.",
    };
  }
}
