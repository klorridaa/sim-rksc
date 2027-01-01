import { afterEach, describe, expect, it, vi } from "vitest";

import { assertRateLimit, clearRateLimit, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

describe("rate-limit", () => {
  afterEach(() => {
    clearRateLimit("k");
    vi.useRealTimers();
  });

  it("izinkan percobaan di bawah limit", () => {
    for (let i = 0; i < 4; i++) hitRateLimit("k", { limit: 5, windowMs: 1000 });
    expect(() => assertRateLimit("k", { limit: 5, windowMs: 1000 })).not.toThrow();
  });

  it("blokir setelah gagal mencapai limit", () => {
    for (let i = 0; i < 5; i++) hitRateLimit("k", { limit: 5, windowMs: 1000 });
    expect(() => assertRateLimit("k", { limit: 5, windowMs: 1000 })).toThrow(/Terlalu banyak percobaan/);
  });

  it("reset otomatis setelah window lewat", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    for (let i = 0; i < 5; i++) hitRateLimit("k", { limit: 5, windowMs: 1000 });
    expect(() => assertRateLimit("k", { limit: 5, windowMs: 1000 })).toThrow();
    vi.setSystemTime(1001);
    expect(() => assertRateLimit("k", { limit: 5, windowMs: 1000 })).not.toThrow();
  });

  it("clearRateLimit menghapus hit", () => {
    for (let i = 0; i < 5; i++) hitRateLimit("k", { limit: 5, windowMs: 1000 });
    clearRateLimit("k");
    expect(() => assertRateLimit("k", { limit: 5, windowMs: 1000 })).not.toThrow();
  });

  it("key berbeda tidak saling blokir", () => {
    for (let i = 0; i < 5; i++) hitRateLimit("a", { limit: 5, windowMs: 1000 });
    expect(() => assertRateLimit("a", { limit: 5, windowMs: 1000 })).toThrow();
    expect(() => assertRateLimit("b", { limit: 5, windowMs: 1000 })).not.toThrow();
  });

  it("rateLimitKey gabung ip+email ternormalisasi", () => {
    expect(rateLimitKey("1.2.3.4", "  A@B.COM ")).toBe("1.2.3.4:a@b.com");
  });
});
