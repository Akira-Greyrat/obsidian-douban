import type { MediaCategory } from "../types";

export const MEDIA_CATEGORIES: MediaCategory[] = ["movie", "tv", "anime", "book"];

export const CATEGORY_LABELS: Record<MediaCategory, string> = {
  movie: "电影",
  tv: "剧集",
  anime: "动漫",
  book: "书籍",
};

export function normalizeCategory(raw: unknown): MediaCategory | null {
  if (raw === "movie" || raw === "tv" || raw === "anime" || raw === "book") return raw;
  return null;
}

export function isAnimeGenre(genres: string[]): boolean {
  return genres.some((g) => g.includes("动画") || g.includes("动漫"));
}

export function inferCategory(input: {
  fmCategory?: unknown;
  type?: unknown;
  genres?: string[];
  dir: "movie" | "teleplay" | "book";
}): MediaCategory {
  const explicit = normalizeCategory(input.fmCategory);
  if (explicit) return explicit;
  const type = typeof input.type === "string" ? input.type : "";
  if (type === "book") return "book";
  if (type === "movie") return "movie";
  if (input.dir === "book") return "book";
  if (input.dir === "movie") return "movie";
  if (isAnimeGenre(input.genres ?? [])) return "anime";
  return "tv";
}

export function categoryToFrontmatterType(category: MediaCategory): "movie" | "teleplay" | "book" {
  if (category === "movie") return "movie";
  if (category === "book") return "book";
  return "teleplay";
}
