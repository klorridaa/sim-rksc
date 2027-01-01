import { cookies } from "next/headers";

export const SESSION_COOKIE = "cipher_session";

export type SessionRole = "member" | "admin";
export type Session = {
  sub: string;
  role: SessionRole;
  email?: string;
  mustChangePassword?: boolean;
  iat: number;
  exp: number;
};

export class AuthError extends Error {
  readonly status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export class MustChangePasswordError extends Error {
  readonly status = 403;
  constructor(message = "Wajib ganti password sebelum melanjutkan") {
    super(message);
    this.name = "MustChangePasswordError";
  }
}

const encoder = new TextEncoder();
const PBKDF2_ITERATIONS = 210_000;
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) return new Uint8Array(new ArrayBuffer(0));
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET belum diset (minimal 16 karakter) di environment");
  }
  return secret;
}

async function hmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(getSecret()), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function hashPassword(password: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes: Uint8Array<ArrayBuffer> = saltHex
    ? fromHex(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  if (saltBytes.length !== 16) throw new Error("Salt tidak valid");
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256
  );
  return { hash: toHex(bits), salt: toHex(saltBytes.buffer) };
}

// Dummy salt+hash TETAP (bukan di-generate tiap request), dipakai semata
// supaya waktu komputasi PBKDF2 sama antara "user tidak ada" vs "password
// salah" — mencegah enumerasi akun lewat pengukuran response time.
// Panjang identik dengan format asli: salt 16 byte = 32 hex char, hash 32 byte = 64 hex char.
export const DUMMY_SALT = "00".repeat(16);
export const DUMMY_HASH = "00".repeat(32);

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const candidate = await hashPassword(password, salt);
  return timingSafeEqualBytes(fromHex(candidate.hash), fromHex(hash));
}

export async function createSessionToken(
  data: { sub: string; role: SessionRole; email?: string; mustChangePassword?: boolean },
  ttlSeconds = DEFAULT_TTL_SECONDS
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: Session = { ...data, iat: now, exp: now + ttlSeconds };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  getSecret();
  try {
    const valid = await crypto.subtle.verify("HMAC", await hmacKey(), fromBase64Url(sig), encoder.encode(body));
    if (!valid) return null;
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as Session;
    if (session.role !== "member" && session.role !== "admin") return null;
    if (typeof session.exp !== "number" || session.exp <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireAuth(opts?: { allowMustChangePassword?: boolean }): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AuthError("Sesi tidak valid, silakan login kembali", 401);
  if (session.mustChangePassword && !opts?.allowMustChangePassword) {
    throw new MustChangePasswordError();
  }
  return session;
}

export async function requireAdmin(opts?: { allowMustChangePassword?: boolean }): Promise<Session> {
  const session = await requireAuth(opts);
  if (session.role !== "admin") throw new AuthError("Akses ditolak: khusus admin", 403);
  return session;
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: DEFAULT_TTL_SECONDS,
  };
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, cookieOptions());
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}
