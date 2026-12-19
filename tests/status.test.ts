import { describe, expect, it } from "vitest";
import {
  STATE_LABELS,
  applyStatusChange,
  applyStatusChangeIfChanged,
  isValidIsoDate,
  normalizeDate,
  normalizeState,
  starsFromRating,
  starsFromScore,
  todayIso,
} from "../src/data/status";

describe("normalizeState", () => {
  it("accepts the three douban states", () => {
    expect(normalizeState("wish")).toBe("wish");
    expect(normalizeState("do")).toBe("do");
    expect(normalizeState("collect")).toBe("collect");
  });
  it("maps unknown values to null", () => {
    expect(normalizeState("done")).toBeNull();
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState(3)).toBeNull();
  });
});

describe("dates", () => {
  it("validates real calendar dates only", () => {
    expect(isValidIsoDate("2023-10-26")).toBe(true);
    expect(isValidIsoDate("2023-02-30")).toBe(false);
    expect(isValidIsoDate("2023-13-01")).toBe(false);
    expect(isValidIsoDate("2023-1-5")).toBe(false);
    expect(isValidIsoDate(20231026)).toBe(false);
  });
  it("normalizes blank and malformed values to null", () => {
    expect(normalizeDate(" 2023-10-26 ")).toBe("2023-10-26");
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate("2023-10-26 00:00:00")).toBeNull();
    expect(normalizeDate("2023-02-30")).toBeNull();
    expect(normalizeDate(undefined)).toBeNull();
  });
  it("formats local date as YYYY-MM-DD", () => {
    expect(todayIso(new Date(2026, 11, 20, 0, 5))).toBe("2026-12-20");
  });
});

describe("applyStatusChange", () => {
  it("fills startDate when switching to do and it is empty", () => {
    expect(applyStatusChange({ startDate: null, finishDate: null }, "do", "2026-12-20")).toEqual({
      state: "do",
      startDate: "2026-12-20",
      finishDate: null,
    });
  });
  it("fills finishDate when switching to collect and it is empty", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "collect", "2026-12-20")).toEqual({
      state: "collect",
      startDate: "2026-01-01",
      finishDate: "2026-12-20",
    });
  });
  it("never overwrites existing dates", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: "2026-02-02" }, "collect", "2026-12-20")).toEqual({
      state: "collect",
      startDate: "2026-01-01",
      finishDate: "2026-02-02",
    });
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "do", "2026-12-20")).toEqual({
      state: "do",
      startDate: "2026-01-01",
      finishDate: null,
    });
  });
  it("keeps dates when switching back to wish", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "wish", "2026-12-20")).toEqual({
      state: "wish",
      startDate: "2026-01-01",
      finishDate: null,
    });
  });
});

describe("applyStatusChangeIfChanged", () => {
  it("returns null when clicking the current state, even with empty dates", () => {
    expect(
      applyStatusChangeIfChanged({ state: "collect", startDate: null, finishDate: null }, "collect", "2026-12-20"),
    ).toBeNull();
    expect(applyStatusChangeIfChanged({ state: "do", startDate: "2026-01-01", finishDate: null }, "do", "2026-12-20")).toBeNull();
  });
  it("fills dates only when the state actually changes", () => {
    expect(
      applyStatusChangeIfChanged({ state: "collect", startDate: null, finishDate: null }, "do", "2026-12-20"),
    ).toEqual({ state: "do", startDate: "2026-12-20", finishDate: null });
    expect(
      applyStatusChangeIfChanged({ state: null, startDate: null, finishDate: null }, "wish", "2026-12-20"),
    ).toEqual({ state: "wish", startDate: null, finishDate: null });
  });
});

describe("stars", () => {
  it("renders filled stars for ratings", () => {
    expect(starsFromRating(5)).toBe("★★★★★");
    expect(starsFromRating(1)).toBe("★");
    expect(starsFromRating(0)).toBe("");
    expect(starsFromRating(null)).toBe("");
  });
  it("converts 10-point scores to rounded filled stars", () => {
    expect(starsFromScore(8.5)).toBe("★★★★");
    expect(starsFromScore(8.6)).toBe("★★★★");
    expect(starsFromScore(9.0)).toBe("★★★★★");
    expect(starsFromScore(0)).toBe("");
    expect(starsFromScore(null)).toBe("");
  });
  it("has Chinese labels", () => {
    expect(STATE_LABELS).toEqual({ wish: "想看", do: "最近在追", collect: "看完" });
  });
});
