import { describe, it, expect, beforeEach } from "vitest";
import { cached, invalidateKey, invalidatePrefix, clearServerCache } from "@/lib/server-cache";

describe("server-cache", () => {
  beforeEach(() => clearServerCache());

  it("memoize dalam TTL", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      return 42;
    };
    expect(await cached("a", 1000, fn)).toBe(42);
    expect(await cached("a", 1000, fn)).toBe(42);
    expect(calls).toBe(1);
  });

  it("invalidateKey memaksa refetch", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      return calls;
    };
    await cached("k", 1000, fn);
    invalidateKey("k");
    expect(await cached("k", 1000, fn)).toBe(2);
  });

  it("invalidatePrefix", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      return calls;
    };
    await cached("settings:app", 1000, fn);
    invalidatePrefix("settings:");
    expect(await cached("settings:app", 1000, fn)).toBe(2);
  });

  it("single-flight: panggilan paralel hanya sekali eksekusi", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 10));
      return calls;
    };
    const [a, b] = await Promise.all([cached("sf", 1000, fn), cached("sf", 1000, fn)]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(calls).toBe(1);
  });
});
