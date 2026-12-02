import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, FolderOpen, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Poster } from "@/components/Poster";
import { deleteProject, download, scriptText, toMarkdown, useProjects, wordCount } from "@/lib/projects";

export const Route = createFileRoute("/_authenticated/projects")({
  head: () => ({
    meta: [
      { title: "Projects & History — Recap Studio" },
      { name: "description", content: "All your saved movie recap scripts, organized by film." },
      { property: "og:title", content: "Projects & History — Recap Studio" },
      { property: "og:description", content: "All your saved movie recap scripts, organized by film." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Projects,
});

function Projects() {
  const projects = useProjects();
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const m = new Map<string, typeof projects>();
    projects
      .filter((p) => p.movieTitle.toLowerCase().includes(q.toLowerCase()))
      .forEach((p) => {
        const k = p.movieTitle.toLowerCase();
        m.set(k, [...(m.get(k) ?? []), p]);
      });
    return [...m.values()];
  }, [projects, q]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Library</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-bold tracking-tight">Projects</h1>
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by movie…" className="pl-9" />
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Saved in this browser.</p>

      {groups.length === 0 ? (
        <div className="mt-16 text-center text-muted-foreground">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 opacity-40" />
          <p>No recaps yet.</p>
          <Button asChild className="mt-4">
            <Link to="/">Discover movies</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {groups.map((g) => (
            <section key={g[0]!.movieTitle} className="flex gap-5">
              <Poster title={g[0]!.movieTitle} year={g[0]!.year} className="hidden w-24 shrink-0 sm:flex" />
              <div className="flex-1">
                <h2 className="font-display text-xl font-bold">
                  {g[0]!.movieTitle} {g[0]!.year && <span className="text-muted-foreground">({g[0]!.year})</span>}
                </h2>
                <div className="mt-3 space-y-2">
                  {g.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <Badge variant={p.mode === "long" ? "default" : "secondary"}>
                          {p.mode === "long" ? "Long-Form" : "Short"}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {wordCount(scriptText(p.recap)).toLocaleString()} words · {p.recap.scenes.length} scenes
                          {p.shorts.length ? ` · ${p.shorts.length} shorts` : ""}
                        </span>
                        <span className="text-xs text-muted-foreground">{new Date(p.updatedAt).toLocaleString()}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button size="sm" asChild>
                          <Link to="/studio" search={{ project: p.id }}>Open</Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            download(
                              `${p.movieTitle.toLowerCase().replace(/\W+/g, "-")}.md`,
                              toMarkdown(p.movieTitle, p.recap, p.shorts),
                            )
                          }
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => confirm("Delete this recap?") && deleteProject(p.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
