import { describe, expect, it } from "vitest";
import type { Recap, Scene } from "./types";
import { clipSeconds, fixTimelineIssue, PREVIEW_SPEEDS, validateTimeline } from "./timeline";
import { buildCapCutDraft, buildEdl, buildFinalCutXml } from "./timeline-exports";
import { DEFAULT_CONFIG } from "./autoeditor";

const scene = (overrides: Partial<Scene> = {}): Scene => ({ n: 1, chapter: "Opening", narration: "One two three", visual: "Door", timecode: "00:00:10", duration: "5s", ...overrides });
const recap = (...scenes: Scene[]): Recap => ({ mode: "long", scenes, titles: [], description: "", tags: [], hashtags: [] });

describe("Auto-Editor timing rules", () => {
  it("flags clips below 3.5s but accepts 3.5s", () => {
    expect(validateTimeline(recap(scene({ duration: "3.49s" }))).some((issue) => issue.code === "short")).toBe(true);
    expect(validateTimeline(recap(scene({ duration: "3.5s" }))).some((issue) => issue.code === "short")).toBe(false);
  });
  it.each(["0s", "-2s"])("rejects nonpositive duration %s", (duration) => {
    expect(validateTimeline(recap(scene({ duration }))).find((issue) => issue.code === "duration")?.severity).toBe("error");
    expect(clipSeconds(scene({ duration }))).toBe(Number(duration.slice(0, -1)));
  });
  it("rejects backwards source progression", () => {
    const value = recap(scene(), scene({ timecode: "00:00:02" }));
    const issue = validateTimeline(value).find((issue) => issue.code === "chronology");
    expect(issue?.severity).toBe("error");
    if (!issue) throw new Error("Expected chronology issue");
    expect(fixTimelineIssue(value, issue).scenes[1]?.timecode).toBe("00:00:15");
  });
  it("warns when narration outruns video and fixes its duration", () => {
    const value = recap(scene({ narration: Array(30).fill("word").join(" "), duration: "5s" }));
    const issue = validateTimeline(value).find((issue) => issue.code === "narration");
    expect(issue?.severity).toBe("warning");
    if (!issue) throw new Error("Expected narration issue");
    expect(fixTimelineIssue(value, issue).scenes[0]?.duration).toBe("12.3s");
  });
  it("offers the requested preview speeds", () => expect(PREVIEW_SPEEDS).toEqual([1, 1.1, 1.2]));
  it("rejects malformed timecodes and durations", () => {
    expect(validateTimeline(recap(scene({ timecode: "00:99:01", duration: "unknown" }))).map((issue) => issue.code)).toEqual(["timecode", "duration"]);
  });
});

describe("Timeline interchange", () => {
  const value = recap(scene(), scene({ n: 2, timecode: "00:00:20", chapter: "A & B" }));
  it("exports chronological source and record timecodes in EDL", () => {
    expect(buildEdl("Movie", value, DEFAULT_CONFIG)).toContain("00:00:20:00 00:00:25:00 00:00:05:00 00:00:10:00");
  });
  it("exports XML audio references and escaped scene markers", () => {
    const result = buildFinalCutXml("Movie", value, DEFAULT_CONFIG);
    expect(result).toContain("<start>150</start><end>300</end>");
    expect(result).toContain("A &amp; B");
    expect(result).toContain("inputs/vo_scene_02.mp3");
  });
  it("exports CapCut microsecond timing with resolved material IDs", () => {
    const result = buildCapCutDraft("Movie", value, DEFAULT_CONFIG);
    expect(result.duration).toBe(10000000);
    const segment = result.tracks[0]?.segments[1];
    expect(segment?.source_timerange).toEqual({ start: 20000000, duration: 5000000 });
    expect(segment?.target_timerange).toEqual({ start: 5000000, duration: 5000000 });
    expect(segment?.material_id).toBe(result.materials.videos[0]?.id);
    expect(result.tracks[1]?.segments[1]?.material_id).toBe(result.materials.audios[1]?.id);
  });
});