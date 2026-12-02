import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Poster } from "@/components/Poster";
import { discoverMovies } from "@/lib/recap.functions";
import { CATEGORIES, type Movie } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/discover")({
  head: () => ({
    meta: [
      { title: "Discover Recap-Worthy Movies — Recap Studio" },
      { name: "description", content: "Live TMDB picks of trending films, hidden gems and thrillers scored for recap potential." },
      { property: "og:title", content: "Discover Recap-Worthy Movies — Recap Studio" },
      { property: "og:description", content: "Live TMDB picks of trending films, hidden gems and thrillers scored for recap potential." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Discover,
});

function Discover() {
  const fetchMovies = useServerFn(discoverMovies);
  const navigate = useNavigate();
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (cat: string, q?: string) => {
      setLoading(true);
      try {
        setMovies(await fetchMovies({ data: { category: cat, query: q } }));
      } catch (e) {
        toast.error((e as Error).message || "Couldn't load movies");
      } finally {
        setLoading(false);
      }
    },
    [fetchMovies],
  );

  useEffect(() => {
    load(CATEGORIES[0]);
  }, [load]);

  const create = (m: Movie) => navigate({ to: "/studio", search: { title: m.title, year: m.year } });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Discovery Engine</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight md:text-5xl">Find your next viral recap</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Live TMDB films scored for twists, stakes and retention. One click sends a movie to the studio.
        </p>
      </header>

      <form
        className="mb-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) load(category, query.trim());
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a movie title…"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={loading}>
          Search
        </Button>
      </form>

      <div className="mb-8 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => {
              setCategory(c);
              setQuery("");
              load(c);
            }}
            className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
              c === category && !query
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-3 py-24 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" /> Scouting films…
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {movies.map((m) => (
            <article
              key={m.title + m.year}
              className="group flex gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
            >
              <Poster title={m.title} year={m.year} src={m.posterUrl} className="w-28 shrink-0 self-start" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold leading-tight">{m.title}</h3>
                  <ScoreRing score={m.score} />
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <span className="font-mono text-xs text-muted-foreground">{m.year}</span>
                  {m.genres.map((g) => (
                    <Badge key={g} variant="secondary" className="text-[10px]">
                      {g}
                    </Badge>
                  ))}
                </div>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{m.plot}</p>
                <p className="mt-2 flex gap-1.5 text-xs text-primary">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                  <span className="line-clamp-2">{m.hook}</span>
                </p>
                <Button size="sm" className="mt-3 w-full" onClick={() => create(m)}>
                  <Wand2 className="h-3.5 w-3.5" /> Create Recap
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
      style={{ background: `conic-gradient(var(--primary) ${s * 3.6}deg, var(--muted) 0)` }}
      title="Recap potential"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-card font-mono text-xs font-medium">{s}</div>
    </div>
  );
}
