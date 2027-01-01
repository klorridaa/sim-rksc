import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUserByEmail: vi.fn(),
  verifyPassword: vi.fn(),
  createSessionToken: vi.fn(),
  setSessionCookie: vi.fn(),
  assertRateLimit: vi.fn(),
  hitRateLimit: vi.fn(),
  clearRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "1.2.3.4"),
  rateLimitKey: vi.fn((ip: string, email: string) => `${ip}:${email}`),
}));

vi.mock("@/lib/apps-script", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apps-script")>();
  return {
    ...actual,
    sheets: { ...actual.sheets, getUserByEmail: mocks.getUserByEmail },
    toMember: (x: unknown) => x,
  };
});

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    DUMMY_SALT: "0".repeat(32),
    DUMMY_HASH: "0".repeat(64),
    verifyPassword: mocks.verifyPassword,
    createSessionToken: mocks.createSessionToken,
    setSessionCookie: mocks.setSessionCookie,
  };
});

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    assertRateLimit: mocks.assertRateLimit,
    hitRateLimit: mocks.hitRateLimit,
    clearRateLimit: mocks.clearRateLimit,
    getClientIp: mocks.getClientIp,
    rateLimitKey: mocks.rateLimitKey,
  };
});

import { POST } from "@/app/api/auth/login/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.verifyPassword.mockResolvedValue(false);
});

describe("login route timing-safe", () => {
  it("tetap jalankan verifyPassword dengan dummy saat user tidak ditemukan", async () => {
    mocks.getUserByEmail.mockResolvedValue(null);

    const res = await POST(new Request("http://x/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "missing@example.com", password: "wrongpass" }),
    }));
    const body = await res.json();

    expect(mocks.verifyPassword).toHaveBeenCalledTimes(1);
    expect(mocks.verifyPassword).toHaveBeenCalledWith("wrongpass", "0".repeat(64), "0".repeat(32));
    expect(body).toMatchObject({ ok: false, error: "Email atau password salah" });
    expect(mocks.hitRateLimit).toHaveBeenCalledTimes(2);
  });

  it("pakai hash/salt user asli saat user ditemukan", async () => {
    mocks.getUserByEmail.mockResolvedValue({ id: "u1", email: "a@b.com", role: "anggota", status: "aktif", password_hash: "a".repeat(64), salt: "b".repeat(32) });
    mocks.verifyPassword.mockResolvedValue(false);

    const res = await POST(new Request("http://x/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "a@b.com", password: "wrongpass" }),
    }));
    const body = await res.json();

    expect(mocks.verifyPassword).toHaveBeenCalledWith("wrongpass", "a".repeat(64), "b".repeat(32));
    expect(body.ok).toBe(false);
  });
});
