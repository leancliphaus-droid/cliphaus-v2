CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  platform TEXT,
  url_access_level TEXT NOT NULL DEFAULT 'none',
  r2_object_key TEXT,
  upload_state TEXT NOT NULL DEFAULT 'empty',
  duration_sec INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  analysis_mode TEXT NOT NULL DEFAULT 'automatic',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clips (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  hook TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  caption_text TEXT NOT NULL DEFAULT '',
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.5,
  selected INTEGER NOT NULL DEFAULT 1,
  resolution TEXT NOT NULL DEFAULT '1080x1920',
  storage_location TEXT NOT NULL DEFAULT 'cloud',
  r2_object_key TEXT,
  thumbnail_r2_key TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  editor_config_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS style_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  origin TEXT NOT NULL,
  config_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS render_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  clip_id TEXT,
  clip_title TEXT NOT NULL,
  status TEXT NOT NULL,
  stage TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  concurrency_cap INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  output_r2_key TEXT,
  output_bytes INTEGER NOT NULL DEFAULT 0,
  verified_mp4 INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clips_project_id ON clips (project_id);
CREATE INDEX IF NOT EXISTS idx_render_jobs_project_id ON render_jobs (project_id);
CREATE INDEX IF NOT EXISTS idx_render_jobs_status ON render_jobs (status);
