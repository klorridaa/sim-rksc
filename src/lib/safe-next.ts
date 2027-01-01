function decodeSafe(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function fullyDecode(value: string): string | null {
  let cur = value;
  for (let i = 0; i < 3; i++) {
    const next = decodeSafe(cur);
    if (next === null) return null;
    if (next === cur) return cur;
    cur = next;
  }
  return decodeSafe(cur);
}

export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  const raw = (value ?? "").trim();
  if (!raw) return fallback;
  const decoded = fullyDecode(raw);
  if (decoded === null) return fallback;
  // Validasi bentuk decoded agar lolos dari encoded/double-encoded bypass (%2F%2F, %5C, dll).
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("://") || decoded.includes("\\")) {
    return fallback;
  }
  // Tolak control chars yang bisa membingungkan parser.
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return fallback;
  return decoded;
}
