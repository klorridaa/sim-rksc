import { beforeEach, describe, expect, it } from "vitest";

import { DUMMY_HASH, DUMMY_SALT, createSessionToken, hashPassword, verifyPassword, verifySessionToken } from "@/lib/auth";

beforeEach(() => {
  process.env.SESSION_SECRET = "test-session-secret-please-change-32chars";
});

describe("auth password", () => {
  it("hash password dengan salt unik dan verifikasi benar vs salah", async () => {
    const a = await hashPassword("password123");
    const b = await hashPassword("password123");

    expect(a.salt).toHaveLength(32); // 16 bytes hex
    expect(a.hash).toHaveLength(64); // 32 bytes hex
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);

    expect(await verifyPassword("password123", a.hash, a.salt)).toBe(true);
    expect(await verifyPassword("password124", a.hash, a.salt)).toBe(false);
    expect(await verifyPassword("password1234", a.hash, a.salt)).toBe(false);
  });

  it("dummy salt/hash panjangnya identik format asli dan verifyPassword tetap jalan", async () => {
    const real = await hashPassword("password123");
    expect(DUMMY_SALT).toHaveLength(real.salt.length);
    expect(DUMMY_HASH).toHaveLength(real.hash.length);
    expect(await verifyPassword("password123", DUMMY_HASH, DUMMY_SALT)).toBe(false);
  });
});

describe("session token", () => {
  it("sign & verify token valid", async () => {
    const token = await createSessionToken({ sub: "u1", role: "member", email: "user@example.com" });
    const session = await verifySessionToken(token);
    expect(session).toMatchObject({ sub: "u1", role: "member", email: "user@example.com" });
  });

  it("tolak token tampered dan expired", async () => {
    const token = await createSessionToken({ sub: "u1", role: "admin" });
    const [payload, sig] = token.split(".");
    const tampered = `${payload[0] === "A" ? "B" : "A"}${payload.slice(1)}.${sig}`;
    expect(await verifySessionToken(tampered)).toBeNull();
    expect(await verifySessionToken("not.a.token")).toBeNull();
    expect(await verifySessionToken(undefined)).toBeNull();

    const expired = await createSessionToken({ sub: "u1", role: "member" }, -10);
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it("wajib SESSION_SECRET", async () => {
    process.env.SESSION_SECRET = "";
    await expect(createSessionToken({ sub: "u1", role: "member" })).rejects.toThrow(/SESSION_SECRET/i);
  });

  it("bawa mustChangePassword claim", async () => {
    const token = await createSessionToken({ sub: "u1", role: "member", mustChangePassword: true });
    const session = await verifySessionToken(token);
    expect(session?.mustChangePassword).toBe(true);
  });
});
