import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { clipSeconds, narrationSeconds, PREVIEW_SPEEDS } from "@/lib/timeline";
import type { Recap } from "@/lib/types";

export function SceneTimingPreview({ recap }: { recap: Recap }) {
  const [supported, setSupported] = useState(false);
  const [index, setIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState<"stopped" | "playing" | "paused">("stopped");
  const [elapsed, setElapsed] = useState(0);
  const [speechDone, setSpeechDone] = useState(false);
  const [error, setError] = useState("");
  const statusRef = useRef(status);
  const epoch = useRef(0);
  statusRef.current = status;
  const scene = recap.scenes[index];
  const duration = scene ? clipSeconds(scene) : 0;
  const clip = Number.isFinite(duration) ? Math.max(0, duration) : 0;
  const speech = scene ? narrationSeconds(scene.narration, speed) : 0;

  useEffect(() => {
    setSupported("speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    return () => { epoch.current++; window.speechSynthesis?.cancel(); };
  }, []);

  const stop = () => {
    epoch.current++;
    window.speechSynthesis?.cancel();
    setStatus("stopped");
    setElapsed(0);
    setSpeechDone(false);
  };

  const start = (nextIndex = index, rate = speed) => {
    const next = recap.scenes[nextIndex];
    if (!next || !supported) return;
    const token = ++epoch.current;
    window.speechSynthesis.cancel();
    setIndex(nextIndex);
    setElapsed(0);
    setSpeechDone(!next.narration.trim());
    setError("");
    setStatus("playing");
    if (!next.narration.trim()) return;
    const utterance = new SpeechSynthesisUtterance(next.narration);
    utterance.rate = rate;
    utterance.onend = () => { if (epoch.current === token) setSpeechDone(true); };
    utterance.onerror = (event) => {
      if (epoch.current !== token) return;
      setError(`Speech preview unavailable (${event.error}). Check your browser's voices or try again.`);
      setStatus("stopped");
    };
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (status !== "playing") return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (statusRef.current === "playing") setElapsed((value) => value + (now - last) / 1000);
      last = now;
    }, 80);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status !== "playing" || !speechDone || elapsed < clip + 0.25) return;
    if (index + 1 < recap.scenes.length) start(index + 1);
    else setStatus("stopped");
  }, [elapsed, speechDone, status]);

  if (!scene) return <p className="text-sm text-muted-foreground">No scenes to preview.</p>;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display font-bold">Scene {index + 1} / {recap.scenes.length} · {scene.chapter}</h3>
      <ToggleGroup type="single" value={String(speed)} aria-label="Playback speed" onValueChange={(value) => {
        if (!value) return;
        const rate = Number(value);
        setSpeed(rate);
        if (status !== "stopped") { stop(); start(index, rate); }
      }}>
        {PREVIEW_SPEEDS.map((rate) => <ToggleGroupItem key={rate} value={String(rate)} aria-label={`${rate.toFixed(1)}x speed`}>{rate.toFixed(1)}x</ToggleGroupItem>)}
      </ToggleGroup>
    </div>
    <p className="text-sm leading-relaxed">{scene.narration}</p>
    <div className="space-y-3" aria-live="off">
      <div className="flex justify-between text-xs text-muted-foreground"><span>Source clip</span><span>{Math.min(elapsed, clip).toFixed(1)} / {clip.toFixed(1)}s</span></div>
      <Progress aria-label="Source clip timing" value={clip ? Math.min(100, elapsed / clip * 100) : 0} />
      <div className="flex justify-between text-xs text-muted-foreground"><span>Narration · estimated</span><span>{elapsed.toFixed(1)} / ~{speech.toFixed(1)}s</span></div>
      <Progress aria-label="Narration timing" className="bg-secondary" value={speechDone ? 100 : speech ? Math.min(99, elapsed / speech * 100) : 0} />
      <p className="min-h-5 text-xs text-primary" role="status">{status === "paused" ? "Paused" : status === "playing" ? elapsed > clip && !speechDone ? "Clip ended · hold freeze while narration finishes" : speechDone ? "Narration finished · remaining clip" : "Speaking narration" : "Stopped"}</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button disabled={!supported || status === "playing"} onClick={() => {
        if (status === "paused") { window.speechSynthesis.resume(); setStatus("playing"); } else start();
      }}><Play className="h-4 w-4" />{status === "paused" ? "Resume" : "Play"}</Button>
      <Button variant="secondary" disabled={status !== "playing"} onClick={() => { window.speechSynthesis.pause(); setStatus("paused"); }}><Pause className="h-4 w-4" />Pause</Button>
      <Button variant="secondary" disabled={index + 1 >= recap.scenes.length} onClick={() => { const next = index + 1; const playing = status === "playing"; stop(); setIndex(next); if (playing) start(next); }}><SkipForward className="h-4 w-4" />Next Scene</Button>
      <Button variant="outline" onClick={() => { stop(); setIndex(0); }}><Square className="h-4 w-4" />Reset</Button>
    </div>
    {!supported && <p role="alert" className="text-sm text-destructive">Speech preview is not supported in this browser.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground">Browser voice preview only; no audio files are generated. Actual voiceover lengths may differ.</p>
  </div>;
}