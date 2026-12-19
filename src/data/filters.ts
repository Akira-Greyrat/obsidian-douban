import type { MediaCategory, TeleplayItem } from "../types";

export const TELEPLAY_STATE_FILTERS = ["all", "wish", "do", "collect"] as const;
export type StateFilter = (typeof TELEPLAY_STATE_FILTERS)[number];

export type SortKey = "startDate" | "finishDate" | "myRating" | "title" | "addedDate";
export type SortDir = "asc" | "desc";

export type CategoryFilter = MediaCategory | "all" | "watching";

export interface FilterState {
  query: string;
  state: StateFilter;
  category: CategoryFilter;
  genre: string | null;
  country: string | null;
  sortKey: SortKey;
  sortDir: SortDir;
}

export const DEFAULT_FILTER: FilterState = {
  query: "",
  state: "all",
  category: "all",
  genre: null,
  country: null,
  sortKey: "startDate",
  sortDir: "desc",
};

export function filterItems(items: TeleplayItem[], f: FilterState): TeleplayItem[] {
  const q = f.query.trim().toLowerCase();
  return items.filter((item) => {
    if (q) {
      const haystack = [item.title, item.originalTitle ?? "", ...item.aliases].join("\n").toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (f.state !== "all" && item.state !== f.state) return false;
    if (f.category === "watching") {
      if (item.state !== "do") return false;
    } else if (f.category !== "all" && item.category !== f.category) {
      return false;
    }
    if (f.genre !== null && !item.genres.includes(f.genre)) return false;
    if (f.country !== null && !item.countries.includes(f.country)) return false;
    return true;
  });
}

function sortValue(item: TeleplayItem, key: SortKey): string | number | null | undefined {
  switch (key) {
    case "startDate":
      return item.startDate;
    case "finishDate":
      return item.finishDate;
    case "myRating":
      return item.myRating;
    case "title":
      return item.title;
    case "addedDate":
      return item.addedDate;
  }
}

function isEmptyValue(v: string | number | null | undefined): boolean {
  return v === null || v === undefined || v === "";
}

export function sortItems(items: TeleplayItem[], key: SortKey, dir: SortDir): TeleplayItem[] {
  const factor = dir === "asc" ? 1 : -1;
  return [...items].sort((x, y) => {
    const vx = sortValue(x, key);
    const vy = sortValue(y, key);
    const ex = isEmptyValue(vx);
    const ey = isEmptyValue(vy);
    if (ex && ey) return 0;
    if (ex) return 1;
    if (ey) return -1;
    let cmp: number;
    if (key === "title") {
      cmp = String(vx).localeCompare(String(vy), "zh-Hans-CN");
    } else if (key === "myRating") {
      cmp = Number(vx) - Number(vy);
    } else {
      cmp = String(vx) < String(vy) ? -1 : String(vx) > String(vy) ? 1 : 0;
    }
    return cmp * factor;
  });
}

export function applyFilterState(items: TeleplayItem[], f: FilterState): TeleplayItem[] {
  return sortItems(filterItems(items, f), f.sortKey, f.sortDir);
}

export function countByState(items: TeleplayItem[]): Record<StateFilter, number> {
  const counts: Record<StateFilter, number> = { all: items.length, wish: 0, do: 0, collect: 0 };
  for (const item of items) {
    if (item.state) counts[item.state] += 1;
  }
  return counts;
}

export function countByCategory(items: TeleplayItem[]): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = { all: items.length, watching: 0, movie: 0, tv: 0, anime: 0, book: 0 };
  for (const item of items) {
    counts[item.category] += 1;
    if (item.state === "do") counts.watching += 1;
  }
  return counts;
}

export function collectFacets(items: TeleplayItem[]): { genres: string[]; countries: string[] } {
  const genres = new Set<string>();
  const countries = new Set<string>();
  for (const item of items) {
    for (const g of item.genres) genres.add(g);
    for (const c of item.countries) countries.add(c);
  }
  const zh = (x: string, y: string) => x.localeCompare(y, "zh-Hans-CN");
  return {
    genres: [...genres].sort(zh),
    countries: [...countries].sort(zh),
  };
}
