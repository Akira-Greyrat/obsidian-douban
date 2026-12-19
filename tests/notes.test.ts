import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { deleteTeleplay, findNoteByDoubanId, scanTeleplays, updateTeleplay } from "../src/data/notes";
import { createFakeApp } from "./helpers/fake-app";

const NOTE = "500-Template/teleplay/a.md";

describe("updateTeleplay", () => {
  it("updates rating with star string and leaves other fields intact", async () => {
    const fake = createFakeApp({
      notes: [
        {
          path: NOTE,
          fm: { title: "T", state: "wish", myRating: 3, startDate: "2026-01-01", custom: "keep" },
        },
      ],
    });
    await updateTeleplay(fake.app as unknown as App, NOTE, { myRating: 5 });
    const fm = fake.getFrontmatter(NOTE)!;
    expect(fm.myRating).toBe(5);
    expect(fm.myRatingStar).toBe("★★★★★");
    expect(fm.state).toBe("wish");
    expect(fm.startDate).toBe("2026-01-01");
    expect(fm.custom).toBe("keep");
  });

  it("clears rating and dates by deleting keys", async () => {
    const fake = createFakeApp({
      notes: [
        {
          path: NOTE,
          fm: { title: "T", myRating: 3, myRatingStar: "★★★", startDate: "2026-01-01" },
        },
      ],
    });
    await updateTeleplay(fake.app as unknown as App, NOTE, {
      myRating: null,
      startDate: null,
      finishDate: "2026-12-20",
    });
    const fm = fake.getFrontmatter(NOTE)!;
    expect("myRating" in fm).toBe(false);
    expect("myRatingStar" in fm).toBe(false);
    expect("startDate" in fm).toBe(false);
    expect(fm.finishDate).toBe("2026-12-20");
  });

  it("sets and clears watchedEpisode", async () => {
    const fake = createFakeApp({ notes: [{ path: NOTE, fm: { title: "T" } }] });
    const app = fake.app as unknown as App;
    await updateTeleplay(app, NOTE, { watchedEpisode: 4 });
    expect(fake.getFrontmatter(NOTE)!.watchedEpisode).toBe(4);
    await updateTeleplay(app, NOTE, { watchedEpisode: null });
    expect("watchedEpisode" in fake.getFrontmatter(NOTE)!).toBe(false);
    await expect(updateTeleplay(app, NOTE, { watchedEpisode: 0 })).rejects.toThrow();
    await expect(updateTeleplay(app, NOTE, { watchedEpisode: 1.5 })).rejects.toThrow();
    expect("watchedEpisode" in fake.getFrontmatter(NOTE)!).toBe(false);
  });

  it("rejects invalid ratings, invalid dates and missing files without writing", async () => {
    const fake = createFakeApp({
      notes: [{ path: NOTE, fm: { title: "T", myRating: 3 } }],
    });
    const app = fake.app as unknown as App;
    await expect(updateTeleplay(app, NOTE, { myRating: 7 })).rejects.toThrow();
    await expect(updateTeleplay(app, NOTE, { startDate: "2026-02-30" })).rejects.toThrow();
    await expect(updateTeleplay(app, NOTE, { finishDate: "2026-12-20 00:00:00" })).rejects.toThrow();
    expect(fake.getFrontmatter(NOTE)).toEqual({ title: "T", myRating: 3 });
    await expect(updateTeleplay(app, "500-Template/teleplay/missing.md", { myRating: 1 })).rejects.toThrow(
      "笔记不存在",
    );
  });
});

describe("deleteTeleplay", () => {
  it("moves the note to trash and rejects missing paths", async () => {
    const fake = createFakeApp({ notes: [{ path: NOTE, fm: { title: "T" } }] });
    const app = fake.app as unknown as App;
    await deleteTeleplay(app, NOTE);
    expect(fake.getFrontmatter(NOTE)).toBeUndefined();
    expect(fake.deleted).toEqual([NOTE]);
    await expect(deleteTeleplay(app, NOTE)).rejects.toThrow("笔记不存在");
  });
});

describe("findNoteByDoubanId", () => {
  it("matches a numeric frontmatter id against a string id inside the notes dir only", () => {
    const fake = createFakeApp({
      notes: [
        { path: "500-Template/teleplay/a.md", fm: { doubanId: 36247982, title: "A" } },
        { path: "500-Template/teleplay/b.md", fm: { doubanId: "111", title: "B" } },
        { path: "elsewhere/c.md", fm: { doubanId: "36247982", title: "C" } },
      ],
    });
    const app = fake.app as unknown as App;
    expect(findNoteByDoubanId(app, ["500-Template/teleplay", "500-Template/movie", "500-Template/book"], "36247982")?.path).toBe(
      "500-Template/teleplay/a.md",
    );
    expect(findNoteByDoubanId(app, ["500-Template/teleplay", "500-Template/movie", "500-Template/book"], "999")).toBeNull();
  });
});

describe("scanTeleplays", () => {
  it("resolves percent-encoded cover embeds to local assets and normalizes frontmatter", () => {
    const assetName = "9号秘事 第一季.jpg";
    const link = "../assets/9%E5%8F%B7%E7%A7%98%E4%BA%8B%20%E7%AC%AC%E4%B8%80%E5%AD%A3.jpg";
    const fake = createFakeApp({
      notes: [
        {
          path: "500-Template/teleplay/p.md",
          fm: {
            title: "9号秘事 第一季",
            state: "collect",
            genre: "剧情",
            country: ["英国"],
            myRating: "4",
            datePublished: "2026-01-01",
            doubanId: 36247982,
          },
          embeds: [{ link }],
        },
        { path: "elsewhere/ignore.md", fm: { title: "Ignore" } },
      ],
      assets: [`500-Template/assets/${assetName}`],
    });
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      movieDir: "500-Template/movie",
      bookDir: "500-Template/book",
      assetsDir: "500-Template/assets",
    });
    expect(items.map((i) => i.path)).toEqual(["500-Template/teleplay/p.md"]);
    expect(items[0].coverSrc).toBe(`app://local/500-Template/assets/${assetName}`);
    expect(items[0].state).toBe("collect");
    expect(items[0].genres).toEqual(["剧情"]);
    expect(items[0].countries).toEqual(["英国"]);
    expect(items[0].myRating).toBe(4);
    expect(items[0].datePublished).toBe("2026-01-01");
    expect(items[0].doubanId).toBe("36247982");
    expect(items[0].category).toBe("tv");
    expect(items[0].addedDate).toBeNull();
  });

  it("scans movie, teleplay and book directories with inferred categories and addedDate fallback", () => {
    const fake = createFakeApp({
      notes: [
        { path: "500-Template/teleplay/anime.md", fm: { title: "孤独摇滚！", type: "teleplay", genre: ["动画", "音乐"], addedDate: "2026-12-20", createTime: "2026-06-06 09:25:41" } },
        { path: "500-Template/movie/七宗罪.md", fm: { title: "七宗罪", type: "movie", genre: ["剧情"], createTime: "2026-06-07 10:00:00" } },
        { path: "500-Template/book/三体.md", fm: { tags: ["books"], author: "刘慈欣", scoreStar: "★★★★", desc: "科幻" } },
      ],
    });
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      movieDir: "500-Template/movie",
      bookDir: "500-Template/book",
      assetsDir: "500-Template/assets",
    });
    const byPath = Object.fromEntries(items.map((i) => [i.path, i]));
    expect(items).toHaveLength(3);
    expect(byPath["500-Template/teleplay/anime.md"].category).toBe("anime");
    expect(byPath["500-Template/teleplay/anime.md"].addedDate).toBe("2026-12-20");
    expect(byPath["500-Template/movie/七宗罪.md"].category).toBe("movie");
    expect(byPath["500-Template/movie/七宗罪.md"].addedDate).toBe("2026-06-07");
    expect(byPath["500-Template/book/三体.md"].category).toBe("book");
    expect(byPath["500-Template/book/三体.md"].title).toBe("三体");
    expect(byPath["500-Template/book/三体.md"].addedDate).toBeNull();
  });

  it("falls back to file creation time for addedDate when frontmatter has none", () => {
    const fake = createFakeApp({ notes: [{ path: "500-Template/book/no-date.md", fm: { tags: ["books"] } }] });
    const entry = fake.entries.get("500-Template/book/no-date.md")!;
    (entry.file as unknown as { stat: { ctime: number } }).stat = { ctime: new Date(2026, 5, 1, 12, 0).getTime() };
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      movieDir: "500-Template/movie",
      bookDir: "500-Template/book",
      assetsDir: "500-Template/assets",
    });
    expect(items).toHaveLength(1);
    expect(items[0].addedDate).toBe("2026-06-01");
  });

  it("falls back to asset filename stem for notes without usable embeds", () => {
    const fake = createFakeApp({
      notes: [
        { path: "500-Template/movie/三傻大闹宝莱坞_3.md", fm: { title: "三傻大闹宝莱坞", type: "movie" } },
        { path: "500-Template/book/他人的脸.md", fm: { tags: ["books"] }, embeds: [{ link: "Template/assets/<% tp.file.title %>.jpg" }] },
      ],
      assets: ["500-Template/assets/三傻大闹宝莱坞_3.webp", "500-Template/assets/他人的脸.jpg"],
    });
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      movieDir: "500-Template/movie",
      bookDir: "500-Template/book",
      assetsDir: "500-Template/assets",
    });
    const byPath = Object.fromEntries(items.map((i) => [i.path, i]));
    expect(byPath["500-Template/movie/三傻大闹宝莱坞_3.md"].coverSrc).toBe(
      "app://local/500-Template/assets/三傻大闹宝莱坞_3.webp",
    );
    expect(byPath["500-Template/book/他人的脸.md"].coverSrc).toBe("app://local/500-Template/assets/他人的脸.jpg");
  });

  it("leaves coverSrc null when no matching asset exists", () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/teleplay/q.md", fm: { title: "Q" }, embeds: [{ link: "missing/x.jpg" }] }],
    });
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      movieDir: "500-Template/movie",
      bookDir: "500-Template/book",
      assetsDir: "500-Template/assets",
    });
    expect(items[0].coverSrc).toBeNull();
  });
});
