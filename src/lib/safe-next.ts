export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  const v = (value ?? "").trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("://") || v.includes("\\")) return fallback;
  return v;
}
