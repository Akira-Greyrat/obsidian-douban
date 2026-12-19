import type { DoubanSearchResult, DoubanSubjectDetail } from "../types";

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

export function parseSearchResults(raw: unknown): DoubanSearchResult[] {
  if (!Array.isArray(raw)) return [];
  const results: DoubanSearchResult[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    if (typeof entry.id !== "string" || typeof entry.title !== "string") continue;
    if (typeof entry.type === "string" && entry.type !== "movie") continue;
    const id = entry.id.trim();
    const title = entry.title.trim();
    if (!id || !title) continue;
    results.push({
      id,
      title,
      subtitle: asString(entry.sub_title),
      year: asString(entry.year),
      episode: asString(entry.episode),
      poster: asString(entry.img),
      url: `https://movie.douban.com/subject/${id}/`,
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
    if (entry.target_type !== "movie" && entry.target_type !== "tv") continue;
    const target = isRecord(entry.target) ? entry.target : null;
    if (!target) continue;
    const idRaw = typeof target.id === "number" ? String(target.id) : target.id;
    const id = asString(idRaw);
    const title = asString(target.title);
    if (!id || !title) continue;
    results.push({
      id,
      title,
      subtitle: asString(target.card_subtitle),
      year: asString(target.year),
      episode: null,
      poster: asString(target.cover_url),
      url: `https://movie.douban.com/subject/${id}/`,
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

  return {
    doubanId,
    type: raw.type === "movie" ? "movie" : "tv",
    title,
    originalTitle: asString(raw.original_title),
    year: asString(raw.year),
    score,
    genres: asStringArray(raw.genres),
    datePublished: datePublished ?? null,
    director: people(raw.directors),
    actor: people(raw.actors),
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

export function parseDoubanInput(raw: string): { kind: "id"; id: string } | { kind: "query"; query: string } {
  const trimmed = raw.trim();
  if (/^\d{5,}$/.test(trimmed)) return { kind: "id", id: trimmed };
  const match = /douban\.com\/(?:[a-z]+\/)?subject\/(\d+)/.exec(trimmed);
  if (match) return { kind: "id", id: match[1] };
  return { kind: "query", query: trimmed };
}
