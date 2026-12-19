import { describe, expect, it } from "vitest";
import { coverPlaceholder } from "../src/ui/placeholder";

describe("coverPlaceholder", () => {
  it("uses the first character of the title", () => {
    expect(coverPlaceholder("孤独摇滚！").initial).toBe("孤");
  });
  it("falls back to ? for empty titles", () => {
    expect(coverPlaceholder("").initial).toBe("?");
    expect(coverPlaceholder("   ").initial).toBe("?");
  });
  it("is deterministic per title", () => {
    expect(coverPlaceholder("孤独摇滚！")).toEqual(coverPlaceholder("孤独摇滚！"));
  });
  it("formats the gradient background", () => {
    expect(coverPlaceholder("孤独摇滚！").background).toMatch(
      /^linear-gradient\(160deg, hsl\(\d+ 45% 55%\), hsl\(\d+ 50% 38%\)\)$/,
    );
  });
});
