import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { buildCustomFields } from "../src/data/frontmatter";
import { normalizeCustomEntry } from "../src/data/custom";
import { todayIso } from "../src/data/status";
import { createCustomEntry } from "../src/douban/import";
import type { CustomEntryInput } from "../src/data/custom";
import { createFakeApp } from "./helpers/fake-app";

const form = {
  title: "  自定义番剧  ",
  category: "anime" as const,
  originalTitle: " Custom Anime ",
  year: "2024",
  genres: "动画，奇幻、冒险",
  countries: "日本, 中国",
  director: "导演甲，导演乙",
  actor: "主演甲",
  author: "",
  episode: "12",
  desc: " 一段简介 ",
};

describe("normalizeCustomEntry", () => {
  it("trims fields, splits comma-separated lists and validates year/episode", () => {
    const res = normalizeCustomEntry(form);
    expect(res).toEqual({
      ok: true,
      input: {
        title: "自定义番剧",
        category: "anime",
        originalTitle: "Custom Anime",
        year: "2024",
        genres: ["动画", "奇幻", "冒险"],
        countries: ["日本", "中国"],
        director: ["导演甲", "导演乙"],
        actor: ["主演甲"],
        author: [],
        episodeCount: 12,
        desc: "一段简介",
      },
    });
  });

  it("rejects a missing title, a bad year and a bad episode", () => {
    expect(normalizeCustomEntry({ ...form, title: "   " })).toEqual({ ok: false, error: "请填写标题" });
    expect(normalizeCustomEntry({ ...form, year: "24" })).toEqual({ ok: false, error: "年份需为 4 位数字，如 2024" });
    expect(normalizeCustomEntry({ ...form, episode: "0" })).toEqual({ ok: false, error: "集数需为正整数" });
    expect(normalizeCustomEntry({ ...form, episode: "1.5" })).toEqual({ ok: false, error: "集数需为正整数" });
  });

  it("drops director/actor for books, author for screen media and episode for non-TV", () => {
    const book = normalizeCustomEntry({ ...form, category: "book", director: "导演甲", actor: "主演甲", author: "作者甲，作者乙", episode: "12" });
    expect(book.ok).toBe(true);
    if (!book.ok) return;
    expect(book.input.author).toEqual(["作者甲", "作者乙"]);
    expect(book.input.director).toEqual([]);
    expect(book.input.actor).toEqual([]);
    expect(book.input.episodeCount).toBeNull();

    const movie = normalizeCustomEntry({ ...form, category: "movie", episode: "12" });
    expect(movie.ok).toBe(true);
    if (movie.ok) expect(movie.input.episodeCount).toBeNull();
  });
});

describe("buildCustomFields", () => {
  const input: CustomEntryInput = {
    title: "自定义番剧",
    category: "anime",
    originalTitle: "Custom Anime",
    year: "2024",
    genres: ["动画", "奇幻"],
    countries: ["日本"],
    director: ["导演甲"],
    actor: ["主演甲"],
    author: [],
    episodeCount: 12,
    desc: "一段简介",
  };
  const opts = {
    state: "do" as const,
    startDate: "2026-12-20",
    finishDate: null,
    createTime: "2026-12-20 08:00:00",
    addedDate: "2026-12-20",
  };

  it("writes teleplay type for anime and keeps custom metadata", () => {
    const fields = buildCustomFields(input, opts);
    expect(fields.title).toBe("自定义番剧");
    expect(fields.type).toBe("teleplay");
    expect(fields.category).toBe("anime");
    expect(fields.genre).toEqual(["动画", "奇幻"]);
    expect(fields.country).toEqual(["日本"]);
    expect(fields.director).toEqual(["导演甲"]);
    expect(fields.actor).toEqual(["主演甲"]);
    expect(fields.episode).toBe(12);
    expect(fields.state).toBe("do");
    expect(fields.startDate).toBe("2026-12-20");
    expect(fields.addedDate).toBe("2026-12-20");
    expect(fields.originalTitle).toBe("Custom Anime");
    expect("doubanId" in fields).toBe(false);
  });

  it("writes type/category book and author for books", () => {
    const fields = buildCustomFields(
      { ...input, category: "book", title: "自定义书", director: [], actor: [], author: ["作者甲"], episodeCount: null },
      opts,
    );
    expect(fields.type).toBe("book");
    expect(fields.category).toBe("book");
    expect(fields.author).toEqual(["作者甲"]);
    expect(fields.episode).toBeNull();
  });
});

describe("createCustomEntry", () => {
  const opts = {
    notesDir: "500-Template/teleplay",
    movieDir: "500-Template/movie",
    bookDir: "500-Template/book",
    assetsDir: "500-Template/assets",
    defaultState: "do" as const,
    cookie: "",
  };
  const baseInput: CustomEntryInput = {
    title: "自定义番剧",
    category: "anime",
    originalTitle: "Custom Anime",
    year: "2024",
    genres: ["动画", "奇幻"],
    countries: ["日本"],
    director: ["导演甲"],
    actor: ["主演甲"],
    author: [],
    episodeCount: 12,
    desc: "一段简介",
  };

  it("creates a note in the teleplay folder with default status dates and an optional cover", async () => {
    const fake = createFakeApp();
    const res = await createCustomEntry(
      fake.app as unknown as App,
      { ...baseInput, title: "自定义:番剧?", cover: { data: new Uint8Array([1, 2, 3]).buffer, ext: "png" } },
      opts,
    );

    expect(res).toEqual({ path: "500-Template/teleplay/自定义_番剧_.md", existed: false });
    const content = fake.getContent(res.path)!;
    expect(content).toContain('title: "自定义:番剧?"');
    expect(content).toContain("category: anime");
    expect(content).toContain("type: teleplay");
    expect(content).toContain("state: do");
    expect(content).toContain(`startDate: "${todayIso()}"`);
    expect(content).toContain(`addedDate: "${todayIso()}"`);
    expect(content).not.toContain("doubanId:");
    expect(content).toContain("![image](../assets/");
    expect([...fake.entries.keys()].some((k) => k.startsWith("500-Template/assets/自定义_番剧_.png"))).toBe(true);
    expect(fake.createdFolders).toContain("500-Template/teleplay");
  });

  it("creates books in the book folder with author and no cover embed when no cover is given", async () => {
    const fake = createFakeApp();
    const res = await createCustomEntry(
      fake.app as unknown as App,
      { ...baseInput, title: "自定义书", category: "book", author: ["作者甲"], director: [], actor: [], episodeCount: null, desc: "" },
      opts,
    );

    expect(res).toEqual({ path: "500-Template/book/自定义书.md", existed: false });
    const content = fake.getContent(res.path)!;
    expect(content).toContain("category: book");
    expect(content).toContain("type: book");
    expect(content).toContain("  - 作者甲");
    expect(content).not.toContain("![image]");
    expect(content.endsWith("Comment: \n")).toBe(true);
    expect(fake.createdFolders).toContain("500-Template/book");
  });

  it("reports an existing note with the same title instead of creating a duplicate", async () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/movie/自定义电影.md", fm: { title: "自定义电影" } }],
    });
    const res = await createCustomEntry(
      fake.app as unknown as App,
      { ...baseInput, title: "  自定义电影 ", category: "movie", episodeCount: null },
      opts,
    );

    expect(res).toEqual({ path: "500-Template/movie/自定义电影.md", existed: true });
    expect(fake.created).toEqual([]);
  });
});
