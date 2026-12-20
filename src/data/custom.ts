import type { MediaCategory } from "../types";

export interface CustomEntryForm {
  title: string;
  category: MediaCategory;
  originalTitle: string;
  year: string;
  genres: string;
  countries: string;
  director: string;
  actor: string;
  author: string;
  episode: string;
  desc: string;
}

export interface CustomEntryInput {
  title: string;
  category: MediaCategory;
  originalTitle: string;
  year: string | null;
  genres: string[];
  countries: string[];
  director: string[];
  actor: string[];
  author: string[];
  episodeCount: number | null;
  desc: string;
}

export type CustomEntryResult = { ok: true; input: CustomEntryInput } | { ok: false; error: string };

export function splitList(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,，、\n]/)) {
    const item = part.trim();
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function normalizeCustomEntry(form: CustomEntryForm): CustomEntryResult {
  const title = form.title.trim();
  if (!title) return { ok: false, error: "请填写标题" };

  const yearRaw = form.year.trim();
  if (yearRaw && !/^\d{4}$/.test(yearRaw)) {
    return { ok: false, error: "年份需为 4 位数字，如 2024" };
  }

  const isBook = form.category === "book";
  const isSeries = form.category === "tv" || form.category === "anime";

  let episodeCount: number | null = null;
  if (isSeries) {
    const epRaw = form.episode.trim();
    if (epRaw) {
      if (!/^\d+$/.test(epRaw) || Number(epRaw) < 1) {
        return { ok: false, error: "集数需为正整数" };
      }
      episodeCount = Number(epRaw);
    }
  }

  return {
    ok: true,
    input: {
      title,
      category: form.category,
      originalTitle: form.originalTitle.trim(),
      year: yearRaw || null,
      genres: splitList(form.genres),
      countries: splitList(form.countries),
      director: isBook ? [] : splitList(form.director),
      actor: isBook ? [] : splitList(form.actor),
      author: isBook ? splitList(form.author) : [],
      episodeCount,
      desc: form.desc.trim(),
    },
  };
}
