import type { Recap, Scene } from "./types";
import { wordCount } from "./projects";

export const MIN_CLIP_SECONDS = 3.5;
export const PREVIEW_SPEEDS = [1, 1.1, 1.2] as const;
export const narrationSeconds = (text: string, speed = 1) => wordCount(text) / (150 * speed) * 60;

export function sceneStart(scene: Scene): number {
  const parts = scene.timecode.trim().split(":");
  if (parts.length > 3 || !parts.every((p) => /^\d+(?:\.\d+)?$/.test(p))) return NaN;
  if (parts.slice(1).some((p) => Number(p) >= 60)) return NaN;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

export function clipSeconds(scene: Scene): number {
  const match = scene.duration.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:s|sec|seconds)?$/i);
  return match ? Number(match[1]) : NaN;
}

export function formatSeconds(seconds: number) {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000) % 60;
  const s = (ms % 60000) / 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0").replace(/\.000$/, "")}`;
}

export type IssueCode = "timecode" | "chronology" | "overlap" | "duration" | "short" | "narration";
export interface TimelineIssue { index: number; code: IssueCode; severity: "warning" | "error"; message: string; fix: string }

export function validateTimeline(recap: Recap): TimelineIssue[] {
  const issues: TimelineIssue[] = [];
  recap.scenes.forEach((scene, index) => {
    const start = sceneStart(scene);
    const duration = clipSeconds(scene);
    const previous = recap.scenes[index - 1];
    if (!Number.isFinite(start)) issues.push({ index, code: "timecode", severity: "error", message: "Invalid source timecode.", fix: "Start after previous cut" });
    else if (previous && Number.isFinite(sceneStart(previous))) {
      if (start < sceneStart(previous)) issues.push({ index, code: "chronology", severity: "error", message: "Source timecode moves backwards.", fix: "Start after previous cut" });
      else if (start < sceneStart(previous) + clipSeconds(previous)) issues.push({ index, code: "overlap", severity: "warning", message: "Source footage overlaps the previous cut.", fix: "Start after previous cut" });
    }
    if (!Number.isFinite(duration) || duration <= 0) issues.push({ index, code: "duration", severity: "error", message: "Clip duration must be positive seconds.", fix: "Set safe duration" });
    else if (duration < MIN_CLIP_SECONDS) issues.push({ index, code: "short", severity: "warning", message: `Clip is ${duration}s; minimum recommended is 3.5s.`, fix: "Extend to 3.5s" });
    const speech = narrationSeconds(scene.narration);
    if (Number.isFinite(duration) && duration > 0 && speech > duration) issues.push({ index, code: "narration", severity: "warning", message: `Narration needs ~${speech.toFixed(1)}s at 150 words/min; estimated hold ${(speech - duration).toFixed(1)}s.`, fix: `Extend to ${(Math.ceil((speech + 0.25) * 10) / 10).toFixed(1)}s` });
  });
  return issues;
}

export function fixTimelineIssue(recap: Recap, issue: TimelineIssue): Recap {
  return { ...recap, scenes: recap.scenes.map((scene, index) => {
    if (index !== issue.index) return scene;
    if (["timecode", "chronology", "overlap"].includes(issue.code)) {
      const previous = recap.scenes[index - 1];
      const previousStart = previous ? sceneStart(previous) : 0;
      const previousDuration = previous ? clipSeconds(previous) : 0;
      return { ...scene, timecode: formatSeconds((Number.isFinite(previousStart) ? previousStart : 0) + (Number.isFinite(previousDuration) ? Math.max(0, previousDuration) : 0)) };
    }
    const safeDuration = issue.code === "short" ? MIN_CLIP_SECONDS : Math.max(MIN_CLIP_SECONDS, Math.ceil((narrationSeconds(scene.narration) + 0.25) * 10) / 10);
    return { ...scene, duration: `${safeDuration}s` };
  }) };
}

export function timelineCuts(recap: Recap, fps: number) {
  let cursor = 0;
  return recap.scenes.map((scene, index) => {
    const sourceIn = Math.round(sceneStart(scene) * fps);
    const frames = Math.round(clipSeconds(scene) * fps);
    const speechFrames = Math.ceil((narrationSeconds(scene.narration) + 0.25) * fps);
    const timelineFrames = Math.max(frames, speechFrames);
    const cut = { scene, index, sourceIn, frames, recordIn: cursor, recordOut: cursor + timelineFrames, timelineFrames, voiceover: `inputs/vo_scene_${String(index + 1).padStart(2, "0")}.mp3` };
    cursor += timelineFrames;
    return cut;
  });
}