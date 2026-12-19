import { describe, expect, it } from "vitest";
import {
  DEFAULT_GROUP_ID,
  addFavoriteGroup,
  addFavoriteMember,
  countFavorites,
  countFavoritesByRole,
  emptyFavoriteData,
  filterFavoriteMembers,
  moveFavoriteMember,
  normalizeFavoriteData,
  removeFavoriteGroup,
  removeFavoriteMember,
  renameFavoriteGroup,
} from "../src/data/favorites";

describe("normalizeFavoriteData", () => {
  it("migrates legacy role arrays into the default group with unknown dates", () => {
    const data = normalizeFavoriteData({
      actors: [" 松田龙平 ", "", "松田龙平", 3],
      directors: "不是数组",
      authors: ["三秋缒"],
    });
    expect(data.groups).toEqual([{ id: DEFAULT_GROUP_ID, name: "我的" }]);
    expect(data.members).toEqual([
      { id: "actors:松田龙平", name: "松田龙平", role: "actors", groupId: DEFAULT_GROUP_ID, addedDate: null },
      { id: "authors:三秋缒", name: "三秋缒", role: "authors", groupId: DEFAULT_GROUP_ID, addedDate: null },
    ]);
  });

  it("keeps valid new-shape data, repairs bad dates and orphan groupIds", () => {
    const data = normalizeFavoriteData({
      groups: [{ id: "g-1", name: " 我的最爱 " }, { id: "", name: "坏分组" }, { id: "g-2", name: " " }],
      members: [
        { id: "m1", name: "安部公房", role: "authors", groupId: "g-1", addedDate: "2026-12-20" },
        { name: "坏日期", role: "actors", groupId: "g-1", addedDate: "2023-02-30" },
        { name: "孤儿", role: "directors", groupId: "不存在", addedDate: "2026-12-19 00:00:00" },
        { name: "非法角色", role: "music", groupId: "g-1", addedDate: "2026-12-19" },
        { name: "重复", role: "authors", groupId: "g-1", addedDate: "2026-12-18" },
        { name: "重复", role: "authors", groupId: "g-2", addedDate: "2026-12-17" },
      ],
    });
    expect(data.groups).toEqual([{ id: "g-1", name: "我的最爱" }]);
    expect(data.members).toEqual([
      { id: "m1", name: "安部公房", role: "authors", groupId: "g-1", addedDate: "2026-12-20" },
      { id: "actors:坏日期", name: "坏日期", role: "actors", groupId: "g-1", addedDate: null },
      { id: "directors:孤儿", name: "孤儿", role: "directors", groupId: "g-1", addedDate: null },
      { id: "authors:重复", name: "重复", role: "authors", groupId: "g-1", addedDate: "2026-12-18" },
    ]);
  });

  it("falls back to empty data for garbage input", () => {
    expect(normalizeFavoriteData(null)).toEqual(emptyFavoriteData());
    expect(normalizeFavoriteData({ groups: [], members: [] })).toEqual(emptyFavoriteData());
  });
});

describe("favorite members", () => {
  it("adds trimmed members with today's date and ignores blanks or duplicates in the same role", () => {
    const base = emptyFavoriteData();
    const withOne = addFavoriteMember(base, { name: "  松田龙平 ", role: "actors", groupId: DEFAULT_GROUP_ID, addedDate: "2026-12-20" });
    expect(withOne.members).toEqual([
      { id: "actors:松田龙平", name: "松田龙平", role: "actors", groupId: DEFAULT_GROUP_ID, addedDate: "2026-12-20" },
    ]);
    expect(base.members).toEqual([]);
    expect(addFavoriteMember(withOne, { name: "松田龙平", role: "actors", addedDate: "2026-12-21" })).toBe(withOne);
    expect(addFavoriteMember(withOne, { name: "   ", role: "actors", addedDate: "2026-12-21" })).toBe(withOne);
    expect(addFavoriteMember(withOne, { name: "松田龙平", role: "directors", addedDate: "2026-12-21" }).members).toHaveLength(2);
  });

  it("falls back to the first group and today's date when those are missing", () => {
    const data = normalizeFavoriteData({
      groups: [{ id: "g-1", name: "演员们" }],
      members: [{ name: "A", role: "actors", groupId: "missing", addedDate: "2026-12-01" }],
    });
    const added = addFavoriteMember(data, { name: "B", role: "actors", groupId: "不存在" });
    expect(added.members[1].groupId).toBe("g-1");
    expect(added.members[1].addedDate).not.toBeNull();
  });

  it("removes members and moves them between groups", () => {
    const data = normalizeFavoriteData({
      groups: [{ id: "g-1", name: "A" }, { id: "g-2", name: "B" }],
      members: [{ name: "甲", role: "actors", groupId: "g-1", addedDate: "2026-12-20" }],
    });
    const moved = moveFavoriteMember(data, "actors:甲", "g-2");
    expect(moved.members[0].groupId).toBe("g-2");
    expect(moveFavoriteMember(moved, "actors:甲", "g-2")).toBe(moved);
    expect(moveFavoriteMember(moved, "actors:甲", "nope")).toBe(moved);
    expect(moveFavoriteMember(moved, "nope", "g-1")).toBe(moved);
    const removed = removeFavoriteMember(moved, "actors:甲");
    expect(removed.members).toEqual([]);
    expect(removeFavoriteMember(removed, "nope")).toBe(removed);
  });
});

describe("favorite groups", () => {
  it("adds and renames groups, rejecting blanks and duplicate names", () => {
    const base = emptyFavoriteData();
    const withOne = addFavoriteGroup(base, " 日本电影 ");
    expect(withOne.groups.map((g) => g.name)).toEqual(["我的", "日本电影"]);
    expect(addFavoriteGroup(withOne, "日本电影")).toBe(withOne);
    expect(addFavoriteGroup(withOne, "   ")).toBe(withOne);
    expect(new Set(withOne.groups.map((g) => g.id)).size).toBe(2);

    const renamed = renameFavoriteGroup(withOne, withOne.groups[1].id, "日影");
    expect(renamed.groups[1].name).toBe("日影");
    expect(renameFavoriteGroup(renamed, renamed.groups[1].id, "我的")).toBe(renamed);
    expect(renameFavoriteGroup(renamed, renamed.groups[1].id, "  ")).toBe(renamed);
    expect(renameFavoriteGroup(renamed, "nope", "X")).toBe(renamed);
  });

  it("deletes a group by moving its members to the first remaining group and keeps at least one group", () => {
    const data = normalizeFavoriteData({
      groups: [{ id: "g-1", name: "我的" }, { id: "g-2", name: "临时" }],
      members: [{ name: "甲", role: "actors", groupId: "g-2", addedDate: "2026-12-20" }],
    });
    const removed = removeFavoriteGroup(data, "g-2");
    expect(removed.groups).toEqual([{ id: "g-1", name: "我的" }]);
    expect(removed.members[0].groupId).toBe("g-1");
    expect(removeFavoriteGroup(removed, "g-1")).toBe(removed);
    expect(removeFavoriteGroup(data, "nope")).toBe(data);
  });
});

describe("favorite filtering and counts", () => {
  const data = normalizeFavoriteData({
    groups: [{ id: "g-1", name: "我的" }, { id: "g-2", name: "日影" }],
    members: [
      { name: "安部公房", role: "authors", groupId: "g-1", addedDate: "2026-12-20" },
      { name: "松田龙平", role: "actors", groupId: "g-2", addedDate: "2026-12-19" },
      { name: "三秋缒", role: "authors", groupId: "g-1", addedDate: "2026-12-18" },
    ],
  });

  it("filters by query and role together", () => {
    expect(filterFavoriteMembers(data.members, { query: "松田", role: "all" }).map((m) => m.name)).toEqual(["松田龙平"]);
    expect(filterFavoriteMembers(data.members, { query: "", role: "authors" }).map((m) => m.name)).toEqual(["安部公房", "三秋缒"]);
    expect(filterFavoriteMembers(data.members, { query: "松田", role: "authors" })).toEqual([]);
    expect(filterFavoriteMembers(data.members, { query: "  ", role: "all" })).toHaveLength(3);
  });

  it("counts totals and per-role totals", () => {
    expect(countFavorites(data)).toBe(3);
    expect(countFavoritesByRole(data)).toEqual({ all: 3, actors: 1, directors: 0, authors: 2 });
  });
});
