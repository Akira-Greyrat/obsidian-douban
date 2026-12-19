import { describe, expect, it } from "vitest";
import { mapRexxarSubject, parseDoubanInput, parseRexxarSearch, parseSearchResults } from "../src/douban/parse";

describe("parseSearchResults", () => {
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
  ];

  it("keeps movie entries and strips the suggest query from url", () => {
    expect(parseSearchResults(raw)).toEqual([
      {
        id: "35366293",
        title: "孤独摇滚！",
        subtitle: "ぼっち・ざ・ろっく！",
        year: "2022",
        episode: "12",
        poster: "https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2880400525.jpg",
        url: "https://movie.douban.com/subject/35366293/",
      },
    ]);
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
            id: "37825206",
            title: "超时空辉夜姬！",
            year: "2026",
            cover_url: "https://qnmob3-sign.doubanio.com/view/photo/large/public/p2928772586.jpg",
            card_subtitle: "日本 / 剧情 科幻 动画 音乐 奇幻 / 山下清悟 / 夏吉优子 永濑安奈",
          },
        },
        {
          layout: "subject",
          target_type: "book",
          type_name: "图书",
          target: { id: "37286053", title: "某本书", year: "2024", card_subtitle: "作者 / 2024" },
        },
      ],
    },
    contents: { count: 10, items: [] },
  };

  it("maps movie/tv subjects and drops books", () => {
    expect(parseRexxarSearch(raw)).toEqual([
      {
        id: "1295647",
        title: "超时空接触",
        subtitle: "美国 / 剧情 科幻 悬疑 惊悚 / 罗伯特·泽米吉斯 / 朱迪·福斯特 吉娜·马隆",
        year: "1997",
        episode: null,
        poster: "https://qnmob3-sign.doubanio.com/view/photo/large/public/p453499268.jpg",
        url: "https://movie.douban.com/subject/1295647/",
      },
      {
        id: "37825206",
        title: "超时空辉夜姬！",
        subtitle: "日本 / 剧情 科幻 动画 音乐 奇幻 / 山下清悟 / 夏吉优子 永濑安奈",
        year: "2026",
        episode: null,
        poster: "https://qnmob3-sign.doubanio.com/view/photo/large/public/p2928772586.jpg",
        url: "https://movie.douban.com/subject/37825206/",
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
      type: "tv",
      title: "0.5的男人",
      originalTitle: "0.5の男",
      year: "2023",
      score: 8.6,
      genres: ["剧情", "家庭"],
      datePublished: "2023-05-28",
      director: ["冲田修一"],
      actor: ["松田龙平"],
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

  it("handles movie payloads with zero rating/episodes", () => {
    const movie = { ...raw, type: "movie", subtype: "movie", rating: { value: 0 }, episodes_count: 0, pubdate: ["1994-09-10(美国)"], intro: "" };
    const mapped = mapRexxarSubject(movie);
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

describe("parseDoubanInput", () => {
  it("recognizes bare ids and subject links, otherwise treats as query", () => {
    expect(parseDoubanInput("36247982")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput(" https://movie.douban.com/subject/36247982/?suggest=x ")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput("https://m.douban.com/movie/subject/35366293/")).toEqual({ kind: "id", id: "35366293" });
    expect(parseDoubanInput("1917")).toEqual({ kind: "query", query: "1917" });
    expect(parseDoubanInput("  孤独摇滚 ")).toEqual({ kind: "query", query: "孤独摇滚" });
  });
});
