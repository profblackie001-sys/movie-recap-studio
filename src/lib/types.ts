export type Mode = "long" | "short";

export interface Movie {
  title: string;
  year: number;
  genres: string[];
  plot: string;
  score: number;
  hook: string;
  category?: string;
  posterUrl?: string | undefined;
  tmdbId?: number;
}

export interface Scene {
  n: number;
  chapter: string;
  narration: string;
  visual: string;
  timecode: string;
  duration: string;
}

export interface Recap {
  mode: Mode;
  label?: string;
  scenes: Scene[];
  titles: string[];
  description: string;
  tags: string[];
  hashtags: string[];
}

export interface Project {
  id: string;
  movieTitle: string;
  year?: number | undefined;
  mode: Mode;
  recap: Recap;
  shorts: Recap[];
  createdAt: number;
  updatedAt: number;
}

export const CATEGORIES = [
  "Trending",
  "Hidden Gems",
  "High-Concept Thrillers",
  "Survival",
  "Cult Classics",
  "Mind-Bending Sci-Fi",
] as const;
