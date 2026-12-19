import type { DoubanSearchResult, DoubanSubjectDetail, MediaCategory } from "../types";
import { isAnimeGenre } from "../data/category";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function asString(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === "string")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function subjectUrl(kind: "movie" | "book", id: string): string {
  return kind === "book"
    ? `https://book.douban.com/subject/${id}/`
    : `https://movie.douban.com/subject/${id}/`;
}

export function parseSearchResults(raw: unknown): DoubanSearchResult[] {
  if (!Array.isArray(raw)) return [];
  const results: DoubanSearchResult[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    if (typeof entry.id !== "string" || typeof entry.title !== "string") continue;
    if (typeof entry.type === "string" && entry.type !== "movie" && entry.type !== "book") continue;
    const id = entry.id.trim();
    const title = entry.title.trim();
    if (!id || !title) continue;
    const isBook = entry.type === "book";
    const episode = asString(entry.episode);
    const category: MediaCategory = isBook ? "book" : episode ? "tv" : "movie";
    results.push({
      id,
      title,
      category,
      subtitle: asString(entry.sub_title),
      year: asString(entry.year),
      episode,
      poster: asString(entry.img),
      url: subjectUrl(isBook ? "book" : "movie", id),
    });
  }
  return results;
}

export function parseRexxarSearch(raw: unknown): DoubanSearchResult[] {
  if (!isRecord(raw)) return [];
  const subjects = isRecord(raw.subjects) ? raw.subjects : null;
  const items = subjects && Array.isArray(subjects.items) ? subjects.items : [];
  const results: DoubanSearchResult[] = [];
  for (const entry of items) {
    if (!isRecord(entry)) continue;
    const targetType = entry.target_type;
    if (targetType !== "movie" && targetType !== "tv" && targetType !== "book") continue;
    const target = isRecord(entry.target) ? entry.target : null;
    if (!target) continue;
    const idRaw = typeof target.id === "number" ? String(target.id) : target.id;
    const id = asString(idRaw);
    const title = asString(target.title);
    if (!id || !title) continue;
    const subtitle = asString(target.card_subtitle);
    let category: MediaCategory;
    if (targetType === "book") category = "book";
    else if (targetType === "movie") category = "movie";
    else category = isAnimeGenre([subtitle ?? ""]) ? "anime" : "tv";
    results.push({
      id,
      title,
      category,
      subtitle,
      year: asString(target.year),
      episode: null,
      poster: asString(target.cover_url),
      url: subjectUrl(category === "book" ? "book" : "movie", id),
    });
  }
  return results;
}

export function mapRexxarSubject(raw: unknown): DoubanSubjectDetail {
  if (!isRecord(raw)) throw new Error("豆瓣返回的数据不完整");
  const idRaw = typeof raw.id === "number" ? String(raw.id) : raw.id;
  const doubanId = asString(idRaw);
  const title = asString(raw.title);
  if (!doubanId || !title) throw new Error("豆瓣返回的数据不完整");

  const rating = isRecord(raw.rating) ? raw.rating : {};
  const score = typeof rating.value === "number" && Number.isFinite(rating.value) && rating.value > 0 ? rating.value : null;

  const pic = isRecord(raw.pic) ? raw.pic : {};
  const posterUrl = asString(pic.large) ?? asString(pic.normal);

  const pubdate = asStringArray(raw.pubdate);
  const dateMatch = pubdate[0] ? /^(\d{4}-\d{2}-\d{2})/.exec(pubdate[0]) : null;
  const datePublished = dateMatch ? dateMatch[1] : asString(raw.year);

  const episodeRaw = typeof raw.episodes_count === "number" && Number.isFinite(raw.episodes_count) ? raw.episodes_count : 0;
  const episodeCount = episodeRaw > 0 ? episodeRaw : null;

  const intro = typeof raw.intro === "string" ? raw.intro.replace(/\s*\n\s*/g, " ").trim() : "";
  const people = (v: unknown): string[] =>
    Array.isArray(v)
      ? v
          .filter(isRecord)
          .map((p) => asString(p.name))
          .filter((x): x is string => x !== null)
      : [];

  const genres = asStringArray(raw.genres);
  const isMovie = raw.type === "movie";
  const category: MediaCategory = isMovie ? "movie" : isAnimeGenre(genres) ? "anime" : "tv";

  return {
    doubanId,
    category,
    type: isMovie ? "movie" : "tv",
    title,
    originalTitle: asString(raw.original_title),
    year: asString(raw.year),
    score,
    genres,
    datePublished: datePublished ?? null,
    director: people(raw.directors),
    actor: people(raw.actors),
    author: [],
    aliases: asStringArray(raw.aka),
    countries: asStringArray(raw.countries),
    languages: asStringArray(raw.languages),
    durations: asStringArray(raw.durations),
    episodeCount,
    desc: intro.length > 0 ? intro : null,
    url: asString(raw.url) ?? `https://movie.douban.com/subject/${doubanId}/`,
    posterUrl,
  };
}

export function mapRexxarBook(raw: unknown): DoubanSubjectDetail {
  if (!isRecord(raw)) throw new Error("豆瓣返回的数据不完整");
  const idRaw = typeof raw.id === "number" ? String(raw.id) : raw.id;
  const doubanId = asString(idRaw);
  const title = asString(raw.title);
  if (!doubanId || !title) throw new Error("豆瓣返回的数据不完整");

  const rating = isRecord(raw.rating) ? raw.rating : {};
  const score = typeof rating.value === "number" && Number.isFinite(rating.value) && rating.value > 0 ? rating.value : null;

  const pic = isRecord(raw.pic) ? raw.pic : {};
  const posterUrl = asString(pic.large) ?? asString(pic.normal) ?? asString(raw.cover_url);

  const subtitle = Array.isArray(raw.subtitle)
    ? asStringArray(raw.subtitle)
    : typeof raw.subtitle === "string"
      ? asStringArray([raw.subtitle])
      : [];
  const pubdate = asStringArray(raw.pubdate);
  const datePublished = pubdate[0] ?? null;
  const yearMatch = datePublished ? /^(\d{4})/.exec(datePublished) : null;
  const intro = typeof raw.intro === "string" ? raw.intro.replace(/\s*\n\s*/g, " ").trim() : "";

  return {
    doubanId,
    category: "book",
    type: "book",
    title,
    originalTitle: subtitle.length > 0 ? subtitle.join(" / ") : null,
    year: yearMatch ? yearMatch[1] : null,
    score,
    genres: [],
    datePublished,
    director: [],
    actor: [],
    author: asStringArray(raw.author),
    aliases: [],
    countries: [],
    languages: [],
    durations: [],
    episodeCount: null,
    desc: intro.length > 0 ? intro : null,
    url: asString(raw.url) ?? `https://book.douban.com/subject/${doubanId}/`,
    posterUrl,
  };
}

export function parseDoubanInput(raw: string): { kind: "id"; id: string } | { kind: "query"; query: string } {
  const trimmed = raw.trim();
  if (/^\d{5,}$/.test(trimmed)) return { kind: "id", id: trimmed };
  const match = /douban\.com\/(?:[a-z]+\/)?subject\/(\d+)/.exec(trimmed);
  if (match) return { kind: "id", id: match[1] };
  return { kind: "query", query: trimmed };
}
