import type { Recap } from "./types";
import type { AutoEditorConfig } from "./autoeditor";
import { narrationSeconds, timelineCuts } from "./timeline";

const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const clean = (value: string) => value.replace(/[\r\n]+/g, " ");
const filename = (path: string) => path.replace(/\\/g, "/").split("/").at(-1) ?? path;
export function mediaUrl(path: string) {
  const normalized = path.replace(/\\/g, "/");
  return `file://${normalized.startsWith("/") ? "" : "/"}${encodeURI(normalized).replace(/#/g, "%23").replace(/\?/g, "%3F")}`;
}
export function frameTimecode(frames: number, fps: number) {
  return [Math.floor(frames / (fps * 3600)), Math.floor(frames / (fps * 60)) % 60, Math.floor(frames / fps) % 60, frames % fps].map((v) => String(v).padStart(2, "0")).join(":");
}

export function buildEdl(title: string, recap: Recap, cfg: AutoEditorConfig) {
  return `TITLE: ${clean(title)}\nFCM: NON-DROP FRAME\n\n` + timelineCuts(recap, cfg.fps).map((cut) => {
    const tc = (frames: number) => frameTimecode(frames, cfg.fps);
    return `${String(cut.index + 1).padStart(3, "0")}  MOVIE    V     C        ${tc(cut.sourceIn)} ${tc(cut.sourceIn + cut.frames)} ${tc(cut.recordIn)} ${tc(cut.recordOut)}\n* FROM CLIP NAME: ${clean(filename(cfg.sourceMovieFile))}\n* SCENE: ${clean(cut.scene.chapter)}\n* VO FILE: ${cut.voiceover}\n* NARRATION: ${clean(cut.scene.narration)}\n`;
  }).join("\n");
}

export function buildFinalCutXml(title: string, recap: Recap, cfg: AutoEditorConfig) {
  const cuts = timelineCuts(recap, cfg.fps);
  const duration = cuts.at(-1)?.recordOut ?? 0;
  const sourceDuration = Math.max(0, ...cuts.map((cut) => cut.sourceIn + cut.frames));
  const rate = `<rate><timebase>${cfg.fps}</timebase><ntsc>FALSE</ntsc></rate>`;
  const videoFormat = `<samplecharacteristics>${rate}<width>1920</width><height>1080</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics>`;
  const video = cuts.map((cut) => `<clipitem id="video-${cut.index}"><name>${xml(cut.scene.chapter)}</name><duration>${sourceDuration}</duration>${rate}<start>${cut.recordIn}</start><end>${cut.recordOut}</end><in>${cut.sourceIn}</in><out>${cut.sourceIn + cut.frames}</out><file id="source-movie">${cut.index === 0 ? `<name>${xml(filename(cfg.sourceMovieFile))}</name><pathurl>${xml(mediaUrl(cfg.sourceMovieFile))}</pathurl>${rate}<duration>${sourceDuration}</duration><media><video>${videoFormat}</video></media>` : ""}</file></clipitem>`).join("");
  const audio = cuts.map((cut) => {
    const frames = Math.min(cut.frames, Math.max(1, Math.ceil(narrationSeconds(cut.scene.narration) * cfg.fps)));
    return `<clipitem id="audio-${cut.index}"><name>${xml(filename(cut.voiceover))}</name><duration>${frames}</duration>${rate}<start>${cut.recordIn}</start><end>${cut.recordIn + frames}</end><in>0</in><out>${frames}</out><file id="voice-${cut.index}"><name>${xml(filename(cut.voiceover))}</name><pathurl>${xml(mediaUrl(cut.voiceover))}</pathurl>${rate}<duration>${frames}</duration><media><audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>1</channelcount></audio></media></file><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem>`;
  }).join("");
  const markers = cuts.map((cut) => `<marker><name>Scene ${cut.index + 1}: ${xml(cut.scene.chapter)}</name><comment>${xml(cut.voiceover + " — " + cut.scene.narration)}</comment><in>${cut.recordIn}</in><out>-1</out></marker>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="recap-sequence"><name>${xml(title)}</name><duration>${duration}</duration>${rate}<timecode>${rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>${markers}<media><video><format>${videoFormat}</format><track>${video}</track></video><audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format><track>${audio}</track></audio></media></sequence></xmeml>`;
}

export function buildCapCutDraft(title: string, recap: Recap, cfg: AutoEditorConfig) {
  const cuts = timelineCuts(recap, cfg.fps);
  const us = (frames: number) => Math.round(frames / cfg.fps * 1e6);
  const id = () => crypto.randomUUID();
  const videoId = id();
  const audioIds = cuts.map(id);
  const segment = (materialId: string, start: number, source: number, frames: number, audio = false) => ({ id: id(), material_id: materialId, target_timerange: { start: us(start), duration: us(frames) }, source_timerange: { start: us(source), duration: us(frames) }, speed: 1, volume: audio ? 1 : 0, visible: true, reverse: false, render_index: 0, extra_material_refs: [], common_keyframes: [], keyframe_refs: [], clip: audio ? null : { scale: { x: 1, y: 1 }, rotation: 0, transform: { x: 0, y: 0 }, alpha: 1, flip: { horizontal: false, vertical: false } } });
  return {
    id: id(), name: title, version: 360000, new_version: "110.0.0", fps: cfg.fps,
    duration: us(cuts.at(-1)?.recordOut ?? 0), canvas_config: { width: 1920, height: 1080, ratio: "16:9" },
    config: { video_mute: true }, keyframes: {}, platform: {},
    materials: {
      videos: [{ id: videoId, type: "video", material_name: filename(cfg.sourceMovieFile), path: cfg.sourceMovieFile, duration: us(Math.max(0, ...cuts.map((cut) => cut.sourceIn + cut.frames))), width: 1920, height: 1080, has_audio: true }],
      audios: cuts.map((cut, index) => ({ id: audioIds[index], type: "extract_music", material_name: filename(cut.voiceover), name: filename(cut.voiceover), path: cut.voiceover, duration: us(Math.max(1, Math.ceil(narrationSeconds(cut.scene.narration) * cfg.fps))), wave_points: [] })),
      texts: [], speeds: [], transitions: [], video_effects: [], audio_effects: [], stickers: [], canvases: [], material_animations: [], sound_channel_mappings: [], vocal_separations: []
    },
    tracks: [
      { id: id(), type: "video", name: "Movie cuts", flag: 0, attribute: 0, is_default_name: false, segments: cuts.map((cut) => segment(videoId, cut.recordIn, cut.sourceIn, cut.frames)) },
      { id: id(), type: "audio", name: "Scene voiceovers", flag: 3, attribute: 0, is_default_name: false, segments: cuts.map((cut, index) => segment(audioIds[index] ?? "", cut.recordIn, 0, Math.min(cut.frames, Math.max(1, Math.ceil(narrationSeconds(cut.scene.narration) * cfg.fps))), true)) }
    ]
  };
}