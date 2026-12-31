import { describe, it, expect, beforeEach } from "vitest";
import { swrPeek, swrSet, swrInvalidate, clearSwrCache, swrIsFresh } from "@/lib/swr-cache";

describe("swr-cache", () => {
  beforeEach(() => clearSwrCache());

  it("set dan peek mengembalikan data", () => {
    swrSet("k", { a: 1 });
    expect(swrPeek<{ a: number }>("k")).toEqual({ a: 1 });
  });

  it("invalidate prefix menghapus key cocok", () => {
    swrSet("GET /api/dashboard", 1);
    swrSet("GET /api/auth/me", 2);
    swrInvalidate("GET /api/dashboard");
    expect(swrPeek("GET /api/dashboard")).toBeNull();
    expect(swrPeek("GET /api/auth/me")).toBe(2);
  });

  it("swrIsFresh false bila belum ada", () => {
    expect(swrIsFresh("none", 30_000)).toBe(false);
  });

  it("swrIsFresh true setelah set", () => {
    swrSet("x", 9);
    expect(swrIsFresh("x", 30_000)).toBe(true);
  });
});
