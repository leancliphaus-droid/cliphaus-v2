import { StyleProfile, StyleReferenceInput } from "../types/cliphaus";

export interface ConsolidatedStyleResult {
  commonTraits: string[];
  oneOffTraits: string[];
  consistencyScore: number;
  accessibleCount: number;
  totalCount: number;
  profile: StyleProfile;
}

export function consolidateReferenceStyles(
  name: string,
  refs: StyleReferenceInput[]
): ConsolidatedStyleResult {
  const capped = refs.slice(0, 5);
  const accessible = capped.filter((r) => r.accessible);

  if (accessible.length === 0) {
    return {
      commonTraits: [],
      oneOffTraits: ["No accessible reference media was analyzed."],
      consistencyScore: 0,
      accessibleCount: 0,
      totalCount: capped.length,
      profile: {
        id: `style_copy_${Date.now().toString(36)}`,
        name: name.trim() || "Copied Style (Unverified)",
        origin: "copied",
        fontFamily: "Inter",
        fontSizePx: 52,
        fontWeight: 700,
        textColor: "#F2F2F2",
        highlightColor: "#B7FF39",
        position: "bottom",
        backgroundStyle: "box",
        outlinePx: 2,
        animation: "pop",
        transitionStyle: "cut",
        wordHighlighting: false,
        zoomIntensity: "subtle",
        aspectRatio: "9:16",
        references: capped,
        commonTraits: [],
        oneOffTraits: ["Reference sources inaccessible — defaults applied."],
        consistencyScore: 0,
      },
    };
  }

  const countTrait = (selector: (r: StyleReferenceInput) => string) => {
    const map = new Map<string, number>();
    for (const r of accessible) {
      const k = selector(r);
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  };

  const fontCounts = countTrait((r) => r.fontFamily);
  const posCounts = countTrait((r) => r.position);
  const zoomCounts = countTrait((r) => r.zoomIntensity);
  const animCounts = countTrait((r) => r.animation);

  const topFont = fontCounts[0][0];
  const topPos = posCounts[0][0] as StyleProfile["position"];
  const topZoom = zoomCounts[0][0] as StyleProfile["zoomIntensity"];
  const topAnim = animCounts[0][0] as StyleProfile["animation"];

  const commonTraits: string[] = [];
  const oneOffTraits: string[] = [];

  if (fontCounts[0][1] >= 2 || accessible.length === 1) {
    commonTraits.push(`Font: ${topFont} (${fontCounts[0][1]}/${accessible.length})`);
  }
  for (const [k, n] of fontCounts.slice(1)) {
    oneOffTraits.push(`Font variant: ${k} (${n}/${accessible.length})`);
  }

  if (posCounts[0][1] >= 2 || accessible.length === 1) {
    commonTraits.push(`Caption position: ${topPos}`);
  }
  for (const [k, n] of posCounts.slice(1)) {
    oneOffTraits.push(`Caption position outlier: ${k}`);
  }

  if (zoomCounts[0][1] >= 2 || accessible.length === 1) {
    commonTraits.push(`Zoom intensity: ${topZoom}`);
  }
  for (const [k, n] of zoomCounts.slice(1)) {
    oneOffTraits.push(`Zoom outlier: ${k}`);
  }

  const avgSize = Math.round(
    accessible.reduce((sum, r) => sum + r.fontSizePx, 0) / accessible.length
  );
  const avgOutline = Math.round(
    accessible.reduce((sum, r) => sum + r.outlinePx, 0) / accessible.length
  );
  const topColor = countTrait((r) => r.textColor)[0][0];
  const topHighlight = countTrait((r) => r.highlightColor)[0][0];

  const dominantRatio =
    (fontCounts[0][1] + posCounts[0][1] + zoomCounts[0][1]) / (accessible.length * 3);
  const consistencyScore = Number(
    Math.min(1, dominantRatio * (accessible.length / Math.max(1, capped.length))).toFixed(2)
  );

  return {
    commonTraits,
    oneOffTraits,
    consistencyScore,
    accessibleCount: accessible.length,
    totalCount: capped.length,
    profile: {
      id: `style_copy_${Date.now().toString(36)}`,
      name: name.trim() || "Consolidated Copy Style",
      origin: "copied",
      fontFamily: topFont,
      fontSizePx: avgSize,
      fontWeight: 800,
      textColor: topColor,
      highlightColor: topHighlight,
      position: topPos,
      backgroundStyle: accessible[0].backgroundStyle,
      outlinePx: avgOutline,
      animation: topAnim,
      transitionStyle: accessible[0].transitionStyle,
      wordHighlighting: accessible.some((r) => r.wordHighlighting),
      zoomIntensity: topZoom,
      aspectRatio: "9:16",
      references: capped,
      commonTraits,
      oneOffTraits,
      consistencyScore,
    },
  };
}
