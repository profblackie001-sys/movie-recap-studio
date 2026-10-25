import type { Movie } from "./types";

const BASE = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/w342";

const GENRES: Record<number, string> = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary",
  18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music",
  9648: "Mystery", 10749: "Romance", 878: "Sci-Fi", 10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
};

interface TmdbMovie {
  id: number;
  title: string;
  release_date?: string;
  genre_ids?: number[];
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  poster_path?: string | null;
}

/** Category → TMDB endpoint + params. */
const CATEGORY_QUERIES: Record<string, { path: string; params: Record<string, string> }> = {
  Trending: { path: "/trending/movie/week", params: {} },
  "Hidden Gems": {
    path: "/discover/movie",
    params: { sort_by: "vote_average.desc", "vote_count.gte": "300", "vote_count.lte": "3000", with_genres: "53|9648|80" },
  },
  "High-Concept Thrillers": {
    path: "/discover/movie",
    params: { sort_by: "popularity.desc", with_genres: "53,9648", "vote_count.gte": "200" },
  },
  Survival: {
    path: "/discover/movie",
    params: { sort_by: "popularity.desc", with_keywords: "10349", "vote_count.gte": "100" },
  },
  "Cult Classics": {
    path: "/discover/movie",
    params: { sort_by: "vote_average.desc", "vote_count.gte": "1500", "primary_release_date.lte": "2005-12-31" },
  },
  "Mind-Bending Sci-Fi": {
    path: "/discover/movie",
    params: { sort_by: "popularity.desc", with_genres: "878", "vote_count.gte": "300" },
  },
};

async function tmdb(path: string, params: Record<string, string>): Promise<TmdbMovie[]> {
  const key = process.env["TMDB_API_KEY"];
  if (!key) throw new Error("TMDB key is not configured");
  const url = new URL(BASE + path);
  url.searchParams.set("api_key", key);
  url.searchParams.set("language", "en-US");
  url.searchParams.set("include_adult", "false");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url);
  if (!res.ok) {
    console.error("TMDB error", res.status, await res.text().catch(() => ""));
    throw new Error("Movie database is unavailable right now");
  }
  const json = (await res.json()) as { results?: TmdbMovie[] };
  return json.results ?? [];
}

const RECAP_GENRES = new Set([53, 9648, 80, 27, 878, 28]);

/** Heuristic recap-potential score from rating, popularity and twist-friendly genres. */
export function recapScore(m: TmdbMovie): number {
  const rating = (m.vote_average ?? 0) * 6; // up to 60
  const genreBoost = (m.genre_ids ?? []).filter((g) => RECAP_GENRES.has(g)).length * 8; // up to ~24
  const pop = Math.min(16, Math.log10((m.popularity ?? 1) + 1) * 6);
  return Math.max(20, Math.min(99, Math.round(rating + genreBoost + pop)));
}

function hookFor(genres: string[]): string {
  if (genres.includes("Thriller") || genres.includes("Mystery")) return "Twist-driven plot keeps viewers guessing to the last minute.";
  if (genres.includes("Horror")) return "Escalating dread and shock moments built for retention.";
  if (genres.includes("Sci-Fi")) return "High-concept premise that's instantly explainable in a hook.";
  if (genres.includes("Crime")) return "Clear stakes and a cat-and-mouse arc perfect for narration.";
  if (genres.includes("Action")) return "Big set pieces give you strong visual cut points.";
  return "Strong emotional arc with clear beats for chaptered narration.";
}

function toMovie(m: TmdbMovie, category?: string): Movie {
  const genres = (m.genre_ids ?? []).map((g) => GENRES[g]).filter((g): g is string => !!g).slice(0, 3);
  return {
    title: m.title,
    year: m.release_date ? Number(m.release_date.slice(0, 4)) : 0,
    genres,
    plot: m.overview || "No synopsis available yet.",
    score: recapScore(m),
    hook: hookFor(genres),
    posterUrl: m.poster_path ? IMG + m.poster_path : undefined,
    tmdbId: m.id,
    ...(category ? { category } : {}),
  };
}

export async function searchMovies(query: string): Promise<Movie[]> {
  const res = await tmdb("/search/movie", { query });
  return res.slice(0, 12).map((m) => toMovie(m));
}

export async function categoryMovies(category: string): Promise<Movie[]> {
  const q = CATEGORY_QUERIES[category] ?? CATEGORY_QUERIES["Trending"]!;
  const res = await tmdb(q.path, q.params);
  return res.slice(0, 12).map((m) => toMovie(m, category));
}
