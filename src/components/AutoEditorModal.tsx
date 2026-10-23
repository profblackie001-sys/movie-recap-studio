import { useState } from "react";
import { Clapperboard, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SceneTimingPreview } from "./SceneTimingPreview";
import { TimelineValidation } from "./TimelineValidation";
import { TimelineAssembly } from "./TimelineAssembly";
import { download } from "@/lib/projects";
import { AUTO_EDITOR_PY, DEFAULT_CONFIG, FOLDER_SETUP, buildContract, type AutoEditorConfig } from "@/lib/autoeditor";
import type { Project, Recap } from "@/lib/types";

export function AutoEditorModal({
  open,
  onOpenChange,
  project,
  recap,
  onRecapChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  project: Project;
  recap: Recap;
  onRecapChange: (recap: Recap) => void;
}) {
  const [cfg, setCfg] = useState<AutoEditorConfig>(DEFAULT_CONFIG);
  const contract = JSON.stringify(buildContract(project.id, project.movieTitle, recap, cfg), null, 2);

  const copyScript = async () => {
    await navigator.clipboard.writeText(AUTO_EDITOR_PY);
    toast.success("auto_editor.py copied to clipboard");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] sm:max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Clapperboard className="h-5 w-5 text-primary" /> Auto-Editor Pipeline
          </DialogTitle>
          <DialogDescription>
            Export a JSON contract for the Python auto-editor, which cuts the source movie, layers your voiceovers and
            ducks the BGM — then renders 16:9 and 9:16 masters.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="runner">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
            <TabsTrigger value="runner">Python runner</TabsTrigger>
            <TabsTrigger value="validate">Validate timeline</TabsTrigger>
            <TabsTrigger value="preview">Preview scene timing</TabsTrigger>
            <TabsTrigger value="assembly">Assembly export</TabsTrigger>
          </TabsList>
          <TabsContent value="validate"><TimelineValidation recap={recap} onChange={onRecapChange} /></TabsContent>
          <TabsContent value="preview">{open && <SceneTimingPreview key={JSON.stringify(recap.scenes)} recap={recap} />}</TabsContent>
          <TabsContent value="assembly"><TimelineAssembly title={project.movieTitle} recap={recap} cfg={cfg} /></TabsContent>
          <TabsContent value="runner" className="space-y-5">
          <div>
            <h3 className="mb-2 font-display text-sm font-bold">1 · Global assets</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs text-muted-foreground">Source movie file</label>
                <Input
                  value={cfg.sourceMovieFile}
                  onChange={(e) => setCfg({ ...cfg, sourceMovieFile: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs text-muted-foreground">BGM audio file</label>
                <Input
                  value={cfg.bgmAudioFile}
                  onChange={(e) => setCfg({ ...cfg, bgmAudioFile: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Target FPS</label>
                <Input
                  value={String(cfg.fps)}
                  onChange={(e) => setCfg({ ...cfg, fps: Number(e.target.value.replace(/\D/g, "")) || 30 })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-bold">2 · Export contract</h3>
            <p className="mb-2 text-xs text-muted-foreground">
              {recap.scenes.length} scenes · voiceover files vo_scene_01…{String(recap.scenes.length).padStart(2, "0")}.mp3
              · 16:9 + 9:16 outputs
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => download("recap_contract.json", contract, "application/json")}>
                <Download className="h-4 w-4" /> recap_contract.json
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  navigator.clipboard.writeText(contract);
                  toast.success("Contract JSON copied");
                }}
              >
                <Copy className="h-4 w-4" /> Copy JSON
              </Button>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-bold">3 · Python script</h3>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => download("auto_editor.py", AUTO_EDITOR_PY, "text/x-python")}>
                <Download className="h-4 w-4" /> auto_editor.py
              </Button>
              <Button variant="secondary" onClick={copyScript}>
                <Copy className="h-4 w-4" /> Copy script
              </Button>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-bold">4 · Folder setup</h3>
            <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs leading-relaxed text-muted-foreground">
              {FOLDER_SETUP}
            </pre>
          </div>
        </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

