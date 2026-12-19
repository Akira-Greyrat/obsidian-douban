import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { todayIso } from "../src/data/status";
import type { DoubanSubjectDetail } from "../src/types";
import { createFakeApp } from "./helpers/fake-app";

vi.mock("../src/douban/client", () => ({
  fetchSubjectDetail: vi.fn(),
  downloadImage: vi.fn(),
}));

import { downloadImage, fetchSubjectDetail } from "../src/douban/client";
import { importDoubanSubject } from "../src/douban/import";

const detail: DoubanSubjectDetail = {
  doubanId: "36247982",
  category: "tv",
  type: "tv",
  title: "0.5的男人",
  originalTitle: "0.5の男",
  year: "2023",
  score: 8.6,
  genres: ["剧情", "家庭"],
  datePublished: "2023-05-28",
  director: ["冲田修一"],
  actor: ["松田龙平"],
  author: [],
  aliases: ["0.5 no Otoko"],
  countries: ["日本"],
  languages: ["日语"],
  durations: ["60分钟"],
  episodeCount: 5,
  desc: "立花一家",
  url: "https://movie.douban.com/subject/36247982/",
  posterUrl: "https://img3.doubanio.com/x.jpg",
};

const opts = {
  notesDir: "500-Template/teleplay",
  movieDir: "500-Template/movie",
  bookDir: "500-Template/book",
  assetsDir: "500-Template/assets",
  defaultState: "do" as const,
  cookie: "",
};

const mockedFetch = vi.mocked(fetchSubjectDetail);
const mockedImage = vi.mocked(downloadImage);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("importDoubanSubject", () => {
  it("imports a subject, applies the default status/date rule and saves the cover", async () => {
    const fake = createFakeApp();
    mockedFetch.mockResolvedValue(detail);
    mockedImage.mockResolvedValue({ data: new Uint8Array([1, 2, 3]).buffer, ext: "jpg" });

    const res = await importDoubanSubject(fake.app as unknown as App, "36247982", opts);

    expect(res).toEqual({ path: "500-Template/teleplay/0.5的男人.md", existed: false });
    const content = fake.getContent(res.path)!;
    expect(content).toContain("state: do");
    expect(content).toContain("category: tv");
    expect(content).toContain("type: teleplay");
    expect(content).toContain(`startDate: "${todayIso()}"`);
    expect(content).toContain(`addedDate: "${todayIso()}"`);
    expect(content).toContain("finishDate:");
    expect(content).toContain("![image](../assets/0.5%E7%9A%84%E7%94%B7%E4%BA%BA.jpg)");
    expect(fake.getBinary("500-Template/assets/0.5的男人.jpg")?.byteLength).toBe(3);
    expect(fake.createdFolders).toContain("500-Template/assets");
  });

  it("reports an existing note found by numeric doubanId without fetching", async () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/teleplay/old.md", fm: { doubanId: 36247982, title: "old" } }],
    });

    const res = await importDoubanSubject(fake.app as unknown as App, "36247982", opts);

    expect(res).toEqual({ path: "500-Template/teleplay/old.md", existed: true });
    expect(mockedFetch).not.toHaveBeenCalled();
    expect(fake.created).toEqual([]);
  });

  it("still creates the note when cover download fails", async () => {
    const fake = createFakeApp();
    mockedFetch.mockResolvedValue(detail);
    mockedImage.mockRejectedValue(new Error("offline"));

    const res = await importDoubanSubject(fake.app as unknown as App, "36247982", opts);

    expect(res.existed).toBe(false);
    const content = fake.getContent(res.path)!;
    expect(content).not.toContain("![image]");
    expect(content.endsWith("Comment: \n")).toBe(true);
    expect([...fake.entries.keys()].some((k) => k.startsWith("500-Template/assets/"))).toBe(false);
  });

  it("creates nothing when the subject detail fetch fails", async () => {
    const fake = createFakeApp();
    mockedFetch.mockRejectedValue(new Error("未找到该豆瓣条目"));

    await expect(importDoubanSubject(fake.app as unknown as App, "36247982", opts)).rejects.toThrow(
      "未找到该豆瓣条目",
    );
    expect(fake.created).toEqual([]);
    expect(fake.createdFolders).toEqual([]);
  });

  it("imports books into the book directory with type/category book, author and addedDate", async () => {
    const fake = createFakeApp();
    mockedFetch.mockResolvedValue({
      ...detail,
      doubanId: "3066477",
      category: "book",
      type: "book",
      title: "三体Ⅱ",
      originalTitle: "黑暗森林",
      author: ["刘慈欣"],
      genres: [],
      director: [],
      actor: [],
      episodeCount: null,
      durations: [],
      desc: "三体人",
      url: "https://book.douban.com/subject/3066477/",
    });
    mockedImage.mockRejectedValue(new Error("offline"));

    const res = await importDoubanSubject(fake.app as unknown as App, "3066477", opts);

    expect(res).toEqual({ path: "500-Template/book/三体Ⅱ.md", existed: false });
    const content = fake.getContent(res.path)!;
    expect(content).toContain("type: book");
    expect(content).toContain("category: book");
    expect(content).toContain("author:");
    expect(content).toContain("  - 刘慈欣");
    expect(content).toContain(`addedDate: "${todayIso()}"`);
    expect(fake.createdFolders).toContain("500-Template/book");
  });

  it("imports movies into the movie directory with category movie", async () => {
    const fake = createFakeApp();
    mockedFetch.mockResolvedValue({
      ...detail,
      doubanId: "1292223",
      category: "movie",
      type: "movie",
      title: "七宗罪",
      episodeCount: null,
      durations: ["127分钟"],
    });
    mockedImage.mockRejectedValue(new Error("offline"));

    const res = await importDoubanSubject(fake.app as unknown as App, "1292223", opts);

    expect(res).toEqual({ path: "500-Template/movie/七宗罪.md", existed: false });
    const content = fake.getContent(res.path)!;
    expect(content).toContain("type: movie");
    expect(content).toContain("category: movie");
    expect(content).toContain(`addedDate: "${todayIso()}"`);
  });

  it("detects duplicates across movie, book and teleplay directories", async () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/book/三体Ⅱ.md", fm: { doubanId: 3066477, title: "三体Ⅱ" } }],
    });
    const res = await importDoubanSubject(fake.app as unknown as App, "3066477", opts);
    expect(res).toEqual({ path: "500-Template/book/三体Ⅱ.md", existed: true });
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it("detects legacy books by title when the existing note has no doubanId", async () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/book/砂女.md", fm: { tags: ["books"], author: ["安部公房"] } }],
    });
    mockedFetch.mockResolvedValue({
      ...detail,
      doubanId: "25885021",
      category: "book",
      type: "book",
      title: "砂女",
      author: ["安部公房"],
      genres: [],
      director: [],
      actor: [],
      episodeCount: null,
      durations: [],
    });

    const res = await importDoubanSubject(fake.app as unknown as App, "25885021", opts);

    expect(res).toEqual({ path: "500-Template/book/砂女.md", existed: true });
    expect(mockedImage).not.toHaveBeenCalled();
    expect(fake.created).toEqual([]);
  });

  it("quotes numeric-looking titles in generated frontmatter", async () => {
    const fake = createFakeApp();
    mockedFetch.mockResolvedValue({ ...detail, doubanId: "1292052", title: "1917" });
    mockedImage.mockRejectedValue(new Error("offline"));

    const res = await importDoubanSubject(fake.app as unknown as App, "1292052", opts);

    expect(res.path).toBe("500-Template/teleplay/1917.md");
    expect(fake.getContent(res.path)).toContain('title: "1917"');
  });
});
