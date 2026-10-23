import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildCapCutDraft, buildEdl, buildFinalCutXml } from "@/lib/timeline-exports";
import { validateTimeline } from "@/lib/timeline";
import { download } from "@/lib/projects";
import type { AutoEditorConfig } from "@/lib/autoeditor";
import type { Recap } from "@/lib/types";

export function TimelineAssembly({ title, recap, cfg }: { title: string; recap: Recap; cfg: AutoEditorConfig }) {
  const blocked = !recap.scenes.length || validateTimeline(recap).some((issue) => issue.severity === "error") || !Number.isInteger(cfg.fps) || cfg.fps < 1 || cfg.fps > 60 || !cfg.sourceMovieFile.trim();
  return <div className="space-y-5">
    <h3 className="font-display font-bold">Assemble into Timeline</h3>
    {blocked && <p role="alert" className="text-sm text-destructive">Resolve validation errors and use a source path and whole-number FPS from 1–60 before exporting.</p>}
    <section className="space-y-2 border-b border-border pb-4">
      <Button disabled={blocked} onClick={() => download("draft_content.json", JSON.stringify(buildCapCutDraft(title, recap, cfg), null, 2), "application/json")}><Download className="h-4 w-4" />CapCut Draft</Button>
      <p className="text-xs text-muted-foreground">Experimental desktop draft format; CapCut versions vary. Create an empty 16:9 project in CapCut, close CapCut, back up that project's draft folder, then replace only draft_content.json. Keep its other metadata files. Reopen and relink the movie and voiceovers.</p>
      <p className="break-words font-mono text-xs text-muted-foreground">Windows: %LOCALAPPDATA%\CapCut\User Data\Projects\com.lveditor.draft\<br />macOS: ~/Movies/CapCut/User Data/Projects/com.lveditor.draft/</p>
      <p className="text-xs text-muted-foreground">If your version stores drafts elsewhere, locate the empty project's folder in CapCut settings. Use absolute local movie paths above; voiceovers are referenced as inputs/vo_scene_XX.mp3.</p>
    </section>
    <section className="space-y-2 border-b border-border pb-4">
      <Button variant="secondary" disabled={blocked || recap.scenes.length > 999} onClick={() => download("recap_timeline.edl", buildEdl(title, recap, cfg), "text/plain")}><Download className="h-4 w-4" />Standard EDL</Button>
      <p className="text-xs text-muted-foreground">CMX3600, non-drop-frame. Import as an EDL in Premiere or Resolve at {cfg.fps} FPS. One video track; narration and audio paths are comments, not imported audio clips. Limited to 999 cuts.</p>
    </section>
    <section className="space-y-2">
      <Button variant="secondary" disabled={blocked} onClick={() => download("recap_timeline.xml", buildFinalCutXml(title, recap, cfg), "application/xml")}><Download className="h-4 w-4" />Final Cut XML</Button>
      <p className="text-xs text-muted-foreground">FCP 7 XML (xmeml), for Premiere / Resolve timeline import. Includes video cuts, voiceover references and narration markers. Relink media from your project folder. This is not modern .fcpxml.</p>
    </section>
    <p className="text-xs text-muted-foreground">Assembly keeps original clip lengths at 1x. Voiceovers are estimated at 150 words/min and trimmed to each cut. Fix narration warnings first, then adjust against real audio. Motion, holds, BGM ducking and portrait rendering remain in the Python runner.</p>
  </div>;
}