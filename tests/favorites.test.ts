import { describe, expect, it } from "vitest";
import {
  addFavorite,
  countFavorites,
  emptyFavoriteGroups,
  normalizeFavoriteGroups,
  removeFavorite,
} from "../src/data/favorites";

describe("favorites helpers", () => {
  it("normalizes unknown payloads into three clean arrays", () => {
    expect(normalizeFavoriteGroups(null)).toEqual(emptyFavoriteGroups());
    expect(
      normalizeFavoriteGroups({
        actors: [" 刘慈欣 ", "", "刘慈欣", 3],
        directors: "不是数组",
        authors: ["三秋缒"],
      }),
    ).toEqual({ actors: ["刘慈欣"], directors: [], authors: ["三秋缒"] });
  });

  it("adds trimmed names, ignores blanks and duplicates", () => {
    const base = emptyFavoriteGroups();
    const withOne = addFavorite(base, "actors", "  松田龙平 ");
    expect(withOne.actors).toEqual(["松田龙平"]);
    expect(base.actors).toEqual([]);
    expect(addFavorite(withOne, "actors", "松田龙平")).toBe(withOne);
    expect(addFavorite(withOne, "actors", "   ")).toBe(withOne);
    expect(addFavorite(withOne, "directors", "冲田修一").directors).toEqual(["冲田修一"]);
  });

  it("removes names and counts all groups", () => {
    const groups = { actors: ["A", "B"], directors: ["C"], authors: ["D"] };
    const removed = removeFavorite(groups, "actors", "A");
    expect(removed).toEqual({ actors: ["B"], directors: ["C"], authors: ["D"] });
    expect(removeFavorite(groups, "actors", "不存在")).toBe(groups);
    expect(countFavorites(groups)).toBe(4);
    expect(countFavorites(emptyFavoriteGroups())).toBe(0);
  });
});
