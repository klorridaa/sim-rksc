import { afterEach, describe, expect, it, vi } from "vitest";

import { assertRateLimit, clearRateLimit, getClientIp, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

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

  it("getClientIp pakai entri x-forwarded-for TERAKHIR (trusted platform), bukan pertama (spoofable)", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.1.1.1-spoof, 203.0.113.9" } });
    expect(getClientIp(req)).toBe("203.0.113.9");
  });

  it("getClientIp ambil entri terakhir pada multi-proxy x-forwarded-for", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "198.51.100.1, 10.0.0.2, 203.0.113.77" } });
    expect(getClientIp(req)).toBe("203.0.113.77");
  });

  it("getClientIp fallback ke x-real-ip lalu unknown", () => {
    expect(getClientIp(new Request("http://x", { headers: { "x-real-ip": " 9.9.9.9 " } }))).toBe("9.9.9.9");
    expect(getClientIp(new Request("http://x"))).toBe("unknown");
  });

  it("limiter email-saja: banyak IP berbeda tetap kena limit untuk 1 email target", () => {
    const emailKey = "email:target@example.com";
    for (let i = 0; i < 15; i++) {
      const ipKey = rateLimitKey(`10.0.0.${i}`, "target@example.com");
      hitRateLimit(ipKey, { limit: 5, windowMs: 1000 }); // tiap IP cuma 1x, di bawah limit IP+email
      hitRateLimit(emailKey, { limit: 15, windowMs: 1000 });
    }
    // IP+email baru belum kena limit (cuma 1 hit)
    expect(() => assertRateLimit(rateLimitKey("10.0.0.99", "target@example.com"), { limit: 5, windowMs: 1000 })).not.toThrow();
    // tapi limiter email-saja sudah kena
    expect(() => assertRateLimit(emailKey, { limit: 15, windowMs: 1000 })).toThrow(/Terlalu banyak percobaan/);
    clearRateLimit(emailKey);
  });
});
