import type { DoubanSubjectDetail, MediaCategory, TeleplayItem, TeleplayState } from "../types";
import type { CustomEntryInput } from "./custom";
import { categoryToFrontmatterType, inferCategory } from "./category";
import { normalizeDate, normalizeState, starsFromScore } from "./status";

export type NoteDirKind = "movie" | "teleplay" | "book";

function dateFromCreateTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const head = value.trim().slice(0, 10);
  return normalizeDate(head);
}

export type FrontmatterValue = string | number | string[] | null;

const PLAIN_SCALAR_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._()（）\-/·]*$/u;
const NON_STRING_SCALAR_RE = /^(?:[-+]?(?:\d+\.?\d*|\.\d+)|true|false|null|~|yes|no|on|off|\d{4}-\d{2}-\d{2}.*)$/i;

function serializeScalar(value: string | number): string {
  if (typeof value === "number") return String(value);
  if (value === "") return '""';
  if (PLAIN_SCALAR_RE.test(value) && !value.endsWith(" ") && !NON_STRING_SCALAR_RE.test(value)) return value;
  return JSON.stringify(value);
}

export function serializeFrontmatter(fields: Record<string, FrontmatterValue>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === null) {
      lines.push(`${key}:`);
    } else if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${key}: []`);
      } else {
        lines.push(`${key}:`);
        for (const entry of value) lines.push(`  - ${serializeScalar(entry)}`);
      }
    } else {
      lines.push(`${key}: ${serializeScalar(value)}`);
    }
  }
  return `---\n${lines.join("\n")}\n---\n`;
}

function strOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((x): x is string => typeof x === "string")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? [trimmed] : [];
  }
  return [];
}

function numberOrNull(value: unknown, min: number, max: number): number | null {
  let n: number;
  if (typeof value === "number") {
    n = value;
  } else if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())) {
    n = Number(value.trim());
  } else {
    return null;
  }
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function integerOrNull(value: unknown, min: number, max: number): number | null {
  const n = numberOrNull(value, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
}

export function sameDoubanId(a: unknown, b: string): boolean {
  if (a === null || a === undefined) return false;
  return String(a).trim() === b.trim();
}

export function itemFromNote(
  file: { path: string; basename: string },
  fm: Record<string, unknown>,
  coverSrc: string | null,
  dir: NoteDirKind,
): TeleplayItem {
  const genres = stringArray(fm.genre);
  const doubanIdRaw = fm.doubanId;
  const doubanId =
    typeof doubanIdRaw === "string" || typeof doubanIdRaw === "number"
      ? String(doubanIdRaw).trim() || null
      : null;

  return {
    path: file.path,
    basename: file.basename,
    title: strOrNull(fm.title) ?? file.basename,
    category: inferCategory({ fmCategory: fm.category, type: fm.type, genres, dir }),
    originalTitle: strOrNull(fm.originalTitle),
    aliases: stringArray(fm.aliases),
    doubanId,
    url: strOrNull(fm.url),
    state: normalizeState(fm.state),
    startDate: normalizeDate(fm.startDate),
    finishDate: normalizeDate(fm.finishDate),
    addedDate: normalizeDate(fm.addedDate) ?? dateFromCreateTime(fm.createTime),
    watchedEpisode: integerOrNull(fm.watchedEpisode, 1, 100000),
    myRating: integerOrNull(fm.myRating, 1, 5),
    doubanScore: numberOrNull(fm.score, 0, 10),
    episode: integerOrNull(fm.episode, 1, 100000),
    datePublished: strOrNull(fm.datePublished),
    genres,
    countries: stringArray(fm.country),
    time: strOrNull(fm.time),
    desc: strOrNull(fm.desc),
    director: stringArray(fm.director),
    actor: stringArray(fm.actor),
    author: stringArray(fm.author),
    collectionDate: strOrNull(fm.collectionDate),
    createTime: strOrNull(fm.createTime),
    coverSrc,
  };
}

export function buildImportedFields(
  detail: DoubanSubjectDetail,
  opts: {
    category: MediaCategory;
    state: TeleplayState;
    startDate: string | null;
    finishDate: string | null;
    createTime: string;
    addedDate: string;
  },
): Record<string, FrontmatterValue> {
  return {
    doubanId: detail.doubanId,
    title: detail.title,
    type: categoryToFrontmatterType(opts.category),
    category: opts.category,
    score: detail.score,
    scoreStar: starsFromScore(detail.score),
    myRating: null,
    myRatingStar: "",
    originalTitle: detail.originalTitle,
    genre: detail.genres,
    datePublished: detail.datePublished,
    director: detail.director,
    actor: detail.actor,
    author: detail.author,
    tags: [],
    state: opts.state,
    url: detail.url,
    aliases: detail.aliases,
    country: detail.countries,
    language: detail.languages,
    IMDb: "",
    time: detail.durations.join(" / "),
    episode: detail.episodeCount,
    startDate: opts.startDate,
    finishDate: opts.finishDate,
    createTime: opts.createTime,
    addedDate: opts.addedDate,
    collectionDate: "",
    desc: detail.desc,
  };
}

export function buildCustomFields(
  input: CustomEntryInput,
  opts: {
    state: TeleplayState;
    startDate: string | null;
    finishDate: string | null;
    createTime: string;
    addedDate: string;
  },
): Record<string, FrontmatterValue> {
  return {
    title: input.title,
    type: categoryToFrontmatterType(input.category),
    category: input.category,
    score: null,
    scoreStar: "",
    myRating: null,
    myRatingStar: "",
    originalTitle: input.originalTitle,
    genre: input.genres,
    datePublished: input.year,
    director: input.director,
    actor: input.actor,
    author: input.author,
    tags: [],
    state: opts.state,
    url: "",
    aliases: [],
    country: input.countries,
    language: [],
    IMDb: "",
    time: "",
    episode: input.episodeCount,
    startDate: opts.startDate,
    finishDate: opts.finishDate,
    createTime: opts.createTime,
    addedDate: opts.addedDate,
    collectionDate: "",
    desc: input.desc,
  };
}

export function buildNoteBody(coverRelPath: string | null): string {
  if (!coverRelPath) return "Comment: \n";
  const encoded = coverRelPath
    .split("/")
    .map((segment) => (segment === "." || segment === ".." ? segment : encodeURIComponent(segment)))
    .join("/");
  return `![image](${encoded})\n\nComment: \n`;
}
