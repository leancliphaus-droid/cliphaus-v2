import express from "express";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const app = express();
app.use(express.json({ limit: "2mb" }));

const MAX_CONCURRENCY = Math.min(2, Math.max(1, Number(process.env.MAX_CONCURRENCY || 1)));
let activeJobs = 0;

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-500)}`));
    });
  });
}

app.post("/render", async (req, res) => {
  if (activeJobs >= MAX_CONCURRENCY) {
    return res.status(429).json({ ok: false, error: "Renderer concurrency cap reached." });
  }
  const { jobId, inputPath, startSec = 0, endSec = 15, zoomScale = 1.05 } = req.body || {};
  if (!inputPath || !fs.existsSync(inputPath)) {
    return res.status(400).json({ ok: false, error: "Input media file not found on renderer host." });
  }

  activeJobs += 1;
  const outDir = "/tmp/cliphaus-renders";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${jobId || Date.now()}_1080x1920.mp4`);
  const duration = Math.max(1, Number(endSec) - Number(startSec));

  try {
    const filter = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,zoompan=z='${Number(zoomScale) || 1.05}':d=1:s=1080x1920`;
    await runFfmpeg([
      "-y",
      "-ss",
      String(Number(startSec) || 0),
      "-t",
      String(duration),
      "-i",
      inputPath,
      "-vf",
      filter,
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "22",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      outPath,
    ]);

    const stat = fs.statSync(outPath);
    const verifiedMp4 = stat.size > 1024;
    return res.json({
      ok: verifiedMp4,
      outputPath: outPath,
      outputBytes: stat.size,
      verifiedMp4,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  } finally {
    activeJobs = Math.max(0, activeJobs - 1);
  }
});

app.listen(8080, () => console.log("CLIPHAUS FFmpeg renderer listening on :8080"));
