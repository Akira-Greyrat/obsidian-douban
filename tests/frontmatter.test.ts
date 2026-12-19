import { describe, expect, it } from "vitest";
import type { DoubanSubjectDetail } from "../src/types";
import {
  buildImportedFields,
  buildNoteBody,
  itemFromNote,
  sameDoubanId,
  serializeFrontmatter,
} from "../src/data/frontmatter";

describe("serializeFrontmatter", () => {
  it("quotes unsafe scalars and formats arrays and nulls", () => {
    expect(
      serializeFrontmatter({
        title: "标题: 副标题",
        tags: [],
        genre: ["剧情", "家庭"],
        myRating: null,
        desc: "多行\n描述",
        score: 8.5,
      }),
    ).toBe(
      '---\ntitle: "标题: 副标题"\ntags: []\ngenre:\n  - 剧情\n  - 家庭\nmyRating:\ndesc: "多行\\n描述"\nscore: 8.5\n---\n',
    );
  });

  it("keeps safe scalars plain and quotes empty strings", () => {
    expect(serializeFrontmatter({ a: "0.5的男人", b: ["60分钟"] })).toBe(
      "---\na: 0.5的男人\nb:\n  - 60分钟\n---\n",
    );
    expect(serializeFrontmatter({ a: "" })).toBe('---\na: ""\n---\n');
  });

  it("quotes strings that YAML would parse as numbers, booleans or dates", () => {
    expect(serializeFrontmatter({ title: "1917", flag: "true", datePublished: "2023-05-28" })).toBe(
      '---\ntitle: "1917"\nflag: "true"\ndatePublished: "2023-05-28"\n---\n',
    );
  });
});

describe("itemFromNote", () => {
  it("normalizes raw frontmatter values", () => {
    const item = itemFromNote(
      { path: "500-Template/teleplay/a.md", basename: "a" },
      {
        doubanId: 36247982,
        title: "0.5的男人",
        state: "collect",
        myRating: "4",
        startDate: "",
        finishDate: "2026-12-01 00:00:00",
        genre: "剧情",
        country: ["日本"],
        episode: "5",
        datePublished: "2023-05-28",
        score: "8.5",
        aliases: ["x"],
        author: ["作者甲"],
        tags: [],
        url: "https://movie.douban.com/subject/36247982/",
        createTime: "2026-06-06 09:25:41",
        addedDate: "2026-12-20",
        watchedEpisode: "7",
        collectionDate: "2023-10-26",
      },
      "app://local/cover.jpg",
      "teleplay",
    );

    expect(item.path).toBe("500-Template/teleplay/a.md");
    expect(item.basename).toBe("a");
    expect(item.doubanId).toBe("36247982");
    expect(item.title).toBe("0.5的男人");
    expect(item.category).toBe("tv");
    expect(item.state).toBe("collect");
    expect(item.myRating).toBe(4);
    expect(item.author).toEqual(["作者甲"]);
    expect(item.startDate).toBeNull();
    expect(item.finishDate).toBeNull();
    expect(item.addedDate).toBe("2026-12-20");
    expect(item.genres).toEqual(["剧情"]);
    expect(item.countries).toEqual(["日本"]);
    expect(item.episode).toBe(5);
    expect(item.datePublished).toBe("2023-05-28");
    expect(item.watchedEpisode).toBe(7);
    expect(item.doubanScore).toBe(8.5);
    expect(item.aliases).toEqual(["x"]);
    expect(item.collectionDate).toBe("2023-10-26");
    expect(item.createTime).toBe("2026-06-06 09:25:41");
    expect(item.coverSrc).toBe("app://local/cover.jpg");
    expect(item.url).toBe("https://movie.douban.com/subject/36247982/");
  });

  it("falls back safely for missing or invalid fields", () => {
    const bare = itemFromNote({ path: "p/x.md", basename: "x" }, {}, null, "book");
    expect(bare.title).toBe("x");
    expect(bare.category).toBe("book");
    expect(bare.addedDate).toBeNull();
    expect(bare.watchedEpisode).toBeNull();
    expect(bare.author).toEqual([]);
    expect(bare.state).toBeNull();
    expect(bare.myRating).toBeNull();
    expect(bare.episode).toBeNull();
    expect(bare.doubanScore).toBeNull();
    expect(bare.doubanId).toBeNull();
    expect(bare.genres).toEqual([]);
    expect(bare.countries).toEqual([]);
    expect(bare.aliases).toEqual([]);
    expect(bare.director).toEqual([]);
    expect(bare.actor).toEqual([]);
    expect(bare.startDate).toBeNull();
    expect(bare.finishDate).toBeNull();
    expect(bare.coverSrc).toBeNull();

    const invalid = itemFromNote(
      { path: "p/y.md", basename: "y" },
      { title: "T", state: "watched", myRating: 9, episode: "0", score: "abc", startDate: "2023-02-30", watchedEpisode: 0 },
      null,
      "teleplay",
    );
    expect(invalid.state).toBeNull();
    expect(invalid.myRating).toBeNull();
    expect(invalid.episode).toBeNull();
    expect(invalid.doubanScore).toBeNull();
    expect(invalid.startDate).toBeNull();
    expect(invalid.watchedEpisode).toBeNull();
    expect(invalid.category).toBe("tv");
  });

  it("derives anime category from genre and addedDate from createTime when addedDate is missing", () => {
    const item = itemFromNote(
      { path: "p/a.md", basename: "a" },
      { title: "孤独摇滚！", type: "teleplay", genre: ["动画", "音乐"], createTime: "2026-06-06 09:25:41" },
      null,
      "teleplay",
    );
    expect(item.category).toBe("anime");
    expect(item.addedDate).toBe("2026-06-06");
  });
});

describe("sameDoubanId", () => {
  it("compares numeric and string ids as strings", () => {
    expect(sameDoubanId(36247982, "36247982")).toBe(true);
    expect(sameDoubanId("abc", "abc")).toBe(true);
    expect(sameDoubanId(undefined, "1")).toBe(false);
    expect(sameDoubanId(null, "1")).toBe(false);
    expect(sameDoubanId("1", "2")).toBe(false);
  });
});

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

describe("buildImportedFields", () => {
  it("builds the full frontmatter payload for a new teleplay note", () => {
    const fields = buildImportedFields(detail, {
      category: "tv",
      state: "do",
      startDate: "2026-12-20",
      finishDate: null,
      createTime: "2026-12-20 08:00:00",
      addedDate: "2026-12-20",
    });
    expect(fields).toEqual({
      doubanId: "36247982",
      title: "0.5的男人",
      type: "teleplay",
      category: "tv",
      score: 8.6,
      scoreStar: "★★★★",
      myRating: null,
      myRatingStar: "",
      originalTitle: "0.5の男",
      genre: ["剧情", "家庭"],
      datePublished: "2023-05-28",
      director: ["冲田修一"],
      actor: ["松田龙平"],
      author: [],
      tags: [],
      state: "do",
      url: "https://movie.douban.com/subject/36247982/",
      aliases: ["0.5 no Otoko"],
      country: ["日本"],
      language: ["日语"],
      IMDb: "",
      time: "60分钟",
      episode: 5,
      startDate: "2026-12-20",
      finishDate: null,
      createTime: "2026-12-20 08:00:00",
      addedDate: "2026-12-20",
      collectionDate: "",
      desc: "立花一家",
    });
  });

  it("writes book fields with type book, category book and author", () => {
    const fields = buildImportedFields(
      { ...detail, category: "book", type: "book", title: "三体Ⅱ", originalTitle: "黑暗森林", author: ["刘慈欣"], genres: [], director: [], actor: [], episodeCount: null, durations: [], desc: "三体人" },
      { category: "book", state: "wish", startDate: null, finishDate: null, createTime: "2026-12-20 08:00:00", addedDate: "2026-12-20" },
    );
    expect(fields.type).toBe("book");
    expect(fields.category).toBe("book");
    expect(fields.author).toEqual(["刘慈欣"]);
    expect(fields.addedDate).toBe("2026-12-20");
    expect(fields.title).toBe("三体Ⅱ");
  });
});

describe("buildNoteBody", () => {
  it("embeds the cover with a percent-encoded relative path and keeps the Comment line", () => {
    expect(buildNoteBody("../assets/0.5的男人.jpg")).toBe(
      "![image](../assets/0.5%E7%9A%84%E7%94%B7%E4%BA%BA.jpg)\n\nComment: \n",
    );
    expect(buildNoteBody("../assets/9号秘事 第一季 #1.jpg")).toBe(
      "![image](../assets/9%E5%8F%B7%E7%A7%98%E4%BA%8B%20%E7%AC%AC%E4%B8%80%E5%AD%A3%20%231.jpg)\n\nComment: \n",
    );
    expect(buildNoteBody(null)).toBe("Comment: \n");
  });
});
