import { describe, expect, it } from "vitest";
import {
  disambiguateFileName,
  normalizeVaultDir,
  relativeVaultPath,
  sanitizeFileName,
} from "../src/data/paths";

describe("normalizeVaultDir", () => {
  it("trims slashes and converts backslashes", () => {
    expect(normalizeVaultDir(" /500-Template/teleplay/ ")).toBe("500-Template/teleplay");
    expect(normalizeVaultDir("500-Template\\assets")).toBe("500-Template/assets");
    expect(normalizeVaultDir("/")).toBe("");
  });
});

describe("relativeVaultPath", () => {
  it("computes posix relative path between vault dirs", () => {
    expect(relativeVaultPath("500-Template/teleplay", "500-Template/assets/x.jpg")).toBe("../assets/x.jpg");
    expect(relativeVaultPath("500-Template/assets", "500-Template/assets/covers/x.jpg")).toBe("covers/x.jpg");
    expect(relativeVaultPath("500-Template/teleplay", "500-Template/teleplay/x.md")).toBe("x.md");
  });
});

describe("sanitizeFileName", () => {
  it("replaces windows-forbidden characters and trims trailing dots/spaces", () => {
    expect(sanitizeFileName('命运石之门 0: 重启? "A/B"')).toBe("命运石之门 0_ 重启_ _A_B_");
    expect(sanitizeFileName(" 标题... ")).toBe("标题");
    expect(sanitizeFileName("///")).toBe("未命名");
    expect(sanitizeFileName("")).toBe("未命名");
  });
  it("truncates to 80 characters by default", () => {
    expect(sanitizeFileName("长".repeat(100))).toBe("长".repeat(80));
  });
});

describe("disambiguateFileName", () => {
  it("inserts suffix before the last extension", () => {
    expect(disambiguateFileName("foo.md", "36247982")).toBe("foo_36247982.md");
    expect(disambiguateFileName("孤.独摇滚.md", "35366293")).toBe("孤.独摇滚_35366293.md");
  });
});
