import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABELS,
  categoryToFrontmatterType,
  inferCategory,
  normalizeCategory,
} from "../src/data/category";

describe("category labels and normalization", () => {
  it("has Chinese labels for the four media categories", () => {
    expect(CATEGORY_LABELS).toEqual({ movie: "电影", tv: "剧集", anime: "动漫", book: "书籍" });
  });
  it("accepts only the four category ids", () => {
    expect(normalizeCategory("movie")).toBe("movie");
    expect(normalizeCategory("anime")).toBe("anime");
    expect(normalizeCategory("teleplay")).toBeNull();
    expect(normalizeCategory(null)).toBeNull();
  });
  it("maps categories to frontmatter type values", () => {
    expect(categoryToFrontmatterType("movie")).toBe("movie");
    expect(categoryToFrontmatterType("tv")).toBe("teleplay");
    expect(categoryToFrontmatterType("anime")).toBe("teleplay");
    expect(categoryToFrontmatterType("book")).toBe("book");
  });
});

describe("inferCategory", () => {
  it("prefers an explicit category field", () => {
    expect(inferCategory({ fmCategory: "book", dir: "movie", genres: ["动画"] })).toBe("book");
  });
  it("uses the note directory for legacy movie and book notes", () => {
    expect(inferCategory({ dir: "movie", type: "movie", genres: ["剧情"] })).toBe("movie");
    expect(inferCategory({ dir: "book", genres: [] })).toBe("book");
  });
  it("splits anime from live-action tv by genre inside the teleplay directory", () => {
    expect(inferCategory({ dir: "teleplay", type: "teleplay", genres: ["动画", "音乐"] })).toBe("anime");
    expect(inferCategory({ dir: "teleplay", type: "teleplay", genres: ["剧情", "家庭"] })).toBe("tv");
    expect(inferCategory({ dir: "teleplay", type: "teleplay", genres: [] })).toBe("tv");
  });
  it("does not turn a movie with animation genre into anime", () => {
    expect(inferCategory({ dir: "movie", type: "movie", genres: ["动画"] })).toBe("movie");
  });
});
