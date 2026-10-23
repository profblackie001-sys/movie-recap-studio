import type { Recap } from "./types";
import { wordCount } from "./projects";

export interface AutoEditorConfig {
  sourceMovieFile: string;
  bgmAudioFile: string;
  fps: number;
}

export const DEFAULT_CONFIG: AutoEditorConfig = {
  sourceMovieFile: "inputs/source_movie.mp4",
  bgmAudioFile: "inputs/suspense_drone_bgm.mp3",
  fps: 30,
};

/** "HH:MM:SS" or "MM:SS" -> seconds */
export function parseTimecode(tc: string): number {
  const parts = tc.trim().split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  return parts[0] ?? 0;
}

/** "15s" / "15" -> seconds; falls back to estimated reading time at 150 wpm */
export function parseDuration(d: string, narration: string): number {
  const m = d.trim().match(/(\d+(?:\.\d+)?)/);
  if (m) return Number(m[1]);
  return Math.max(3, Math.round((wordCount(narration) / 150) * 60));
}

const MOTIONS = ["slow_zoom_in", "slow_pan_right", "static"] as const;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "scene";

export function buildContract(projectId: string, title: string, recap: Recap, cfg: AutoEditorConfig) {
  return {
    project_id: projectId,
    version: "1.0",
    metadata: { title, fps: cfg.fps, sample_rate: 48000 },
    global_assets: {
      source_movie_file: cfg.sourceMovieFile,
      bgm_audio_file: cfg.bgmAudioFile,
      bgm_volume_base: 0.2,
      bgm_ducked_volume: 0.05,
    },
    outputs: {
      landscape: { width: 1920, height: 1080, file: "output_16_9.mp4" },
      portrait: { width: 1080, height: 1920, file: "output_9_16.mp4", crop_mode: "smart_center" },
    },
    scenes: recap.scenes.map((s, i) => {
      const seq = String(i + 1).padStart(2, "0");
      const inSec = parseTimecode(s.timecode);
      const dur = parseDuration(s.duration, s.narration);
      return {
        scene_id: `scene_${seq}_${slug(s.chapter)}`,
        voiceover: {
          audio_file: `inputs/vo_scene_${seq}.mp3`,
          text: s.narration,
          pre_delay_seconds: 0.0,
          post_padding_seconds: 0.25,
        },
        video_cut: {
          source_in_seconds: inSec,
          source_out_seconds: inSec + dur,
          motion: MOTIONS[i % MOTIONS.length],
          speed_factor: 1.0,
          underflow_strategy: "extend_hold",
        },
        sfx: null,
      };
    }),
  };
}

export const AUTO_EDITOR_PY = `#!/usr/bin/env python3
"""
auto_editor.py — Recap Studio Auto-Editor (System B)

Reads recap_contract.json and renders a finished recap video:
  - cuts source-movie clips per scene (timecode in/out)
  - applies motion (slow_zoom_in / slow_pan_right / static) and speed_factor
  - layers scene voiceover with pre-delay / post-padding
  - ducks the BGM under narration (sidechain-style volume automation)
  - exports landscape 16:9 and portrait 9:16 (smart_center crop)

Requirements: Python 3.9+, ffmpeg + ffprobe on PATH.
Usage:  python auto_editor.py recap_contract.json
"""

import json
import math
import subprocess
import sys
from pathlib import Path

# ---------------------------------------------------------------- helpers

def run(cmd: list[str]) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\\n{proc.stderr}")


def ffprobe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return float(out)


def motion_filter(motion: str, dur: float, w: int, h: int, fps: int) -> str:
    """Return a zoompan/crop filter chain for the requested Ken-Burns motion."""
    frames = max(1, int(dur * fps))
    if motion == "slow_zoom_in":
        # zoom from 1.0x to 1.12x across the clip
        z = f"1+0.12*on/{frames}"
        return (f"scale=8000:-1,zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                f":d={frames}:s={w}x{h}:fps={fps}")
    if motion == "slow_pan_right":
        return (f"scale={int(w * 1.15)}:-1,zoompan=z='1.15':x='(iw-iw/zoom)*on/{frames}'"
                f":y='ih/2-(ih/zoom/2)':d={frames}:s={w}x{h}:fps={fps}")
    # static
    return f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps}"


# ---------------------------------------------------------------- rendering

def render_scene(scene: dict, cfg: dict, work: Path, w: int, h: int,
                 portrait: bool) -> Path:
    fps = cfg["metadata"]["fps"]
    src = cfg["global_assets"]["source_movie_file"]
    cut = scene["video_cut"]
    vo = scene["voiceover"]

    in_s = float(cut["source_in_seconds"])
    out_s = float(cut["source_out_seconds"])
    dur = max(0.1, out_s - in_s)
    speed = float(cut.get("speed_factor", 1.0))
    clip_dur = dur / speed

    vo_path = Path(vo["audio_file"])
    vo_dur = ffprobe_duration(vo_path) if vo_path.exists() else 0.0
    timeline_dur = (float(vo.get("pre_delay_seconds", 0.0)) + vo_dur +
                    float(vo.get("post_padding_seconds", 0.25)))

    # underflow: voiceover longer than the cut -> extend_hold stretches the clip
    if cut.get("underflow_strategy") == "extend_hold" and timeline_dur > clip_dur:
        hold_extra = timeline_dur - clip_dur
        speed = dur / (clip_dur + hold_extra)  # slow the clip to fill
        clip_dur = timeline_dur

    out = work / f"{scene['scene_id']}_{w}x{h}.mp4"

    vf = motion_filter(cut.get("motion", "static"), clip_dur, w, h, fps)
    if speed != 1.0:
        vf = f"setpts={1.0 / speed}*PTS," + vf

    if portrait and cfg["outputs"]["portrait"].get("crop_mode") == "smart_center":
        # center-crop the 16:9 master to 9:16
        vf += f",crop={w}:{h}:(in_w-{w})/2:(in_h-{h})/2"

    cmd = ["ffmpeg", "-y", "-ss", f"{in_s:.3f}", "-to", f"{out_s:.3f}", "-i", src]
    if vo_path.exists():
        pre = float(vo.get("pre_delay_seconds", 0.0))
        cmd += ["-i", str(vo_path)]
        adelay = int(pre * 1000)
        af = f"[1:a]adelay={adelay}|{adelay},apad=whole_dur={clip_dur:.3f}[a]"
        cmd += ["-filter_complex", f"[0:v]{vf}[v];{af}",
                "-map", "[v]", "-map", "[a]"]
    else:
        cmd += ["-filter_complex", f"[0:v]{vf}[v]", "-map", "[v]", "-an"]

    cmd += ["-t", f"{clip_dur:.3f}", "-r", str(fps),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
            "-ar", str(cfg["metadata"]["sample_rate"]), str(out)]
    run(cmd)
    return out


def concatenate(clips: list[Path], work: Path, name: str) -> Path:
    lst = work / f"{name}.txt"
    lst.write_text("".join(f"file '{c.resolve()}'\\n" for c in clips))
    out = work / f"{name}.mp4"
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-c", "copy", str(out)])
    return out


def mix_bgm(video: Path, cfg: dict, out_file: str) -> None:
    bgm = Path(cfg["global_assets"]["bgm_audio_file"])
    if not bgm.exists():
        video.replace(out_file)
        return
    base = cfg["global_assets"]["bgm_volume_base"]
    ducked = cfg["global_assets"]["bgm_ducked_volume"]
    sr = cfg["metadata"]["sample_rate"]

    # Build a volume automation curve: duck while each voiceover is active.
    points = []
    t = 0.0
    for scene in cfg["scenes"]:
        vo = scene["voiceover"]
        pre = float(vo.get("pre_delay_seconds", 0.0))
        post = float(vo.get("post_padding_seconds", 0.25))
        vo_path = Path(vo["audio_file"])
        vo_dur = ffprobe_duration(vo_path) if vo_path.exists() else 0.0
        points.append((t + pre, t + pre + vo_dur))
        t += pre + vo_dur + post

    expr = f"{base}"
    for start, end in points:
        expr = f"if(between(t\\\\,{start:.3f}\\\\,{end:.3f})\\\\,{ducked}\\\\,{expr})"

    run(["ffmpeg", "-y", "-i", str(video), "-stream_loop", "-1", "-i", str(bgm),
         "-filter_complex",
         f"[1:a]volume='{expr}':eval=frame[bgm];"
         f"[0:a][bgm]amix=inputs=2:duration=first:dropout_transition=0[a]",
         "-map", "0:v", "-map", "[a]",
         "-c:v", "copy", "-c:a", "aac", "-ar", str(sr), "-shortest", out_file])


# ---------------------------------------------------------------- main

def main() -> None:
    contract_path = Path(sys.argv[1] if len(sys.argv) > 1 else "recap_contract.json")
    cfg = json.loads(contract_path.read_text())
    work = Path("build_autoeditor")
    work.mkdir(exist_ok=True)

    for key, out_key in (("landscape", "landscape"), ("portrait", "portrait")):
        spec = cfg["outputs"][out_key]
        w, h = int(spec["width"]), int(spec["height"])
        portrait = w < h
        print(f"[auto-editor] rendering {out_key} {w}x{h} ...")
        clips = [render_scene(s, cfg, work, w, h, portrait) for s in cfg["scenes"]]
        master = concatenate(clips, work, f"master_{out_key}")
        mix_bgm(master, cfg, spec["file"])
        print(f"[auto-editor] wrote {spec['file']}")

    print("[auto-editor] done.")


if __name__ == "__main__":
    main()
`;

export const FOLDER_SETUP = `recap-project/
├── recap_contract.json      ← exported from Recap Studio
├── auto_editor.py           ← the script below
├── inputs/
│   ├── source_movie.mp4     ← the full movie file
│   ├── suspense_drone_bgm.mp3
│   ├── vo_scene_01.mp3      ← one voiceover per scene, in order
│   ├── vo_scene_02.mp3
│   └── …
└── (outputs appear here: output_16_9.mp4, output_9_16.mp4)

Run:  python auto_editor.py recap_contract.json
Requires ffmpeg + ffprobe on your PATH.`;
