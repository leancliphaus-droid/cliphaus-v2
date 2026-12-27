export type NavSection =
  | "dashboard"
  | "clipper"
  | "copy-style"
  | "custom-style"
  | "projects"
  | "library"
  | "queue"
  | "settings";

export type SourcePlatform = "youtube" | "facebook" | "tiktok";
export type SourceKind = SourcePlatform | "upload";
export type AnalysisMode = "automatic" | "manual" | "hybrid";

export type JobStatus =
  | "draft_queued"
  | "queued"
  | "rendering"
  | "completed"
  | "failed"
  | "cancelled"
  | "failed_logged";

export type UploadLifecycleState =
  | "empty"
  | "validating"
  | "uploading"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export type ClipMomentCategory =
  | "funny"
  | "interesting_conversation"
  | "emotional"
  | "gaming_highlight"
  | "controversial"
  | "motivational"
  | "unexpected_reaction"
  | "memorable_quote"
  | "complete_story"
  | "best_overall";

export interface UrlValidationResult {
  isValidFormat: boolean;
  platform: SourcePlatform | null;
  normalizedUrl: string | null;
  accessLevel: "reference_only" | "invalid";
  summary: string;
  errorMessage?: string;
}

export interface VideoMetadataSummary {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  thumbnailDataUrl: string | null;
  metadataNote: string;
}

export interface TranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  speaker?: string;
  text: string;
  timingPrecision: "sentence_estimated" | "word_verified";
  words?: { word: string; startSec: number; endSec: number; highlight?: boolean }[];
}

export interface EditorConfig {
  trimStartSec: number;
  trimEndSec: number;
  cropX: number; // -1 to 1
  cropY: number; // -1 to 1
  zoomScale: number; // 1.0 to 2.0
  transition: "none" | "cut" | "fade" | "slide";
  audioGain: number; // 0 to 2
  muted: boolean;
  overlayText: string;
  styleId: string;
  aspectRatio: "9:16" | "4:5" | "1:1";
}

export interface ClipProject {
  id: string;
  title: string;
  sourceType: SourceKind;
  sourceRef: string;
  platform: SourcePlatform | null;
  urlAccessLevel: "reference_only" | "direct_upload" | "none";
  r2ObjectKey: string | null;
  uploadState: UploadLifecycleState;
  durationSec: number;
  width: number | null;
  height: number | null;
  analysisMode: AnalysisMode;
  status: "draft" | "ready_for_m2" | "source_ready" | "analyzed";
  transcript: TranscriptSegment[];
  transcriptNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SuggestedClip {
  id: string;
  projectId: string;
  title: string;
  category: ClipMomentCategory;
  startSec: number;
  endSec: number;
  hook: string;
  description: string;
  reason: string;
  confidence: number; // 0 to 1 (relevance/analysis confidence, NOT virality)
  suggestedCaption: string;
  status: "suggested" | "selected" | "rejected";
  editor: EditorConfig;
}

export interface GeneratedClip {
  id: string;
  projectId: string;
  title: string;
  startSec: number;
  endSec: number;
  resolution: "1080x1920";
  storageLocation: "local" | "cloud";
  r2ObjectKey?: string | null;
  thumbnailDataUrl?: string | null;
  sizeBytes?: number;
  verifiedMp4?: boolean;
  createdAt: string;
}

export interface RenderJobRecord {
  id: string;
  projectId: string;
  clipId?: string;
  clipTitle: string;
  status: JobStatus;
  stage: string;
  progress: number;
  concurrencyCap: 1 | 2;
  note: string;
  errorMessage?: string | null;
  outputR2Key?: string | null;
  outputBytes?: number;
  verifiedMp4?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StyleReferenceInput {
  id: string;
  label: string;
  sourceType: "upload" | "reference_url";
  accessible: boolean;
  fontFamily: string;
  fontSizePx: number;
  fontWeight: number;
  textColor: string;
  highlightColor: string;
  position: "top" | "center" | "bottom";
  backgroundStyle: "none" | "box" | "pill";
  outlinePx: number;
  wordHighlighting: boolean;
  animation: "none" | "pop" | "fade" | "karaoke";
  zoomFrequency: "none" | "low" | "medium" | "high";
  zoomIntensity: "none" | "subtle" | "dynamic";
  transitionStyle: "cut" | "fade" | "zoom";
  pace: "slow" | "medium" | "fast";
  framing: "centered" | "rule_of_thirds" | "tight_face";
  soundDesignNote: string;
}

export interface StyleProfile {
  id: string;
  name: string;
  origin: "copied" | "custom";
  fontFamily: string;
  fontSizePx: number;
  fontWeight?: number;
  textColor: string;
  highlightColor: string;
  position: "top" | "center" | "bottom";
  backgroundStyle?: "none" | "box" | "pill";
  outlinePx?: number;
  animation?: "none" | "pop" | "fade" | "karaoke";
  transitionStyle?: "cut" | "fade" | "zoom";
  wordHighlighting: boolean;
  zoomIntensity: "none" | "subtle" | "dynamic";
  aspectRatio: "9:16";
  references?: StyleReferenceInput[];
  commonTraits?: string[];
  oneOffTraits?: string[];
  consistencyScore?: number; // 0 to 1
}

export interface AppSettings {
  geminiModel: string;
  modelVerifiedForAccount: boolean;
  verifiedModelsCache: string[];
  preferredConcurrencyCap: 1 | 2;
  apiBaseUrl: string;
  rendererEndpointUrl: string;
  autoVerifyMp4: boolean;
  storageQuotaBytes: number;
}
