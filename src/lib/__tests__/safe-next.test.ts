import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/safe-next";

describe("safeNextPath", () => {
  it("terima path internal biasa", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/dashboard/admin?tab=1")).toBe("/dashboard/admin?tab=1");
  });

  it("tolak external/berbahaya dan fallback", () => {
    expect(safeNextPath("https://evil.com")).toBe("/dashboard");
    expect(safeNextPath("//evil.com")).toBe("/dashboard");
    expect(safeNextPath("/\\evil")).toBe("/dashboard");
    expect(safeNextPath("javascript:alert(1)")).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath(undefined)).toBe("/dashboard");
  });

  it("tolak whitespace/control prefix dan backslash di mana pun", () => {
    expect(safeNextPath(" /dashboard")).toBe("/dashboard");
    expect(safeNextPath("\n/dashboard")).toBe("/dashboard");
    expect(safeNextPath("\t//evil.com")).toBe("/dashboard");
    expect(safeNextPath("/foo\\bar")).toBe("/dashboard");
    expect(safeNextPath("/foo%5Cbar")).toBe("/dashboard");
  });

  it("tolak variasi encoded yang jadi berbahaya setelah decode", () => {
    expect(safeNextPath("/%2F/evil.com")).toBe("/dashboard");
    expect(safeNextPath("/%2f%2fevil.com")).toBe("/dashboard");
    expect(safeNextPath("%2F%2Fevil.com")).toBe("/dashboard");
    expect(safeNextPath("/https:%2F%2Fevil.com")).toBe("/dashboard");
    expect(safeNextPath("/%68ttp://evil.com")).toBe("/dashboard");
  });

  it("tolak input malformed-encoding", () => {
    expect(safeNextPath("/%zz")).toBe("/dashboard");
    expect(safeNextPath("/%2")).toBe("/dashboard");
  });

  it("tolak double-encoded bypass", () => {
    expect(safeNextPath("/%252F%252Fevil.com")).toBe("/dashboard");
    expect(safeNextPath("/%255Cevil")).toBe("/dashboard");
  });
});
