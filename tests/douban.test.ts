import { describe, expect, it } from "vitest";
import { mapRexxarSubject, parseDoubanInput, parseSearchResults } from "../src/douban/parse";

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
