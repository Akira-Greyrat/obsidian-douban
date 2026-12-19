import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { findNoteByDoubanId, scanTeleplays, updateTeleplay } from "../src/data/notes";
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
    expect(findNoteByDoubanId(app, "500-Template/teleplay", "36247982")?.path).toBe(
      "500-Template/teleplay/a.md",
    );
    expect(findNoteByDoubanId(app, "500-Template/teleplay", "999")).toBeNull();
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
  });

  it("leaves coverSrc null when no matching asset exists", () => {
    const fake = createFakeApp({
      notes: [{ path: "500-Template/teleplay/q.md", fm: { title: "Q" }, embeds: [{ link: "missing/x.jpg" }] }],
    });
    const items = scanTeleplays(fake.app as unknown as App, {
      notesDir: "500-Template/teleplay",
      assetsDir: "500-Template/assets",
    });
    expect(items[0].coverSrc).toBeNull();
  });
});
