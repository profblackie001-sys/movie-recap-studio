import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Check, Clapperboard, Clock, Copy, Download, FileText, Loader2, Scissors, Upload, Wand2, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { generateRecap, extractShorts } from "@/lib/recap.functions";
import { download, getProject, readTime, saveProject, scriptText, toMarkdown, wordCount } from "@/lib/projects";
import { AUTO_EDITOR_PY, DEFAULT_CONFIG, FOLDER_SETUP, buildContract, type AutoEditorConfig } from "@/lib/autoeditor";
import type { Mode, Project, Recap } from "@/lib/types";

export const Route = createFileRoute("/studio")({
  validateSearch: z.object({
    title: z.string().optional(),
    year: z.number().optional(),
    project: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Recap Studio — Script & Cut Guide Generator" },
      { name: "description", content: "Generate long-form or Shorts recap scripts with scene-by-scene cut guides." },
      { property: "og:title", content: "Recap Studio — Script & Cut Guide Generator" },
      { property: "og:description", content: "Generate long-form or Shorts recap scripts with scene-by-scene cut guides." },
    ],
  }),
  component: Studio,
});

const stripSrt = (t: string) =>
  t
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.trim() && !/^\d+$/.test(l.trim()) && !/-->/.test(l))
    .join(" ")
    .replace(/<[^>]+>/g, "");

function Studio() {
  const search = Route.useSearch();
  const gen = useServerFn(generateRecap);
  const extract = useServerFn(extractShorts);

  const [title, setTitle] = useState(search.title ?? "");
  const [year, setYear] = useState<string>(search.year ? String(search.year) : "");
  const [mode, setMode] = useState<Mode>("long");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [active, setActive] = useState(0); // 0 = main, 1..n = shorts

  useEffect(() => {
    if (search.project) {
      const p = getProject(search.project);
      if (p) {
        setProject(p);
        setTitle(p.movieTitle);
        setYear(p.year ? String(p.year) : "");
        setMode(p.mode);
      }
    } else if (search.title) {
      setTitle(search.title);
      setYear(search.year ? String(search.year) : "");
      setProject(null);
    }
  }, [search.project, search.title, search.year]);

  const run = async () => {
    if (!title.trim()) {
      toast.error("Enter a movie title");
      return;
    }
    setLoading(true);
    try {
      const recap = await gen({
        data: { title: title.trim(), year: year ? Number(year) : undefined, source: source || undefined, mode },
      });
      const p: Project = {
        id: crypto.randomUUID(),
        movieTitle: title.trim(),
        year: year ? Number(year) : undefined,
        mode,
        recap,
        shorts: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      saveProject(p);
      setProject(p);
      setActive(0);
      toast.success("Recap generated & saved to Projects");
    } catch (e) {
      toast.error((e as Error).message || "Generation failed");
    } finally {
      setLoading(false);
    }
  };

  const runExtract = async () => {
    if (!project) return;
    setExtracting(true);
    try {
      const shorts = await extract({ data: { title: project.movieTitle, script: scriptText(project.recap) } });
      const p = { ...project, shorts: [...project.shorts, ...shorts] };
      saveProject(p);
      setProject(p);
      setActive(project.shorts.length + 1);
      toast.success(`${shorts.length} Shorts extracted`);
    } catch (e) {
      toast.error((e as Error).message || "Extraction failed");
    } finally {
      setExtracting(false);
    }
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    const t = await f.text();
    setSource(f.name.endsWith(".srt") ? stripSrt(t) : t);
    toast.success(`Loaded ${f.name}`);
  };

  const recap: Recap | undefined = project ? (active === 0 ? project.recap : project.shorts[active - 1]) : undefined;

  return (
    <div className="grid min-h-screen lg:grid-cols-[340px_1fr]">
      {/* Controls */}
      <section className="border-b border-border bg-card/40 p-5 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Studio</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">New recap</h1>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-[1fr_84px] gap-2">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Movie title</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Coherence" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Year</label>
              <Input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} placeholder="2013" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Format</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["long", "Long-Form", "8–15 min · YouTube"],
                  ["short", "Shorts", "30–60s · TikTok"],
                ] as const
              ).map(([m, l, d]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    mode === m ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"
                  }`}
                >
                  <div className="text-sm font-semibold">{l}</div>
                  <div className="text-xs text-muted-foreground">{d}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-muted-foreground">Plot / subtitles (optional)</label>
              <label className="flex cursor-pointer items-center gap-1 text-xs text-primary hover:underline">
                <Upload className="h-3 w-3" /> .srt / .txt
                <input type="file" accept=".srt,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            </div>
            <Textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              rows={7}
              placeholder="Paste a plot summary or subtitle text for a more accurate recap…"
              className="font-mono text-xs"
            />
            {source && <p className="mt-1 text-xs text-muted-foreground">{wordCount(source).toLocaleString()} words loaded</p>}
          </div>

          <Button className="w-full" size="lg" onClick={run} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            {loading ? (mode === "long" ? "Writing full recap… (~1 min)" : "Writing short…") : "Generate Recap"}
          </Button>
        </div>
      </section>

      {/* Output */}
      <section className="min-w-0 p-5 md:p-8">
        {!recap ? (
          <div className="flex h-full min-h-[60vh] flex-col items-center justify-center text-center text-muted-foreground">
            {loading ? (
              <>
                <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
                <p>Breaking down the story into scenes…</p>
              </>
            ) : (
              <>
                <FileText className="mb-4 h-10 w-10 opacity-40" />
                <p className="font-display text-xl text-foreground">Your script and cut guide appear here</p>
                <p className="mt-1 text-sm">Pick a film from Discover, or type a title and hit Generate.</p>
              </>
            )}
          </div>
        ) : (
          <Output
            project={project!}
            recap={recap}
            active={active}
            setActive={setActive}
            onExtract={runExtract}
            extracting={extracting}
          />
        )}
      </section>
    </div>
  );
}

function Output({
  project,
  recap,
  active,
  setActive,
  onExtract,
  extracting,
}: {
  project: Project;
  recap: Recap;
  active: number;
  setActive: (n: number) => void;
  onExtract: () => void;
  extracting: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [autoEditorOpen, setAutoEditorOpen] = useState(false);
  const script = scriptText(recap);
  const words = wordCount(script);
  const slug = project.movieTitle.toLowerCase().replace(/\W+/g, "-");

  const copy = async () => {
    await navigator.clipboard.writeText(script);
    setCopied(true);
    toast.success("Script copied — paste into your voice generator");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight">
            {project.movieTitle} {project.year && <span className="text-muted-foreground">({project.year})</span>}
          </h2>
          <div className="mt-2 flex flex-wrap gap-4 font-mono text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Type className="h-3.5 w-3.5" /> {words.toLocaleString()} words
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> ~{readTime(words)} read
            </span>
            <span>{recap.scenes.length} scenes</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={copy}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy Script for Voiceover
          </Button>
          <Button variant="secondary" onClick={() => download(`${slug}.md`, toMarkdown(project.movieTitle, project.recap, project.shorts))}>
            <Download className="h-4 w-4" /> .md
          </Button>
          <Button variant="secondary" onClick={() => download(`${slug}-script.txt`, script, "text/plain")}>
            <Download className="h-4 w-4" /> .txt
          </Button>
          <Button variant="secondary" onClick={() => setAutoEditorOpen(true)}>
            <Clapperboard className="h-4 w-4" /> Auto-Editor
          </Button>
        </div>
      </div>

      <AutoEditorModal
        open={autoEditorOpen}
        onOpenChange={setAutoEditorOpen}
        project={project}
        recap={recap}
      />

      {(project.mode === "long" || project.shorts.length > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <VariantChip on={active === 0} onClick={() => setActive(0)}>
            {project.mode === "long" ? "Long-Form" : "Short"}
          </VariantChip>
          {project.shorts.map((s, i) => (
            <VariantChip key={i} on={active === i + 1} onClick={() => setActive(i + 1)}>
              Short {i + 1}
              {s.label ? ` · ${s.label}` : ""}
            </VariantChip>
          ))}
          {project.mode === "long" && (
            <Button size="sm" variant="outline" onClick={onExtract} disabled={extracting}>
              {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Scissors className="h-3.5 w-3.5" />}
              Extract Shorts
            </Button>
          )}
        </div>
      )}

      <Tabs defaultValue="script" className="mt-6">
        <TabsList>
          <TabsTrigger value="script">Script & Cut Guide</TabsTrigger>
          <TabsTrigger value="package">YouTube Packaging</TabsTrigger>
        </TabsList>

        <TabsContent value="script" className="mt-4">
          <div className="hidden grid-cols-[1fr_minmax(260px,0.8fr)] gap-4 px-4 pb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground md:grid">
            <span>Narration</span>
            <span>Cut guide</span>
          </div>
          <div className="space-y-3">
            {recap.scenes.map((s, i) => {
              const newChapter = i === 0 || recap.scenes[i - 1]?.chapter !== s.chapter;
              return (
                <div key={i}>
                  {newChapter && (
                    <div className="mb-2 mt-4 font-display text-sm font-bold uppercase tracking-wider text-primary">{s.chapter}</div>
                  )}
                  <div className="grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[1fr_minmax(260px,0.8fr)]">
                    <div className="flex gap-3 p-4">
                      <span className="font-mono text-xs text-muted-foreground">{String(s.n).padStart(2, "0")}</span>
                      <p className="text-[15px] leading-relaxed">{s.narration}</p>
                    </div>
                    <div className="border-t border-border bg-muted/40 p-4 md:border-l md:border-t-0">
                      <div className="mb-2 flex flex-wrap gap-2 font-mono text-xs">
                        <Badge variant="outline" className="font-mono">⏱ {s.timecode}</Badge>
                        <Badge variant="outline" className="font-mono">✂ {s.duration}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{s.visual}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="package" className="mt-4 space-y-6">
          <Block title="Title ideas">
            <ul className="space-y-2">
              {recap.titles.map((t) => (
                <CopyRow key={t} text={t} />
              ))}
            </ul>
          </Block>
          <Block title="SEO description" copyText={recap.description}>
            <pre className="whitespace-pre-wrap font-sans text-sm text-muted-foreground">{recap.description}</pre>
          </Block>
          <Block title="Tags" copyText={recap.tags.join(", ")}>
            <div className="flex flex-wrap gap-2">
              {recap.tags.map((t) => (
                <Badge key={t} variant="secondary">{t}</Badge>
              ))}
            </div>
          </Block>
          <Block title="Hashtags" copyText={recap.hashtags.join(" ")}>
            <p className="font-mono text-sm text-primary">{recap.hashtags.join(" ")}</p>
          </Block>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function VariantChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`max-w-[260px] truncate rounded-md border px-3 py-1.5 text-xs font-medium ${
        on ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Block({ title, copyText, children }: { title: string; copyText?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display font-bold">{title}</h3>
        {copyText && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              navigator.clipboard.writeText(copyText);
              toast.success("Copied");
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
        )}
      </div>
      {children}
    </div>
  );
}

function AutoEditorModal({
  open,
  onOpenChange,
  project,
  recap,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  project: Project;
  recap: Recap;
}) {
  const [cfg, setCfg] = useState<AutoEditorConfig>(DEFAULT_CONFIG);
  const slug = project.movieTitle.toLowerCase().replace(/\W+/g, "-");
  const contract = JSON.stringify(buildContract(project.id, project.movieTitle, recap, cfg), null, 2);

  const copyScript = async () => {
    await navigator.clipboard.writeText(AUTO_EDITOR_PY);
    toast.success("auto_editor.py copied to clipboard");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Clapperboard className="h-5 w-5 text-primary" /> Auto-Editor Pipeline
          </DialogTitle>
          <DialogDescription>
            Export a JSON contract for the Python auto-editor, which cuts the source movie, layers your voiceovers and
            ducks the BGM — then renders 16:9 and 9:16 masters.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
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
              <Button onClick={() => download(`${slug}-recap_contract.json`, contract, "application/json")}>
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
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CopyRow({ text }: { text: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2 text-sm">
      <span>{text}</span>
      <button
        className="text-muted-foreground hover:text-primary"
        onClick={() => {
          navigator.clipboard.writeText(text);
          toast.success("Title copied");
        }}
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
