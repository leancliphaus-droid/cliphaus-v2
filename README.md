# CLIPHAUS — Milestone 1 Source Archive

**Tagline:** THE INTERNET. UNFILTERED.

This ZIP contains the **Milestone 1 source code** for CLIPHAUS (React + Vite + TypeScript + Tailwind CSS v4 + D1 schema).
It is **NOT** a Cloudflare Pages production deployment ZIP.

## What Is Included
- `package.json`, `index.html`, `tsconfig.json`, `vite.config.ts`
- `src/main.tsx`, `src/App.tsx`, `src/index.css`
- `src/types/cliphaus.ts`, `src/store/cliphausStore.tsx`
- `worker/schema.sql`

## Quick Setup (Requires a computer with Node.js)
1. Extract this ZIP into a folder.
2. Open a terminal in that folder and run:
   ```bash
   npm install
   npx tsc --noEmit
   npm run build
   ```
3. To preview locally:
   ```bash
   npm run preview
   ```
4. For **Cloudflare Pages Direct Upload** (later, once built): upload the generated `dist/` folder (with `index.html` at the root), **not** this source ZIP.

## Security & Model Notes
- Never put Gemini API keys in frontend code. Configure secrets server-side (e.g., Cloudflare Worker secrets).
- Model availability varies by API account and region; verify with `/v1beta/models` before integrating Milestone 3.

## Milestone 2 Additions
- Vertical YouTube / Facebook / TikTok reference-URL validator (no scraping/DRM bypass).
- Direct MP4/MOV/WebM validation, metadata/thumbnail extraction, upload progress/cancel/retry.
- Worker R2 upload authorization & SSRF validation contract (`worker/src/uploadAuthorize.ts`).
