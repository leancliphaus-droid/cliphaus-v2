# CLIPHAUS Deployment & Separation Guide

## Important Deliverable Rule
- **Complete Source ZIP** (`cliphaus-complete-source.zip`): Editable React/Vite frontend, Cloudflare Worker backend (`worker/src/index.ts`, `worker/src/uploadAuthorize.ts`), D1 schema & migrations (`worker/schema.sql`, `worker/migrations/0001_init_cliphaus.sql`), Docker FFmpeg renderer (`renderer/`), and `.env.example`.
- **Cloudflare Pages Deployment ZIP**: Must contain the **production-built static assets** (`dist/` with `index.html` at the ZIP root). **Not generated here** because `node`/`npm`/`vite` are unavailable in this sandbox.

## Step-by-Step Deployment
1. **Build frontend (on a Node.js machine):**
   ```bash
   npm install
   npx tsc --noEmit
   npm run build
   ```
   Zip the contents of `dist/` (so `index.html` is at root) for Cloudflare Pages Direct Upload.
2. **Provision D1 & R2:**
   ```bash
   wrangler d1 create cliphaus-db
   wrangler d1 execute cliphaus-db --file=worker/migrations/0001_init_cliphaus.sql
   wrangler r2 bucket create cliphaus-media
   ```
3. **Configure Worker secrets (never in frontend):**
   ```bash
   wrangler secret put GEMINI_API_KEY
   wrangler secret put RENDER_WORKER_TOKEN
   ```
4. **Deploy external FFmpeg renderer (`renderer/`):**
   Deploy the Docker container to a VPS/Railway/Fly.io host with `MAX_CONCURRENCY=1` (or `2`), then set `RENDER_WORKER_URL` on the Worker.
