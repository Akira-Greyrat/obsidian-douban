import { describe, expect, it } from "vitest";
import {
  mapRexxarBook,
  mapRexxarSubject,
  parseDoubanInput,
  parseRexxarSearch,
  parseSearchResults,
} from "../src/douban/parse";

describe("parseSearchResults (suggest fallback)", () => {
  const raw = [
    {
      title: "孤独摇滚！",
      img: "https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2880400525.jpg",
      sub_title: "ぼっち・ざ・ろっく！",
      year: "2022",
      episode: "12",
      url: "https://movie.douban.com/subject/35366293/?suggest=%E5%AD%A4%E7%8B%AC%E6%91%87%E6%BB%9A",
      id: "35366293",
      type: "movie",
    },
    { title: "某本书", img: "https://x/y.jpg", sub_title: "", year: "2020", episode: "", url: "https://book.douban.com/subject/111/", id: "111", type: "book" },
    { title: "一张唱片", img: "https://x/z.jpg", sub_title: "", year: "2019", episode: "", url: "https://music.douban.com/subject/222/", id: "222", type: "music" },
  ];

  it("keeps movie (tv when episode present) and book entries, drops other types", () => {
    expect(parseSearchResults(raw)).toEqual([
      {
        id: "35366293",
        title: "孤独摇滚！",
        category: "tv",
        subtitle: "ぼっち・ざ・ろっく！",
        year: "2022",
        episode: "12",
        poster: "https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2880400525.jpg",
        url: "https://movie.douban.com/subject/35366293/",
      },
      {
        id: "111",
        title: "某本书",
        category: "book",
        subtitle: null,
        year: "2020",
        episode: null,
        poster: "https://x/y.jpg",
        url: "https://book.douban.com/subject/111/",
      },
    ]);
  });

  it("maps movie entries without episode to movie category and strips the suggest query", () => {
    const movie = [{ title: "1917", img: "", sub_title: "", year: "2019", episode: "", url: "https://movie.douban.com/subject/30252495/?suggest=x", id: "30252495", type: "movie" }];
    expect(parseSearchResults(movie)[0].category).toBe("movie");
    expect(parseSearchResults(movie)[0].url).toBe("https://movie.douban.com/subject/30252495/");
  });

  it("returns [] for malformed payloads", () => {
    expect(parseSearchResults(null)).toEqual([]);
    expect(parseSearchResults({ error: "rate limit" })).toEqual([]);
    expect(parseSearchResults([{ id: 1 }])).toEqual([]);
  });
});

describe("parseRexxarSearch", () => {
  const raw = {
    banned: "",
    subjects: {
      items: [
        {
          layout: "subject",
          target_type: "movie",
          type_name: "电影",
          target: {
            id: "1295647",
            title: "超时空接触",
            year: "1997",
            cover_url: "https://qnmob3-sign.doubanio.com/view/photo/large/public/p453499268.jpg",
            card_subtitle: "美国 / 剧情 科幻 悬疑 惊悚 / 罗伯特·泽米吉斯 / 朱迪·福斯特 吉娜·马隆",
            rating: { value: 8.4 },
          },
        },
        {
          layout: "subject",
          target_type: "tv",
          type_name: "电视剧",
          target: {
            id: "35366293",
            title: "孤独摇滚！",
            year: "2022",
            cover_url: "https://img9.doubanio.com/view/photo/large/public/p2880400525.jpg",
            card_subtitle: "日本 / 动画 音乐 / 斋藤圭一郎 / 青山吉能 铃代纱弓",
          },
        },
        {
          layout: "subject",
          target_type: "tv",
          type_name: "电视剧",
          target: {
            id: "36247982",
            title: "0.5的男人",
            year: "2023",
            cover_url: "https://img3.doubanio.com/view/photo/large/public/p2896778168.jpg",
            card_subtitle: "日本 / 剧情 家庭 / 冲田修一 玉澤恭平 / 松田龙平 臼田麻美",
          },
        },
        {
          layout: "subject",
          target_type: "book",
          type_name: "图书",
          target: {
            id: "37286053",
            title: "漫长的季节",
            year: "2024",
            card_subtitle: "班宇 / 2024 / 新經典文化",
          },
        },
      ],
    },
    contents: { count: 10, items: [] },
  };

  it("maps movie, tv, anime and book subjects with categories", () => {
    expect(parseRexxarSearch(raw)).toEqual([
      {
        id: "1295647",
        title: "超时空接触",
        category: "movie",
        subtitle: "美国 / 剧情 科幻 悬疑 惊悚 / 罗伯特·泽米吉斯 / 朱迪·福斯特 吉娜·马隆",
        year: "1997",
        episode: null,
        poster: "https://qnmob3-sign.doubanio.com/view/photo/large/public/p453499268.jpg",
        url: "https://movie.douban.com/subject/1295647/",
      },
      {
        id: "35366293",
        title: "孤独摇滚！",
        category: "anime",
        subtitle: "日本 / 动画 音乐 / 斋藤圭一郎 / 青山吉能 铃代纱弓",
        year: "2022",
        episode: null,
        poster: "https://img9.doubanio.com/view/photo/large/public/p2880400525.jpg",
        url: "https://movie.douban.com/subject/35366293/",
      },
      {
        id: "36247982",
        title: "0.5的男人",
        category: "tv",
        subtitle: "日本 / 剧情 家庭 / 冲田修一 玉澤恭平 / 松田龙平 臼田麻美",
        year: "2023",
        episode: null,
        poster: "https://img3.doubanio.com/view/photo/large/public/p2896778168.jpg",
        url: "https://movie.douban.com/subject/36247982/",
      },
      {
        id: "37286053",
        title: "漫长的季节",
        category: "book",
        subtitle: "班宇 / 2024 / 新經典文化",
        year: "2024",
        episode: null,
        poster: null,
        url: "https://book.douban.com/subject/37286053/",
      },
    ]);
  });

  it("returns [] for malformed payloads", () => {
    expect(parseRexxarSearch(null)).toEqual([]);
    expect(parseRexxarSearch({ subjects: {} })).toEqual([]);
    expect(parseRexxarSearch({ subjects: { items: [{ target_type: "movie" }] } })).toEqual([]);
  });
});

describe("mapRexxarSubject", () => {
  const raw = {
    id: "36247982", title: "0.5的男人", original_title: "0.5の男", year: "2023", type: "tv", subtype: "tv",
    rating: { value: 8.6, count: 31111, star_count: 4.5, max: 10 },
    pic: { large: "https://img3.doubanio.com/view/photo/m_ratio_poster/public/p2896778168.jpg", normal: "https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2896778168.jpg" },
    episodes_count: 5, durations: ["60分钟"], genres: ["剧情", "家庭"], countries: ["日本"],
    pubdate: ["2023-05-28(日本)"], intro: "立花一家\n\n决定改建。\n",
    directors: [{ name: "冲田修一" }], actors: [{ name: "松田龙平" }],
    aka: ["0.5 no Otoko"], languages: ["日语"],
    url: "https://movie.douban.com/subject/36247982/", tags: [],
  };

  it("maps tv fields onto DoubanSubjectDetail", () => {
    expect(mapRexxarSubject(raw)).toEqual({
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
      desc: "立花一家 决定改建。",
      url: "https://movie.douban.com/subject/36247982/",
      posterUrl: "https://img3.doubanio.com/view/photo/m_ratio_poster/public/p2896778168.jpg",
    });
  });

  it("marks tv subjects with animation genre as anime", () => {
    expect(mapRexxarSubject({ ...raw, genres: ["动画", "音乐"] }).category).toBe("anime");
  });

  it("handles movie payloads with zero rating/episodes", () => {
    const movie = { ...raw, type: "movie", subtype: "movie", rating: { value: 0 }, episodes_count: 0, pubdate: ["1994-09-10(美国)"], intro: "" };
    const mapped = mapRexxarSubject(movie);
    expect(mapped.category).toBe("movie");
    expect(mapped.type).toBe("movie");
    expect(mapped.score).toBeNull();
    expect(mapped.episodeCount).toBeNull();
    expect(mapped.desc).toBeNull();
    expect(mapped.datePublished).toBe("1994-09-10");
  });

  it("throws when id or title is missing", () => {
    expect(() => mapRexxarSubject({ title: "x" })).toThrow();
    expect(() => mapRexxarSubject({ id: "1" })).toThrow();
  });
});

describe("mapRexxarBook", () => {
  const raw = {
    id: "3066477",
    title: "三体Ⅱ",
    subtitle: ["黑暗森林"],
    author: ["刘慈欣"],
    translator: ["某人"],
    press: ["重庆出版社"],
    pubdate: ["2008-5"],
    pages: ["470"],
    price: ["32.00"],
    rating: { value: 9.3, count: 320288 },
    pic: { large: "https://img3.doubanio.com/view/subject/l/public/s3078482.jpg" },
    intro: "三体人\n\n庞大的宇宙舰队……\n",
    url: "https://book.douban.com/subject/3066477/",
    type: "book",
  };

  it("maps book fields onto DoubanSubjectDetail", () => {
    expect(mapRexxarBook(raw)).toEqual({
      doubanId: "3066477",
      category: "book",
      type: "book",
      title: "三体Ⅱ",
      originalTitle: "黑暗森林",
      year: "2008",
      score: 9.3,
      genres: [],
      datePublished: "2008-5",
      director: [],
      actor: [],
      author: ["刘慈欣"],
      aliases: [],
      countries: [],
      languages: [],
      durations: [],
      episodeCount: null,
      desc: "三体人 庞大的宇宙舰队……",
      url: "https://book.douban.com/subject/3066477/",
      posterUrl: "https://img3.doubanio.com/view/subject/l/public/s3078482.jpg",
    });
  });

  it("throws when id or title is missing", () => {
    expect(() => mapRexxarBook({ title: "x" })).toThrow();
  });
});

describe("parseDoubanInput", () => {
  it("recognizes bare ids and subject links, otherwise treats as query", () => {
    expect(parseDoubanInput("36247982")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput(" https://movie.douban.com/subject/36247982/?suggest=x ")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput("https://m.douban.com/movie/subject/35366293/")).toEqual({ kind: "id", id: "35366293" });
    expect(parseDoubanInput("1917")).toEqual({ kind: "query", query: "1917" });
    expect(parseDoubanInput("  孤独摇滚 ")).toEqual({ kind: "query", query: "孤独摇滚" });
  });
});
