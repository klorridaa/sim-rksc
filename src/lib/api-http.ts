import type { ApiResult } from "@/lib/api-types";

export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
};

export async function apiFetch<T>(path: string, opts?: ApiRequestOptions): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: opts?.method ?? "GET",
      headers: opts?.body ? { "Content-Type": "application/json" } : undefined,
      body: opts?.body ? JSON.stringify(opts.body) : undefined,
      credentials: "include",
      cache: "no-store",
    });
    const json = (await res.json()) as ApiResult<T>;
    if (!json || typeof json !== "object" || (json.ok !== true && json.ok !== false)) {
      return { ok: false, error: "Respons server tidak valid" };
    }
    return json;
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Gagal menghubungi server" };
  }
}
