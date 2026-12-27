import { SuggestedClip, TranscriptSegment } from "../types/cliphaus";

export function clampTimestamps(
  startSec: number,
  endSec: number,
  maxDurationSec: number
): { startSec: number; endSec: number; valid: boolean; reason?: string } {
  const safeMax = maxDurationSec > 0 ? maxDurationSec : Math.max(endSec, 60);
  const s = Math.max(0, Math.min(startSec, safeMax));
  const e = Math.max(s + 1, Math.min(endSec, safeMax));
  if (e <= s) {
    return { startSec: s, endSec: s, valid: false, reason: "End must be greater than start." };
  }
  return {
    startSec: Number(s.toFixed(2)),
    endSec: Number(e.toFixed(2)),
    valid: true,
  };
}

export function buildCaptionLines(text: string, maxCharsPerLine = 32): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length > maxCharsPerLine && current) {
      lines.push(current);
      current = w;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

export function synthesizeSegmentsFromClips(clips: SuggestedClip[]): TranscriptSegment[] {
  return clips.map((clip, idx) => ({
    id: `seg_${clip.id}`,
    startSec: clip.startSec,
    endSec: Math.min(clip.endSec, clip.startSec + 12),
    speaker: `Speaker ${(idx % 2) + 1}`,
    text: clip.suggestedCaption || clip.hook || clip.title,
    timingPrecision: "sentence_estimated",
  }));
}
