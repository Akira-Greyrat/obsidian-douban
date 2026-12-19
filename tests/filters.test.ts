import { describe, expect, it } from "vitest";
import type { TeleplayItem } from "../src/types";
import {
  DEFAULT_FILTER,
  applyFilterState,
  collectFacets,
  countByCategory,
  countByState,
  filterItems,
  sortItems,
} from "../src/data/filters";

function item(partial: Partial<TeleplayItem>): TeleplayItem {
  return {
    path: "500-Template/teleplay/x.md",
    basename: "x",
    title: "x",
    category: "tv",
    originalTitle: null,
    aliases: [],
    doubanId: null,
    url: null,
    state: null,
    startDate: null,
    finishDate: null,
    addedDate: null,
    watchedEpisode: null,
    myRating: null,
    doubanScore: null,
    episode: null,
    datePublished: null,
    genres: [],
    countries: [],
    time: null,
    desc: null,
    director: [],
    actor: [],
    author: [],
    collectionDate: null,
    createTime: null,
    coverSrc: null,
    ...partial,
  };
}

const a = item({
  path: "a",
  title: "孤独摇滚！",
  category: "anime",
  addedDate: "2026-03-01",
  originalTitle: "ぼっち・ざ・ろっく！",
  aliases: ["Bocchi"],
  state: "collect",
  startDate: "2026-01-01",
  finishDate: "2026-03-01",
  myRating: 5,
  genres: ["动画", "音乐"],
  countries: ["日本"],
  createTime: "2026-03-02 10:00:00",
});
const b = item({
  path: "b",
  title: "0.5的男人",
  addedDate: "2026-12-01",
  originalTitle: "0.5の男",
  state: "do",
  startDate: "2026-12-01",
  genres: ["剧情"],
  countries: ["日本"],
  createTime: "2026-12-02 10:00:00",
});
const c = item({
  path: "c",
  title: "漫长的季节",
  state: "wish",
  genres: ["剧情", "悬疑"],
  countries: ["中国大陆"],
  createTime: "2026-12-03 10:00:00",
});
const d = item({ path: "d", title: "未分类条目", state: null, genres: ["剧情"] });

const data = [a, b, c, d];
const paths = (items: TeleplayItem[]) => items.map((x) => x.path);

describe("filterItems", () => {
  it("matches aliases case-insensitively", () => {
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, query: "bocchi" }))).toEqual(["a"]);
  });
  it("matches titles by substring, including dotted titles", () => {
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, query: "0.5" }))).toEqual(["b"]);
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, query: "摇滚" }))).toEqual(["a"]);
  });
  it("treats blank query as no filter", () => {
    expect(filterItems(data, { ...DEFAULT_FILTER, query: "   " })).toHaveLength(4);
  });
  it("does not search genre text", () => {
    expect(filterItems(data, { ...DEFAULT_FILTER, query: "剧情" })).toEqual([]);
  });
  it("filters by state", () => {
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, state: "do" }))).toEqual(["b"]);
    expect(filterItems(data, { ...DEFAULT_FILTER, state: "all" })).toHaveLength(4);
  });
  it("filters by media category", () => {
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, category: "anime" }))).toEqual(["a"]);
    expect(filterItems(data, { ...DEFAULT_FILTER, category: "all" })).toHaveLength(4);
    expect(filterItems(data, { ...DEFAULT_FILTER, category: "book" })).toEqual([]);
  });
  it("filters by genre and country", () => {
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, genre: "剧情" }))).toEqual(["b", "c", "d"]);
    expect(paths(filterItems(data, { ...DEFAULT_FILTER, country: "日本" }))).toEqual(["a", "b"]);
  });
});

describe("compound filters", () => {
  it("supports category + state together, e.g. wish + movie", () => {
    const list = [
      item({ path: "e", title: "想看电影", category: "movie", state: "wish" }),
      item({ path: "f", title: "在追电影", category: "movie", state: "do" }),
      item({ path: "g", title: "想看书", category: "book", state: "wish" }),
    ];
    expect(paths(filterItems(list, { ...DEFAULT_FILTER, state: "wish", category: "movie" }))).toEqual(["e"]);
    expect(paths(filterItems(list, { ...DEFAULT_FILTER, state: "wish", category: "all" }))).toEqual(["e", "g"]);
    expect(paths(filterItems(list, { ...DEFAULT_FILTER, state: "all", category: "movie" }))).toEqual(["e", "f"]);
  });
});

describe("sortItems", () => {
  it("sorts by startDate with missing values last in both directions", () => {
    expect(paths(sortItems(data, "startDate", "desc"))).toEqual(["b", "a", "c", "d"]);
    expect(paths(sortItems(data, "startDate", "asc"))).toEqual(["a", "b", "c", "d"]);
  });
  it("sorts by myRating with missing values last", () => {
    expect(paths(sortItems(data, "myRating", "desc"))[0]).toBe("a");
    expect(paths(sortItems(data, "myRating", "desc")).slice(1)).toEqual(["b", "c", "d"]);
  });
  it("sorts by addedDate with missing values last", () => {
    expect(paths(sortItems(data, "addedDate", "desc"))).toEqual(["b", "a", "c", "d"]);
  });
  it("sorts titles ascending, digits before Chinese", () => {
    expect(paths(sortItems(data, "title", "asc"))[0]).toBe("b");
  });
});

describe("applyFilterState", () => {
  it("does not mutate the input array", () => {
    const before = paths(data);
    applyFilterState(data, { ...DEFAULT_FILTER, state: "do" });
    expect(paths(data)).toEqual(before);
  });
});

describe("countByState", () => {
  it("counts each state and the total", () => {
    expect(countByState(data)).toEqual({ all: 4, wish: 1, do: 1, collect: 1 });
  });
});

describe("countByCategory", () => {
  it("counts each media category and the total", () => {
    expect(countByCategory(data)).toEqual({ all: 4, movie: 0, tv: 3, anime: 1, book: 0 });
  });
});

describe("collectFacets", () => {
  const facets = collectFacets(data);
  const zh = (x: string, y: string) => x.localeCompare(y, "zh-Hans-CN");
  it("collects unique sorted genres", () => {
    expect(facets.genres).toHaveLength(4);
    expect([...facets.genres].sort()).toEqual(["动画", "剧情", "悬疑", "音乐"].sort());
    expect(facets.genres).toEqual(["动画", "剧情", "悬疑", "音乐"].sort(zh));
  });
  it("collects unique sorted countries", () => {
    expect(facets.countries).toHaveLength(2);
    expect([...facets.countries].sort()).toEqual(["日本", "中国大陆"].sort());
    expect(facets.countries).toEqual(["日本", "中国大陆"].sort(zh));
  });
});
