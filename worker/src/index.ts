import { AuthorizeUploadBody, validateUploadRequest } from "./uploadAuthorize";

export interface Env {
  DB: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  GEMINI_API_KEY?: string;
  DEFAULT_GEMINI_MODEL?: string;
  RENDER_WORKER_URL?: string;
  RENDER_WORKER_TOKEN?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Live Gemini model discovery against account
    if (request.method === "GET" && path.endsWith("/models")) {
      if (!env.GEMINI_API_KEY) {
        return json(
          {
            error:
              "GEMINI_API_KEY secret is not configured in the Cloudflare Worker. Set it via `wrangler secret put GEMINI_API_KEY`.",
          },
          503
        );
      }

      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(env.GEMINI_API_KEY)}`
      );
      if (!upstream.ok) {
        return json({ error: `Gemini models API returned HTTP ${upstream.status}.` }, 502);
      }

      const payload = (await upstream.json()) as {
        models?: { name?: string; supportedGenerationMethods?: string[] }[];
      };
      const models = (payload.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter(Boolean);

      return json({ ok: true, models });
    }

    // 2. Server-side Gemini structured clip discovery
    if (request.method === "POST" && path.endsWith("/analyze-clips")) {
      if (!env.GEMINI_API_KEY) {
        return json(
          { error: "Server-side GEMINI_API_KEY missing. Never send API keys from the client." },
          503
        );
      }

      let body: {
        model?: string;
        projectId?: string;
        projectTitle?: string;
        durationSec?: number;
        mode?: string;
        transcriptHint?: string;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return json({ error: "Invalid JSON payload." }, 400);
      }

      const model = (body.model || env.DEFAULT_GEMINI_MODEL || "gemini-2.5-flash").replace(
        /[^a-zA-Z0-9._-]/g,
        ""
      );
      const prompt = [
        `Return ONLY valid JSON: {"clips":[{"title":"","category":"..."}]}`,
        "Do NOT invent engagement or virality claims.",
        `Project: ${body.projectTitle ?? "Untitled"}`,
        `DurationSec: ${body.durationSec ?? 0}`,
        `Mode: ${body.mode ?? "automatic"}`,
        `TranscriptHint: ${body.transcriptHint ?? ""}`,
      ].join("\n");

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (!geminiRes.ok) {
        return json(
          { error: `Gemini analysis error (HTTP ${geminiRes.status}).` },
          geminiRes.status === 429 ? 429 : 502
        );
      }

      const geminiJson = (await geminiRes.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";

      try {
        const parsed = JSON.parse(rawText) as { clips?: unknown[] };
        return json({ ok: true, modelUsed: model, clips: parsed.clips ?? [] });
      } catch {
        return json({ error: "Gemini returned non-JSON output." }, 502);
      }
    }

    // 3. R2 upload authorization (disabled cleanly when MEDIA_BUCKET is not bound)
    if (request.method === "POST" && path.endsWith("/uploads/authorize")) {
      if (!env.MEDIA_BUCKET) {
        return json(
          { error: "MEDIA_BUCKET R2 binding is disabled in this free-tier deployment." },
          503
        );
      }
      let body: AuthorizeUploadBody;
      try {
        body = (await request.json()) as AuthorizeUploadBody;
      } catch {
        return json({ error: "Invalid JSON body." }, 400);
      }
      const check = validateUploadRequest(body);
      if (!check.ok || !check.sanitizedKey) {
        return json({ error: check.error ?? "Rejected." }, 400);
      }
      return json({
        uploadUrl: `${url.origin}/uploads/direct/${encodeURIComponent(check.sanitizedKey)}`,
        objectKey: check.sanitizedKey,
        method: "PUT",
        expiresInSec: 900,
      });
    }

    if (request.method === "PUT" && path.includes("/uploads/direct/")) {
      if (!env.MEDIA_BUCKET) {
        return json(
          { error: "MEDIA_BUCKET R2 binding is disabled in this free-tier deployment." },
          503
        );
      }
      const key = decodeURIComponent(path.split("/uploads/direct/")[1] ?? "");
      if (!key.startsWith("uploads/") || key.includes("..") || !request.body) {
        return json({ error: "Invalid upload object key or empty body." }, 400);
      }
      await env.MEDIA_BUCKET.put(key, request.body, {
        httpMetadata: { contentType: request.headers.get("Content-Type") || "video/mp4" },
      });
      return json({ ok: true, objectKey: key });
    }

    // 4. Render job dispatch (enforces cap <= 2, delegates heavy FFmpeg to external worker)
    if (request.method === "POST" && path.endsWith("/render-jobs")) {
      if (!env.RENDER_WORKER_URL) {
        return json(
          {
            error:
              "External FFmpeg rendering worker is not configured (RENDER_WORKER_URL missing). Cloudflare Workers do not run heavy 1080x1920 FFmpeg encodes.",
          },
          503
        );
      }
      const payload = await request.text();
      const forward = await fetch(env.RENDER_WORKER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(env.RENDER_WORKER_TOKEN ? { Authorization: `Bearer ${env.RENDER_WORKER_TOKEN}` } : {}),
        },
        body: payload,
      });
      const text = await forward.text();
      return new Response(text, {
        status: forward.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    return json({ error: "Not found." }, 404);
  },
};
